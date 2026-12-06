"""Pydantic-схемы: животные."""

from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class AnimalBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    birth_date: Optional[date] = None
    sex: Optional[Literal["м", "ж"]] = None
    diagnoses: Optional[str] = None


class AnimalCreate(AnimalBase):
    pass


class AnimalUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    birth_date: Optional[date] = None
    sex: Optional[Literal["м", "ж"]] = None
    diagnoses: Optional[str] = None
    is_archived: Optional[bool] = None


class AnimalArchive(BaseModel):
    is_archived: bool


class AnimalOut(AnimalBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_archived: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
