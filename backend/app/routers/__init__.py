"""Пакет роутеров Cat Health Tracker."""

from app.routers import (
    animals,
    backup,
    dashboard,
    diagnostics,
    documents,
    imports,
    infections,
    mail,
    metrics,
    studies,
    weights,
)

__all__ = [
    "animals",
    "weights",
    "metrics",
    "studies",
    "documents",
    "dashboard",
    "imports",
    "backup",
    "mail",
    "diagnostics",
    "infections",
]
