from database.mongodb import db
from datetime import datetime
import uuid
import secrets

bots_collection = db['bots']
knowldege_collection = db['knowledge_files']

DEFAULT_DAILY_MESSAGE_LIMIT = 200

def create_bots( user_id, name=None, organization=None, model=None ):
    bot_id = str(uuid.uuid4())

    bot_data = {
        "bot_id": bot_id,
        "user_id": user_id,
        "name": name or f"Bot-{bot_id[:8]}",
        "organization": organization or "",
        "model": model or "gpt-4o-mini",
        "is_active": True,
        # Sharing / embed
        "is_public": False,
        "public_key": None,
        "share_name": "",
        "welcome_message": "Hi! Ask me anything.",
        "accent_color": "#4f46e5",
        "suggestions": [],
        "allowed_domains": [],
        "daily_message_limit": DEFAULT_DAILY_MESSAGE_LIMIT,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }

    bots_collection.insert_one(bot_data)
    return bot_data

def generate_public_key(bot_id, user_id):
    key = secrets.token_urlsafe(24)
    bots_collection.update_one(
        {"bot_id": bot_id, "user_id": user_id},
        {"$set": {"public_key": key, "updated_at": datetime.utcnow()}}
    )
    return key

def get_bot_by_public_key(public_key):
    if not public_key:
        return None
    return bots_collection.find_one({"public_key": public_key})

def create_knowledge_files(bot_id,file_name,file_type,chunks_count,file_id=None):
    file_id = file_id or str(uuid.uuid4())
    file_data = {
        "file_id" : file_id,
        "bot_id" : bot_id,
        "file_name" : file_name,
        "file_type" : file_type,
        "chunks_count" : chunks_count,
        "status" : "active",
        "is_active" : True,
        "created_at" : datetime.utcnow()
    }

    knowldege_collection.insert_one(file_data)

    return file_data

def update_knowledge_file_status(file_id, is_active):
    knowldege_collection.update_one(
        {"file_id": file_id},
        {"$set": {"is_active": is_active}}
    )

    return knowldege_collection.find_one({"file_id": file_id})

def count_bot_documents(bot_ids):
    if not bot_ids:
        return 0
    return knowldege_collection.count_documents({"bot_id": {"$in": bot_ids}})

def count_active_bot_documents(bot_ids):
    if not bot_ids:
        return 0
    return knowldege_collection.count_documents({
        "bot_id": {"$in": bot_ids},
        "is_active": {"$ne": False}
    })

def get_active_file_ids(bot_id):
    files = knowldege_collection.find({"bot_id": bot_id})

    return [
        f["file_id"]
        for f in files
        if f.get("is_active", True)
    ]

def delete_knowledge_files(file_id):
    result = knowldege_collection.delete_one({
        "file_id" : file_id
    })

    return result.deleted_count

def get_knowledge_file(file_id):
    return knowldege_collection.find_one({
        "file_id":file_id
    })

def get_bot(bot_id):
    return bots_collection.find_one({
        "bot_id": bot_id
    })

def get_bot_knowledge_files(bot_id):
    files = knowldege_collection.find({
        "bot_id":bot_id
    })

    return list(files)

def get_last_upload(bot_id):
    file = knowldege_collection.find_one(
        {"bot_id": bot_id},
        sort=[("created_at", -1)]
    )

    return file["created_at"] if file else None

def get_all_bots(user_id):

    bots = bots_collection.find({
        "user_id": user_id
    })

    return list(bots)

def get_single_bot(bot_id):
    return bots_collection.find_one({
            "bot_id": bot_id
        })

def verify_bot_ownership(bot_id,user_id):
    bot = bots_collection.find_one({
        "bot_id" : bot_id,
        "user_id" : user_id
    })

    return bot

def update_bot(bot_id,user_id,updates):
    updates["updated_at"] = datetime.utcnow()

    bots_collection.update_one(
        {"bot_id": bot_id, "user_id": user_id},
        {"$set": updates}
    )

    return bots_collection.find_one({"bot_id": bot_id})

def delete_bot(bot_id,user_id):
    knowldege_collection.delete_many({"bot_id": bot_id})
    result = bots_collection.delete_one({"bot_id": bot_id, "user_id": user_id})

    return result.deleted_count