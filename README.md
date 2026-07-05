# Docent — Chat with your knowledge

Docent turns your documents into AI assistants you can chat with. Upload files, and each
assistant answers **only from your content** — with sources, not guesses. Multi-tenant,
streaming, and shareable as a public link, iframe, or website widget.

> Production-style RAG SaaS: retrieval-augmented answers, cross-encoder reranking, per-tenant
> vector isolation, async document processing, streaming, usage analytics, and embeddable widgets.

---

## Features

- **Multiple assistants** per user, each with fully isolated knowledge
- **Knowledge base** — upload PDF / TXT / DOCX; chunked, embedded, searchable
- **RAG chat** — embedding retrieval → cross-encoder rerank → grounded answer with **sources**
- **Streaming** responses (SSE), markdown rendering, regenerate, copy
- **Per-file enable/disable** — toggle documents in/out of retrieval without re-embedding
- **Sharing & embed** — public link, iframe, and floating website widget (`widget.js`)
- **Domain allowlist + daily message caps** for shared bots
- **Async jobs** — Celery + Redis document processing with retry / cancel
- **Analytics** — token usage per day and per bot; workspace dashboard
- **Auth** — Clerk (JWT verified server-side), users mirrored into MongoDB
- **Multi-tenancy** — every query verifies bot ownership; Pinecone filtered per bot

---

## Architecture

```
                 ┌─────────────┐        ┌──────────────┐
   Browser ─────▶│  React SPA  │──JWT──▶│   FastAPI    │
   (Clerk)       │  (Vite)     │        │   backend    │
                 └─────────────┘        └──────┬───────┘
                                               │
         ┌──────────────┬─────────────────────┼───────────────┬──────────────┐
         ▼              ▼                      ▼               ▼              ▼
    ┌─────────┐   ┌───────────┐         ┌────────────┐   ┌─────────┐   ┌──────────┐
    │ MongoDB │   │ Pinecone  │         │  OpenAI    │   │  Redis  │   │  Celery  │
    │ metadata│   │ vectors   │         │ embed+chat │   │ broker  │   │ workers  │
    └─────────┘   └───────────┘         └────────────┘   └─────────┘   └──────────┘
```

**Upload flow:** file → Celery task → extract text → chunk → OpenAI embeddings → Pinecone
(metadata: `bot_id`, `file_id`) + MongoDB metadata.

**Chat flow:** query → embed → Pinecone search (filtered by `bot_id` + **active** files) →
CrossEncoder rerank (top-k) → inject context → OpenAI (streamed) → answer + sources.

---

## Tech stack

**Frontend:** React, Vite, TailwindCSS v4, React Router, Clerk, Axios, react-markdown
**Backend:** FastAPI, MongoDB (PyMongo), Pinecone, OpenAI, sentence-transformers (CrossEncoder),
Celery, Redis, SlowAPI (rate limiting), Clerk JWT verification

---

## Getting started

### Prerequisites
- Python 3.11, Node 18+
- Accounts/keys: MongoDB Atlas, Pinecone, OpenAI, Clerk
- Redis (Docker) for Celery

### Backend
```bash
cd backend
python -m venv venv311 && venv311/Scripts/activate   # Windows
pip install -r requirements.txt
# create .env (see below)

docker start redis-server
celery -A celery_worker.celery worker --pool=solo --loglevel=info   # terminal 1
uvicorn app:app --reload                                            # terminal 2
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env    # fill in keys
npm run dev             # http://localhost:5173
```

---

## Environment variables

**backend/.env**
```
OPENAI_API_KEY=
PINECONE_API_KEY=
PINECONE_INDEX=
MONGODB_URI=
DATABASE_NAME=
REDIS_URL=redis://localhost:6379/0
CHAT_MODEL=gpt-4o-mini
EMBEDDING_MODEL=text-embedding-3-small
CLERK_ISSUER=
CLERK_JWKS_URL=
CLERK_SECRET_KEY=
# Optional: restrict CORS (default: all origins, needed for embeds)
CORS_ORIGINS=*
```

**frontend/.env** (see `.env.example`)
```
VITE_CLERK_PUBLISHABLE_KEY=
VITE_API_URL=http://localhost:8000
VITE_APP_URL=http://localhost:5173
```

---

## Engineering decisions

- **Cross-encoder reranking** — Pinecone recall is fast but noisy; a CrossEncoder
  (`ms-marco-MiniLM-L-6-v2`) re-scores the top matches so the most relevant chunks reach the
  prompt. Sources are gated by a rerank-score threshold, so greetings / off-topic questions
  show no citations.
- **Per-bot vector isolation** — all vectors carry `bot_id`; retrieval filters on it plus the
  set of **enabled** files, so disabling a document removes it from answers instantly with no
  re-embedding.
- **Auth model** — Clerk is the identity source; the backend verifies the JWT and lazily mirrors
  a minimal user record into MongoDB (plan, limits, org). Every mutating route re-checks bot
  ownership.
- **Async processing** — embedding is offloaded to Celery so uploads return immediately; jobs are
  tracked with status, and support retry / cancel.
- **Bearer-token CORS** — auth is header-based (no cookies), so public embed endpoints can safely
  accept any origin.

---

## Deployment notes

- Frontend: any static host (Vercel/Netlify). Set `VITE_API_URL` to the backend URL at build time.
- Backend: any container host (Render/Railway/Fly). Run the API and a Celery worker; point both at
  managed Redis. MongoDB Atlas / Pinecone / OpenAI / Clerk are already cloud services.
- Set `CORS_ORIGINS` if you want to restrict the authed app (leave default for embeds).
