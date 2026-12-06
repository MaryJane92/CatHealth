"""Pydantic-схемы: документы."""

from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    animal_id: int
    study_id: Optional[int] = None
    study_date: Optional[date] = None
    document_type: Optional[str] = None
    filename: str
    created_at: Optional[datetime] = None
