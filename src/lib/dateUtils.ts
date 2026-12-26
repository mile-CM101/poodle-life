const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Local date formatted as YYYY-MM-DD (avoids UTC drift from toISOString). */
export function getLocalDateYmd(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Local date formatted as YYYY/MM/DD (avoids UTC drift from toISOString). */
export function getLocalDateSlash(date: Date = new Date()): string {
  return `${date.getFullYear()}/${pad2(date.getMonth() + 1)}/${pad2(date.getDate())}`;
}

/** Local year-month formatted as YYYY/MM. */
export function getLocalMonthSlash(date: Date = new Date()): string {
  return `${date.getFullYear()}/${pad2(date.getMonth() + 1)}`;
}

/** Normalize separators ("-" / ".") to "/" and zero-pad YYYY/MM/DD dates. */
export function normalizeDateSlash(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const replaced = trimmed.replace(/[.-]/g, "/");
  const match = replaced.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return replaced;
  const [, year, month, day] = match;
  return `${year}/${pad2(Number(month))}/${pad2(Number(day))}`;
}

/** Validate that raw represents a real calendar date (YYYY/MM/DD or YYYY-MM-DD). */
export function isValidDateSlash(raw: string): boolean {
  const normalized = normalizeDateSlash(raw);
  const match = normalized.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    year < 1900 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const dt = new Date(year, month - 1, day);
  return (
    dt.getFullYear() === year &&
    dt.getMonth() === month - 1 &&
    dt.getDate() === day
  );
}
