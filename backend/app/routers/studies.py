"""Роутер: исследования и результаты."""

import csv
import io
import os
import uuid
from datetime import date, datetime

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload

from app.config import settings
from app.database import get_async_db
from app.models import Animal, Document, ImportHistory, Metric, MetricResult, Study
from app.schemas.study import (
    MetricResultInput,
    MetricResultOut,
    StudyCreate,
    StudyListOut,
    StudyOut,
    StudyUpdate,
)
from app.services.import_service import compute_file_hash

router = APIRouter()

_ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".webp"}
_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".webp"}


@router.get("/studies", response_model=list[StudyListOut])
async def list_studies(
    animal_id: int | None = Query(None),
    study_type: str | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    sort: str | None = Query(None),
    db=Depends(get_async_db),
):
    """История исследований с фильтрацией и сортировкой."""
    conditions = []
    if animal_id is not None:
        conditions.append(Study.animal_id == animal_id)
    if study_type is not None:
        conditions.append(Study.study_type == study_type)
    if date_from is not None:
        conditions.append(Study.performed_at >= date_from)
    if date_to is not None:
        conditions.append(Study.performed_at <= date_to)

    stmt = select(Study)
    if conditions:
        stmt = stmt.where(and_(*conditions))

    # Сортировка
    if sort == "collected":
        stmt = stmt.order_by(Study.collected_at.desc())
    else:
        stmt = stmt.order_by(Study.performed_at.desc())

    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/studies/{study_id}", response_model=StudyOut)
async def get_study(study_id: int, db=Depends(get_async_db)):
    stmt = (
        select(Study)
        .options(
            selectinload(Study.metric_results).selectinload(MetricResult.metric),
            selectinload(Study.documents),
        )
        .where(Study.id == study_id)
    )
    result = await db.execute(stmt)
    study = result.scalars().first()
    if not study:
        raise HTTPException(status_code=404, detail="Исследование не найдено")
    return _study_to_out(study)


@router.post("/studies/{study_id}/documents", status_code=201)
async def add_study_documents(
    study_id: int,
    files: list[UploadFile] = File(...),
    db=Depends(get_async_db),
):
    """Добавить к существующему исследованию файлы (PDF/скриншоты/фото)."""
    study = await db.get(Study, study_id)
    if not study:
        raise HTTPException(status_code=404, detail="Исследование не найдено")

    saved = 0
    for file in files:
        filename = file.filename or ""
        ext = os.path.splitext(filename)[1].lower()
        if ext not in _ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Неподдерживаемый формат файла: {filename or '(без имени)'}",
            )

        file_bytes = await file.read()
        file_hash = compute_file_hash(file_bytes)

        existing = await db.execute(
            select(ImportHistory).where(ImportHistory.file_hash == file_hash)
        )
        if existing.scalars().first():
            raise HTTPException(
                status_code=409,
                detail=f"Файл уже был импортирован ранее: {filename}",
            )

        permanent_name = f"animal_{study.animal_id}_{uuid.uuid4().hex}{ext}"
        with open(settings.UPLOADS_DIR / permanent_name, "wb") as f:
            f.write(file_bytes)

        db.add(
            Document(
                animal_id=study.animal_id,
                study_id=study.id,
                study_date=study.performed_at,
                document_type="Фото" if ext in _IMAGE_EXTENSIONS else "Документ",
                filename=permanent_name,
            )
        )
        db.add(
            ImportHistory(
                filename=filename,
                file_hash=file_hash,
                file_path=permanent_name,
                status="success",
                study_id=study.id,
                animal_id=study.animal_id,
                imported_at=datetime.utcnow(),
            )
        )
        saved += 1

    await db.commit()
    return {"status": "ok", "study_id": study.id, "added": saved}


