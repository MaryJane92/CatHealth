"""Сервис резервного копирования: БД + файлы uploads/.

Бэкап — ZIP-архив, содержащий:
— data/cat_health.db
— uploads/ (все файлы)

Восстановление: распаковка архива с заменой текущих данных.
"""

import os
import zipfile
from datetime import datetime
from pathlib import Path

from app.config import settings, PROJECT_ROOT

BACKUP_DIR = settings.DATA_DIR / "backups"


def _ensure_backup_dir():
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)


def list_backups() -> list[dict]:
    """Список резервных копий."""
    _ensure_backup_dir()
    backups = []
    for f in sorted(BACKUP_DIR.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
        if f.is_file() and f.suffix == ".zip":
            stat = f.stat()
            backups.append(
                {
                    "filename": f.name,
                    "size": stat.st_size,
                    "created_at": datetime.fromtimestamp(stat.st_mtime).isoformat(),
                }
            )
    return backups


def create_backup() -> dict:
    """Создать резервную копию (ZIP)."""
    _ensure_backup_dir()

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_name = f"backup_{timestamp}.zip"
    backup_path = BACKUP_DIR / backup_name

    with zipfile.ZipFile(backup_path, "w", zipfile.ZIP_DEFLATED) as zf:
        # База данных
        db_path = settings.DB_PATH
        if db_path.exists():
            zf.write(db_path, "data/cat_health.db")

        # Файлы uploads
        uploads_dir = settings.UPLOADS_DIR
        if uploads_dir.exists():
            for root, _dirs, files in os.walk(uploads_dir):
                for file in files:
                    file_path = Path(root) / file
                    # Относительный путь от PROJECT_ROOT для структуры в архиве
                    arcname = os.path.relpath(file_path, PROJECT_ROOT)
                    zf.write(file_path, arcname)

    stat = backup_path.stat()
    return {
        "filename": backup_name,
        "size": stat.st_size,
        "created_at": datetime.fromtimestamp(stat.st_mtime).isoformat(),
    }


def restore_backup(filename: str) -> dict:
    """Восстановить из резервной копии."""
    _ensure_backup_dir()

    # Защита от path traversal
    safe_name = os.path.basename(filename)
    backup_path = BACKUP_DIR / safe_name

    if not backup_path.exists() or not backup_path.is_file():
        raise FileNotFoundError(f"Резервная копия '{safe_name}' не найдена")

    with zipfile.ZipFile(backup_path, "r") as zf:
        # Восстанавливаем БД
        db_member = "data/cat_health.db"
        if db_member in zf.namelist():
            db_path = settings.DB_PATH
            db_path.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(db_member) as src, open(db_path, "wb") as dst:
                dst.write(src.read())

        # Восстанавливаем uploads
        for member in zf.namelist():
            if member.startswith("uploads/"):
                # Извлекаем с сохранением структуры
                zf.extract(member, PROJECT_ROOT)

    return {"status": "ok", "message": f"Восстановлено из {safe_name}"}
