from sqlalchemy.orm import Session
from agent.claude_agent import run_agent
from repo.chat_repo import save_chat
from repo.ai_usage_repo import save_usage


def handle_chat(query: str, db: Session, session_chat_id: int = None) -> dict:
    """
    Every message goes directly to Claude — no keyword gate.
    Claude decides whether it's a greeting, a business question, or off-topic
    and responds accordingly using its own intelligence.

    If session_chat_id is set the user is continuing an existing thread,
    so we skip saving a new ChatHistory row (no extra sidebar entry).
    """
    result = run_agent(query, db)

    if session_chat_id is None:          # new thread → persist to history
        save_chat(db, query, result.get("message", ""), intent="relative")

    save_usage(db, result.get("input_tokens", 0), result.get("output_tokens", 0))
    return result
