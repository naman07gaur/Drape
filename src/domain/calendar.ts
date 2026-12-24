/**
 * Calendar helpers (spec §8.11). Dates are plain calendar days ("YYYY-MM-DD"),
 * never instants, so a planned outfit doesn't move between days across time zones.
 */

export const CALENDAR_STATUSES = ["planned", "worn", "skipped"] as const;
export type CalendarStatus = (typeof CALENDAR_STATUSES)[number];

export const CALENDAR_STATUS_LABELS: Record<CalendarStatus, string> = {
  planned: "Planned",
  worn: "Worn",
  skipped: "Didn't wear",
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

export const MIN_DATE = "2000-01-01";
export const MAX_DATE = "2100-12-31";

/** True for a real calendar date in the supported range. */
export function isValidDay(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === mo - 1 &&
    date.getUTCDate() === d &&
    value >= MIN_DATE &&
    value <= MAX_DATE
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toDay(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Today's date in an IANA time zone (falls back to UTC for unknown zones). */
export function todayIn(timeZone: string | null | undefined, now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    if (isValidDay(parts)) return parts;
  } catch {
    // fall through
  }
  return toDay(now);
}

export type Month = { year: number; month: number }; // month: 1-12

export function parseMonth(value: string | undefined, fallback: Month): Month {
  const m = value ? MONTH_RE.exec(value) : null;
  if (!m) return fallback;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12 || year < 2000 || year > 2100) return fallback;
  return { year, month };
}

export const monthKey = ({ year, month }: Month) => `${year}-${pad(month)}`;
export const monthOfDay = (day: string): Month => ({
  year: Number(day.slice(0, 4)),
  month: Number(day.slice(5, 7)),
});

export function addMonths({ year, month }: Month, delta: number): Month {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function addDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return toDay(d);
}

/**
 * Weeks (Monday first) covering the month, padded with days from the
 * neighbouring months. Each week has exactly 7 days.
 */
export function monthGrid({ year, month }: Month): { day: string; inMonth: boolean }[][] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7; // Monday = 0
  const start = addDays(toDay(first), -offset);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weeks = Math.ceil((offset + daysInMonth) / 7);
  const grid: { day: string; inMonth: boolean }[][] = [];
  for (let w = 0; w < weeks; w++) {
    const week: { day: string; inMonth: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(start, w * 7 + i);
      week.push({ day, inMonth: Number(day.slice(5, 7)) === month });
    }
    grid.push(week);
  }
  return grid;
}

export function formatDay(day: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...opts,
  });
}

export function formatMonth({ year, month }: Month): string {
  return new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
}

/** Planned entries in the past that the user hasn't confirmed either way. */
export function needsConfirmation(entry: { status: CalendarStatus; day: string }, today: string) {
  return entry.status === "planned" && entry.day < today;
}
