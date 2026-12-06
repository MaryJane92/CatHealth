"""Роутер: справочник инфекций (CRUD + массовый импорт из CSV)."""

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import or_, select

from app.database import get_async_db
from app.models import Infection
from app.routers._reference_csv import parse_reference_csv
from app.schemas.infection import (
    InfectionCreate,
    InfectionImportResult,
    InfectionOut,
    InfectionUpdate,
)

router = APIRouter()


@router.get("/infections", response_model=list[InfectionOut])
async def list_infections(search: str | None = Query(None), db=Depends(get_async_db)):
    stmt = select(Infection).order_by(Infection.name)
    if search:
        pattern = f"%{search}%"
        stmt = stmt.where(
            or_(
                Infection.name.ilike(pattern),
                Infection.synonyms.ilike(pattern),
                Infection.category.ilike(pattern),
            )
        )
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/infections/{infection_id}", response_model=InfectionOut)
async def get_infection(infection_id: int, db=Depends(get_async_db)):
    obj = await db.get(Infection, infection_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Запись не найдена")
    return obj


@router.post("/infections", response_model=InfectionOut, status_code=201)
async def create_infection(data: InfectionCreate, db=Depends(get_async_db)):
    existing = await db.execute(select(Infection.name))
    if any((n or "").lower() == data.name.lower() for n in existing.scalars().all()):
        raise HTTPException(
            status_code=409, detail="Запись с таким названием уже существует"
        )

    obj = Infection(**data.model_dump())
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj


@router.put("/infections/{infection_id}", response_model=InfectionOut)
async def update_infection(
    infection_id: int, data: InfectionUpdate, db=Depends(get_async_db)
):
    obj = await db.get(Infection, infection_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Запись не найдена")

    update_data = data.model_dump(exclude_unset=True)
    if "name" in update_data and update_data["name"]:
        dup = await db.execute(
            select(Infection.name).where(Infection.id != infection_id)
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


@router.delete("/infections/{infection_id}")
async def delete_infection(infection_id: int, db=Depends(get_async_db)):
    obj = await db.get(Infection, infection_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Запись не найдена")

    await db.delete(obj)
    await db.commit()
    return {"status": "ok", "id": infection_id}


@router.post("/infections/import-csv", response_model=InfectionImportResult)
async def import_infections_csv(
    file: UploadFile = File(...), db=Depends(get_async_db)
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Загрузите файл в формате CSV")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Файл пуст")

    records, errors = parse_reference_csv(content)

    existing_result = await db.execute(select(Infection.name))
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
        db.add(Infection(**r))
        created += 1

    await db.commit()
    return InfectionImportResult(created=created, skipped=skipped, errors=errors)
