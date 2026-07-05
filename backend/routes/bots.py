from fastapi import APIRouter,HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from dependencies.auth import get_current_user

from services.bot_service import (get_all_bots,get_single_bot,create_bots,verify_bot_ownership,update_bot,delete_bot,get_last_upload,count_bot_documents,get_active_file_ids,generate_public_key)
from services.vector_store import delete_vectors_by_bot_id
from services.chat_services import delete_bot_conversations
from services.job_service import delete_bot_jobs, has_processing_job
from services.config_service import get_allowed_model_ids

router = APIRouter()

MAX_BOTS_PER_USER = 3


class BotCreate(BaseModel):
    name: Optional[str] = None
    organization: Optional[str] = None
    model: Optional[str] = None


class BotUpdate(BaseModel):
    name: Optional[str] = None
    organization: Optional[str] = None
    is_active: Optional[bool] = None
    model: Optional[str] = None
    # Sharing / embed
    is_public: Optional[bool] = None
    share_name: Optional[str] = None
    welcome_message: Optional[str] = None
    accent_color: Optional[str] = None
    suggestions: Optional[list] = None
    allowed_domains: Optional[list] = None
    daily_message_limit: Optional[int] = None


def format_bot(bot):
    return {
        "bot_id": bot["bot_id"],
        "name": bot["name"],
        "organization": bot.get("organization", ""),
        "model": bot.get("model", "gpt-4o-mini"),
        "is_active": bot.get("is_active", True),
        # Sharing / embed
        "is_public": bot.get("is_public", False),
        "public_key": bot.get("public_key"),
        "share_name": bot.get("share_name", ""),
        "welcome_message": bot.get("welcome_message", "Hi! Ask me anything."),
        "accent_color": bot.get("accent_color", "#4f46e5"),
        "suggestions": bot.get("suggestions", []),
        "allowed_domains": bot.get("allowed_domains", []),
        "daily_message_limit": bot.get("daily_message_limit", 200),
        "created_at": bot["created_at"],
        "updated_at": bot["updated_at"]
    }


@router.get("/bots")
def get_bots(current_user=Depends(get_current_user)):
    try:
        user_id = current_user["user_id"]
        bots = get_all_bots(user_id)

        formatted_bots = []

        for bot in bots:
            data = format_bot(bot)
            docs = count_bot_documents([bot["bot_id"]])
            active_docs = len(get_active_file_ids(bot["bot_id"]))
            data["documents"] = docs
            # Ready only when no job is processing AND it has at least one ENABLED document.
            data["ready"] = (not has_processing_job(bot["bot_id"])) and active_docs > 0
            data["last_uploaded"] = get_last_upload(bot["bot_id"])
            formatted_bots.append(data)

        return {
            "success" : True,
            "bots" : formatted_bots,
            "bot_limit" : current_user.get("bot_limit", MAX_BOTS_PER_USER)
        }
    except Exception as e :
        raise HTTPException(
            status_code=500,
            detail= str(e)
        )

@router.get("/bots/{bot_id}")
def get_bot(bot_id:str,current_user=Depends(get_current_user)):
    try:
        # Owner-only. Share config (public_key, allowed_domains, ...) must not leak.
        bot = verify_bot_ownership(bot_id, current_user["user_id"])

        if not bot:
            raise HTTPException(
                status_code=404,
                detail= "Bot not found"
            )
        return {
            "success" : True,
            "bot" : format_bot(bot)
        }
    except HTTPException as e:
        raise e

    except Exception as e:
        raise HTTPException(
            status_code= 500,
            detail= str(e)
        )

@router.patch("/bots/{bot_id}")
def edit_bot(bot_id:str,payload:BotUpdate,current_user=Depends(get_current_user)):
    try:
        user_id = current_user["user_id"]

        bot = verify_bot_ownership(bot_id, user_id)

        if not bot:
            raise HTTPException(
                status_code=403,
                detail="Unauthorized"
            )

        updates = {}

        if payload.name is not None:
            name = payload.name.strip()
            if not name:
                raise HTTPException(
                    status_code=400,
                    detail="Name cannot be empty"
                )
            updates["name"] = name

        if payload.organization is not None:
            updates["organization"] = payload.organization.strip()

        if payload.is_active is not None:
            updates["is_active"] = payload.is_active

        if payload.model is not None:
            if payload.model not in get_allowed_model_ids():
                raise HTTPException(
                    status_code=400,
                    detail="Selected model is not available"
                )
            updates["model"] = payload.model

        # Sharing / embed config
        if payload.is_public is not None:
            updates["is_public"] = payload.is_public
            # Generate a key on first publish if missing.
            if payload.is_public and not bot.get("public_key"):
                updates["public_key"] = generate_public_key(bot_id, user_id)

        if payload.share_name is not None:
            updates["share_name"] = payload.share_name.strip()

        if payload.welcome_message is not None:
            updates["welcome_message"] = payload.welcome_message.strip()

        if payload.accent_color is not None:
            updates["accent_color"] = payload.accent_color.strip()

        if payload.suggestions is not None:
            updates["suggestions"] = [
                str(s).strip() for s in payload.suggestions if str(s).strip()
            ][:4]

        if payload.allowed_domains is not None:
            updates["allowed_domains"] = [
                str(d).strip().lower() for d in payload.allowed_domains if str(d).strip()
            ]

        if payload.daily_message_limit is not None:
            updates["daily_message_limit"] = max(0, int(payload.daily_message_limit))

        if not updates:
            raise HTTPException(
                status_code=400,
                detail="Nothing to update"
            )

        updated = update_bot(bot_id, user_id, updates)

        return {
            "success": True,
            "bot": format_bot(updated)
        }

    except HTTPException as e:
        raise e

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@router.post("/bots/{bot_id}/regenerate-key")
def regenerate_key(bot_id:str,current_user=Depends(get_current_user)):
    try:
        user_id = current_user["user_id"]

        bot = verify_bot_ownership(bot_id, user_id)

        if not bot:
            raise HTTPException(status_code=403, detail="Unauthorized")

        key = generate_public_key(bot_id, user_id)

        return {"success": True, "public_key": key}

    except HTTPException as e:
        raise e

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/bots/{bot_id}")
def remove_bot(bot_id:str,current_user=Depends(get_current_user)):
    try:
        user_id = current_user["user_id"]

        bot = verify_bot_ownership(bot_id, user_id)

        if not bot:
            raise HTTPException(
                status_code=403,
                detail="Unauthorized"
            )

        # Cascade: vectors, conversations, jobs, then bot + knowledge metadata
        delete_vectors_by_bot_id(bot_id)
        delete_bot_conversations(bot_id)
        delete_bot_jobs(bot_id)
        delete_bot(bot_id, user_id)

        return {
            "success": True,
            "message": "Bot deleted"
        }

    except HTTPException as e:
        raise e

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@router.post("/bots")
def create_bot(payload:Optional[BotCreate]=None,current_user=Depends(get_current_user)):
    try:

        user_id = current_user["user_id"]

        limit = current_user.get("bot_limit", MAX_BOTS_PER_USER)

        if len(get_all_bots(user_id)) >= limit:
            raise HTTPException(
                status_code=403,
                detail=f"Bot limit reached. You can create up to {limit} bots."
            )

        model = (payload.model if payload else None) or current_user.get("default_model")

        bot = create_bots(
            user_id=user_id,
            name=payload.name if payload else None,
            organization=payload.organization if payload else None,
            model=model
        )

        return {
            "success": True,
            "bot": format_bot(bot)
        }

    except HTTPException as e:
        raise e

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
