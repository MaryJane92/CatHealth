# Cat Health Tracker — архитектура

## Стек технологий

### Backend (`backend/`)
| Компонент | Технология |
|-----------|------------|
| Язык | Python 3.11+ |
| Веб-фреймворк | FastAPI 0.115.6 |
| Сервер | uvicorn 0.34.0 |
| ORM | SQLAlchemy 2.0 (async) + aiosqlite |
| Миграции | Alembic 1.14.0 |
| Валидация/конфиг | Pydantic 2.10 + pydantic-settings |
| PDF | PyMuPDF 1.25.2, pdfplumber 0.11.4 |
| OCR | pytesseract + pdf2image + Pillow (Tesseract — внешний бинарник) |
| Почта | imap-tools (IMAP) + httpx (OAuth2) |
| Загрузка файлов | python-multipart |

### Frontend (`frontend/`)
| Компонент | Технология |
|-----------|------------|
| Язык | TypeScript 5.7 |
| Фреймворк | React 18.3 |
| Сборка | Vite 6 |
| UI-библиотека | Ant Design 5 + @ant-design/icons |
| Графики | Recharts 2 |
| Серверное состояние | TanStack Query 5 |
| HTTP | axios |
| Роутинг | react-router-dom 7 |
| Даты | dayjs |

### База данных
- SQLite (файл `data/cat_health.db`).
- Отдельная служебная БД для почты: `data/mail_processed.db` (не через ORM).

## Структура папок

```
d:/Cat healt/
├── backend/
│   ├── alembic/                  # миграции (env.py, versions/)
│   ├── alembic.ini
│   ├── requirements.txt
│   ├── data/                     # БД и бэкапы (gitignored)
│   ├── uploads/                  # загруженные файлы (gitignored)
│   └── app/
│       ├── main.py               # точка входа, CORS, health-check, подключение роутеров
│       ├── config.py             # Settings (pydantic-settings), PROJECT_ROOT
│       ├── database.py           # sync/async engine, сессии, Base, get_db/get_async_db
│       ├── models/               # ORM-модели (по файлу на сущность)
│       ├── schemas/              # Pydantic-схемы (по файлу на сущность)
│       ├── routers/              # API-роутеры (по файлу на сущность)
│       └── services/
│           ├── import_service.py # распознавание и парсинг документов
│           ├── mail_service.py   # Яндекс Почта (IMAP + OAuth2)
│           └── backup_service.py # резервное копирование (ZIP)
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts            # прокси /api → 127.0.0.1:8000, alias @ → src
│   └── src/
│       ├── main.tsx / App.tsx    # вход и роутер (маршруты)
│       ├── index.css             # стили (базовый цвет #13c2c2)
│       ├── api/                  # axios-клиенты по сущностям + client.ts + queryKeys.ts
│       ├── components/           # переиспользуемые компоненты
│       ├── hooks/                # TanStack Query-хуки по сущностям
│       ├── pages/                # страницы (маршруты)
│       ├── types/                # TS-типы (index.ts)
│       └── utils/                # date.ts, error.ts, value.ts
├── data/                         # общая папка данных (БД)
├── uploads/                      # файлы документов
├── .env.example                  # шаблон настроек
├── save.ps1                      # скрипт git add+commit+push
└── README.md
```

## Ключевые зависимости между слоями

- `models/` → `database.Base`; `models/__init__.py` ре-экспортирует все модели
  (импортируется в `main.py` для регистрации таблиц).
- `schemas/` — Pydantic-модели; `_to_out`-функции в роутерах делают
  `model_validate` по ORM-объектам (поля дат — `Optional[datetime]`, не str).
- `routers/` используют `get_async_db` (async) или `get_db` (sync).
- `services/` — чистая бизнес-логика, не зависят от роутеров.

## Маршрутизация API

Роутеры подключаются в `main.py`; общий префикс `/api` (кроме `animals`).

| Роутер | Префикс в коде | Итоговые пути |
|--------|----------------|---------------|
| `animals` | `/api/animals` | `/api/animals`, `/api/animals/{id}`, `/api/animals/{id}/archive` |
| `weights` | `/api` | `/api/animals/{id}/weights`, `/api/weights`, `/api/weights/{id}` |
| `metrics` | `/api` | `/api/metrics`, `/api/metrics/import-csv`, ... |
| `diagnostics` | `/api` | `/api/diagnostics`, `/api/diagnostics/import-csv`, ... |
| `infections` | `/api` | `/api/infections`, `/api/infections/import-csv`, ... |
| `studies` | `/api` | `/api/studies`, `/api/studies/{id}`, `/api/studies/{id}/documents`, `/api/studies/export/csv` |
| `documents` | `/api` | `/api/documents`, `/api/documents/{id}`, `/api/documents/{id}/file` |
| `dashboard` | `/api` | `/api/dashboard/settings`, `/api/dashboard/data` |
| `imports` | `/api` | `/api/import/upload`, `/api/import/attach`, `/api/import/confirm`, `/api/import/history` |
| `backup` | `/api` | `/api/backup/list`, `/api/backup/create`, `/api/backup/restore` |
| `mail` | `/api` | `/api/mail/check`, `/api/mail/preview`, `/api/mail/processed` |

Health-check: `/api/health`, `/api/health/db`.

> Важно: не добавлять префикс `/api/animals` роутеру `animals` повторно — он уже
> задан в `main.py` при `include_router`.

## Фронтенд: маршруты (react-router)

| Путь | Страница |
|------|----------|
| `/`, `/animals` | `AnimalsPage` (список животных) |
| `/animals/:id` | `AnimalPage` (карточка животного) |
| `/studies`, `/studies/new` | `StudiesPage`, `StudyEditPage` |
| `/studies/:id`, `/studies/:id/edit` | `StudyViewPage`, `StudyEditPage` |
| `/references` + подстраницы | `ReferenceBooksPage`, `MetricsPage`, `DiagnosticsPage`, `InfectionsPage` |
| `/dashboard` | `DashboardPage` |
| `/documents` | `DocumentsPage` |
| `/backup` | `BackupPage` |
| `/mail` | `MailPage` |

## Внешние интеграции

1. **Tesseract OCR** — внешний бинарник (путь в `.env` `TESSERACT_CMD` или в PATH).
   Используется для сканов PDF и фотографий.
2. **Яндекс Почта** — IMAP + OAuth2 (`refresh_token` → `access_token`).
   Ключевые слова для фильтра писем: «анализ», «результат», «лаборатор» и т.д.

## Соглашения

- Базовый цвет интерфейса — бирюзовый `#13c2c2`.
- Локаль `ru_RU`, даты `ДД.ММ.ГГГГ`.
- Alias `@` → `src` (Vite и tsconfig).
- Названия сущностей: один файл модели = один файл схемы = один роутер.
