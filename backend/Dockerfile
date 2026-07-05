FROM python:3.11-slim

WORKDIR /app

# System deps occasionally needed by PDF/DOCX parsing
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
 && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN chmod +x start.sh

ENV PYTHONUNBUFFERED=1
# Limit glibc arenas to reduce RSS on small instances.
ENV MALLOC_ARENA_MAX=2

EXPOSE 10000

CMD ["sh", "start.sh"]
