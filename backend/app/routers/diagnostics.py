"""Роутер: справочник диагностики (CRUD + массовый импорт из CSV)."""

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import or_, select

from app.database import get_async_db
from app.models import Diagnostic
from app.routers._reference_csv import parse_reference_csv
from app.schemas.diagnostic import (
    DiagnosticCreate,
    DiagnosticImportResult,
    DiagnosticOut,
    DiagnosticUpdate,
)

router = APIRouter()


@router.get("/diagnostics", response_model=list[DiagnosticOut])
async def list_diagnostics(search: str | None = Query(None), db=Depends(get_async_db)):
    stmt = select(Diagnostic).order_by(Diagnostic.name)
    if search:
        pattern = f"%{search}%"
        stmt = stmt.where(
            or_(
                Diagnostic.name.ilike(pattern),
                Diagnostic.synonyms.ilike(pattern),
                Diagnostic.category.ilike(pattern),
            )
        )
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/diagnostics/{diagnostic_id}", response_model=DiagnosticOut)
async def get_diagnostic(diagnostic_id: int, db=Depends(get_async_db)):
    obj = await db.get(Diagnostic, diagnostic_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Запись не найдена")
    return obj


@router.post("/diagnostics", response_model=DiagnosticOut, status_code=201)
async def create_diagnostic(data: DiagnosticCreate, db=Depends(get_async_db)):
    existing = await db.execute(select(Diagnostic.name))
    if any((n or "").lower() == data.name.lower() for n in existing.scalars().all()):
        raise HTTPException(
            status_code=409, detail="Запись с таким названием уже существует"
        )

    obj = Diagnostic(**data.model_dump())
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj


@router.put("/diagnostics/{diagnostic_id}", response_model=DiagnosticOut)
async def update_diagnostic(
    diagnostic_id: int, data: DiagnosticUpdate, db=Depends(get_async_db)
):
    obj = await db.get(Diagnostic, diagnostic_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Запись не найдена")

    update_data = data.model_dump(exclude_unset=True)
    if "name" in update_data and update_data["name"]:
        dup = await db.execute(
            select(Diagnostic.name).where(Diagnostic.id != diagnostic_id)
        )
        if any(
            (n or "").lower() == update_data["name"].lower()
            for n in dup.scalars().all()
        ):
            raise HTTPException(
                status_code=409, detail="Запись с таким названием уже существует"
            )

    for field, value in update_data.items():
        setattr(obj, field, value)

    await db.commit()
    await db.refresh(obj)
    return obj


@router.delete("/diagnostics/{diagnostic_id}")
async def delete_diagnostic(diagnostic_id: int, db=Depends(get_async_db)):
    obj = await db.get(Diagnostic, diagnostic_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Запись не найдена")

    await db.delete(obj)
    await db.commit()
    return {"status": "ok", "id": diagnostic_id}


@router.post("/diagnostics/import-csv", response_model=DiagnosticImportResult)
async def import_diagnostics_csv(
    file: UploadFile = File(...), db=Depends(get_async_db)
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Загрузите файл в формате CSV")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Файл пуст")

    records, errors = parse_reference_csv(content)

    existing_result = await db.execute(select(Diagnostic.name))
    existing_names = {n.lower() for n in existing_result.scalars().all() if n}

    created = 0
    skipped = 0
    seen_in_file: set[str] = set()

    for r in records:
        key = r["name"].lower()
        if key in seen_in_file or key in existing_names:
            skipped += 1
            continue
        seen_in_file.add(key)
        existing_names.add(key)
        db.add(Diagnostic(**r))
        created += 1

    await db.commit()
    return DiagnosticImportResult(created=created, skipped=skipped, errors=errors)
