from fastapi import APIRouter, Depends

from dependencies.auth import get_current_user
from services.bot_service import get_all_bots, count_bot_documents, count_active_bot_documents
from services.chat_services import count_user_sessions, get_user_sessions
from services.usage_service import get_user_token_total
from services.job_service import get_user_jobs

router = APIRouter()


@router.get("/dashboard")
def dashboard(current_user=Depends(get_current_user)):
    user_id = current_user["user_id"]

    bots = get_all_bots(user_id)
    bot_ids = [b["bot_id"] for b in bots]
    bot_name_map = {b["bot_id"]: b.get("name", "") for b in bots}

    stats = {
        "bots_total": len(bots),
        "bots_active": sum(1 for b in bots if b.get("is_active", True)),
        "documents": count_bot_documents(bot_ids),
        "documents_active": count_active_bot_documents(bot_ids),
        "conversations": count_user_sessions(user_id),
        "tokens": get_user_token_total(user_id),
    }

    recent_jobs = [
        {
            "job_id": j["job_id"],
            "file_name": j.get("file_name", ""),
            "bot_id": j.get("bot_id"),
            "bot_name": bot_name_map.get(j.get("bot_id"), ""),
            "status": j.get("status", ""),
            "created_at": j.get("created_at"),
        }
        for j in get_user_jobs(user_id)[:5]
    ]

    recent_conversations = [
        {
            "session_id": s["session_id"],
            "bot_id": s.get("bot_id"),
            "bot_name": bot_name_map.get(s.get("bot_id"), ""),
            "title": s.get("title"),
            "created_at": s.get("created_at"),
        }
        for s in get_user_sessions(user_id, 5)
    ]

    return {
        "success": True,
        "stats": stats,
        "quota": {
            "bots_used": stats["bots_total"],
            "bot_limit": current_user.get("bot_limit", 3),
            "tokens": stats["tokens"],
        },
        "recent_jobs": recent_jobs,
        "recent_conversations": recent_conversations,
    }
