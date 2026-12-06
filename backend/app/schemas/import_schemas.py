"""Pydantic-схемы: импорт и почта."""

from datetime import date, datetime
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.study import MetricResultInput


class ImportPreviewResult(BaseModel):
    results: List[MetricResultInput] = []
    confidence: Optional[Dict[int, Literal["high", "low"]]] = None


class ImportAttachment(BaseModel):
    """Дополнительный файл исследования (скриншот/фото/PDF).

    Хранится во временной папке до подтверждения импорта.
    """

    filename: str
    temp_name: str
    file_hash: str


class ImportPreview(BaseModel):
    animal_id: Optional[int] = None
    animal_name: Optional[str] = None
    collected_at: Optional[date] = None
    performed_at: Optional[date] = None
    study_type: Optional[str] = None
    laboratory: Optional[str] = None
    comment: Optional[str] = None
    results: List[MetricResultInput] = []
    confidence: Dict[int, Literal["high", "low"]] = {}
    source_filename: str
    temp_name: Optional[str] = None
    is_descriptive: bool = False
    file_hash: Optional[str] = None
    attachments: List[ImportAttachment] = []


class ImportHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    file_hash: str
    status: Optional[str] = None
    message: Optional[str] = None
    study_id: Optional[int] = None
    animal_id: Optional[int] = None
    imported_at: Optional[datetime] = None


# ── Яндекс Почта ─────────────────────────────────────────────────────


class MailAttachment(BaseModel):
    filename: str
    size: int


class MailMessage(BaseModel):
    uid: int
    subject: str
    from_: str = Field(alias="from")
    date: str
    has_attachments: bool
    attachments: List[MailAttachment] = []
    processed: bool = False

    model_config = ConfigDict(populate_by_name=True)


class MailCheckResult(BaseModel):
    messages: List[MailMessage] = []
    total: int = 0


class MailMarkProcessed(BaseModel):
    uid: int


class MailProcessedResult(BaseModel):
    uids: List[int] = []
