"""Роутер: импорт PDF/изображений.

Архитектура:
1. upload — сохраняет файл во временное имя (по хешу), парсит, возвращает preview.
2. confirm — переименовывает временный файл в постоянный, создаёт study/document, пишет историю.
3. history — список импортов.

Защита от повторного импорта — по file_hash.
"""

import os
import uuid
from datetime import datetime
from typing import Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy import select

from app.config import settings
from app.database import get_async_db
from app.models import Animal, Document, ImportHistory, Metric, MetricResult, Study
from app.schemas.import_schemas import ImportAttachment, ImportHistoryOut, ImportPreview
from app.services.import_service import compute_file_hash, parse_document

router = APIRouter()

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".webp"}
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".webp"}

# Каталог для временных файлов (внутри uploads)
TEMP_DIR = settings.UPLOADS_DIR / "_temp"


def _ensure_temp_dir():
    TEMP_DIR.mkdir(parents=True, exist_ok=True)


def _validate_filename(filename: str) -> str:
    """Проверяет имя файла и возвращает расширение (с точкой, в нижнем регистре)."""
    if not filename:
        raise HTTPException(status_code=400, detail="Имя файла не указано")
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Неподдерживаемый формат. Допустимы: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )
    return ext


def _document_type_for(filename: str, fallback: Optional[str] = None) -> str:
    """Тип документа по расширению файла."""
    ext = os.path.splitext(filename)[1].lower()
    if ext in IMAGE_EXTENSIONS:
        return "Фото"
    return fallback or "Документ"


def _save_temp_file(
    temp_name: str, animal_id: int, original_filename: str
) -> Tuple[Optional[str], bool]:
    """Перемещает временный файл в постоянное хранилище.

    Возвращает (имя файла в uploads/, сохранён ли файл на диск).
    """
    ext = os.path.splitext(original_filename)[1].lower() or os.path.splitext(temp_name)[1]
    permanent_name = f"animal_{animal_id}_{uuid.uuid4().hex}{ext}"
    temp_path = TEMP_DIR / temp_name
    if not temp_name or not temp_path.exists():
        return permanent_name, False
    os.rename(str(temp_path), str(settings.UPLOADS_DIR / permanent_name))
    return permanent_name, True


