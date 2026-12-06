"""Роутер: животные (CRUD + архивирование)."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_async_db
from app.models import Animal
from app.schemas.animal import (
    AnimalArchive,
    AnimalCreate,
    AnimalOut,
    AnimalUpdate,
)

router = APIRouter()


def _to_out(animal: Animal) -> AnimalOut:
    """Сериализация животного."""
    return AnimalOut.model_validate(animal)


@router.get("", response_model=list[AnimalOut])
async def list_animals(
    include_archived: bool = Query(False),
    db=Depends(get_async_db),
):
    """Список животных. По умолчанию архивные скрыты."""
    stmt = select(Animal)
    if not include_archived:
        stmt = stmt.where(Animal.is_archived == False)  # noqa: E712
    stmt = stmt.order_by(Animal.name)
    result = await db.execute(stmt)
    animals = result.scalars().all()
    return [_to_out(a) for a in animals]


@router.get("/{animal_id}", response_model=AnimalOut)
async def get_animal(animal_id: int, db=Depends(get_async_db)):
    animal = await db.get(Animal, animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")
    return _to_out(animal)


@router.post("", response_model=AnimalOut, status_code=201)
async def create_animal(data: AnimalCreate, db=Depends(get_async_db)):
    animal = Animal(
        name=data.name,
        birth_date=data.birth_date,
        sex=data.sex,
        diagnoses=data.diagnoses,
        is_archived=False,
    )
    db.add(animal)
    await db.commit()
    await db.refresh(animal)
    return _to_out(animal)


@router.put("/{animal_id}", response_model=AnimalOut)
async def update_animal(animal_id: int, data: AnimalUpdate, db=Depends(get_async_db)):
    animal = await db.get(Animal, animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(animal, field, value)

    await db.commit()
    await db.refresh(animal)
    return _to_out(animal)


@router.patch("/{animal_id}/archive", response_model=AnimalOut)
async def archive_animal(
    animal_id: int, data: AnimalArchive, db=Depends(get_async_db)
):
    animal = await db.get(Animal, animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")

    animal.is_archived = data.is_archived
    await db.commit()
    await db.refresh(animal)
    return _to_out(animal)


@router.delete("/{animal_id}")
async def delete_animal(animal_id: int, db=Depends(get_async_db)):
    """Полное удаление животного (каскадно)."""
    animal = await db.get(Animal, animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")

    await db.delete(animal)
    await db.commit()
    return {"status": "ok", "id": animal_id}
