import asyncio
import json as _json
import re as _re
from fastapi import APIRouter, Depends, Request, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import Optional
from datetime import timezone, timedelta
from database.connection import get_db
from service.chat_service import handle_chat
from agent.claude_agent import run_agent
from repo.chat_repo import get_chat_history, get_saved_chats, get_chat_by_id, save_chat
from repo.ai_usage_repo import save_usage

router = APIRouter()

# Indian Standard Time offset
_IST = timezone(timedelta(hours=5, minutes=30))


def _fmt_ist(dt) -> str:
    """Format a naive-UTC datetime as IST string."""
    return dt.replace(tzinfo=timezone.utc).astimezone(_IST).strftime("%b %d, %Y %I:%M %p")


# ── Non-streaming fallback (used for file uploads) ───────────────────────────

@router.post("/analyze")
async def analyze(request: Request, db: Session = Depends(get_db)):
    content_type = request.headers.get("content-type", "")
    session_chat_id: Optional[int] = None

    if "application/json" in content_type:
        body = await request.json()
        user_query = body.get("query", "").strip()
        session_chat_id = body.get("session_chat_id")
    else:
        form = await request.form()
        user_query = (form.get("query") or "").strip()
        file = form.get("file")
        if file and hasattr(file, "filename"):
            user_query = f"[File attached: {file.filename}] {user_query}".strip()

    if not user_query:
        return {"message": "Please provide a query.", "cards": None, "footer": None}

    return handle_chat(user_query, db, session_chat_id=session_chat_id)


# ── Streaming endpoint ────────────────────────────────────────────────────────

@router.post("/analyze/stream")
async def analyze_stream(request: Request, db: Session = Depends(get_db)):
    """
    Server-Sent Events endpoint.
    Runs the Claude agentic loop in a thread, then streams the response
    token-by-token back to the browser.

    Event types emitted:
      { type: "token",  content: "..." }   — text fragment
      { type: "cards",  cards:  [...] }    — metric cards JSON
      { type: "footer", footer: "..." }    — data-source note
      { type: "done"  }                    — stream complete
      { type: "error", content: "..." }    — failure
    """
    content_type = request.headers.get("content-type", "")
    session_chat_id: Optional[int] = None

    if "application/json" in content_type:
        body = await request.json()
        user_query = body.get("query", "").strip()
        session_chat_id = body.get("session_chat_id")
    else:
        form = await request.form()
        user_query = (form.get("query") or "").strip()

    if not user_query:
        async def _err():
            yield f"data: {_json.dumps({'type': 'error', 'content': 'Please provide a query.'})}\n\n"
        return StreamingResponse(_err(), media_type="text/event-stream")

    async def event_stream():
        try:
            # Run the full Claude agentic loop (may call tools multiple times).
            # Runs in a thread so it doesn't block the async event loop.
            result = await asyncio.to_thread(run_agent, user_query, db)

            message = result.get("message", "Analysis complete.")
            cards   = result.get("cards")
            footer  = result.get("footer")

            # ── Stream message tokens ──────────────────────────────────────
            # Split on whitespace boundaries, preserving the whitespace tokens
            # so the reconstructed text is byte-for-byte identical to the original.
            tokens = _re.split(r'(\s+)', message)

            for token in tokens:
                if not token:
                    continue
                yield f"data: {_json.dumps({'type': 'token', 'content': token})}\n\n"
                # Only sleep on non-whitespace tokens (visible words / symbols)
                if token.strip():
                    await asyncio.sleep(0.018)   # ≈ 55 visible tokens / second

            # ── Metadata events ────────────────────────────────────────────
            if cards:
                yield f"data: {_json.dumps({'type': 'cards',  'cards':  cards})}\n\n"
            if footer:
                yield f"data: {_json.dumps({'type': 'footer', 'footer': footer})}\n\n"

            yield f"data: {_json.dumps({'type': 'done'})}\n\n"

            # ── Persist to DB after stream ─────────────────────────────────
            if session_chat_id is None:
                save_chat(db, user_query, message, "relative")
            save_usage(db, result.get("input_tokens", 0), result.get("output_tokens", 0))

        except Exception as exc:
            yield f"data: {_json.dumps({'type': 'error', 'content': str(exc)})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


# ── Chat history endpoints ────────────────────────────────────────────────────

@router.get("/chat-history")
def chat_history(db: Session = Depends(get_db)):
    rows = get_chat_history(db)
    return [
        {
            "id": r.id,
            "title": r.title,
            "date": _fmt_ist(r.created_at),
            "query": r.query,
            "content": r.response,
        }
        for r in rows
    ]


@router.get("/chat-history/{chat_id}")
def get_single_chat(chat_id: int, db: Session = Depends(get_db)):
    row = get_chat_by_id(db, chat_id)
    if not row:
        raise HTTPException(status_code=404, detail="Chat not found")
    return {
        "id": row.id,
        "title": row.title,
        "date": _fmt_ist(row.created_at),
        "query": row.query,
        "content": row.response,
    }


@router.get("/saved-chats")
def saved_chats(db: Session = Depends(get_db)):
    rows = get_saved_chats(db)
    return [
        {
            "id": r.id,
            "title": r.title,
            "date": _fmt_ist(r.created_at),
            "query": r.query,
            "content": r.response,
        }
        for r in rows
    ]
