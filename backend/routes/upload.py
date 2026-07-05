from fastapi import APIRouter, UploadFile, File, HTTPException,Depends
import os
import uuid
import tempfile
from services.document_loader import load_document
from services.vector_store import create_vector
from services.bot_service import (create_bots,create_knowledge_files,get_bot,verify_bot_ownership)
from services.job_service import (create_upload_job,set_job_task)
from typing import Optional
from dependencies.auth import get_current_user
from tasks.upload_tasks import process_upload_task
from middlewares.rate_limit import limiter
from fastapi import Request

router = APIRouter()

UPLOAD_DIR = "uploads"

os.makedirs(UPLOAD_DIR, exist_ok=True)

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("/upload")
@limiter.limit("5/minute")
# async def upload_file(file: UploadFile = File(...)):
async def upload_file(request: Request,file: UploadFile = File(...),bot_id: Optional[str] = None,current_user=Depends(get_current_user)):
    try:

        temp_file_path = None
        if not file.filename:
            raise HTTPException(
                status_code=400,
                detail="No file uploaded"
            )

        file_extension = os.path.splitext(
            file.filename
        )[1].lower()

        allowed_extensions = [
            ".pdf",
            ".txt",
            ".docx"
        ]

        if file_extension not in allowed_extensions:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: {file_extension}"
            )
        user_id = current_user['user_id']
        if bot_id:
            existing_bot = verify_bot_ownership(bot_id,user_id)

            if not existing_bot:
                raise HTTPException(
                    status_code=404,
                    detail="Bot not found"
                )
        else:
            bot = create_bots( user_id=user_id )
            bot_id = bot['bot_id']

        content = await file.read()

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail=f"File too large. Maximum size is {MAX_FILE_SIZE // (1024 * 1024)}MB."
            )

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=file_extension
        ) as temp_file:
            temp_file.write(content)
            temp_file_path = temp_file.name

        # chunks = load_document(temp_file_path)

        # if not chunks:
        #     raise HTTPException(
        #         status_code=400,
        #         detail="Could not extract data"
        #     )
        
        # knowledge_file = create_knowledge_files(bot_id=bot_id,file_name=file.filename,file_type=file_extension,chunks_count=len(chunks))

        # create_vector(
        #     chunks=chunks,
        #     bot_id=bot_id,
        #     file_id=knowledge_file["file_id"],
        #     file_name=file.filename
        # )

        job =  create_upload_job(
            bot_id=bot_id,
            user_id=user_id,
            file_name=file.filename,
            file_path=temp_file_path
        )

        result = process_upload_task.delay(
            temp_file_path,
            file.filename,
            bot_id,
            job["job_id"]
        )

        set_job_task(job["job_id"], result.id)


        return {
            "success": True,
            "message": "File upload started",
            "job_id" : job["job_id"]
        }

    except HTTPException as e:
        raise e

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
  