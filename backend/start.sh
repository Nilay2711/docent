#!/usr/bin/env sh
set -e

# Run the Celery worker (document processing) alongside the API in one container,
# so both share the local filesystem used to hand off uploaded files.
celery -A celery_worker.celery worker --loglevel=info &

exec uvicorn app:app --host 0.0.0.0 --port "${PORT:-10000}"
