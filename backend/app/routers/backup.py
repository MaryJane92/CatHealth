"""Роутер: резервное копирование."""

from fastapi import APIRouter, Depends, HTTPException

from app.schemas.backup import BackupInfo, BackupRestoreRequest
from app.services.backup_service import (
    create_backup,
    list_backups,
    restore_backup,
)

router = APIRouter()


@router.get("/backup/list", response_model=list[BackupInfo])
async def list_backups_endpoint():
    return list_backups()


@router.post("/backup/create", response_model=BackupInfo)
async def create_backup_endpoint():
    return create_backup()


@router.post("/backup/restore")
async def restore_backup_endpoint(data: BackupRestoreRequest):
    try:
        result = restore_backup(data.filename)
        return result
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка восстановления: {e}")
