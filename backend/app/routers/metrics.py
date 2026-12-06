"""Роутер: справочник показателей (CRUD + массовый импорт из CSV)."""

import csv
import io

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import select, or_, func

from app.database import get_async_db
from app.models import Metric, MetricResult
from app.schemas.metric import (
    MetricCreate,
    MetricImportResult,
    MetricOut,
    MetricUpdate,
)

router = APIRouter()

# Алиасы колонок CSV (англ. и рус., регистронезависимо)
_HEADER_ALIASES = {
    "name": {"name", "название", "показатель", "наименование", "metric"},
    "synonyms": {"synonyms", "синонимы", "синоним"},
    "category": {"category", "категория"},
    "unit": {"unit", "единица", "единицы", "единица измерения", "ед."},
    "alternative_units": {
        "alternative_units",
        "альтернативные единицы",
        "альт. единицы",
    },
}

# Порядок колонок, если в CSV нет заголовка
_POSITIONAL_COLUMNS = ["name", "synonyms", "category", "unit", "alternative_units"]


def _parse_metrics_csv(content: bytes) -> tuple[list[dict], list[str]]:
    """Разбор CSV в список словарей показателей + список ошибок по строкам."""
    text = content.decode("utf-8-sig", errors="replace")

    # Определяем разделитель (; , или табуляция)
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=";,\t")
        delimiter = dialect.delimiter
    except csv.Error:
        delimiter = ";"

    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    rows = [row for row in reader if any(cell.strip() for cell in row)]
    if not rows:
        return [], ["Файл пуст"]

    # Определяем, есть ли заголовок
    first = [cell.strip().lower() for cell in rows[0]]
    header_map: dict[int, str] | None = None
    if first and first[0] in _HEADER_ALIASES["name"]:
        header_map = {}
        for idx, col in enumerate(first):
            for field, aliases in _HEADER_ALIASES.items():
                if col in aliases:
                    header_map[idx] = field
                    break
        data_rows = rows[1:]
    else:
        data_rows = rows

    metrics: list[dict] = []
    errors: list[str] = []

    for row_idx, row in enumerate(data_rows, start=1):
        data: dict[str, str] = {}
        if header_map is not None:
            for idx, col in enumerate(row):
                field = header_map.get(idx)
                if field:
                    data[field] = col.strip()
        else:
            for idx, col in enumerate(row[: len(_POSITIONAL_COLUMNS)]):
                data[_POSITIONAL_COLUMNS[idx]] = col.strip()

        name = data.get("name", "").strip()
        if not name:
            errors.append(f"Строка {row_idx}: не указано название показателя")
            continue
        if len(name) > 150:
            errors.append(f"Строка {row_idx}: название длиннее 150 символов")
            continue

        metrics.append(
            {
                "name": name,
                "synonyms": data.get("synonyms", "").strip() or None,
                "category": data.get("category", "").strip() or None,
                "unit": data.get("unit", "").strip() or None,
                "alternative_units": data.get("alternative_units", "").strip() or None,
            }
        )

    return metrics, errors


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
    # Проверка уникальности имени (без учёта регистра, в т.ч. кириллицы)
    existing = await db.execute(select(Metric.name))
    if any((n or "").lower() == data.name.lower() for n in existing.scalars().all()):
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
        dup = await db.execute(select(Metric.name).where(Metric.id != metric_id))
        if any(
            (n or "").lower() == update_data["name"].lower()
            for n in dup.scalars().all()
        ):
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

    # Проверяем, используется ли показатель в результатах исследований
    count_result = await db.execute(
        select(func.count())
        .select_from(MetricResult)
        .where(MetricResult.metric_id == metric_id)
    )
    if (count_result.scalar() or 0) > 0:
        raise HTTPException(
            status_code=409,
            detail="Нельзя удалить показатель: он используется в результатах исследований",
        )

    await db.delete(metric)
    await db.commit()
    return {"status": "ok", "id": metric_id}


@router.post("/metrics/import-csv", response_model=MetricImportResult)
async def import_metrics_csv(
    file: UploadFile = File(...), db=Depends(get_async_db)
):
    """Массовая загрузка показателей из CSV.

    Колонки (с заголовком или в порядке): name, synonyms, category, unit,
    alternative_units. Дубликаты (по названию, без учёта регистра) пропускаются.
    """
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Загрузите файл в формате CSV")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Файл пуст")

    metrics, errors = _parse_metrics_csv(content)

    # Существующие названия. Сравнение без учёта регистра делаем в Python,
    # т.к. SQLite lower() не приводит кириллицу к нижнему регистру.
    existing_result = await db.execute(select(Metric.name))
    existing_names = {n.lower() for n in existing_result.scalars().all() if n}

    created = 0
    skipped = 0
    seen_in_file: set[str] = set()

    for m in metrics:
        key = m["name"].lower()
        if key in seen_in_file or key in existing_names:
            skipped += 1
            continue
        seen_in_file.add(key)
        existing_names.add(key)
        db.add(Metric(**m))
        created += 1

    await db.commit()

    return MetricImportResult(created=created, skipped=skipped, errors=errors)
