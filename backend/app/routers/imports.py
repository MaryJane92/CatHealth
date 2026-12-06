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

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy import select

from app.config import settings
from app.database import get_async_db
from app.models import Animal, Document, ImportHistory, Metric, MetricResult, Study
from app.schemas.import_schemas import ImportHistoryOut, ImportPreview
from app.services.import_service import compute_file_hash, parse_document

router = APIRouter()

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".webp"}

# Каталог для временных файлов (внутри uploads)
TEMP_DIR = settings.UPLOADS_DIR / "_temp"


def _ensure_temp_dir():
    TEMP_DIR.mkdir(parents=True, exist_ok=True)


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

    return preview


@router.post("/import/confirm")
async def confirm_import(preview: ImportPreview, db=Depends(get_async_db)):
    """Подтвердить импорт — сохранить исследование и/или документ.

    Файл переименовывается из временного в постоянный.
    """
    if not preview.file_hash:
        raise HTTPException(status_code=400, detail="Отсутствует хеш файла")

    # Проверка хеша на повтор
    existing = await db.execute(
        select(ImportHistory).where(ImportHistory.file_hash == preview.file_hash)
    )
    if existing.scalars().first():
        raise HTTPException(status_code=409, detail="Файл уже был импортирован ранее")

    # Если животное не выбрано — ошибка
    if not preview.animal_id:
        raise HTTPException(
            status_code=400,
            detail="Необходимо выбрать животное для импорта",
        )

    animal = await db.get(Animal, preview.animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")

    # Находим временный файл
    ext = os.path.splitext(preview.source_filename)[1].lower()
    temp_path = TEMP_DIR / f"{preview.file_hash}{ext}"

    # Постоянное имя файла
    safe_name = os.path.basename(preview.source_filename)
    permanent_name = f"animal_{preview.animal_id}_{uuid.uuid4().hex}{ext}"
    permanent_path = settings.UPLOADS_DIR / permanent_name

    # Перемещаем файл
    file_saved = False
    if temp_path.exists():
        os.rename(str(temp_path), str(permanent_path))
        file_saved = True

    study = None
    document = None

    # Если описательный документ (УЗИ) — сохраняем только как документ
    if preview.is_descriptive and not preview.results:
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

    # Запись в историю импорта
    history = ImportHistory(
        filename=preview.source_filename,
        file_hash=preview.file_hash,
        file_path=permanent_name if file_saved else None,
        status="success",
        message=None if file_saved else "Файл не сохранён",
        study_id=study.id if study else None,
        animal_id=preview.animal_id,
        imported_at=datetime.utcnow(),
    )
    db.add(history)

    await db.commit()

    return {
        "status": "ok",
        "study_id": study.id if study else None,
        "document_id": document.id if document else None,
        "is_descriptive": preview.is_descriptive,
        "filename": permanent_name,
    }


@router.get("/import/history", response_model=list[ImportHistoryOut])
async def import_history(db=Depends(get_async_db)):
    result = await db.execute(
        select(ImportHistory).order_by(ImportHistory.imported_at.desc())
    )
    return result.scalars().all()
