#!/usr/bin/env sh
set -e

# Run the Celery worker (document processing) alongside the API in one container,
# so both share the local filesystem used to hand off uploaded files.
# Trimmed for small (512MB) instances: single process, no gossip/mingle/heartbeat.
celery -A celery_worker.celery worker \
  --pool=solo \
  --concurrency=1 \
  --without-gossip \
  --without-mingle \
  --without-heartbeat \
  --loglevel=warning &

exec uvicorn app:app --host 0.0.0.0 --port "${PORT:-10000}"
