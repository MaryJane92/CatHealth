"""Точка входа FastAPI-приложения Cat Health Tracker.

Middleware, обработчики исключений, health-check, подключение роутеров.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.database import async_engine, AsyncSessionLocal, Base
import app.models  # noqa: F401 — ensures all models are registered


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Жизненный цикл приложения."""
    # Создаём таблицы при первом запуске (если БД пуста)
    async with async_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    # Завершение: закрываем ресурсы
    await app.state.async_engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    debug=settings.DEBUG,
    lifespan=lifespan,
)

# Сохраняем ссылку на async engine для disposal при завершении
app.state.async_engine = async_engine


# ── CORS для локального frontend (Vite dev server) ───────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Health-check endpoints ───────────────────────────────────────────

@app.get("/api/health")
async def health_check():
    """Проверка работоспособности API."""
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.VERSION,
    }


@app.get("/api/health/db")
async def health_check_db():
    """Проверка доступности базы данных."""
    async with AsyncSessionLocal() as db:
        result = await db.execute(text("SELECT 1"))
        value = result.scalar()
        return {
            "status": "ok" if value == 1 else "error",
            "database": str(settings.DB_PATH),
        }


# ── Роутеры ──────────────────────────────────────────────────────────
from app.routers import (  # noqa: E402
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

app.include_router(animals.router, prefix="/api/animals", tags=["animals"])
app.include_router(weights.router, prefix="/api", tags=["weights"])
app.include_router(metrics.router, prefix="/api", tags=["metrics"])
app.include_router(studies.router, prefix="/api", tags=["studies"])
app.include_router(documents.router, prefix="/api", tags=["documents"])
app.include_router(dashboard.router, prefix="/api", tags=["dashboard"])
app.include_router(imports.router, prefix="/api", tags=["import"])
app.include_router(backup.router, prefix="/api", tags=["backup"])
app.include_router(mail.router, prefix="/api", tags=["mail"])
app.include_router(diagnostics.router, prefix="/api", tags=["diagnostics"])
app.include_router(infections.router, prefix="/api", tags=["infections"])
