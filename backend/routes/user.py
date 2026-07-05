from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional

from dependencies.auth import get_current_user
from services.user_service import get_user, update_user
from services.config_service import get_allowed_model_ids

router = APIRouter()


class UserSync(BaseModel):
    email: Optional[str] = None
    name: Optional[str] = None
    organization: Optional[str] = None
    default_model: Optional[str] = None


@router.get("/me")
def me(current_user=Depends(get_current_user)):
    return {
        "success": True,
        "user": get_user(current_user["user_id"])
    }


@router.patch("/me")
def sync_me(payload: UserSync, current_user=Depends(get_current_user)):
    updates = {}

    if payload.email is not None:
        updates["email"] = payload.email

    if payload.name is not None:
        updates["name"] = payload.name

    if payload.organization is not None:
        updates["organization"] = payload.organization.strip()

    if payload.default_model is not None:
        if payload.default_model not in get_allowed_model_ids():
            raise HTTPException(status_code=400, detail="Model not available")
        updates["default_model"] = payload.default_model

    if updates:
        update_user(current_user["user_id"], updates)

    return {
        "success": True,
        "user": get_user(current_user["user_id"])
    }
