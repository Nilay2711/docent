import os

from dotenv import load_dotenv

load_dotenv()

class Settings:
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

    PINECONE_API_KEY = os.getenv("PINECONE_API_KEY")
    PINECONE_INDEX = os.getenv("PINECONE_INDEX")
    
    MONGODB_URI = os.getenv("MONGODB_URI")
    DATABASE_NAME = os.getenv("DATABASE_NAME")

    REDIS_URL = os.getenv("REDIS_URL")
    ENVIRONMENT = os.getenv("ENVIRONMENT","development")
    CHAT_MODEL = os.getenv("CHAT_MODEL","gpt-4o-mini")

    EMBEDDING_MODEL = os.getenv(
        "EMBEDDING_MODEL",
        "text-embedding-3-small"
    )

    CLERK_SECRET_KEY = os.getenv(
        "CLERK_SECRET_KEY"
    )

    CLERK_PUBLISHABLE_KEY = os.getenv(
        "CLERK_PUBLISHABLE_KEY"
    )

    CLERK_ISSUER = os.getenv(
        "CLERK_ISSUER"
    )

    CLERK_JWKS_URL = os.getenv(
        "CLERK_JWKS_URL"
    )

    # Razorpay (billing)
    RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID")
    RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET")
    RAZORPAY_PLAN_PRO = os.getenv("RAZORPAY_PLAN_PRO")
    RAZORPAY_WEBHOOK_SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET")

    # Frontend base URL — checkout redirects back here
    APP_URL = os.getenv("APP_URL", "http://localhost:5173")

settings = Settings()