"""Pydantic-схемы: резервное копирование."""

from typing import Optional

from pydantic import BaseModel


class BackupInfo(BaseModel):
    filename: str
    size: int
    created_at: str


class BackupRestoreRequest(BaseModel):
    filename: str


class BackupRestoreResult(BaseModel):
    status: str
    message: Optional[str] = None
