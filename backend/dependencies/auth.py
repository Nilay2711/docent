from fastapi import Header, HTTPException
from jwt import PyJWKClient
import jwt

from config.settings import settings
from services.user_service import get_or_create_user


jwks_client = PyJWKClient(
    settings.CLERK_JWKS_URL
)


def get_current_user(
    authorization: str = Header(None)
):

    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Authorization header missing"
        )

    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Invalid authorization header"
        )

    token = authorization.replace(
        "Bearer ",
        ""
    )

    try:

        signing_key = jwks_client.get_signing_key_from_jwt(
            token
        )

        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=settings.CLERK_ISSUER
        )

        user_id = payload["sub"]

        # Sync a minimal user record into Mongo (Clerk stays source of identity).
        user = get_or_create_user(
            user_id,
            payload.get("email")
        )

        return {
            "user_id": user_id,
            "email": user.get("email"),
            "plan": user.get("plan", "free"),
            "bot_limit": user.get("bot_limit", 3),
            "organization": user.get("organization", ""),
            "default_model": user.get("default_model", "gpt-4o-mini"),
        }

    except Exception as e:

        raise HTTPException(
            status_code=401,
            detail=f"Invalid token: {str(e)}"
        )