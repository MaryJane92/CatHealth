"""Сервис интеграции с Яндекс Почтой (IMAP + OAuth2).

Подключение через OAuth2 refresh_token → access_token → IMAP-логин.
Пароль не хранится в открытом виде — используется OAuth2.

Если интеграция не настроена (нет email/refresh_token) — все методы
возвращают ошибку, имитации подключения нет.
"""

import json
import os
import sqlite3
from datetime import datetime
from typing import List, Optional, Tuple

import httpx
from imap_tools import AND, MailBox, MailMessage

from app.config import settings
from app.services.import_service import compute_file_hash, parse_document

# Путь к хранилищу обработанных UID
_PROCESSED_DB = settings.DATA_DIR / "mail_processed.db"


def _ensure_processed_db():
    """Создаёт SQLite-таблицу для отслеживания обработанных писем."""
    conn = sqlite3.connect(str(_PROCESSED_DB))
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS processed_emails (
            uid INTEGER PRIMARY KEY,
            processed_at TEXT NOT NULL,
            subject TEXT,
            from_addr TEXT
        )
        """
    )
    conn.commit()
    conn.close()


def get_processed_uids() -> List[int]:
    """Список UID уже обработанных писем."""
    _ensure_processed_db()
    conn = sqlite3.connect(str(_PROCESSED_DB))
    rows = conn.execute("SELECT uid FROM processed_emails").fetchall()
    conn.close()
    return [r[0] for r in rows]


def mark_processed(uid: int, subject: str = "", from_addr: str = ""):
    _ensure_processed_db()
    conn = sqlite3.connect(str(_PROCESSED_DB))
    conn.execute(
        "INSERT OR REPLACE INTO processed_emails (uid, processed_at, subject, from_addr) VALUES (?, ?, ?, ?)",
        (uid, datetime.utcnow().isoformat(), subject, from_addr),
    )
    conn.commit()
    conn.close()


# ── OAuth2 ───────────────────────────────────────────────────────────

YANDEX_TOKEN_URL = "https://oauth.yandex.ru/token"


async def get_access_token() -> str:
    """Получить access_token через refresh_token (OAuth2)."""
    if not settings.mail_configured:
        raise RuntimeError("Интеграция с Яндекс Почтой не настроена")

    data = {
        "grant_type": "refresh_token",
        "refresh_token": settings.YANDEX_REFRESH_TOKEN,
        "client_id": settings.YANDEX_CLIENT_ID,
        "client_secret": settings.YANDEX_CLIENT_SECRET,
    }

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            YANDEX_TOKEN_URL,
            data=data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            timeout=30,
        )
        resp.raise_for_status()
        token_data = resp.json()

    if "access_token" not in token_data:
        raise RuntimeError(f"Не удалось получить access_token: {token_data}")

    return token_data["access_token"]


# ── IMAP ─────────────────────────────────────────────────────────────

# Ключевые слова для поиска писем с результатами анализов
_RESULT_KEYWORDS = [
    "анализ",
    "результат",
    "лаборатор",
    "blood",
    "test",
    "ветеринар",
    "ветлаб",
]


def _is_result_email(subject: str, body: str) -> bool:
    """Проверка, содержит ли письмо признаки результатов анализов."""
    text = (subject + " " + body).lower()
    return any(kw in text for kw in _RESULT_KEYWORDS)


async def check_mail() -> dict:
    """Проверить почту — получить список писем с вложениями.

    Возвращает {messages: [...], total: N}.
    """
    if not settings.mail_configured:
        raise RuntimeError("Интеграция с Яндекс Почтой не настроена")

    access_token = await get_access_token()
    processed_uids = set(get_processed_uids())

    messages_out = []

    # imap_tools поддерживает OAuth2 через xoauth2
    imap_user = settings.YANDEX_EMAIL
    xoauth2 = f"user={imap_user}\x01auth=Bearer {access_token}\x01\x01"

    with MailBox(settings.YANDEX_IMAP_HOST).xoauth2(xoauth2) as mailbox:
        # Получаем все письма из INBOX
        for msg in mailbox.fetch():
            has_attachments = len(msg.attachments) > 0
            # Фильтруем: только с вложениями и/или с ключевыми словами
            body_text = msg.text or msg.html or ""
            is_result = _is_result_email(msg.subject, body_text)

            if not has_attachments and not is_result:
                continue

            attachments = [
                {"filename": a.filename, "size": len(a.payload)}
                for a in msg.attachments
            ]

            messages_out.append(
                {
                    "uid": msg.uid,
                    "subject": msg.subject or "(без темы)",
                    "from": msg.from_ or "",
                    "date": (
                        msg.date.strftime("%d.%m.%Y %H:%M")
                        if msg.date
                        else ""
                    ),
                    "has_attachments": has_attachments,
                    "attachments": attachments,
                    "processed": int(msg.uid) in processed_uids,
                }
            )

    return {"messages": messages_out, "total": len(messages_out)}


async def preview_attachment(
    uid: int, filename: str, db
) -> dict:
    """Извлечь и распознать вложение письма. Возвращает ImportPreview."""
    if not settings.mail_configured:
        raise RuntimeError("Интеграция с Яндекс Почтой не настроена")

    access_token = await get_access_token()
    imap_user = settings.YANDEX_EMAIL
    xoauth2 = f"user={imap_user}\x01auth=Bearer {access_token}\x01\x01"

    import tempfile

    with MailBox(settings.YANDEX_IMAP_HOST).xoauth2(xoauth2) as mailbox:
        msg = mailbox.fetch(AND(uid=uid), limit=1, mark_seen=False)
        msg = next(msg, None)
        if not msg:
            raise RuntimeError(f"Письмо с UID {uid} не найдено")

        # Находим вложение
        attachment = None
        for a in msg.attachments:
            if a.filename == filename:
                attachment = a
                break

        if not attachment:
            raise RuntimeError(f"Вложение '{filename}' не найдено в письме {uid}")

        # Сохраняем во временный файл
        ext = os.path.splitext(filename)[1].lower()
        with tempfile.NamedTemporaryFile(
            delete=False, suffix=ext, dir=str(settings.UPLOADS_DIR / "_temp")
        ) as tmp:
            tmp.write(attachment.payload)
            tmp_path = tmp.name

        try:
            file_bytes = attachment.payload
            preview = await parse_document(tmp_path, file_bytes, filename, db)
            return preview
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
