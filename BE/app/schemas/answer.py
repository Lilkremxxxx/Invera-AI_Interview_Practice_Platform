import json
import uuid
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

# Starting points, not measured: a 5-minute spoken answer is about 4,500 characters.
MAX_ANSWER_TEXT_CHARS = 20_000
MAX_TELEMETRY_BYTES = 64 * 1024


def _check_telemetry_size(value: Optional[dict]) -> Optional[dict]:
    if value is not None and len(json.dumps(value, default=str)) > MAX_TELEMETRY_BYTES:
        raise ValueError("telemetry_data is too large")
    return value


class AnswerSubmit(BaseModel):
    question_id: int
    answer_text: str = Field(max_length=MAX_ANSWER_TEXT_CHARS)
    output_language: str | None = None
    # Set when the text is what the browser heard: it is cleaned up and followed up like a recording.
    spoken_language: Literal["vi", "en"] | None = None
    telemetry_data: Optional[dict] = None
    question_started_at: Optional[datetime] = None

    _telemetry_size = field_validator("telemetry_data")(_check_telemetry_size)


class AnswerOut(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    question_id: int
    answer_text: str
    score: float
    score_source: Optional[str] = None
    feedback: str
    telemetry_data: Optional[dict] = None
    follow_up_id: Optional[uuid.UUID] = None
    follow_up_style: Optional[str] = None
    follow_up_question_text: Optional[str] = None
    follow_up_answer_text: Optional[str] = None
    follow_up_score: Optional[float] = None
    follow_up_score_source: Optional[str] = None
    follow_up_feedback: Optional[str] = None
    follow_up_telemetry_data: Optional[dict] = None
    follow_up_generated_at: Optional[datetime] = None
    follow_up_answered_at: Optional[datetime] = None
    tts_script: Optional[str] = None
    tts_audio_url: Optional[str] = None
    submitted_at: datetime


class FollowUpSubmit(BaseModel):
    answer_text: str = Field(max_length=MAX_ANSWER_TEXT_CHARS)
    output_language: str | None = None
    telemetry_data: Optional[dict] = None
    question_started_at: Optional[datetime] = None

    _telemetry_size = field_validator("telemetry_data")(_check_telemetry_size)


class AnswerTranscriptOut(BaseModel):
    text: str


class AnswerTtsOut(BaseModel):
    tts_script: str
    tts_audio_url: Optional[str] = None
