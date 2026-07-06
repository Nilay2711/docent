from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel
from typing import Optional
from urllib.parse import urlparse
import json

from services.bot_service import get_bot_by_public_key
from services.user_service import get_user
from services.plan_service import plan_of
from services.rag_pipeline import stream_chatbot_response
from services.chat_services import (
    create_chat_sessions,
    save_message,
    get_chat_message,
    get_session,
    get_session_messages,
    set_session_title,
)
from services import public_usage
from middlewares.rate_limit import limiter

router = APIRouter()


class PublicChatRequest(BaseModel):
    public_key: str
    query: str
    session_id: Optional[str] = None
    visitor_id: Optional[str] = None
    parent_url: Optional[str] = None  # embedding page (document.referrer), for domain allowlist


def _host(url):
    try:
        return (urlparse(url).hostname or "").lower()
    except Exception:
        return ""


def _public_bot_or_error(public_key):
    bot = get_bot_by_public_key(public_key)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")
    if not bot.get("is_public"):
        raise HTTPException(status_code=403, detail="This bot is not shared publicly")
    if not bot.get("is_active", True):
        raise HTTPException(status_code=403, detail="This bot is currently unavailable")
    return bot


def domain_allowed(bot, parent_url):
    allowed = bot.get("allowed_domains") or []
    if not allowed:
        return True
    if not parent_url:
        # Direct link / no embedding context — the allowlist only restricts embedding.
        return True
    return _host(parent_url) in [str(d).lower() for d in allowed]


# ---------- Public bot config (safe fields only) ----------

@router.get("/public/bot/{public_key}")
def public_bot(public_key: str):
    bot = _public_bot_or_error(public_key)
    owner = get_user(bot["user_id"]) or {}
    return {
        "success": True,
        "bot": {
            "name": bot.get("share_name") or bot.get("name") or "Assistant",
            "welcome_message": bot.get("welcome_message", "Hi! Ask me anything."),
            "accent_color": bot.get("accent_color", "#4f46e5"),
            "suggestions": bot.get("suggestions", []),
            "branding": plan_of(owner)["branding"],
        },
    }


# ---------- Restore anonymous history ----------

@router.get("/public/session/{public_key}/{session_id}/messages")
def public_session_messages(public_key: str, session_id: str):
    bot = _public_bot_or_error(public_key)

    session = get_session(session_id)
    if not session or session.get("bot_id") != bot["bot_id"] or not session.get("is_public"):
        raise HTTPException(status_code=404, detail="Session not found")

    messages = get_session_messages(session_id)
    return {
        "success": True,
        "messages": [
            {"role": m["role"], "content": m["message"], "created_at": m["created_at"]}
            for m in messages
        ],
    }


# ---------- Public streaming chat ----------

@router.post("/public/chat/stream")
@limiter.limit("20/minute")
def public_chat_stream(request: Request, chat_request: PublicChatRequest):
    if not chat_request.query.strip():
        raise HTTPException(status_code=400, detail="query is required")

    bot = _public_bot_or_error(chat_request.public_key)

    if not domain_allowed(bot, chat_request.parent_url):
        return JSONResponse(
            {"detail": "This site is not allowed to use this assistant"},
            status_code=403,
        )

    bot_id = bot["bot_id"]
    owner_id = bot["user_id"]

    # Effective daily cap = the owner's plan max, further tightened by their own setting.
    plan_max = plan_of(get_user(owner_id) or {})["max_daily_messages"]
    owner_set = bot.get("daily_message_limit", 0) or 0
    effective_limit = plan_max if owner_set <= 0 else min(owner_set, plan_max)

    if effective_limit and public_usage.get_today_count(bot_id) >= effective_limit:
        return JSONResponse(
            {"detail": "This assistant has reached its daily message limit. Please try again tomorrow."},
            status_code=429,
        )

    # Anonymous session, owned by the bot owner (so usage/analytics stay with them).
    session_id = None
    if chat_request.session_id:
        session = get_session(chat_request.session_id)
        if session and session.get("bot_id") == bot_id and session.get("is_public"):
            session_id = chat_request.session_id

    if not session_id:
        session_id = create_chat_sessions(
            bot_id, owner_id, chat_request.visitor_id, True
        )["session_id"]

    previous_messages = get_chat_message(session_id)

    conversation_history = ""
    for msg in previous_messages:
        conversation_history += f"{msg['role']}: {msg['message']}\n"

    if not previous_messages:
        title = chat_request.query.strip()[:60]
        if title:
            set_session_title(session_id, title)

    save_message(session_id, "user", chat_request.query)

    def wrapped_generator():
        full_response = ""
        try:
            for event in stream_chatbot_response(
                bot_id, chat_request.query, conversation_history, owner_id
            ):
                if event["type"] == "token":
                    full_response += event["content"]
                yield f"data: {json.dumps(event)}\n\n"
        finally:
            if full_response.strip():
                save_message(session_id, "assistant", full_response)
                # Count only successful replies against the daily limit.
                public_usage.increment(bot_id)

    return StreamingResponse(
        wrapped_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Session-Id": session_id,
        },
    )
