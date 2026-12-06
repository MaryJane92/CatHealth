"""Справочник диагностики (методы исследований и диагностики)."""

from typing import Optional

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models._mixins import TimestampMixin


class Diagnostic(Base, TimestampMixin):
    """Справочник диагностических исследований и методов.

    Хранит название, синонимы (для сопоставления), категорию, единицу
    измерения и альтернативные единицы.
    """

    __tablename__ = "diagnostics"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    name: Mapped[str] = mapped_column(String(150), nullable=False, unique=True)
    # Синонимы через разделитель (запятая / перевод строки)
    synonyms: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # Категория: напр. "Лабораторная диагностика", "Визуальная диагностика"
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    unit: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    alternative_units: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    def __repr__(self) -> str:
        return f"<Diagnostic id={self.id} name={self.name!r}>"
