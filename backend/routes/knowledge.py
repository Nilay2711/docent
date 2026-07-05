from fastapi import APIRouter,HTTPException,Depends
from pydantic import BaseModel
from dependencies.auth import get_current_user

from services.bot_service import (
    get_knowledge_file,delete_knowledge_files,get_bot_knowledge_files,verify_bot_ownership,update_knowledge_file_status
)


class FileStatusUpdate(BaseModel):
    is_active: bool

from services.vector_store import (
    delete_vector_by_file_id
)

router = APIRouter()

@router.delete('/knowledge/{file_id}')
def delete_knowledge(file_id:str,current_user = Depends(get_current_user)):
    try:
        knowledge_file = get_knowledge_file(file_id)

        if not knowledge_file:
            raise HTTPException(
                status_code=400,
                detail="Knowledge File not Found"
            )
        
        user_id = current_user['user_id']

        bot = verify_bot_ownership(
            knowledge_file["bot_id"],
            user_id
        )

        if not bot:

            raise HTTPException(
                status_code=403,
                detail="Unauthorized"
            )
        
        delete_vector_by_file_id(file_id)
        delete_knowledge_files(file_id)

        return {

            "success" : True,
            "message" : "Knowledge File Deleted Successfully"
        }
    except HTTPException as e:
        raise e
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
    

@router.get("/knowledge/{bot_id}")
def get_knowledge(bot_id:str,current_user = Depends(get_current_user)):
    try:
        user_id = current_user['user_id']

        bot = verify_bot_ownership(
            bot_id,
            user_id
        )

        if not bot:

            raise HTTPException(
                status_code=403,
                detail="Unauthorized"
            )
        files = get_bot_knowledge_files(bot_id)
        formatted_files = []

        for file in files:
            formatted_files.append({
                "file_id" : file["file_id"],
                "file_name": file["file_name"],
                "file_type": file["file_type"],
                "chunks_count": file["chunks_count"],
                "status": file["status"],
                "is_active": file.get("is_active", True),
                "created_at": file["created_at"]
            })

        return {
            "success": True,
            "bot_id": bot_id,
            "files": formatted_files
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@router.patch("/knowledge/{file_id}")
def toggle_knowledge(file_id:str,payload:FileStatusUpdate,current_user = Depends(get_current_user)):
    try:
        knowledge_file = get_knowledge_file(file_id)

        if not knowledge_file:
            raise HTTPException(
                status_code=404,
                detail="Knowledge File not Found"
            )

        bot = verify_bot_ownership(
            knowledge_file["bot_id"],
            current_user["user_id"]
        )

        if not bot:
            raise HTTPException(
                status_code=403,
                detail="Unauthorized"
            )

        updated = update_knowledge_file_status(file_id, payload.is_active)

        return {
            "success": True,
            "file": {
                "file_id": updated["file_id"],
                "is_active": updated.get("is_active", True)
            }
        }

    except HTTPException as e:
        raise e

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
