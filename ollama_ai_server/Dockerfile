FROM python:3.10-slim

WORKDIR /app

# Install curl (and other dependencies if needed)
RUN apt-get update && \
    apt-get install -y \
        curl \
        tesseract-ocr \
        tesseract-ocr-eng \
        tesseract-ocr-jpn \
        tesseract-ocr-chi-sim \
        tesseract-ocr-kor \
        libgl1 \
        libglib2.0-0 \
        libsm6 \
        libxrender1 \
        libxext6 \
    && rm -rf /var/lib/apt/lists/*


COPY requirements.txt .
COPY app.py .
COPY web_search.py .

RUN pip install --no-cache-dir -r requirements.txt

ENV OLLAMA_URL=http://ollama:11434/api/generate

EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--loop", "uvloop"]