@router.post("/studies", response_model=StudyOut, status_code=201)
async def create_study(data: StudyCreate, db=Depends(get_async_db)):
    animal = await db.get(Animal, data.animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")

    study = Study(
        animal_id=data.animal_id,
        collected_at=data.collected_at,
        performed_at=data.performed_at,
        study_type=data.study_type,
        laboratory=data.laboratory,
        comment=data.comment,
        source_document=data.source_document,
    )
    db.add(study)
    await db.flush()  # получаем study.id

    for r in data.results:
        # Проверяем, что показатель существует
        metric = await db.get(Metric, r.metric_id)
        if not metric:
            raise HTTPException(
                status_code=400,
                detail=f"Показатель с id={r.metric_id} не найден",
            )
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

    await db.commit()

    # Перечитываем с связями
    stmt = (
        select(Study)
        .options(
            selectinload(Study.metric_results).selectinload(MetricResult.metric),
            selectinload(Study.documents),
        )
        .where(Study.id == study.id)
    )
    result = await db.execute(stmt)
    study = result.scalars().first()
    return _study_to_out(study)


@router.put("/studies/{study_id}", response_model=StudyOut)
async def update_study(
    study_id: int, data: StudyUpdate, db=Depends(get_async_db)
):
    stmt = (
        select(Study)
        .options(selectinload(Study.metric_results))
        .where(Study.id == study_id)
    )
    result = await db.execute(stmt)
    study = result.scalars().first()
    if not study:
        raise HTTPException(status_code=404, detail="Исследование не найдено")

    update_data = data.model_dump(exclude_unset=True)
    results_data = update_data.pop("results", None)

    for field, value in update_data.items():
        setattr(study, field, value)

    # Заменяем результаты, если переданы
    if results_data is not None:
        # Удаляем старые
        for old_result in list(study.metric_results):
            await db.delete(old_result)
        await db.flush()

        for r_data in results_data:
            metric = await db.get(Metric, r_data["metric_id"])
            if not metric:
                raise HTTPException(
                    status_code=400,
                    detail=f"Показатель с id={r_data['metric_id']} не найден",
                )
            new_result = MetricResult(
                study_id=study_id,
                metric_id=r_data["metric_id"],
                value=r_data.get("value"),
                unit=r_data.get("unit"),
                ref_low=r_data.get("ref_low"),
                ref_high=r_data.get("ref_high"),
                raw_value=r_data.get("raw_value"),
            )
            db.add(new_result)

    await db.commit()

    # Перечитываем с полными связями.
    # populate_existing=True заставляет перезаполнить уже загруженные в identity
    # map объекты (study и его metric_results) новыми loader-опциями — иначе
    # связь metric останется «ленивой» и доступ к ней вызовет MissingGreenlet.
    stmt_full = (
        select(Study)
        .options(
            selectinload(Study.metric_results).selectinload(MetricResult.metric),
            selectinload(Study.documents),
        )
        .where(Study.id == study_id)
        .execution_options(populate_existing=True)
    )
    result = await db.execute(stmt_full)
    study = result.scalars().first()
    return _study_to_out(study)


@router.delete("/studies/{study_id}")
async def delete_study(study_id: int, db=Depends(get_async_db)):
    study = await db.get(Study, study_id)
    if not study:
        raise HTTPException(status_code=404, detail="Исследование не найдено")

    await db.delete(study)
    await db.commit()
    return {"status": "ok", "id": study_id}


@router.get("/studies/export/csv")
async def export_studies_csv(
    animal_id: int | None = Query(None),
    study_type: str | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db=Depends(get_async_db),
):
    """Экспорт результатов исследований в CSV."""
    conditions = []
    if animal_id is not None:
        conditions.append(Study.animal_id == animal_id)
    if study_type is not None:
        conditions.append(Study.study_type == study_type)
    if date_from is not None:
        conditions.append(Study.performed_at >= date_from)
    if date_to is not None:
        conditions.append(Study.performed_at <= date_to)

    stmt = (
        select(Study)
        .options(
            selectinload(Study.metric_results).selectinload(MetricResult.metric),
            selectinload(Study.animal),
        )
        .order_by(Study.performed_at.desc())
    )
    if conditions:
        stmt = stmt.where(and_(*conditions))

    result = await db.execute(stmt)
    studies = result.scalars().all()

    output = io.StringIO()
    # BOM для корректного отображения кириллицы в Excel
    output.write("\ufeff")
    writer = csv.writer(output, delimiter=";")
    writer.writerow(
        [
            "Животное",
            "Дата взятия",
            "Дата выполнения",
            "Тип",
            "Лаборатория",
            "Показатель",
            "Значение",
            "Единица",
            "Нижняя граница",
            "Верхняя граница",
            "Исходное значение",
        ]
    )

    for study in studies:
        animal_name = study.animal.name if study.animal else ""
        collected = study.collected_at.strftime("%d.%m.%Y") if study.collected_at else ""
        performed = (
            study.performed_at.strftime("%d.%m.%Y") if study.performed_at else ""
        )
        if not study.metric_results:
            writer.writerow(
                [
                    animal_name,
                    collected,
                    performed,
                    study.study_type or "",
                    study.laboratory or "",
                    "",
                    "",
                    "",
                    "",
                    "",
                    "",
                ]
            )
        for mr in study.metric_results:
            metric_name = mr.metric.name if mr.metric else ""
            writer.writerow(
                [
                    animal_name,
                    collected,
                    performed,
                    study.study_type or "",
                    study.laboratory or "",
                    metric_name,
                    mr.value if mr.value is not None else "",
                    mr.unit or "",
                    mr.ref_low if mr.ref_low is not None else "",
                    mr.ref_high if mr.ref_high is not None else "",
                    mr.raw_value or "",
                ]
            )

    output.seek(0)
    filename = f"studies_export_{date.today().strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _study_to_out(study: Study) -> StudyOut:
    """Сериализация исследования с вложенными результатами и документами."""
    results = []
    for mr in study.metric_results:
        results.append(
            MetricResultOut(
                id=mr.id,
                study_id=mr.study_id,
                metric_id=mr.metric_id,
                metric=mr.metric,
                value=mr.value,
                unit=mr.unit,
                ref_low=mr.ref_low,
                ref_high=mr.ref_high,
                raw_value=mr.raw_value,
            )
        )

    from app.schemas.study import DocumentBrief

    documents = []
    for doc in study.documents:
        documents.append(
            DocumentBrief(
                id=doc.id,
                animal_id=doc.animal_id,
                study_id=doc.study_id,
                study_date=doc.study_date,
                document_type=doc.document_type,
                filename=doc.filename,
                created_at=doc.created_at,
            )
        )

    return StudyOut(
        id=study.id,
        animal_id=study.animal_id,
        collected_at=study.collected_at,
        performed_at=study.performed_at,
        study_type=study.study_type,
        laboratory=study.laboratory,
        comment=study.comment,
        source_document=study.source_document,
        metric_results=results,
        documents=documents,
    )
