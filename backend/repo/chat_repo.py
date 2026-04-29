from sqlalchemy.orm import Session
from sqlalchemy import desc
from database.models import ChatHistory


def save_chat(db: Session, query: str, response: str, intent: str, title: str = None) -> ChatHistory:
    if not title:
        title = query[:80] + ("..." if len(query) > 80 else "")
    record = ChatHistory(title=title, query=query, response=response, intent=intent)
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def get_chat_history(db: Session, limit: int = 50) -> list[ChatHistory]:
    return db.query(ChatHistory).order_by(desc(ChatHistory.created_at)).limit(limit).all()


def get_saved_chats(db: Session, limit: int = 50) -> list[ChatHistory]:
    return db.query(ChatHistory).filter(ChatHistory.is_saved == True).order_by(desc(ChatHistory.created_at)).limit(limit).all()


def get_chat_by_id(db: Session, chat_id: int) -> ChatHistory | None:
    return db.query(ChatHistory).filter(ChatHistory.id == chat_id).first()


def toggle_save(db: Session, chat_id: int) -> ChatHistory | None:
    record = db.query(ChatHistory).filter(ChatHistory.id == chat_id).first()
    if record:
        record.is_saved = not record.is_saved
        db.commit()
        db.refresh(record)
    return record
