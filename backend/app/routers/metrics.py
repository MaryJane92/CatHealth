"""Роутер: справочник показателей (CRUD)."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, or_, func

from app.database import get_async_db
from app.models import Metric
from app.schemas.metric import MetricCreate, MetricOut, MetricUpdate

router = APIRouter()


@router.get("/metrics", response_model=list[MetricOut])
async def list_metrics(search: str | None = Query(None), db=Depends(get_async_db)):
    stmt = select(Metric).order_by(Metric.name)
    if search:
        pattern = f"%{search}%"
        stmt = stmt.where(
            or_(
                Metric.name.ilike(pattern),
                Metric.synonyms.ilike(pattern),
                Metric.category.ilike(pattern),
            )
        )
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/metrics/{metric_id}", response_model=MetricOut)
async def get_metric(metric_id: int, db=Depends(get_async_db)):
    metric = await db.get(Metric, metric_id)
    if not metric:
        raise HTTPException(status_code=404, detail="Показатель не найден")
    return metric


@router.post("/metrics", response_model=MetricOut, status_code=201)
async def create_metric(data: MetricCreate, db=Depends(get_async_db)):
    # Проверка уникальности имени
    existing = await db.execute(
        select(Metric).where(func.lower(Metric.name) == data.name.lower())
    )
    if existing.scalars().first():
        raise HTTPException(
            status_code=409, detail="Показатель с таким именем уже существует"
        )

    metric = Metric(
        name=data.name,
        synonyms=data.synonyms,
        category=data.category,
        unit=data.unit,
        alternative_units=data.alternative_units,
    )
    db.add(metric)
    await db.commit()
    await db.refresh(metric)
    return metric


@router.put("/metrics/{metric_id}", response_model=MetricOut)
async def update_metric(
    metric_id: int, data: MetricUpdate, db=Depends(get_async_db)
):
    metric = await db.get(Metric, metric_id)
    if not metric:
        raise HTTPException(status_code=404, detail="Показатель не найден")

    update_data = data.model_dump(exclude_unset=True)
    if "name" in update_data and update_data["name"]:
        dup = await db.execute(
            select(Metric).where(
                Metric.id != metric_id,
                func.lower(Metric.name) == update_data["name"].lower(),
            )
        )
        if dup.scalars().first():
            raise HTTPException(
                status_code=409, detail="Показатель с таким именем уже существует"
            )

    for field, value in update_data.items():
        setattr(metric, field, value)

    await db.commit()
    await db.refresh(metric)
    return metric


@router.delete("/metrics/{metric_id}")
async def delete_metric(metric_id: int, db=Depends(get_async_db)):
    metric = await db.get(Metric, metric_id)
    if not metric:
        raise HTTPException(status_code=404, detail="Показатель не найден")

    await db.delete(metric)
    await db.commit()
    return {"status": "ok", "id": metric_id}
