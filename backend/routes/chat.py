from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from fastapi.responses import StreamingResponse
from middlewares.rate_limit import limiter
from fastapi import Request
import json


from dependencies.auth import get_current_user

from services.rag_pipeline import (ask_chatbot,stream_chatbot_response)

from services.bot_service import (
    verify_bot_ownership
)

from services.chat_services import (
    create_chat_sessions,
    save_message,
    get_chat_message,
    get_session,
    get_bot_sessions,
    get_session_messages,
    delete_session,
    set_session_title,
    delete_messages_after
)


class SessionTitle(BaseModel):
    title: str


class RegenerateRequest(BaseModel):
    bot_id: str
    session_id: str


def maybe_set_title(session_id, previous_messages, query):
    # Auto-title a conversation once, from its first message.
    if not previous_messages:
        title = query.strip()[:60]
        if title:
            set_session_title(session_id, title)

router = APIRouter()


class ChatRequest(BaseModel):

    bot_id: str
    query: str
    session_id: Optional[str] = None


@router.post("/chat")
@limiter.limit("10/minute")
def chat(
    request: Request,
    chat_request: ChatRequest,
    current_user=Depends(get_current_user)
):

    try:

        # Validate bot_id
        if not chat_request.bot_id.strip():

            raise HTTPException(
                status_code=400,
                detail="bot_id is required"
            )

        # Validate query
        if not chat_request.query.strip():

            raise HTTPException(
                status_code=400,
                detail="query is required"
            )

        user_id = current_user["user_id"]

        # Verify bot ownership
        bot = verify_bot_ownership(
            chat_request.bot_id,
            user_id
        )

        if not bot:

            raise HTTPException(
                status_code=403,
                detail="Unauthorized"
            )

        if not bot.get("is_active", True):

            raise HTTPException(
                status_code=403,
                detail="This bot is disabled"
            )

        # Existing session OR create new session
        if chat_request.session_id:

            session_id = chat_request.session_id

        else:

            session = create_chat_sessions(
                bot_id=chat_request.bot_id,
                user_id=user_id
            )

            session_id = session["session_id"]

        # Fetch previous messages
        previous_messages = get_chat_message(
            session_id
        )

        # Build conversation history
        conversation_history = ""

        for msg in previous_messages:

            conversation_history += (
                f"{msg['role']}: "
                f"{msg['message']}\n"
            )

        maybe_set_title(session_id, previous_messages, chat_request.query)

        # Save user message
        save_message(
            session_id,
            "user",
            chat_request.query
        )

        # Generate AI response
        response = ask_chatbot(
            chat_request.bot_id,
            chat_request.query,
            conversation_history,
            user_id
        )

        # Save assistant response
        save_message(
            session_id,
            "assistant",
            response["answer"]
        )

        return {
            "success": True,
            "session_id": session_id,
            "answer": response["answer"],
            "sources": response["sources"]
        }

    except HTTPException as e:

        raise e

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@router.get("/chat/sessions/{bot_id}")
def list_sessions(
    bot_id: str,
    current_user=Depends(get_current_user)
):

    user_id = current_user["user_id"]

    bot = verify_bot_ownership(bot_id, user_id)

    if not bot:
        raise HTTPException(status_code=403, detail="Unauthorized")

    return {
        "success": True,
        "sessions": get_bot_sessions(bot_id, user_id)
    }


