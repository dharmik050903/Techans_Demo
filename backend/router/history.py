from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from repo.chat_repo import get_chat_history

router = APIRouter()


@router.get("/history")
def history(db: Session = Depends(get_db)):
    rows = get_chat_history(db, limit=20)
    return [
        {
            "id": r.id,
            "title": r.title,
            "type": "bookmark" if r.is_saved else "chart",
        }
        for r in rows
    ]
