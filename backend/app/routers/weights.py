"""Роутер: измерения веса."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select

from app.database import get_async_db
from app.models import Animal, WeightMeasurement
from app.schemas.weight import WeightCreate, WeightOut, WeightUpdate

router = APIRouter()


@router.get("/animals/{animal_id}/weights", response_model=list[WeightOut])
async def list_weights_by_animal(animal_id: int, db=Depends(get_async_db)):
    animal = await db.get(Animal, animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")

    stmt = (
        select(WeightMeasurement)
        .where(WeightMeasurement.animal_id == animal_id)
        .order_by(WeightMeasurement.measured_at)
    )
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/weights", response_model=WeightOut, status_code=201)
async def create_weight(data: WeightCreate, db=Depends(get_async_db)):
    animal = await db.get(Animal, data.animal_id)
    if not animal:
        raise HTTPException(status_code=404, detail="Животное не найдено")

    weight = WeightMeasurement(
        animal_id=data.animal_id,
        measured_at=data.measured_at,
        value_kg=data.value_kg,
    )
    db.add(weight)
    await db.commit()
    await db.refresh(weight)
    return weight


@router.put("/weights/{weight_id}", response_model=WeightOut)
async def update_weight(
    weight_id: int, data: WeightUpdate, db=Depends(get_async_db)
):
    weight = await db.get(WeightMeasurement, weight_id)
    if not weight:
        raise HTTPException(status_code=404, detail="Измерение не найдено")

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(weight, field, value)

    await db.commit()
    await db.refresh(weight)
    return weight


@router.delete("/weights/{weight_id}")
async def delete_weight(weight_id: int, db=Depends(get_async_db)):
    weight = await db.get(WeightMeasurement, weight_id)
    if not weight:
        raise HTTPException(status_code=404, detail="Измерение не найдено")

    await db.delete(weight)
    await db.commit()
    return {"status": "ok", "id": weight_id}
