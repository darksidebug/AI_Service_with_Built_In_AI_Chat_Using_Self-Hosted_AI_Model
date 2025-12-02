# llm-api/app.py
import os
import time
import json
import asyncio
import httpx
import threading
import logging
import requests
import pdfplumber
import docx
import openpyxl
import io
import markdown
import pytesseract

from PIL import Image
from paddleocr import PaddleOCR
from typing import AsyncGenerator
from fastapi import FastAPI, Header, HTTPException, Request, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from web_search import web_search
from typing import List


OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://ollama:11434/api/generate")
API_KEY = os.environ.get("API_KEY", "please-change-me")
RATE_LIMIT_CAPACITY = int(os.environ.get("RATE_LIMIT_CAPACITY", "10"))
RATE_LIMIT_REFILL_SECONDS = int(os.environ.get("RATE_LIMIT_REFILL_SECONDS", "60"))
RATE_LIMIT_TOKENS_PER_REFILL = int(os.environ.get("RATE_LIMIT_TOKENS_PER_REFILL", "10"))

app = FastAPI(title="Llama Ollama Proxy (CPU) with Search")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "https://api.duckduckgo.com/", "https://duckduckgo.com/html/", "https://api.stackexchange.com/2.3/search/advanced"],  # your frontend URL
    allow_credentials=True,
    allow_methods=["*"],  # allow GET, POST, etc.
    allow_headers=["*"],  # allow custom headers like X-API-KEY
)

logging.basicConfig(level=logging.INFO)

