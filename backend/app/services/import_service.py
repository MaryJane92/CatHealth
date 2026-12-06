"""Сервис импорта: извлечение текста и парсинг результатов анализов.

Поддерживаются:
— Текстовые PDF (pdfplumber)
— Сканы PDF и фото (pytesseract через pdf2image / Pillow)

Парсинг извлекает:
— Предполагаемое животное (по имени в тексте)
— Даты исследования
— Показатели, значения, единицы
— Референсные интервалы
— Сопоставление со справочником по синонимам

Важные принципы:
— Не подменяем нераспознанные значения предполагаемыми числами.
— Не объединяем показатели при неоднозначном соответствии.
— Возвращаем метаданные об уверенности.
"""

import hashlib
import io
import re
from datetime import date
from typing import List, Optional, Tuple

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Animal, Metric
from app.schemas.import_schemas import ImportPreview
from app.schemas.study import MetricResultInput


# ── Извлечение текста ────────────────────────────────────────────────


def _extract_pdf_text_and_tables(pdf_path) -> Tuple[str, List]:
    """Извлечение текста и таблиц из PDF (pdfplumber).

    Возвращает (text, tables). Таблицы — это список таблиц, каждая из которых
    представляет собой список строк, а строка — список ячеек.
    """
    import pdfplumber

    text_parts: List[str] = []
    tables: List = []
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text() or ""
                text_parts.append(page_text)
                for table in page.extract_tables() or []:
                    if table:
                        tables.append(table)
    except Exception:
        pass

    text = "\n".join(text_parts).strip()
    return text, tables


def extract_text_from_pdf(pdf_path) -> str:
    """Извлечение текста из PDF: сначала pdfplumber, при пустом результате — OCR."""
    text, _ = _extract_pdf_text_and_tables(pdf_path)

    # Если текстового слоя нет или он слишком короткий — используем OCR
    if len(text) < 50:
        text_ocr = _ocr_pdf(pdf_path)
        if text_ocr:
            text = text_ocr

    return text


def _ocr_pdf(pdf_path) -> str:
    """OCR сканированного PDF через pytesseract + pdf2image."""
    try:
        import pytesseract
        from pdf2image import convert_from_path

        if settings.TESSERACT_CMD:
            pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD

        images = convert_from_path(str(pdf_path), dpi=200)
        parts: List[str] = []
        for img in images:
            parts.append(pytesseract.image_to_string(img, lang="rus+eng"))
        return "\n".join(parts).strip()
    except Exception:
        return ""


def extract_text_from_image(image_path) -> str:
    """OCR изображения через pytesseract."""
    try:
        import pytesseract
        from PIL import Image

        if settings.TESSERACT_CMD:
            pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD

        img = Image.open(image_path)
        return pytesseract.image_to_string(img, lang="rus+eng").strip()
    except Exception:
        return ""


