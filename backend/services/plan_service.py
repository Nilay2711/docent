# Single source of truth for subscription tiers.
PLANS = {
    "free": {
        "bot_limit": 1,
        "max_daily_messages": 100,
        "branding": True,
    },
    "pro": {
        "bot_limit": 10,
        "max_daily_messages": 2000,
        "branding": False,
    },
}


def plan_config(plan_name):
    return PLANS.get(plan_name or "free", PLANS["free"])


def plan_of(user):
    return plan_config((user or {}).get("plan", "free"))
