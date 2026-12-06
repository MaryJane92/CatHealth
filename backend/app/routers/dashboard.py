"""Роутер: дашборд (настройки + данные для графиков)."""

import json
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_async_db
from app.models import DashboardSettings, MetricResult, Study
from app.schemas.dashboard import DashboardSettingsOut, DashboardState
from app.schemas.study import StudyOut
from app.routers.studies import _study_to_out

router = APIRouter()


@router.get("/dashboard/settings", response_model=DashboardSettingsOut)
async def get_dashboard_settings(db=Depends(get_async_db)):
    settings_row = await db.get(DashboardSettings, 1)
    if not settings_row:
        # Создаём пустую запись по умолчанию
        settings_row = DashboardSettings(id=1, settings_json=None)
        db.add(settings_row)
        await db.commit()
        await db.refresh(settings_row)
    return DashboardSettingsOut(
        id=settings_row.id, settings_json=settings_row.settings_json
    )


@router.put("/dashboard/settings", response_model=DashboardSettingsOut)
async def save_dashboard_settings(state: DashboardState, db=Depends(get_async_db)):
    settings_row = await db.get(DashboardSettings, 1)
    if not settings_row:
        settings_row = DashboardSettings(id=1, settings_json=None)
        db.add(settings_row)

    settings_row.settings_json = state.model_dump_json()
    await db.commit()
    await db.refresh(settings_row)
    return DashboardSettingsOut(
        id=settings_row.id, settings_json=settings_row.settings_json
    )


@router.get("/dashboard/data", response_model=list[StudyOut])
async def get_dashboard_data(
    animal_id: int = Query(...),
    metric_ids: list[int] | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    db=Depends(get_async_db),
):
    """Данные для графиков: исследования животного с фильтрацией по показателям и датам."""
    conditions = [Study.animal_id == animal_id]
    if date_from is not None:
        conditions.append(Study.performed_at >= date_from)
    if date_to is not None:
        conditions.append(Study.performed_at <= date_to)

    stmt = (
        select(Study)
        .options(
            selectinload(Study.metric_results).selectinload(MetricResult.metric),
            selectinload(Study.documents),
        )
        .where(*conditions)
        .order_by(Study.performed_at)
    )

    result = await db.execute(stmt)
    studies = result.scalars().all()

    # Если заданы конкретные metric_ids — фильтруем результаты
    if metric_ids:
        filtered = []
        for study in studies:
            study.metric_results = [
                mr for mr in study.metric_results if mr.metric_id in metric_ids
            ]
            if study.metric_results:
                filtered.append(study)
        studies = filtered

    return [_study_to_out(s) for s in studies]
