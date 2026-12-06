"""Роутер: Яндекс Почта."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_async_db
from app.schemas.import_schemas import (
    ImportPreview,
    MailCheckResult,
    MailMarkProcessed,
    MailMessage,
    MailProcessedResult,
)
from app.services.mail_service import (
    check_mail,
    get_processed_uids,
    mark_processed,
    preview_attachment,
)

router = APIRouter()


@router.get("/mail/check", response_model=MailCheckResult)
async def check_mail_endpoint(db: AsyncSession = Depends(get_async_db)):
    """Проверить почту — ручной запуск."""
    if not settings.mail_configured:
        raise HTTPException(
            status_code=400,
            detail="Интеграция с Яндекс Почтой не настроена. "
            "Укажите YANDEX_EMAIL и YANDEX_REFRESH_TOKEN в .env",
        )

    try:
        result = await check_mail()
        # Преобразуем from → from_ для схемы
        messages = []
        for m in result["messages"]:
            messages.append(MailMessage(**m))
        return MailCheckResult(messages=messages, total=result["total"])
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка проверки почты: {e}")


@router.get("/mail/preview", response_model=ImportPreview)
async def preview_attachment_endpoint(
    uid: int = Query(...),
    filename: str = Query(...),
    db: AsyncSession = Depends(get_async_db),
):
    """Получить распознанные данные из вложения письма."""
    if not settings.mail_configured:
        raise HTTPException(
            status_code=400,
            detail="Интеграция с Яндекс Почтой не настроена",
        )

    try:
        preview = await preview_attachment(uid, filename, db)
        return preview
    except RuntimeError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Ошибка обработки вложения: {e}"
        )


@router.post("/mail/processed")
async def mark_processed_endpoint(data: MailMarkProcessed):
    """Отметить письмо как обработанное."""
    mark_processed(data.uid)
    return {"status": "ok", "uid": data.uid}


@router.get("/mail/processed", response_model=MailProcessedResult)
async def processed_list_endpoint():
    """Список уже обработанных писем (UIDs)."""
    uids = get_processed_uids()
    return MailProcessedResult(uids=uids)
