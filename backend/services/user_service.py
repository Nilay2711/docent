from database.mongodb import db
from datetime import datetime

from services.plan_service import plan_config

users_collection = db['users']

DEFAULT_BOT_LIMIT = 1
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
                "ls_customer_id": None,
                "ls_subscription_id": None,
                "portal_url": None,
                "subscription_status": None,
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


def set_billing(user_id, customer_id=None, subscription_id=None, portal_url=None):
    updates = {}
    if customer_id is not None:
        updates["ls_customer_id"] = customer_id
    if subscription_id is not None:
        updates["ls_subscription_id"] = subscription_id
    if portal_url is not None:
        updates["portal_url"] = portal_url
    if updates:
        users_collection.update_one({"user_id": user_id}, {"$set": updates})
    return


def set_plan(user_id, plan, status=None):
    # Plan drives bot_limit; keep them in sync from the plan definition.
    cfg = plan_config(plan)
    users_collection.update_one(
        {"user_id": user_id},
        {"$set": {
            "plan": plan,
            "bot_limit": cfg["bot_limit"],
            "subscription_status": status,
        }}
    )
    return get_user(user_id)
