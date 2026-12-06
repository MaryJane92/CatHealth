"""Пакет ORM-моделей Cat Health Tracker.

Все сущности привязаны (прямо или косвенно) к животному.
"""

from app.models.animal import Animal
from app.models.weight_measurement import WeightMeasurement
from app.models.metric import Metric
from app.models.study import Study
from app.models.metric_result import MetricResult
from app.models.document import Document
from app.models.dashboard_settings import DashboardSettings
from app.models.import_history import ImportHistory
from app.models.diagnostic import Diagnostic
from app.models.infection import Infection

__all__ = [
    "Animal",
    "WeightMeasurement",
    "Metric",
    "Study",
    "MetricResult",
    "Document",
    "DashboardSettings",
    "ImportHistory",
    "Diagnostic",
    "Infection",
]
