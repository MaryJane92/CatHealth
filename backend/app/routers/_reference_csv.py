"""Общий парсер CSV для справочников (диагностика, инфекции).

Колонки: название, синонимы, категория, единица, альт. единицы.
"""

import csv
import io

_HEADER_ALIASES = {
    "name": {
        "name",
        "название",
        "показатель",
        "наименование",
        "заболевание",
        "исследование",
        "метод",
        "инфекция",
    },
    "synonyms": {"synonyms", "синонимы", "синоним"},
    "category": {"category", "категория"},
    "unit": {"unit", "единица", "единицы", "единица измерения", "ед."},
    "alternative_units": {
        "alternative_units",
        "альтернативные единицы",
        "альт. единицы",
    },
}

_POSITIONAL_COLUMNS = ["name", "synonyms", "category", "unit", "alternative_units"]


def parse_reference_csv(content: bytes) -> tuple[list[dict], list[str]]:
    """Разбор CSV в список словарей записей + список ошибок по строкам."""
    text = content.decode("utf-8-sig", errors="replace")

    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=";,\t")
        delimiter = dialect.delimiter
    except csv.Error:
        delimiter = ";"

    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    rows = [row for row in reader if any(cell.strip() for cell in row)]
    if not rows:
        return [], ["Файл пуст"]

    first = [cell.strip().lower() for cell in rows[0]]
    header_map: dict[int, str] | None = None
    if first and first[0] in _HEADER_ALIASES["name"]:
        header_map = {}
        for idx, col in enumerate(first):
            for field, aliases in _HEADER_ALIASES.items():
                if col in aliases:
                    header_map[idx] = field
                    break
        data_rows = rows[1:]
    else:
        data_rows = rows

    records: list[dict] = []
    errors: list[str] = []

    for row_idx, row in enumerate(data_rows, start=1):
        data: dict[str, str] = {}
        if header_map is not None:
            for idx, col in enumerate(row):
                field = header_map.get(idx)
                if field:
                    data[field] = col.strip()
        else:
            for idx, col in enumerate(row[: len(_POSITIONAL_COLUMNS)]):
                data[_POSITIONAL_COLUMNS[idx]] = col.strip()

        name = data.get("name", "").strip()
        if not name:
            errors.append(f"Строка {row_idx}: не указано название")
            continue
        if len(name) > 150:
            errors.append(f"Строка {row_idx}: название длиннее 150 символов")
            continue

        records.append(
            {
                "name": name,
                "synonyms": data.get("synonyms", "").strip() or None,
                "category": data.get("category", "").strip() or None,
                "unit": data.get("unit", "").strip() or None,
                "alternative_units": data.get("alternative_units", "").strip()
                or None,
            }
        )

    return records, errors
