from __future__ import annotations

import json
import uuid
from typing import Annotated

import asyncpg
from fastapi import APIRouter, Depends, HTTPException, Path
from fastapi.responses import FileResponse, RedirectResponse

from app.api.endpoints.auth import get_current_user
from app.db.session import get_db
from app.schemas.user import UserOut
from app.services.question_audio import clip_for_question

router = APIRouter()


@router.get("/{session_id}/questions/{question_id}/audio", response_class=FileResponse)
async def get_question_audio(
    session_id: uuid.UUID,
    question_id: Annotated[int, Path(ge=1, le=2**31 - 1)],
    v: str | None = None,
    db: asyncpg.Connection = Depends(get_db),
    current_user: UserOut = Depends(get_current_user),
):
    """A bank question read aloud, if it was prepared; 404 tells the client to use another voice."""
    row = await db.fetchrow(
        """
        SELECT q.text, q.text_en, q.text_vi, s.language, s.custom_questions
        FROM sessions s
        JOIN session_question_sets sq ON sq.session_id = s.id AND sq.question_id = $2
        JOIN questions q ON q.id = sq.question_id AND q.user_id IS NULL
        WHERE s.id = $1 AND s.user_id = $3
        """,
        session_id, question_id, current_user.id,
    )
    clip = clip_for_question(row, row["language"]) if row else None
    if clip is None or _is_cv_question(row["custom_questions"], question_id) or not clip.is_ready():
        raise HTTPException(status_code=404, detail="Chưa có audio cho câu hỏi này")

    # The URL names a question, not a text, so only the URL carrying the current hash may be cached.
    if v != clip.path.stem:
        return RedirectResponse(f"?v={clip.path.stem}", headers={"Cache-Control": "private, no-store"})
    return FileResponse(
        clip.path,
        media_type="audio/mpeg",
        headers={"Cache-Control": "private, max-age=31536000, immutable"},
    )


def _is_cv_question(custom_questions: str | list | None, question_id: int) -> bool:
    """CV questions are numbered 90, 91, ... inside a session and collide with real bank ids."""
    if isinstance(custom_questions, str):  # asyncpg returns jsonb as text
        custom_questions = json.loads(custom_questions)
    return any(question["id"] == question_id for question in custom_questions or [])
