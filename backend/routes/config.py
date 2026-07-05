from fastapi import APIRouter, Depends

from dependencies.auth import get_current_user
from services.config_service import get_model_groups

router = APIRouter()


@router.get("/models")
def list_models(current_user=Depends(get_current_user)):
    return {
        "success": True,
        "groups": get_model_groups()
    }
