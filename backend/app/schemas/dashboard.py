"""Pydantic-схемы: дашборд."""

from datetime import date
from typing import List, Optional

from pydantic import BaseModel, ConfigDict


class DashboardState(BaseModel):
    animal_id: Optional[int] = None
    metric_ids: List[int] = []
    period_from: Optional[date] = None
    period_to: Optional[date] = None


class DashboardSettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int = 1
    settings_json: Optional[str] = None