def extract_text(file_path) -> str:
    """Универсальное извлечение текста по расширению файла."""
    path = str(file_path)
    lower = path.lower()

    if lower.endswith(".pdf"):
        return extract_text_from_pdf(file_path)
    elif lower.endswith((".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".webp")):
        return extract_text_from_image(file_path)
    else:
        return ""


# ── Хеш файла ────────────────────────────────────────────────────────


def compute_file_hash(file_bytes: bytes) -> str:
    """SHA-256 хеш содержимого файла."""
    return hashlib.sha256(file_bytes).hexdigest()


# ── Парсинг ──────────────────────────────────────────────────────────


# Паттерны дат: ДД.ММ.ГГГГ, ДД-ММ-ГГГГ, ГГГГ-ММ-ДД
_DATE_PATTERNS = [
    r"\b(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})\b",
    r"\b(\d{4})-(\d{1,2})-(\d{1,2})\b",
]

# Ключевые слова для определения описательного исследования (УЗИ)
_DESCRIPTIVE_KEYWORDS = [
    "узи",
    "ультразвук",
    "эхо",
    "ультразвуковое исследование",
    "заключение",
    "эхогенность",
    "эхоструктура",
]

# Ключевые слова, исключающие анализ крови (значит — описательный документ)
_BLOOD_KEYWORDS = [
    "гемоглобин",
    "эритроцит",
    "лейкоцит",
    "тромбоцит",
    "гематокрит",
    "биохимия",
    "альт",
    "аст",
    "мочевина",
    "креатинин",
    "глюкоз",
    "билирубин",
    "общий анализ",
]


def _parse_dates(text: str) -> Tuple[Optional[date], Optional[date]]:
    """Извлечение дат из текста. Возвращает (дата_взятия, дата_выполнения)."""
    dates_found: List[date] = []

    for pattern in _DATE_PATTERNS:
        for match in re.finditer(pattern, text):
            groups = match.groups()
            try:
                if len(groups[0]) == 4:  # YYYY-MM-DD
                    d = date(int(groups[0]), int(groups[1]), int(groups[2]))
                else:  # DD.MM.YYYY
                    day, month, year = int(groups[0]), int(groups[1]), int(groups[2])
                    if month > 12:
                        day, month = month, day
                    d = date(year, month, day)
                dates_found.append(d)
            except (ValueError, IndexError):
                continue

    if not dates_found:
        return None, None

    dates_found = sorted(set(dates_found))
    if len(dates_found) == 1:
        return dates_found[0], dates_found[0]
    return dates_found[0], dates_found[-1]


def _detect_is_descriptive(text: str) -> bool:
    """Определяет, является ли документ описательным (УЗИ), а не анализом крови."""
    lower = text.lower()
    has_descriptive = any(kw in lower for kw in _DESCRIPTIVE_KEYWORDS)
    has_blood = any(kw in lower for kw in _BLOOD_KEYWORDS)
    return has_descriptive and not has_blood


def _detect_animal(text: str, animals: List[Animal]) -> Tuple[Optional[int], Optional[str], bool]:
    """Сопоставление животного по имени в тексте.

    Возвращает (animal_id, animal_name, confident).
    """
    lower = text.lower()
    candidates = []

    for animal in animals:
        name_lower = animal.name.lower().strip()
        if not name_lower:
            continue
        if name_lower in lower:
            candidates.append(animal)

    if len(candidates) == 1:
        return candidates[0].id, candidates[0].name, True
    elif len(candidates) > 1:
        # Неоднозначность — не выбираем автоматически
        return None, candidates[0].name, False
    return None, None, False


def _detect_study_type(text: str) -> Optional[str]:
    """Определение типа исследования по ключевым словам."""
    lower = text.lower()
    if any(kw in lower for kw in ["биохим"]):
        return "Биохимия крови"
    if any(kw in lower for kw in ["общий анализ крови", "оак", "гемограмма"]):
        return "Общий анализ крови"
    if any(kw in lower for kw in ["общий анализ мочи", "оам"]):
        return "ОАМ"
    if any(kw in lower for kw in ["узи", "ультразвук"]):
        return "УЗИ"
    if any(kw in lower for kw in ["цитолог"]):
        return "Цитология"
    return None


def _detect_laboratory(text: str) -> Optional[str]:
    """Попытка определить лабораторию по ключевым словам."""
    lower = text.lower()
    lab_keywords = [
        "гемотест",
        "инвитро",
        "сидоров",
        "ветеринарная лаборатория",
        "ветлаб",
        "provet",
        "провет",
        "hedvet",
        "хедвет",
    ]
    for kw in lab_keywords:
        if kw in lower:
            # Пытаемся извлечь строку с названием
            for line in text.splitlines():
                if kw in line.lower():
                    return line.strip()[:200]
            return kw
    return None


# ── Комментарий врача ────────────────────────────────────────────────

# Заголовки секций текста, по которым разбиваем документ на смысловые блоки.
# Часть секций — только границы (чтобы содержимое не «перетекало» в вывод).
_SECTION_HEADER_RE = re.compile(
    r"^\s*(описание|заключение|рекомендаци[ия]|комментарий|примечание|"
    r"интерпретаци[я]|выполнил|материал)\s*:?\s*(.*)$",
    re.IGNORECASE,
)


def _extract_comment(text: str) -> Optional[str]:
    """Извлекает основной комментарий врача из текста документа.

    Для документов без таблицы результатов (цитология, УЗИ и т.п.) врач
    оставляет описание, заключение и рекомендации. В комментарий попадает
    заключение (основной вывод) и, при наличии, комментарий/рекомендации.
    Если заключения нет — берём описание.
    """
    if not text:
        return None

    sections: dict = {}
    current: Optional[str] = None
    buf: List[str] = []

    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        m = _SECTION_HEADER_RE.match(line)
        if m:
            if current and buf:
                sections[current] = " ".join(" ".join(buf).split())
            current = m.group(1).lower()
            buf = []
            rest = m.group(2).strip()
            if rest:
                buf.append(rest)
        elif current is not None:
            buf.append(line)

    if current and buf:
        sections[current] = " ".join(" ".join(buf).split())

    parts: List[str] = []
    for key in ("заключение", "комментарий", "рекомендации", "рекомендация"):
        val = sections.get(key)
        if val and val not in parts:
            parts.append(val)

    if not parts:
        desc = sections.get("описание")
        if desc:
            parts.append(desc)

    return "\n".join(parts) if parts else None


def _extract_body(text: str) -> Optional[str]:
    """Извлекает весь текст между «шапкой» и «подвалом» документа.

    Для отчётов клиник (например, «ТрастВет») шапка — реквизиты клиники,
    владелец и строка «Пациент …»; подвал — дата, подпись врача и номер
    страницы. Возвращает тело документа (заголовок исследования, описание,
    заключение, рекомендации, примечание). Если структура «шапка/подвал» не
    распознана — возвращает None (тогда используется посекционный разбор).
    """
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if not lines:
        return None

    # Конец шапки — строка «Пациент …» в начале документа
    header_end = None
    for i, line in enumerate(lines[:15]):
        low = line.lower()
        if "пациент" in low and ("кличка" in low or "вид" in low or "масса тела" in low):
            header_end = i
    if header_end is None:
        return None

    # Возможное продолжение строки пациента (например «0 г.»)
    body_start = header_end + 1
    while body_start < len(lines):
        if re.fullmatch(r"[\d.,]+\s*(кг|г)?\.?", lines[body_start], re.IGNORECASE):
            body_start += 1
        else:
            break

    # Начало подвала — подпись врача
    doctor_idx = None
    for i in range(body_start, len(lines)):
        low = lines[i].lower()
        if any(k in low for k in ("ветеринарный врач", "врач-лаборант", "выполнил")):
            doctor_idx = i
            break
    if doctor_idx is None:
        return None

    footer_start = doctor_idx
    # Дата непосредственно перед подписью — тоже часть подвала
    if footer_start > body_start and re.fullmatch(
        r"\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4}", lines[footer_start - 1]
    ):
        footer_start -= 1

    body = lines[body_start:footer_start]
    return "\n".join(body) if body else None


# ── Парсинг строк с показателями ─────────────────────────────────────

# Строка вида:  Название    значение   единица   [низ - верх]
# или:          Название    значение   < / > / норма
_RESULT_LINE_RE = re.compile(
    r"^(.+?)\s{2,}(\S+)\s+(\S+)?\s*"  # название (2+ пробела) значение [единица]
    r"(?:(\d+[.,]?\d*)\s*[-–]\s*(\d+[.,]?\d*))?"  # референс низ-верх
    r"\s*$"
)

# Более гибкий паттерн: Название ... значение единица ... низ - верх
# Единицы: буквы (вкл. кириллицу), спецсимволы °/%^µ, комбинации через /
_FLEX_LINE_RE = re.compile(
    r"^(?P<name>.+?)\s+"
    r"(?P<value>\d+[.,]?\d*)\s*"
    r"(?P<unit>[а-яa-z°/%µμ^лl0-9]+(?:/[а-яa-z0-9]+)?)?\s*"
    r"(?:(?P<low>\d+[.,]?\d*)\s*[-–]\s*(?P<high>\d+[.,]?\d*))?"
)

# Паттерн даты — для исключения строк-дат
_DATE_LINE_RE = re.compile(r"\d{1,2}[.\-/]\d{1,2}[.\-/]\d{4}")


def _try_parse_number(s: str) -> Optional[float]:
    """Безопасный парсинг числа. Возвращает None, если не число."""
    if not s:
        return None
    s = s.replace(",", ".").strip()
    # Если есть нецифровые символы (кроме точки/минуса) — не подменяем
    if not re.match(r"^-?\d+\.?\d*$", s):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _parse_metric_lines(text: str) -> List[dict]:
    """Парсинг строк текста в словари показателей.

    Каждый dict: {name, value, unit, ref_low, ref_high, raw_value}
    """
    results: List[dict] = []
    seen_names = set()

    for line in text.splitlines():
        line = line.strip()
        if len(line) < 5:
            continue
        # Пропускаем строки без цифр
        if not re.search(r"\d", line):
            continue
        # Пропускаем строки-даты (не показатели)
        if _DATE_LINE_RE.search(line) and not re.search(r"[а-яa-z]{3,}", line, re.IGNORECASE):
            continue
        # Пропускаем строки с ключевыми словами-заголовками
        lower_line = line.lower()
        if any(kw in lower_line for kw in ["дата взятия", "дата выполнения", "кошка:", "собака:", "пациент:", "врач:", "лаборатория"]):
            continue

        match = _FLEX_LINE_RE.match(line)
        if not match:
            continue

        name = match.group("name").strip().rstrip(":").strip()
        value_str = match.group("value")
        unit = match.group("unit")
        low_str = match.group("low")
        high_str = match.group("high")

        value = _try_parse_number(value_str)
        ref_low = _try_parse_number(low_str) if low_str else None
        ref_high = _try_parse_number(high_str) if high_str else None

        # Очищаем единицу
        if unit:
            unit = unit.strip().rstrip(".").strip()

        # Пропускаем строки, где "значение" — это часть даты (ДД.ММ или ММ.ДД)
        if _DATE_LINE_RE.search(line):
            # Если в строке есть дата и нет референсного интервала — это не показатель
            if ref_low is None and ref_high is None:
                continue

        # Не подменяем нераспознанные значения
        if value is None and not value_str:
            continue

        # Название не должно быть слишком длинным (не показатель)
        if len(name) > 80:
            continue
        # Название должно содержать буквы
        if not re.search(r"[а-яa-z]", name, re.IGNORECASE):
            continue

        key = name.lower()
        if key in seen_names:
            continue
        seen_names.add(key)

        results.append(
            {
                "name": name,
                "value": value,
                "unit": unit or None,
                "ref_low": ref_low,
                "ref_high": ref_high,
                "raw_value": value_str,
            }
        )

    return results


# ── Парсинг таблиц PDF ───────────────────────────────────────────────


# Ключевые слова заголовков колонок
_HEADER_NAME_KEYWORDS = ("показатель", "наименование", "анализ", "тест", "параметр")
_HEADER_VALUE_KEYWORDS = ("результат",)
_HEADER_REF_KEYWORDS = ("референт", "референс", "интервал", "норм", "значени")


def _normalize_cell(cell) -> str:
    """Нормализация ячейки таблицы: переводы строк и лишние пробелы → один пробел."""
    if cell is None:
        return ""
    return re.sub(r"\s+", " ", str(cell)).strip()


def _find_table_columns(
    header_row: List[str],
) -> Tuple[Optional[int], Optional[int], Optional[int]]:
    """По строке-заголовку определяет колонки: (название, результат, референс)."""
    name_col = value_col = ref_col = None
    for idx, cell in enumerate(header_row):
        c = cell.lower()
        if name_col is None and any(k in c for k in _HEADER_NAME_KEYWORDS):
            name_col = idx
        elif value_col is None and any(k in c for k in _HEADER_VALUE_KEYWORDS):
            value_col = idx
        elif ref_col is None and any(k in c for k in _HEADER_REF_KEYWORDS):
            ref_col = idx
    return name_col, value_col, ref_col


def _split_name_unit(cell: str) -> Tuple[str, Optional[str]]:
    """Разделяет ячейку названия на (имя, единица).

    Единица обычно указана после последней запятой: «Аланинаминотрансфераза, МЕ/л».
    """
    cell = cell.strip()
    if "," in cell:
        name, _, unit = cell.rpartition(",")
        name = name.strip()
        unit = unit.strip()
        # Единица — короткая и содержит буквы
        if unit and len(unit) <= 20 and re.search(r"[а-яa-z]", unit, re.I):
            return name, unit
    return cell, None


def _parse_ref_range(cell: str) -> Tuple[Optional[float], Optional[float]]:
    """Разбор референсного интервала вида «низ - верх». Возвращает (low, high)."""
    cell = cell.strip()
    if not cell:
        return None, None
    m = re.match(
        r"^([<>≤≥]?)\s*(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)$", cell
    )
    if m:
        return _try_parse_number(m.group(2)), _try_parse_number(m.group(3))
    return None, None


def _parse_metric_tables(tables: List) -> List[dict]:
    """Парсинг таблиц pdfplumber в показатели.

    Надёжнее, чем разбор «сплющенного» текста: колонки уже разделены, а строка
    заголовка явно указывает, где результат, а где референсный интервал
    (в разных лабораториях их порядок различается).
    """
    results: List[dict] = []
    seen_names = set()

    for table in tables:
        if not table or len(table) < 2:
            continue

        normalized = [[_normalize_cell(c) for c in row] for row in table]

        # Ищем строку-заголовок в первых строках таблицы
        header_idx = None
        name_col = value_col = ref_col = None
        for i, row in enumerate(normalized[:5]):
            n, v, r = _find_table_columns(row)
            if n is not None and (v is not None or r is not None):
                header_idx = i
                name_col, value_col, ref_col = n, v, r
                break

        # Без распознанного заголовка колонки ненадёжны — пропускаем таблицу
        if header_idx is None or name_col is None or value_col is None:
            continue

        for row in normalized[header_idx + 1 :]:
            def _get(col: Optional[int]) -> str:
                if col is None or col >= len(row):
                    return ""
                return row[col]

            name_cell = _get(name_col)
            value_cell = _get(value_col)
            ref_cell = _get(ref_col) if ref_col is not None else ""

            name, unit = _split_name_unit(name_cell)
            if not name:
                continue
            # Название должно содержать буквы и не быть слишком длинным
            if not re.search(r"[а-яa-z]", name, re.I):
                continue
            if len(name) > 80:
                continue
            # Пропускаем строки без данных (ни результата, ни референса)
            if not value_cell and not ref_cell:
                continue

            value = _try_parse_number(value_cell)
            raw_value = value_cell or None
            ref_low, ref_high = _parse_ref_range(ref_cell)

            key = name.lower()
            if key in seen_names:
                continue
            seen_names.add(key)

            results.append(
                {
                    "name": name,
                    "value": value,
                    "unit": unit,
                    "ref_low": ref_low,
                    "ref_high": ref_high,
                    "raw_value": raw_value,
                }
            )

    return results


# ── Сопоставление со справочником ────────────────────────────────────


def _normalize_name(s: str) -> str:
    """Нормализация имени для сопоставления: регистр, ё→е, убираем дефисы."""
    return (
        s.lower()
        .strip()
        .replace("ё", "е")
        .replace("-", "")
        .replace("–", "")
        .replace("—", "")
    )


def _build_synonym_index(metrics: List[Metric]) -> List[Tuple[str, int, str]]:
    """Индекс: список (нормализованный_синоним, metric_id, metric_name)."""
    index: List[Tuple[str, int, str]] = []
    for m in metrics:
        index.append((_normalize_name(m.name), m.id, m.name))
        if m.synonyms:
            for syn in re.split(r"[,;\n]", m.synonyms):
                syn = syn.strip()
                if syn:
                    index.append((_normalize_name(syn), m.id, m.name))
    return index


# Названия, которые являются соотношениями (не отдельными показателями).
# Их нельзя сопоставлять по частичному вхождению с простыми показателями
# (иначе «Альбумин-глобулиновое соотношение» ложно совпадёт с «Альбумин»).
_RATIO_KEYWORDS = ("соотношение", "отношение", "ratio")


def _edit_distance(a: str, b: str) -> int:
    """Расстояние Левенштейна (для поиска опечаток)."""
    if a == b:
        return 0
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(
                min(
                    prev[j] + 1,  # удаление
                    cur[j - 1] + 1,  # вставка
                    prev[j - 1] + (ca != cb),  # замена
                )
            )
        prev = cur
    return prev[-1]


def _match_metric(
    parsed_name: str, synonym_index: List[Tuple[str, int, str]]
) -> Tuple[Optional[int], str]:
    """Сопоставление имени показателя со справочником.

    Возвращает (metric_id, confidence) где confidence: "high" или "low".
    При неоднозначном соответствии возвращает (None, "low").
    """
    name_lower = _normalize_name(parsed_name)
    if not name_lower:
        return None, "low"

    # Точное совпадение
    exact = [idx[1] for idx in synonym_index if idx[0] == name_lower]
    if len(exact) == 1:
        return exact[0], "high"
    if len(exact) > 1:
        return None, "low"

    # Соотношения (напр. «Соотношение Na/K») не сопоставляем по частичному вхождению
    if any(kw in name_lower for kw in _RATIO_KEYWORDS):
        return None, "low"

    # Частичное вхождение (имя показателя содержит синоним или наоборот)
    partial_matches = set()
    for syn, metric_id, metric_name in synonym_index:
        if len(syn) < 3:
            continue
        if syn in name_lower or name_lower in syn:
            partial_matches.add(metric_id)

    if len(partial_matches) == 1:
        return partial_matches.pop(), "low"
    if len(partial_matches) > 1:
        # Неоднозначное соответствие — не объединяем
        return None, "low"

    # Небольшие опечатки (напр. «Аланинаминотрасфераза» вместо
    # «Аланинаминотрансфераза») — расстояние Левенштейна ≤ 1.
    if len(name_lower) >= 6:
        fuzzy_matches = set()
        for syn, metric_id, metric_name in synonym_index:
            if len(syn) < 6:
                continue
            if abs(len(syn) - len(name_lower)) > 1:
                continue
            if _edit_distance(syn, name_lower) <= 1:
                fuzzy_matches.add(metric_id)
        if len(fuzzy_matches) == 1:
            return fuzzy_matches.pop(), "low"

    return None, "low"


# ── Главная функция парсинга ─────────────────────────────────────────


async def parse_document(
    file_path,
    file_bytes: bytes,
    original_filename: str,
    db: AsyncSession,
) -> ImportPreview:
    """Полный парсинг документа. Возвращает ImportPreview для подтверждения."""

    # Извлекаем текст и таблицы (для PDF). Таблицы дают надёжное разделение
    # колонок «название / результат / референс».
    path = str(file_path)
    text = ""
    tables: List = []
    if path.lower().endswith(".pdf"):
        text, tables = _extract_pdf_text_and_tables(file_path)
        if len(text) < 50:
            text_ocr = _ocr_pdf(file_path)
            if text_ocr:
                text = text_ocr
    else:
        text = extract_text(file_path)

    # Хеш файла
    file_hash = compute_file_hash(file_bytes)

    # Проверка описательного документа (УЗИ)
    is_descriptive = _detect_is_descriptive(text)

    # Даты
    collected_at, performed_at = _parse_dates(text)

    # Тип исследования
    study_type = _detect_study_type(text)

    # Лаборатория
    laboratory = _detect_laboratory(text)

    # Животные из БД
    animals_result = await db.execute(select(Animal))
    animals = list(animals_result.scalars().all())

    animal_id, animal_name, animal_confident = _detect_animal(text, animals)

    # Показатели из БД (для сопоставления)
    metrics_result = await db.execute(select(Metric))
    metrics = list(metrics_result.scalars().all())
    synonym_index = _build_synonym_index(metrics)

    # Парсинг: сначала таблицы (надёжно), затем текст как запасной вариант
    # (для сканов/OCR, где таблицы не извлекаются).
    parsed_lines = _parse_metric_tables(tables)
    if not parsed_lines:
        parsed_lines = _parse_metric_lines(text)

    results: List[MetricResultInput] = []
    confidence: dict[int, str] = {}  # индекс → "high"/"low"

    for idx, parsed in enumerate(parsed_lines):
        metric_id, match_confidence = _match_metric(parsed["name"], synonym_index)
        results.append(
            MetricResultInput(
                metric_id=metric_id if metric_id else 0,  # 0 = не сопоставлен
                value=parsed["value"],
                unit=parsed["unit"],
                ref_low=parsed["ref_low"],
                ref_high=parsed["ref_high"],
                raw_value=parsed["raw_value"],
            )
        )
        confidence[idx] = match_confidence if metric_id else "low"

    # Комментарий врача:
    # — если распознаны показатели (таблица результатов), берём только заключение;
    # — иначе (описательный отчёт без таблицы, например цитология) — весь текст
    #   между шапкой и подвалом документа.
    has_matched = any(r.metric_id and r.metric_id != 0 for r in results)
    if has_matched:
        comment = _extract_comment(text)
    else:
        comment = _extract_body(text) or _extract_comment(text)

    preview = ImportPreview(
        animal_id=animal_id,
        animal_name=animal_name,
        collected_at=collected_at,
        performed_at=performed_at,
        study_type=study_type,
        laboratory=laboratory,
        comment=comment,
        results=results,
        confidence=confidence,
        source_filename=original_filename,
        is_descriptive=is_descriptive,
        file_hash=file_hash,
    )

    return preview
