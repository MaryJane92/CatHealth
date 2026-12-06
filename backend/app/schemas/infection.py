"""Pydantic-схемы: справочник инфекций."""

from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class InfectionBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    synonyms: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    alternative_units: Optional[str] = None


class InfectionCreate(InfectionBase):
    pass


class InfectionUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    synonyms: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    alternative_units: Optional[str] = None


class InfectionOut(InfectionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class InfectionImportResult(BaseModel):
    """Результат массового импорта из CSV."""

    created: int
    skipped: int
    errors: List[str] = []
