"""Pydantic-схемы: вес."""

from datetime import date
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class WeightCreate(BaseModel):
    animal_id: int
    measured_at: date
    value_kg: float = Field(..., gt=0)


class WeightUpdate(BaseModel):
    measured_at: Optional[date] = None
    value_kg: Optional[float] = Field(None, gt=0)


class WeightOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    animal_id: int
    measured_at: date
    value_kg: float
