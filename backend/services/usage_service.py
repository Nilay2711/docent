from database.mongodb import db
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

usage_collection = db["token_usage"]

def log_token_usage(user_id,bot_id,model,prompt_tokens,completion_tokens,total_tokens):
    usage_collection.insert_one({

        "user_id" : user_id,
        "bot_id" : bot_id,
        "model" : model,
        "prompt_tokens" : prompt_tokens,
        "completion_tokens" : completion_tokens,
        "total_tokens" : total_tokens,
        "created_at" : datetime.utcnow()
    }
    )

def get_user_token_total(user_id):
    result = list(usage_collection.aggregate([
        {"$match": {"user_id": user_id}},
        {"$group": {"_id": None, "total": {"$sum": "$total_tokens"}}}
    ]))

    return result[0]["total"] if result else 0

def get_usage_summary(user_id):
    result = list(usage_collection.aggregate([
        {"$match": {"user_id": user_id}},
        {"$group": {
            "_id": None,
            "total_tokens": {"$sum": "$total_tokens"},
            "prompt_tokens": {"$sum": "$prompt_tokens"},
            "completion_tokens": {"$sum": "$completion_tokens"},
            "queries": {"$sum": 1},
        }}
    ]))

    if not result:
        return {"total_tokens": 0, "prompt_tokens": 0, "completion_tokens": 0, "queries": 0}

    r = result[0]
    r.pop("_id", None)
    return r

def get_daily_usage(user_id, days=14, tz="UTC"):
    # Validate timezone; fall back to UTC.
    try:
        zone = ZoneInfo(tz)
    except Exception:
        tz = "UTC"
        zone = ZoneInfo("UTC")

    result = list(usage_collection.aggregate([
        {"$match": {"user_id": user_id}},
        {"$group": {
            "_id": {"$dateToString": {
                "format": "%Y-%m-%d",
                "date": "$created_at",
                "timezone": tz,
            }},
            "tokens": {"$sum": "$total_tokens"},
        }},
    ]))

    usage_map = {r["_id"]: r["tokens"] for r in result}

    # Continuous last-N-day window in the user's timezone, filling gaps with 0.
    today = datetime.now(zone).date()
    series = []
    for i in range(days - 1, -1, -1):
        d = (today - timedelta(days=i)).isoformat()
        series.append({"date": d, "tokens": usage_map.get(d, 0)})

    return series

def get_usage_by_bot(user_id):
    result = list(usage_collection.aggregate([
        {"$match": {"user_id": user_id}},
        {"$group": {"_id": "$bot_id", "tokens": {"$sum": "$total_tokens"}}},
        {"$sort": {"tokens": -1}},
    ]))

    return [{"bot_id": r["_id"], "tokens": r["tokens"]} for r in result]