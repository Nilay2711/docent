from database.mongodb import db

config_collection = db['config_model_list']

CONFIG_KEY = "model_list"

# Seeded into Mongo on first read. Edit in the DB afterwards to change everywhere.
DEFAULT_MODEL_GROUPS = [
    {
        "provider": "OpenAI",
        "disabled": False,
        "models": [
            {"id": "gpt-5", "label": "GPT-5"},
            {"id": "gpt-5-mini", "label": "GPT-5 mini"},
            {"id": "gpt-5-nano", "label": "GPT-5 nano"},
            {"id": "gpt-4.1", "label": "GPT-4.1"},
            {"id": "gpt-4o", "label": "GPT-4o"},
            {"id": "gpt-4o-mini", "label": "GPT-4o mini"},
        ],
    },
    {
        "provider": "Anthropic (coming soon)",
        "disabled": True,
        "models": [
            {"id": "claude-opus-4.1", "label": "Claude Opus 4.1"},
            {"id": "claude-sonnet-4", "label": "Claude Sonnet 4"},
            {"id": "claude-3.7-sonnet", "label": "Claude 3.7 Sonnet"},
            {"id": "claude-3.5-haiku", "label": "Claude 3.5 Haiku"},
            {"id": "claude-3-opus", "label": "Claude 3 Opus"},
        ],
    },
    {
        "provider": "Google Gemini (coming soon)",
        "disabled": True,
        "models": [
            {"id": "gemini-2.5-pro", "label": "Gemini 2.5 Pro"},
            {"id": "gemini-2.5-flash", "label": "Gemini 2.5 Flash"},
            {"id": "gemini-2.0-flash", "label": "Gemini 2.0 Flash"},
            {"id": "gemini-1.5-pro", "label": "Gemini 1.5 Pro"},
            {"id": "gemini-1.5-flash", "label": "Gemini 1.5 Flash"},
        ],
    },
]


def get_model_groups():
    doc = config_collection.find_one({"key": CONFIG_KEY}, {"_id": 0})

    if not doc:
        config_collection.insert_one({
            "key": CONFIG_KEY,
            "groups": DEFAULT_MODEL_GROUPS
        })
        return DEFAULT_MODEL_GROUPS

    return doc.get("groups", DEFAULT_MODEL_GROUPS)


def get_allowed_model_ids():
    ids = set()

    for group in get_model_groups():
        if not group.get("disabled"):
            for model in group.get("models", []):
                ids.add(model["id"])

    return ids