# ============================
# TOKEN BUCKET RATE LIMITER
# ============================
class TokenBucket:
    def __init__(self, capacity: int, refill_tokens: int, refill_period: int):
        self.capacity = capacity
        self.tokens = capacity
        self.refill_tokens = refill_tokens
        self.refill_period = refill_period
        self.lock = threading.Lock()
        self.last_refill = time.time()

    def _refill(self):
        now = time.time()
        elapsed = now - self.last_refill
        if elapsed >= self.refill_period:
            with self.lock:
                periods = int(elapsed // self.refill_period)
                self.tokens = min(self.capacity, self.tokens + periods * self.refill_tokens)
                self.last_refill += periods * self.refill_period

    def consume(self, amount: int = 1) -> bool:
        self._refill()
        with self.lock:
            if self.tokens >= amount:
                self.tokens -= amount
                return True
            return False

_buckets = {}
_buckets_lock = threading.Lock()

def get_bucket_for_key(api_key: str) -> TokenBucket:
    with _buckets_lock:
        if api_key not in _buckets:
            _buckets[api_key] = TokenBucket(RATE_LIMIT_CAPACITY, RATE_LIMIT_TOKENS_PER_REFILL, RATE_LIMIT_REFILL_SECONDS)
        return _buckets[api_key]

def require_api_key(x_api_key: str = Header(None)):
    if x_api_key is None:
        raise HTTPException(status_code=401, detail="Missing API key header 'x-api-key'")
    if x_api_key != API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API key")
    bucket = get_bucket_for_key(x_api_key)
    if not bucket.consume(1):
        raise HTTPException(status_code=429, detail="Rate limit exceeded")
    return x_api_key

# ============================
# MODELS
# ============================
class SearchRequest(BaseModel):
    query: str
    max_results: int = 5

class FetchRequest(BaseModel):
    url: str

# ============================
# SEARCH ENDPOINT (DuckDuckGo)
# ============================
@app.post("/search")
def search(request: SearchRequest, x_api_key: str = Header(None)):
    require_api_key(x_api_key)
    query = request.query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Empty search query")

    try:
        url = f"https://api.duckduckgo.com/?q={query}&format=json&no_redirect=1&skip_disambig=1"
        res = requests.get(url, timeout=10)
        res.raise_for_status()
        data = res.json()

        results = []
        related = data.get("RelatedTopics", [])
        for item in related:
            if len(results) >= request.max_results:
                break
            if "Text" in item and "FirstURL" in item:
                results.append({"title": item["Text"], "link": item["FirstURL"]})
            elif "Topics" in item:
                for sub in item["Topics"]:
                    if "Text" in sub and "FirstURL" in sub:
                        results.append({"title": sub["Text"], "link": sub["FirstURL"]})
        return {"query": query, "results": results[:request.max_results]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================
# FETCH ENDPOINT
# ============================
@app.post("/fetch")
def fetch(request: FetchRequest, x_api_key: str = Header(None)):
    require_api_key(x_api_key)
    url = request.url.strip()
    if url.startswith("http://localhost") or url.startswith("http://127.0.0.1"):
        raise HTTPException(status_code=400, detail="Local URLs are blocked")
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        return {"content": response.text[:4000]}  # first 4000 chars
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================
# GENERATE ENDPOINT (LLM)
# ============================
@app.get("/health")
async def health_check():
    return {"status": "ok"}
    
@app.post("/generate")
async def generate(
    request: Request, 
    files: List[UploadFile] = File(None), 
    x_api_key: str = Header(None)
):
    require_api_key(x_api_key)

    body = await request.json()
    if not isinstance(body, dict):
        raise HTTPException(status_code=400, detail="Invalid JSON body")
    if "prompt" not in body:
        raise HTTPException(status_code=400, detail="Missing 'prompt' in request body")
    if "model" not in body:
        body["model"] = "llama3"

    model = body.get("model", "llama3")
    user_prompt = body["prompt"]

    # ----- Read uploaded files -----
    if files:
        all_text = ""
        for f in files:
            try:
                file_text = extract_file_text(f)
                all_text += f"\n\n### File: {f.filename}\n{file_text}\n"
            except Exception as e:
                all_text += f"\n\n### File: {f.filename}\n[Error reading file: {str(e)}]\n"

        user_prompt += "\n\n## Extracted Document Contents\n" + all_text

    # ----- Add search_query results if any -----
    if body.get("search_query"):
        try:
            sr_response = search(
                SearchRequest(query=body["search_query"], max_results=3),
                x_api_key=x_api_key
            )
            snippets = [f"{r['title']} ({r['link']})" for r in sr_response["results"]]
            user_prompt += "\n\n### Search Results:\n" + "\n".join(snippets)
        except Exception:
            pass

    # ----- Add suggestion instructions -----
    # The AI will suggest improvements, warnings, or additional ideas
    suggestion_instructions = """
You are an AI assistant. In your response, consider the following:

1. Always answer the user's question clearly.
2. **Provide suggestions** when appropriate, such as:
   - Improvements to the user's approach
   - Potential risks or mistakes
   - Alternative methods or tools
   - Additional resources or references
3. If the user uploaded files, analyze the content and give actionable insights.
4. If search results are included, use them to inform your answer.
5. Do not suggest unnecessarily; only suggest when relevant.
"""

    final_prompt = suggestion_instructions + "\n\n### User Request:\n" + user_prompt

    body["prompt"] = final_prompt
    body["model"] = model

    # ----- Send to Ollama -----
    try:
        upstream = requests.post(OLLAMA_URL, json=body, stream=True, timeout=300)
    except requests.RequestException as e:
        raise HTTPException(status_code=502, detail=f"Error contacting Ollama: {e}")

    if upstream.status_code not in (200, 204):
        text = upstream.text[:1000]
        raise HTTPException(status_code=upstream.status_code, detail=f"Ollama error: {text}")

    def event_stream() -> AsyncGenerator[bytes, None]:
        try:
            for line in upstream.iter_lines(decode_unicode=False):
                if not line:
                    continue

                try:
                    obj = json.loads(line.decode("utf-8"))

                    if obj.get("done"):
                        continue

                    chunk = (
                        obj.get("response") or
                        obj.get("delta") or
                        obj.get("text") or
                        ""
                    )

                    if chunk:
                        yield chunk.encode("utf-8")
                except Exception:
                    continue
        finally:
            upstream.close()

    return StreamingResponse(event_stream(), media_type="text/plain; charset=utf-8")



# ----------- File reading helpers -----------
# def read_pdf(file: UploadFile) -> str:
#     try:
#         text = ""
#         with pdfplumber.open(file.file) as pdf:
#             for page in pdf.pages:
#                 text += page.extract_text() or ""
#         return text.strip()
#     except Exception:
#         raise HTTPException(400, "Unable to read PDF file")


# def read_docx(file: UploadFile) -> str:
#     try:
#         document = docx.Document(file.file)
#         return "\n".join(p.text for p in document.paragraphs)
#     except Exception:
#         raise HTTPException(400, "Unable to read DOCX file")


# def read_excel(file: UploadFile) -> str:
#     try:
#         wb = openpyxl.load_workbook(file.file, data_only=True)
#         text = ""
#         for sheet in wb.sheetnames:
#             ws = wb[sheet]
#             for row in ws.iter_rows(values_only=True):
#                 row_text = " | ".join("" if v is None else str(v) for v in row)
#                 text += row_text + "\n"
#         return text.strip()
#     except Exception:
#         raise HTTPException(400, "Unable to read Excel file (.xlsx only)")


# def read_markdown(file: UploadFile) -> str:
#     try:
#         return file.file.read().decode("utf-8")
#     except Exception:
#         raise HTTPException(400, "Unable to read Markdown file")


# def read_plain_text(file: UploadFile) -> str:
#     try:
#         return file.file.read().decode("utf-8")
#     except Exception:
#         raise HTTPException(400, "Unable to read text file")


async def vision_extract_text(image_bytes: bytes) -> str:
    """Try image-to-text using Ollama vision models."""
    for model in VISION_MODELS:
        try:
            r = requests.post(
                OLLAMA_URL,
                json={"model": model, "prompt": "Describe this image accurately."},
                files={"image": ("img.png", image_bytes, "image/png")},
                timeout=20
            )
            if r.status_code == 200:
                data = r.json()
                return data.get("response", "").strip()
        except:
            continue
    return ""



def paddle_extract_text(image_bytes: bytes) -> str:
    """Fallback OCR using PaddleOCR."""
    try:
        result = paddle.ocr(image_bytes, det=True, rec=True)
        if not result:
            return ""
        text = "\n".join([line[1][0] for line in result[0]])
        return text
    except:
        return ""



def tesseract_extract_text(image_bytes: bytes) -> str:
    """Fallback OCR using Tesseract."""
    try:
        img = Image.open(io.BytesIO(image_bytes))
        return pytesseract.image_to_string(img)
    except:
        return ""



async def extract_file_text(file: UploadFile) -> str:
    ext = file.filename.lower()

    # ---- PDF ----
    if ext.endswith(".pdf"):
        with pdfplumber.open(io.BytesIO(await file.read())) as pdf:
            return "\n".join(page.extract_text() or "" for page in pdf.pages)

    # ---- DOCX ----
    if ext.endswith(".docx"):
        doc = docx.Document(io.BytesIO(await file.read()))
        return "\n".join(p.text for p in doc.paragraphs)

    # ---- Excel ----
    if ext.endswith(".xlsx"):
        wb = openpyxl.load_workbook(io.BytesIO(await file.read()))
        sheet = wb.active
        return "\n".join(
            ", ".join(str(cell.value) for cell in row)
            for row in sheet.iter_rows()
        )

    # ---- Markdown ----
    if ext.endswith(".md"):
        md_text = (await file.read()).decode("utf-8", errors="ignore")
        return markdown.markdown(md_text)

    # ---- Text ----
    if ext.endswith(".txt"):
        return (await file.read()).decode("utf8", errors="ignore")

    # ---- Images (OCR stack) ----
    if ext.endswith((".png", ".jpg", ".jpeg", ".webp")):
        bytes_data = await file.read()

        # 1. Try Vision model
        v = await vision_extract_text(bytes_data)
        if v.strip():
            return v

        # 2. Try PaddleOCR
        p = paddle_extract_text(bytes_data)
        if p.strip():
            return p

        # 3. Try Tesseract
        return tesseract_extract_text(bytes_data)

    return f"[Unsupported file type: {ext}]"



# Helper: format search results for AI prompt
def format_search_results(results):
    lines = []
    for i, r in enumerate(results, 1):
        title = r.get("title", "")
        snippet = r.get("snippet", "")
        link = r.get("link", "")
        lines.append(f"[{i}] {title}\nSnippet: {snippet}\nURL: {link}")
    return "\n".join(lines)

# @app.post("/generate")
# async def generate(request: Request, x_api_key: str = Header(None)):
#     require_api_key(x_api_key)

#     body = await request.json()

#     if not isinstance(body, dict):
#         raise HTTPException(status_code=400, detail="Invalid JSON body")
#     if "prompt" not in body:
#         raise HTTPException(status_code=400, detail="Missing 'prompt' in request body")

#     model = body.get("model", "llama3")
#     user_question = body.get("prompt", "")
#     auto_search = body.get("auto_search", False)
#     search_query = body.get("search_query", "")

#     version_keywords = ["latest", "version", "current", "stable"]
#     if any(k in user_question.lower() for k in version_keywords) and not search_query:
#         # e.g., user asks: "What is the latest PHP version?"
#         search_query = user_question

#     # ------------------------------
#     # Async search task
#     # ------------------------------
#     search_task = None
#     if auto_search or search_query:
#         query = search_query or user_question
#         search_task = await asyncio.create_task(stackoverflow_search(query))


#     # --- Build prompt with search results ---
#     final_prompt = user_question
    
#     logging.info("Search results: %s", search_task)
#     # ------------------------------
#     # Prepare prompt with search results
#     # ------------------------------
#     if search_task:
#         try:
#             results = await asyncio.wait_for(search_task, timeout=1.5)
#             if results:
#                 formatted_results = format_search_results(results)
#                 # Prepend clear instruction to AI
#                 instruction = (
#                     "You are an AI assistant. Answer the user’s question **using ONLY the following web search results**. "
#                     "Do not use your internal knowledge if it contradicts these results. "
#                     "If the results do not contain the answer, say 'I could not find the answer from the web search results. "
#                     "If there is no result from the web search, use your internal knowledge. '\n\n"
#                 )
#                 final_prompt = (
#                     instruction
#                     + f"### User Question:\n{user_question}\n\n"
#                     + f"### Web Search Results:\n{formatted_results}\n\n"
#                     + "Answer step by step based only on these results:"
#                 )

#         except asyncio.TimeoutError:
#             # search too slow, ignore
#             pass
#         except Exception as e:
#             print("Search failed:", e)

#     logging.info("final prompts: %s", final_prompt)
#     body["model"] = model
#     body["prompt"] = final_prompt


#     # ------------------------------
#     # Send prompt to Ollama (stream)
#     # ------------------------------
#     async def event_stream():
#         try:
#             async with httpx.AsyncClient(timeout=300.0) as client:
#                 async with client.stream("POST", OLLAMA_URL, json=body) as r:
#                     if r.status_code not in (200, 204):
#                         text = await r.aread()
#                         raise HTTPException(status_code=r.status_code, detail=text.decode("utf-8"))

#                     async for line in r.aiter_lines():
#                         if not line:
#                             continue
#                         try:
#                             obj = json.loads(line)
#                             if obj.get("done"):
#                                 continue
#                             chunk = obj.get("response") or obj.get("delta") or obj.get("text") or ""
#                             if chunk:
#                                 yield chunk.encode("utf-8")
#                         except Exception:
#                             continue
#         except httpx.RequestError as e:
#             raise HTTPException(status_code=502, detail=f"Error contacting Ollama: {e}")

#     return StreamingResponse(event_stream(), media_type="text/plain; charset=utf-8")

