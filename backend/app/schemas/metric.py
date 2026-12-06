"""Pydantic-схемы: справочник показателей."""

from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class MetricBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    synonyms: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    alternative_units: Optional[str] = None


class MetricCreate(MetricBase):
    pass


class MetricUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    synonyms: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    alternative_units: Optional[str] = None


class MetricOut(MetricBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class MetricImportResult(BaseModel):
    """Результат массового импорта показателей из CSV."""

    created: int
    skipped: int
    errors: List[str] = []
