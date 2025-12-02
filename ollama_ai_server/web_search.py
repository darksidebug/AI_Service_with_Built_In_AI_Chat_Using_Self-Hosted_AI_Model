# web_search_async.py
import httpx
import asyncio
import hashlib
import json
from pathlib import Path

CACHE_DIR = Path("./.cache_ddg")
CACHE_DIR.mkdir(exist_ok=True)

USER_AGENT = "Mozilla/5.0 (compatible; MyAI/1.0; +https://example.com/bot)"
SEARCH_TIMEOUT = 1.5  # max seconds to wait for search


# ------------------------------
# CACHE HELPERS
# ------------------------------
def _cache_key(query: str) -> Path:
    hashed = hashlib.sha256(query.encode()).hexdigest()
    return CACHE_DIR / f"{hashed}.json"

def cache_get(query: str):
    p = _cache_key(query)
    if p.exists():
        try:
            return json.loads(p.read_text())
        except Exception:
            return None
    return None

def cache_set(query: str, data: dict):
    p = _cache_key(query)
    p.write_text(json.dumps(data, indent=2))


# ------------------------------
# DUCKDUCKGO INSTANT-ANSWER (ASYNC)
# ------------------------------
async def ddg_instant(query: str):
    url = "https://api.duckduckgo.com/"
    params = {
        "q": query,
        "format": "json",
        "no_html": 1,
        "no_redirect": 1,
        "skip_disambig": 1,
    }

    try:
        async with httpx.AsyncClient(timeout=SEARCH_TIMEOUT) as client:
            r = await client.get(url, params=params)
            r.raise_for_status()
            data = r.json()
    except Exception:
        return []

    results = []

    # Abstract
    if data.get("AbstractText"):
        results.append({
            "title": data.get("Heading") or query,
            "snippet": data["AbstractText"],
            "link": data.get("AbstractURL"),
        })

    # RelatedTopics
    for item in data.get("RelatedTopics", []):
        if "Text" in item and "FirstURL" in item:
            results.append({
                "title": item["Text"],
                "snippet": item["Text"],
                "link": item["FirstURL"],
            })
        elif "Topics" in item:
            for sub in item["Topics"]:
                if "Text" in sub and "FirstURL" in sub:
                    results.append({
                        "title": sub["Text"],
                        "snippet": sub["Text"],
                        "link": sub["FirstURL"],
                    })

    return results


# ------------------------------
# FALLBACK SCRAPE (OPTIONAL)
# ------------------------------
async def ddg_scrape(query: str, max_results: int = 5):
    """Optional fallback scraper using async httpx."""
    url = "https://duckduckgo.com/html/"
    params = {"q": query}
    headers = {"User-Agent": USER_AGENT}

    try:
        async with httpx.AsyncClient(timeout=SEARCH_TIMEOUT) as client:
            r = await client.get(url, params=params, headers=headers)
            r.raise_for_status()
            html = r.text
    except Exception:
        return []

    # Minimal parse (extract links manually to avoid bs4)
    results = []
    lines = html.split("<a ")
    for line in lines:
        if 'class="result__a"' in line:
            # extract title
            start = line.find(">") + 1
            end = line.find("</a>", start)
            title = line[start:end].strip()
            # extract link
            href_start = line.find('href="') + 6
            href_end = line.find('"', href_start)
            link = line[href_start:href_end].strip()
            results.append({"title": title, "snippet": title, "link": link})
            if len(results) >= max_results:
                break
    return results


# ------------------------------
# UNIFIED WEB SEARCH (ASYNC)
# ------------------------------
async def web_search(query: str, use_cache=True, max_results=5):
    """Async web search with optional cache and fallback scraping."""
    if use_cache:
        cached = cache_get(query)
        if cached:
            return cached[:max_results]

    results = await ddg_instant(query)

    # fallback if nothing meaningful
    if not results or all(r["snippet"] == "" for r in results):
        results = await ddg_scrape(query, max_results=max_results)

    if use_cache and results:
        cache_set(query, results)

    return results[:max_results]
