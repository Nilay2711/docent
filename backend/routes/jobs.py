from fastapi import Depends,APIRouter,HTTPException
import os

from dependencies.auth import get_current_user

from services.job_service import (get_upload_job,get_user_jobs,reset_upload_job,set_job_task,cancel_upload_job)
from services.bot_service import get_bot,verify_bot_ownership
from tasks.upload_tasks import process_upload_task
from celery_worker import celery

router = APIRouter()


@router.post("/jobs/{job_id}/cancel")
def cancel_job(job_id:str,current_user=Depends(get_current_user)):
    user_id = current_user["user_id"]

    job = get_upload_job(job_id)

    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    if not verify_bot_ownership(job["bot_id"], user_id):
        raise HTTPException(status_code=403, detail="Unauthorized")

    if job.get("status") != "processing":
        raise HTTPException(status_code=400, detail="Only running jobs can be cancelled")

    task_id = job.get("celery_task_id")

    if task_id:
        try:
            celery.control.revoke(task_id, terminate=True)
        except Exception as e:
            print("Revoke failed:", e)

    cancel_upload_job(job_id)

    return {"success": True, "message": "Job cancelled"}


@router.post("/jobs/{job_id}/retry")
def retry_job(job_id:str,current_user=Depends(get_current_user)):
    user_id = current_user["user_id"]

    job = get_upload_job(job_id)

    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    if not verify_bot_ownership(job["bot_id"], user_id):
        raise HTTPException(status_code=403, detail="Unauthorized")

    if job.get("status") != "failed":
        raise HTTPException(status_code=400, detail="Only failed jobs can be retried")

    file_path = job.get("file_path")

    if not file_path or not os.path.exists(file_path):
        raise HTTPException(
            status_code=400,
            detail="Source file is no longer available. Please re-upload."
        )

    reset_upload_job(job_id)

    result = process_upload_task.delay(
        file_path,
        job["file_name"],
        job["bot_id"],
        job_id
    )

    set_job_task(job_id, result.id)

    return {"success": True, "message": "Retry started"}


@router.get("/jobs")
def list_jobs(current_user=Depends(get_current_user)):
    user_id = current_user["user_id"]

    jobs = get_user_jobs(user_id)

    result = []

    for j in jobs:
        bot = get_bot(j["bot_id"]) or {}
        result.append({
            "job_id": j["job_id"],
            "bot_id": j["bot_id"],
            "bot_name": bot.get("name", ""),
            "file_name": j.get("file_name", ""),
            "status": j.get("status", ""),
            "error": j.get("error"),
            "created_at": j.get("created_at"),
            "completed_at": j.get("completed_at"),
        })

    return {"success": True, "jobs": result}

@router.get("/jobs/{job_id}")
def get_job(job_id:str,current_user = Depends(get_current_user)):
    job = get_upload_job(job_id)

    if not job:
        raise HTTPException(
            status_code=404,
            detail="Job not found"
        )
    
    return {
        "job_id" : job["job_id"],
        "status" : job["status"],
        "error" : job["error"],
        "created_at" : job["created_at"],
        "completed_at" : job["completed_at"]
    }