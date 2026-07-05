from pydantic import BaseModel
from typing import Optional

class ChatRequest(BaseModel):
    bot_id:str
    query: str
    session_id : Optional[str] = None