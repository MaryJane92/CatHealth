/**
 * Парсинг значения показателя, введённого пользователем.
 *
 * Значение может быть числом («149», «149,0») или соотношением/символами
 * («30:1», «>27:1»). Числа возвращаем как number (для графика), остальное —
 * null (текст сохраняется отдельно в raw_value).
 */
export function parseValueInput(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const normalized = t.replace(",", ".");
  if (/^-?\d+(\.\d+)?$/.test(normalized)) {
    const n = Number(normalized);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Текст для отображения в поле: исходный текст (если есть) или число. */
export function valueToDisplay(
  rawValue: string | null | undefined,
  value: number | null | undefined
): string {
  if (rawValue) return rawValue;
  return value != null ? String(value) : "";
}
