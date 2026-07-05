from database.mongodb import db
from datetime import datetime
import uuid

sessions_collections = db['chat_sessions']
message_collections = db['chat_messages']

def create_chat_sessions(bot_id,user_id,visitor_id=None,is_public=False):
    session_id = str(uuid.uuid4())

    session_data = {
        "session_id" : session_id,
        "bot_id" : bot_id,
        "user_id" : user_id,
        "visitor_id" : visitor_id,
        "is_public" : is_public,
        "title" : None,
        "created_at" : datetime.utcnow()
    }

    sessions_collections.insert_one(session_data)
    return session_data

def set_session_title(session_id, title):
    sessions_collections.update_one(
        {"session_id": session_id},
        {"$set": {"title": title}}
    )
    return


def save_message(session_id,role,message):
    message_data = {
        "session_id" : session_id,
        "role" : role,
        "message" : message,
        "created_at" : datetime.utcnow()
    }

    message_collections.insert_one(message_data)

    return message_data

def get_chat_message(session_id,limit=10):

    messages = list(message_collections.find({
        "session_id" : session_id,
    }).sort("created_at",-1).limit(limit))

    messages.reverse()
    return messages


def get_session(session_id):

    return sessions_collections.find_one(
        {"session_id": session_id},
        {"_id": 0}
    )


def get_bot_sessions(bot_id, user_id):

    return list(
        sessions_collections.find(
            {"bot_id": bot_id, "user_id": user_id},
            {"_id": 0}
        ).sort("created_at", -1)
    )


def get_session_messages(session_id, limit=200):

    return list(
        message_collections.find(
            {"session_id": session_id},
            {"_id": 0}
        ).sort("created_at", 1).limit(limit)
    )


def count_user_sessions(user_id):
    return sessions_collections.count_documents({"user_id": user_id})

def get_user_sessions(user_id, limit=5):
    return list(
        sessions_collections.find(
            {"user_id": user_id},
            {"_id": 0}
        ).sort("created_at", -1).limit(limit)
    )

def delete_messages_after(session_id, created_at):
    # Remove messages saved after a given point (used to drop the old reply on regenerate).
    message_collections.delete_many({
        "session_id": session_id,
        "created_at": {"$gt": created_at}
    })
    return True


def delete_session(session_id):

    message_collections.delete_many({"session_id": session_id})
    sessions_collections.delete_one({"session_id": session_id})

    return True


def delete_bot_conversations(bot_id):

    session_ids = [
        s["session_id"]
        for s in sessions_collections.find(
            {"bot_id": bot_id}, {"session_id": 1}
        )
    ]

    if session_ids:
        message_collections.delete_many({"session_id": {"$in": session_ids}})

    sessions_collections.delete_many({"bot_id": bot_id})

    return True

