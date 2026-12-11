# Cat Health Tracker — база данных

## Общее

- СУБД: **SQLite**.
- Файл: `data/cat_health.db` (путь в `settings.DB_PATH`).
- Таблицы создаются автоматически при старте приложения
  (`Base.metadata.create_all` в `lifespan` в `main.py`) — для запуска Alembic
  запускать не обязательно.
- Миграции Alembic есть (`backend/alembic/`), но в рабочем запуске не
  используются.

## Движки и сессии (`app/database.py`)

- `sync_engine` + `SyncSessionLocal` — для Alembic и синхронных скриптов.
- `async_engine` + `AsyncSessionLocal` — для FastAPI runtime.
- `get_db()` — синхронная зависимость; `get_async_db()` — async-зависимость.
- `Base(DeclarativeBase)` — базовый класс всех моделей.

## Таблицы (10)

### 1. `animals` — животные
| Поле | Тип | Описание |
|------|-----|----------|
| id | int PK | |
| name | str(100) | кличка |
| birth_date | date | дата рождения |
| sex | str(10) | «м» / «ж» |
| diagnoses | text | диагнозы |
| is_archived | bool | архив (скрыт по умолчанию) |
| created_at / updated_at | datetime | (TimestampMixin) |

### 2. `weight_measurements` — измерения веса
| Поле | Тип | Описание |
|------|-----|----------|
| id | int PK | |
| animal_id | FK → animals (CASCADE) | |
| measured_at | date | дата измерения |
| value_kg | float | вес в кг |

### 3. `metrics` — справочник показателей
| Поле | Тип | Описание |
|------|-----|----------|
| id | int PK | |
| name | str(150) unique | название |
| synonyms | text | синонимы (`,`/`;`/перенос строки) |
| category | str(100) | категория |
| unit | str(50) | единица |
| alternative_units | text | альт. единицы |

### 4. `studies` — исследования
| Поле | Тип | Описание |
|------|-----|----------|
| id | int PK | |
| animal_id | FK → animals (CASCADE) | |
| collected_at | date | дата взятия материала |
| performed_at | date | дата выполнения |
| study_type | str(100) | тип |
| laboratory | str(200) | лаборатория |
| comment | text | комментарий врача |
| source_document | str(300) | исходное имя документа |

### 5. `metric_results` — результаты показателей
| Поле | Тип | Описание |
|------|-----|----------|
| id | int PK | |
| study_id | FK → studies (CASCADE) | |
| metric_id | FK → metrics (**RESTRICT**) | нельзя удалить показатель с результатами |
| value | float | числовое значение (для графиков) |
| unit | str(50) | единица |
| ref_low / ref_high | float | границы нормы |
| raw_value | text | исходная строка из документа |

### 6. `documents` — файлы
| Поле | Тип | Описание |
|------|-----|----------|
| id | int PK | |
| animal_id | FK → animals (CASCADE) | |
| study_id | FK → studies (**SET NULL**) | связь с исследованием |
| study_date | date | дата исследования |
| document_type | str(100) | тип («Анализ», «УЗИ», «Фото»...) |
| filename | str(300) | имя файла в `uploads/` |

### 7. `dashboard_settings` — настройки дашборда
Одна строка (id = 1). Поле `settings_json` (text) — сериализованное состояние.

### 8. `import_history` — журнал импорта (дедупликация)
| Поле | Тип | Описание |
|------|-----|----------|
| id | int PK | |
| filename | str(300) | имя файла |
| file_hash | str(64), index | SHA-256 содержимого |
| file_path | str(500) | путь в uploads/ |
| status | str(50) | «success» и т.п. |
| message | str(500) | ошибка/детали |
| study_id / animal_id | int | связь с созданными записями |
| imported_at | datetime | время импорта |

### 9. `diagnostics` — справочник диагностики
По структуре как `metrics` (name, synonyms, category, unit, alternative_units).

### 10. `infections` — справочник инфекций
По структуре как `metrics` (name, synonyms, category, unit, alternative_units).

## Связи и поведение при удалении

- `animals` 1:N `weight_measurements`, `studies`, `documents` — **CASCADE**.
- `studies` 1:N `metric_results` — **CASCADE**.
- `studies` 1:N `documents` — **SET NULL** (файл остаётся, теряет связь).
- `metrics` 1:N `metric_results` — **RESTRICT**.
- `diagnostics` и `infections` — standalone-справочники (без связей).

## Служебная БД почты

`data/mail_processed.db` (отдельный SQLite, не через ORM, в `mail_service.py`).
Таблица `processed_emails(uid INTEGER PRIMARY KEY, processed_at, subject, from_addr)`
— хранит UID обработанных писем для защиты от повторной обработки.

## Как работать с БД в коде

```python
# async (роутеры FastAPI)
from app.database import get_async_db, AsyncSessionLocal
# зависимость: db: AsyncSession = Depends(get_async_db)

# чтение
result = await db.execute(select(Animal))
animals = list(result.scalars().all())

# изменение
db.add(obj); await db.flush()   # получить id
await db.commit()
```

Важные моменты:
- `expire_on_commit=False` на сессиях — после `commit` атрибуты объектов не
  «протухают», но для надёжности id лучше брать через `flush()` до commit.
- SQLite + async: `connect_args={"check_same_thread": False}`.
- Поля `created_at`/`updated_at`/`imported_at` в схемах — `Optional[datetime]`
  (не str), иначе `model_validate` падает.
