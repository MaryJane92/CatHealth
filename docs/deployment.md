# Cat Health Tracker — запуск и развёртывание

## Где работает проект

Проект **не разворачивается на внешнем сервере**. Это локальное приложение,
которое запускается на компьютере пользователя (Windows) и открывается в
браузере.

Нет Docker, нет nginx, нет CI/CD. Запуск — вручную двумя процессами.

## Точки доступа (после запуска)

| Адрес | Что это |
|-------|---------|
| http://localhost:5173 | интерфейс (Vite dev-сервер) |
| http://127.0.0.1:8000/docs | Swagger UI (API) |
| http://127.0.0.1:8000/api/health | health-check API |

## Требования

- Python 3.11+
- Node.js 18+ (LTS)
- Tesseract OCR (внешний бинарник, для OCR)

## Конфигурация

Файл `.env` в корне проекта (шаблон — `.env.example`). Ключевые переменные:

| Переменная | Назначение |
|-----------|------------|
| `DB_PATH` | путь к SQLite (по умолчанию `data/cat_health.db`) |
| `UPLOADS_DIR` | папка файлов (по умолчанию `uploads`) |
| `DATA_DIR` | папка данных (по умолчанию `data`) |
| `TESSERACT_CMD` | полный путь к `tesseract.exe`, если не в PATH |
| `YANDEX_EMAIL`, `YANDEX_CLIENT_ID`, `YANDEX_CLIENT_SECRET`, `YANDEX_REFRESH_TOKEN` | интеграция Яндекс Почты (OAuth2) |
| `YANDEX_IMAP_HOST` / `YANDEX_IMAP_PORT` | `imap.yandex.ru` / `993` |

`DATABASE_URL` и `ASYNC_DATABASE_URL` формируются автоматически из `DB_PATH`.

## Запуск (dev)

### Backend
```powershell
cd "d:\Cat healt\backend"
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend
```powershell
cd "d:\Cat healt\frontend"
npm run dev
```

Vite проксирует `/api/*` → `http://127.0.0.1:8000` (см. `vite.config.ts`).

## Сборка frontend (production)

```powershell
cd "d:\Cat healt\frontend"
npm run build     # tsc -b && vite build → dist/
```

`dist/` в репозиторий не попадает (в `.gitignore`). Отдельного static-сервера для
`dist/` на текущий момент нет — в основном используется dev-режим.

## Данные на диске

| Путь | Содержимое |
|------|------------|
| `data/cat_health.db` | основная БД |
| `data/mail_processed.db` | служебная БД почты (обработанные UID) |
| `data/backups/` | резервные копии (ZIP) |
| `uploads/` | загруженные документы (PDF/изображения) |
| `uploads/_temp/` | временные файлы до подтверждения импорта |

`data/*.db` и `uploads/*` — в `.gitignore` (не версионируются).

## Резервное копирование и восстановление

- В приложении: раздел «Резервное копирование» (`/backup`).
- `POST /api/backup/create` — ZIP с `data/cat_health.db` + `uploads/`.
- `POST /api/backup/restore` — восстановление из ZIP (с защитой от path traversal).
- Файлы бэкапов: `data/backups/backup_YYYYMMDD_HHMMSS.zip`.

## Сохранение в Git

Скрипт `save.ps1` в корне — быстрый `git add -A && commit && push`:

```powershell
.\save.ps1 -Message "Описание изменений"
```

## Логи

- `backend-dev.log`, `frontend-dev.log` — в корне проекта (вывод процессов при
  фоновом запуске).

## Частые проблемы

| Проблема | Решение |
|----------|---------|
| `Port 8000 already in use` | убить процесс на порту или запустить на другом порту |
| OCR не работает | указать `TESSERACT_CMD` в `.env` |
| Данные не загружаются в UI | не запущен backend |
| После удаления `data/cat_health.db` | таблицы пересоздаются автоматически при старте |