@router.get("/chat/session/{session_id}/messages")
def session_messages(
    session_id: str,
    current_user=Depends(get_current_user)
):

    user_id = current_user["user_id"]

    session = get_session(session_id)

    if not session or session["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="Unauthorized")

    messages = get_session_messages(session_id)

    return {
        "success": True,
        "session_id": session_id,
        "messages": [
            {
                "role": m["role"],
                "content": m["message"],
                "created_at": m["created_at"]
            }
            for m in messages
        ]
    }


@router.patch("/chat/session/{session_id}")
def rename_session(
    session_id: str,
    payload: SessionTitle,
    current_user=Depends(get_current_user)
):

    user_id = current_user["user_id"]

    session = get_session(session_id)

    if not session or session["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="Unauthorized")

    title = payload.title.strip()

    if not title:
        raise HTTPException(status_code=400, detail="Title cannot be empty")

    set_session_title(session_id, title)

    return {"success": True, "title": title}


@router.delete("/chat/session/{session_id}")
def remove_session(
    session_id: str,
    current_user=Depends(get_current_user)
):

    user_id = current_user["user_id"]

    session = get_session(session_id)

    if not session or session["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="Unauthorized")

    delete_session(session_id)

    return {"success": True, "message": "Session deleted"}


@router.post("/chat/stream")
@limiter.limit("10/minute")
def stream_chat(
    request: Request,
    chat_request: ChatRequest,
    current_user=Depends(get_current_user)
):
    try:

        if not chat_request.bot_id.strip():
            raise HTTPException(
                status_code=400,
                detail="bot_id is required"
            )

        if not chat_request.query.strip():
            raise HTTPException(
                status_code=400,
                detail="query is required"
            )

        user_id = current_user["user_id"]

        bot = verify_bot_ownership(
            chat_request.bot_id,
            user_id
        )

        if not bot:
            raise HTTPException(
                status_code=403,
                detail="Unauthorized"
            )

        # Existing session or create new
        if chat_request.session_id:

            session_id = chat_request.session_id

        else:

            session = create_chat_sessions(
                bot_id=chat_request.bot_id,
                user_id=user_id
            )

            session_id = session["session_id"]

        # Previous messages
        previous_messages = get_chat_message(
            session_id
        )

        conversation_history = ""

        for msg in previous_messages:

            conversation_history += (
                f"{msg['role']}: "
                f"{msg['message']}\n"
            )

        maybe_set_title(session_id, previous_messages, chat_request.query)

        # Save user message immediately
        save_message(
            session_id,
            "user",
            chat_request.query
        )

        def wrapped_generator():

            full_response = ""

            try:

                for event in stream_chatbot_response(
                    chat_request.bot_id,
                    chat_request.query,
                    conversation_history,
                    user_id
                ):

                    if event["type"] == "token":

                        full_response += (
                            event["content"]
                        )

                    yield (
                        f"data: {json.dumps(event)}\n\n"
                    )

            finally:

                if full_response.strip():

                    print(
                        "Saving assistant response:",
                        len(full_response),
                        "characters"
                    )

                    save_message(
                        session_id,
                        "assistant",
                        full_response
                    )

        return StreamingResponse(
            wrapped_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Session-Id": session_id
            }
        )

    except HTTPException as e:

        raise e

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@router.post("/chat/regenerate")
@limiter.limit("10/minute")
def regenerate_chat(
    request: Request,
    payload: RegenerateRequest,
    current_user=Depends(get_current_user)
):
    try:
        user_id = current_user["user_id"]

        bot = verify_bot_ownership(payload.bot_id, user_id)
        if not bot:
            raise HTTPException(status_code=403, detail="Unauthorized")

        session = get_session(payload.session_id)
        if not session or session["user_id"] != user_id:
            raise HTTPException(status_code=403, detail="Unauthorized")

        messages = get_session_messages(payload.session_id)

        # Find the last user message — its answer is what we regenerate.
        last_user = None
        for m in reversed(messages):
            if m["role"] == "user":
                last_user = m
                break

        if not last_user:
            raise HTTPException(status_code=400, detail="Nothing to regenerate")

        query = last_user["message"]

        # History = everything before that user message. Drop the stale reply.
        history_msgs = [m for m in messages if m["created_at"] < last_user["created_at"]]
        conversation_history = ""
        for m in history_msgs:
            conversation_history += f"{m['role']}: {m['message']}\n"

        delete_messages_after(payload.session_id, last_user["created_at"])

        session_id = payload.session_id

        def wrapped_generator():
            full_response = ""
            try:
                for event in stream_chatbot_response(
                    payload.bot_id, query, conversation_history, user_id
                ):
                    if event["type"] == "token":
                        full_response += event["content"]
                    yield f"data: {json.dumps(event)}\n\n"
            finally:
                if full_response.strip():
                    save_message(session_id, "assistant", full_response)

        return StreamingResponse(
            wrapped_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Session-Id": session_id
            }
        )

    except HTTPException as e:
        raise e

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))