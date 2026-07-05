# Docent — Project Context

Engineering context for the codebase: what exists, how it's wired, and where things live.
For the product-facing overview, setup, and deployment, see `README.md`.

---

## What it is

A multi-tenant RAG platform. Each authenticated user creates AI assistants ("bots"), uploads a
knowledge base per bot, and chats with grounded, cited answers. Bots can be shared publicly (link,
iframe, website widget). Every user's data is isolated.

---

## Stack

- **Frontend:** React + Vite, TailwindCSS v4 (design tokens via `@theme`), React Router, Clerk,
  Axios, react-markdown, Vitest.
- **Backend:** FastAPI, MongoDB (PyMongo), Pinecone, OpenAI, sentence-transformers (CrossEncoder),
  Celery + Redis, SlowAPI, Clerk JWT verification, pytest.

---

## Data model (MongoDB collections)

- `users` — mirrored from Clerk on first request. Fields: `user_id`, `email`, `name`, `plan`,
  `bot_limit`, `organization`, `default_model`.
- `bots` — `bot_id`, `user_id`, `name`, `organization`, `model`, `is_active`; sharing fields:
  `is_public`, `public_key`, `share_name`, `welcome_message`, `accent_color`, `suggestions`,
  `allowed_domains`, `daily_message_limit`.
- `knowledge_files` — `file_id`, `bot_id`, `file_name`, `file_type`, `chunks_count`, `is_active`.
- `chat_sessions` — `session_id`, `bot_id`, `user_id`, `visitor_id`, `is_public`, `title`.
- `chat_messages` — `session_id`, `role`, `message`, `created_at`.
- `upload_jobs` — `job_id`, `bot_id`, `user_id`, `file_name`, `file_path`, `status`,
  `celery_task_id`, `error`.
- `token_usage` — per-call `prompt/completion/total_tokens`, `model`, `bot_id`.
- `public_usage` — per-bot per-day counter for shared-bot daily limits.
- `config_model_list` — DB-driven model dropdown (OpenAI enabled; Anthropic/Gemini shown-disabled).
- `support_tickets` — contact form submissions.

Vectors live in **Pinecone**, each tagged with `bot_id` + `file_id` metadata.

---

## Backend layout (`backend/`)

- `app.py` — FastAPI app, CORS (env `CORS_ORIGINS`, default `*`), router registration.
- `dependencies/auth.py` — verifies Clerk JWT, upserts the Mongo user, returns the user dict.
- `routes/` — `bots`, `knowledge`, `chat`, `jobs`, `upload`, `user`, `config`, `dashboard`,
  `analytics`, `support`, `public` (unauth share endpoints).
- `services/` — `rag_pipeline` (retrieve → rerank → prompt → stream), `reranker` (CrossEncoder),
  `vector_store` (Pinecone), `embeddings`, `bot_service`, `chat_services`, `job_service`,
  `usage_service`, `user_service`, `config_service`, `support_service`, `public_usage`,
  `document_loader`.
- `tasks/upload_tasks.py` — Celery task: load → chunk → embed → upsert → mark job done.
- `celery_worker.py` — Celery app (Redis broker).
- `tests/` — pytest (auth/ownership/limits, public gating). `requirements-dev.txt` for pytest/httpx.

Key rules:
- Every mutating route calls `verify_bot_ownership`. `GET /bots/{id}` is **owner-only** (share
  config must not leak).
- RAG retrieval filters Pinecone by `bot_id` **and** the set of enabled `file_id`s.
- Sources are gated by a rerank-score threshold (off-topic / greetings show none).
- Org (from Settings) is user-level and injected into the prompt for all the user's bots.

---

## Frontend layout (`frontend/src/`)

- `App.jsx` — routes. Public: `/embed/:key`, `/b/:key`. Authed shell (Sidebar + Topbar):
  Dashboard `/`, `bot/:botId`, `jobs`, `analytics`, `settings`, `support`, `notifications`.
  Full-screen authed: `chat/:botId`.
- `pages/` — Dashboard, BotDetails, ChatPage, Jobs, Analytics, Settings, Support, Notifications,
  EmbedChat (public).
- `components/` — Sidebar (off-canvas on mobile), Topbar, BotCard, Spinner, Tooltip (portal),
  ShareSection, BotAvatar, Logo.
- `services/api.js` — Axios instance, base from `VITE_API_URL`.
- `utils/date.js` — naive-UTC → local, dd/mm/yyyy.
- `public/widget.js` — standalone embeddable chat bubble (reads `data-key`, `data-accent`).

---

## Notable flows

- **Streaming chat** — SSE from `/chat/stream`; `X-Session-Id` header carries the session; assistant
  reply saved server-side in `finally`. `/chat/regenerate` re-runs the last question without
  duplicating the user message.
- **Uploads** — `/upload` (10MB cap) creates a job and dispatches Celery; Dashboard/Jobs poll while
  processing. Retry/cancel supported.
- **Sharing** — publish toggles `is_public` and mints a `public_key`. Public chat is anonymous,
  rate-limited, domain-allowlisted, and daily-capped (counted only on successful replies).
- **Cross-component sync** — `window` event `bots:changed` / `bots:creating` keeps Sidebar count +
  Dashboard in sync without reloads.

---

## Testing

- Backend: `cd backend && pip install -r requirements-dev.txt && pytest` — auth override +
  service mocks; no live DB/Pinecone/OpenAI needed for the mocked routes.
- Frontend: `cd frontend && npm test` — Vitest + Testing Library (date utils, BotCard).

---

## Status

Core product complete and working. Deploy-readiness done (env-driven API URL + CORS). Open ideas:
notifications backend, Stripe plans, support-ticket admin, more test coverage.
