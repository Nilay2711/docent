from fastapi import APIRouter, Depends

from dependencies.auth import get_current_user
from services.bot_service import get_all_bots
from services.usage_service import (
    get_usage_summary,
    get_daily_usage,
    get_usage_by_bot,
)

router = APIRouter()


@router.get("/analytics")
def analytics(tz: str = "UTC", current_user=Depends(get_current_user)):
    user_id = current_user["user_id"]

    bots = get_all_bots(user_id)
    name_map = {b["bot_id"]: b.get("name", "") for b in bots}

    summary = get_usage_summary(user_id)
    daily = get_daily_usage(user_id, tz=tz)

    by_bot_raw = get_usage_by_bot(user_id)[:6]
    max_tokens = max([b["tokens"] for b in by_bot_raw], default=0)

    by_bot = [
        {
            "bot_name": name_map.get(b["bot_id"], b["bot_id"] or "Unknown"),
            "tokens": b["tokens"],
            "pct": round(b["tokens"] / max_tokens * 100) if max_tokens else 0,
        }
        for b in by_bot_raw
    ]

    return {
        "success": True,
        "summary": summary,
        "daily": daily,
        "by_bot": by_bot,
    }