@router.post("/import/upload", response_model=ImportPreview)
async def upload_for_preview(
    file: UploadFile = File(...), db=Depends(get_async_db)
):
    """Загрузить файл для предпросмотра распознавания.

    Файл сохраняется во временную папку для последующего подтверждения.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="Имя файла не указано")

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Неподдерживаемый формат. Допустимы: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    # Читаем содержимое
    file_bytes = await file.read()
    file_hash = compute_file_hash(file_bytes)

    # Защита от повторного импорта
    existing = await db.execute(
        select(ImportHistory).where(ImportHistory.file_hash == file_hash)
    )
    existing_record = existing.scalars().first()
    if existing_record:
        raise HTTPException(
            status_code=409,
            detail=f"Файл уже был импортирован ранее (статус: {existing_record.status or 'неизвестно'})",
        )

    # Сохраняем во временный файл (имя = хеш)
    _ensure_temp_dir()
    temp_filename = f"{file_hash}{ext}"
    temp_path = TEMP_DIR / temp_filename
    with open(temp_path, "wb") as f:
        f.write(file_bytes)

    # Парсим
    preview = await parse_document(temp_path, file_bytes, file.filename, db)
    # file_hash уже вычислен в parse_document, но явно гарантируем
    preview.file_hash = file_hash
    preview.temp_name = temp_filename

    return preview


@router.post("/import/attach", response_model=list[ImportAttachment])
async def upload_attachments(
    files: list[UploadFile] = File(...), db=Depends(get_async_db)
):
    """Загрузить дополнительные файлы (скриншоты/фото) во временную папку.

    Файлы не распознаются — они будут привязаны к исследованию при подтверждении
    импорта (см. /import/confirm).
    """
    _ensure_temp_dir()

    attachments: list[ImportAttachment] = []
    for file in files:
        ext = _validate_filename(file.filename)
        file_bytes = await file.read()
        file_hash = compute_file_hash(file_bytes)

        existing = await db.execute(
            select(ImportHistory).where(ImportHistory.file_hash == file_hash)
        )
        if existing.scalars().first():
            raise HTTPException(
                status_code=409,
                detail=f"Файл уже был импортирован ранее: {file.filename}",
            )

        temp_name = f"{file_hash}{ext}"
        temp_path = TEMP_DIR / temp_name
        with open(temp_path, "wb") as f:
            f.write(file_bytes)

        attachments.append(
            ImportAttachment(
                filename=file.filename,
                temp_name=temp_name,
                file_hash=file_hash,
            )
        )

    return attachments


@router.post("/import/confirm")
async def confirm_import(preview: ImportPreview, db=Depends(get_async_db)):
    """Подтвердить импорт — сохранить исследование и все прикреплённые файлы.

    Основной файл и вложения перемещаются из временной папки в постоянную,
    для каждого файла создаётся документ и запись в истории импорта.
    """
    if not preview.file_hash:
        raise HTTPException(status_code=400, detail="Отсутствует хеш файла")

    # Защита от повторов: основной файл + все вложения
    all_hashes = [preview.file_hash]
    all_hashes.extend(a.file_hash for a in preview.attachments)
    existing = await db.execute(
        select(ImportHistory).where(ImportHistory.file_hash.in_(all_hashes))
    )
    existing_record = existing.scalars().first()
    if existing_record:
        raise HTTPException(
            status_code=409,
            detail=f"Файл уже был импортирован ранее: {existing_record.filename}",
        )

    # Если животное не выбрано — ошибка
    if not preview.animal_id:
        raise HTTPException(
            status_code=400,
            detail="Необходимо выбрать животное для импорта",
        )

    animal = await db.get(Animal, preview.animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")

    # Перемещаем основной файл
    permanent_name, file_saved = _save_temp_file(
        preview.temp_name or "", preview.animal_id, preview.source_filename
    )

    study = None
    document = None

    # Описательный документ без распознанных данных (ни результатов, ни
    # комментария врача) — сохраняем только как документ. Если врач оставил
    # заключение/комментарий — сохраняем как исследование с комментарием.
    if preview.is_descriptive and not preview.results and not preview.comment:
        document_type = "УЗИ" if preview.study_type == "УЗИ" else "Документ"
        document = Document(
            animal_id=preview.animal_id,
            study_id=None,
            study_date=preview.performed_at,
            document_type=document_type,
            filename=permanent_name,
        )
        db.add(document)
    else:
        # Создаём исследование с результатами
        study = Study(
            animal_id=preview.animal_id,
            collected_at=preview.collected_at,
            performed_at=preview.performed_at,
            study_type=preview.study_type,
            laboratory=preview.laboratory,
            comment=preview.comment,
            source_document=preview.source_filename,
        )
        db.add(study)
        await db.flush()

        # Сохраняем результаты (только сопоставленные)
        for r in preview.results:
            if not r.metric_id or r.metric_id == 0:
                continue
            metric = await db.get(Metric, r.metric_id)
            if not metric:
                continue
            result = MetricResult(
                study_id=study.id,
                metric_id=r.metric_id,
                value=r.value,
                unit=r.unit,
                ref_low=r.ref_low,
                ref_high=r.ref_high,
                raw_value=r.raw_value,
            )
            db.add(result)

        # Сохраняем файл как документ, связанный с исследованием
        document = Document(
            animal_id=preview.animal_id,
            study_id=study.id,
            study_date=preview.performed_at,
            document_type=preview.study_type or "Анализ",
            filename=permanent_name,
        )
        db.add(document)

    # Запись в историю импорта (основной файл)
    db.add(
        ImportHistory(
            filename=preview.source_filename,
            file_hash=preview.file_hash,
            file_path=permanent_name if file_saved else None,
            status="success",
            message=None if file_saved else "Файл не сохранён",
            study_id=study.id if study else None,
            animal_id=preview.animal_id,
            imported_at=datetime.utcnow(),
        )
    )

    # Прикреплённые файлы (скриншоты/фото/доп. PDF)
    for att in preview.attachments:
        att_name, att_saved = _save_temp_file(
            att.temp_name, preview.animal_id, att.filename
        )
        db.add(
            Document(
                animal_id=preview.animal_id,
                study_id=study.id if study else None,
                study_date=preview.performed_at,
                document_type=_document_type_for(att.filename),
                filename=att_name,
            )
        )
        db.add(
            ImportHistory(
                filename=att.filename,
                file_hash=att.file_hash,
                file_path=att_name if att_saved else None,
                status="success",
                message=None if att_saved else "Файл не сохранён",
                study_id=study.id if study else None,
                animal_id=preview.animal_id,
                imported_at=datetime.utcnow(),
            )
        )

    # Получаем ID до commit (после commit объекты «истекают»)
    await db.flush()
    study_id = study.id if study else None
    document_id = document.id if document else None

    await db.commit()

    return {
        "status": "ok",
        "study_id": study_id,
        "document_id": document_id,
        "is_descriptive": preview.is_descriptive,
        "filename": permanent_name,
        "attachments_count": len(preview.attachments),
    }


@router.get("/import/history", response_model=list[ImportHistoryOut])
async def import_history(db=Depends(get_async_db)):
    result = await db.execute(
        select(ImportHistory).order_by(ImportHistory.imported_at.desc())
    )
    return result.scalars().all()
