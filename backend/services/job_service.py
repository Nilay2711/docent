from database.mongodb import db
from datetime import datetime

import uuid

job_collection = db['upload_jobs']

def create_upload_job(bot_id,user_id,file_name,file_path=None):
    job_id = str(uuid.uuid4())
    job = {
        "job_id" : job_id,
        "bot_id" : bot_id,
        "user_id" : user_id,
        "file_name" : file_name,
        "file_path" : file_path,
        "status" : "processing",
        "error" : None,
        "created_at" : datetime.utcnow(),
        "completed_at" : None
    }

    job_collection.insert_one(job)

    return job

def reset_upload_job(job_id):
    job_collection.update_one(
        {"job_id": job_id},
        {"$set": {"status": "processing", "error": None, "completed_at": None}}
    )
    return

def set_job_task(job_id, task_id):
    job_collection.update_one(
        {"job_id": job_id},
        {"$set": {"celery_task_id": task_id}}
    )
    return

def cancel_upload_job(job_id):
    job_collection.update_one(
        {"job_id": job_id},
        {"$set": {"status": "cancelled", "completed_at": datetime.utcnow()}}
    )
    return

def update_upload_job(job_id,status,error=None):
    job_collection.update_one({
        "job_id" : job_id
    },
    {
        "$set" : {
            "status" : status,
            "error" : error,
            "completed_at" : datetime.utcnow()
        }
    }
    )

    return 

def get_upload_job(job_id):

    return job_collection.find_one({
        "job_id": job_id
    })

def get_user_jobs(user_id, limit=100):

    return list(
        job_collection.find(
            {"user_id": user_id},
            {"_id": 0}
        ).sort("created_at", -1).limit(limit)
    )

def delete_bot_jobs(bot_id):

    job_collection.delete_many({"bot_id": bot_id})

    return True

def has_processing_job(bot_id):

    return job_collection.count_documents({
        "bot_id": bot_id,
        "status": "processing"
    }) > 0
