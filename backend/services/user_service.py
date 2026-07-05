from database.mongodb import db
from datetime import datetime

users_collection = db['users']

DEFAULT_BOT_LIMIT = 3
DEFAULT_PLAN = "free"


def get_or_create_user(user_id, email=None):
    # Mirror the Clerk user into Mongo once; never overwrite existing fields.
    users_collection.update_one(
        {"user_id": user_id},
        {
            "$setOnInsert": {
                "user_id": user_id,
                "email": email,
                "plan": DEFAULT_PLAN,
                "bot_limit": DEFAULT_BOT_LIMIT,
                "organization": "",
                "default_model": "gpt-4o-mini",
                "created_at": datetime.utcnow(),
            }
        },
        upsert=True
    )

    return users_collection.find_one({"user_id": user_id}, {"_id": 0})


def get_user(user_id):
    return users_collection.find_one({"user_id": user_id}, {"_id": 0})


def update_user(user_id, updates):
    users_collection.update_one(
        {"user_id": user_id},
        {"$set": updates}
    )

    return get_user(user_id)
