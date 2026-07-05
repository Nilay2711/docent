from database.mongodb import db
from datetime import datetime
import uuid

tickets_collection = db["support_tickets"]


def create_ticket(user_id, email, subject, message):
    ticket = {
        "ticket_id": str(uuid.uuid4()),
        "user_id": user_id,
        "email": email,
        "subject": subject,
        "message": message,
        "status": "open",
        "created_at": datetime.utcnow(),
    }

    tickets_collection.insert_one(ticket)

    return ticket
