"""Pydantic-схемы: исследования и результаты."""

from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict

from app.schemas.metric import MetricOut


class MetricResultInput(BaseModel):
    metric_id: int
    value: Optional[float] = None
    unit: Optional[str] = None
    ref_low: Optional[float] = None
    ref_high: Optional[float] = None
    raw_value: Optional[str] = None


class MetricResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    study_id: int
    metric_id: int
    metric: Optional[MetricOut] = None
    value: Optional[float] = None
    unit: Optional[str] = None
    ref_low: Optional[float] = None
    ref_high: Optional[float] = None
    raw_value: Optional[str] = None


class StudyBase(BaseModel):
    animal_id: int
    collected_at: Optional[date] = None
    performed_at: Optional[date] = None
    study_type: Optional[str] = None
    laboratory: Optional[str] = None
    comment: Optional[str] = None
    source_document: Optional[str] = None


class StudyCreate(StudyBase):
    results: List[MetricResultInput] = []


class StudyUpdate(BaseModel):
    animal_id: Optional[int] = None
    collected_at: Optional[date] = None
    performed_at: Optional[date] = None
    study_type: Optional[str] = None
    laboratory: Optional[str] = None
    comment: Optional[str] = None
    source_document: Optional[str] = None
    results: Optional[List[MetricResultInput]] = None


class DocumentBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    animal_id: int
    study_id: Optional[int] = None
    study_date: Optional[date] = None
    document_type: Optional[str] = None
    filename: str
    created_at: Optional[datetime] = None


class StudyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    animal_id: int
    collected_at: Optional[date] = None
    performed_at: Optional[date] = None
    study_type: Optional[str] = None
    laboratory: Optional[str] = None
    comment: Optional[str] = None
    source_document: Optional[str] = None
    metric_results: List[MetricResultOut] = []
    documents: List[DocumentBrief] = []


class StudyListOut(BaseModel):
    """Сокращённая схема для списков — без вложенных результатов."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    animal_id: int
    collected_at: Optional[date] = None
    performed_at: Optional[date] = None
    study_type: Optional[str] = None
    laboratory: Optional[str] = None
    comment: Optional[str] = None
    source_document: Optional[str] = None
