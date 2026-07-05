from database.mongodb import db
from datetime import datetime

usage_collection = db["public_usage"]


def _today():
    return datetime.utcnow().strftime("%Y-%m-%d")


def get_today_count(bot_id):
    doc = usage_collection.find_one({"bot_id": bot_id, "date": _today()})
    return doc["count"] if doc else 0


def increment(bot_id):
    usage_collection.update_one(
        {"bot_id": bot_id, "date": _today()},
        {"$inc": {"count": 1}},
        upsert=True,
    )
