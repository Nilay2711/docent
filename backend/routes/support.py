from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from dependencies.auth import get_current_user
from services.support_service import create_ticket

router = APIRouter()


class Ticket(BaseModel):
    subject: str
    message: str


@router.post("/support")
def submit_ticket(payload: Ticket, current_user=Depends(get_current_user)):
    subject = payload.subject.strip()
    message = payload.message.strip()

    if not subject or not message:
        raise HTTPException(status_code=400, detail="Subject and message are required")

    ticket = create_ticket(
        current_user["user_id"],
        current_user.get("email"),
        subject,
        message,
    )

    return {"success": True, "ticket_id": ticket["ticket_id"]}
