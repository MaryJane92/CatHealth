/**
 * Утилиты для работы с датами.
 */
import dayjs from "dayjs";
import { DATE_FORMAT, DATE_FORMAT_API } from "@/types";

/** Парсинг ISO-даты → dayjs */
export function parseDate(iso: string | null | undefined) {
  if (!iso) return null;
  return dayjs(iso);
}

/** Форматирование ISO → ДД.ММ.ГГГГ */
export function formatDate(iso: string | null | undefined): string {
  const d = parseDate(iso);
  if (!d || !d.isValid()) return "—";
  return d.format(DATE_FORMAT);
}

/** dayjs → ISO (для отправки в API) */
export function toApiDate(d: dayjs.Dayjs | null | undefined): string | null {
  if (!d || !d.isValid()) return null;
  return d.format(DATE_FORMAT_API);
}

/** Текущая дата в ISO-формате */
export function todayApi(): string {
  return dayjs().format(DATE_FORMAT_API);
}

/** Вычисление возраста животного: "3 года 2 мес." */
export function formatAge(birthIso: string | null | undefined): string {
  const birth = parseDate(birthIso);
  if (!birth || !birth.isValid()) return "—";
  const now = dayjs();
  const years = now.diff(birth, "year");
  const months = now.diff(birth.add(years, "year"), "month");
  const parts: string[] = [];
  if (years > 0) {
    parts.push(`${years} ${pluralYears(years)}`);
  }
  if (months > 0) {
    parts.push(`${months} мес.`);
  }
  if (parts.length === 0) {
    const days = now.diff(birth, "day");
    return days <= 0 ? "меньше дня" : `${days} дн.`;
  }
  return parts.join(" ");
}

function pluralYears(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "год";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "года";
  return "лет";
}
