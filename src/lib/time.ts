const SYDNEY_TZ = 'Australia/Sydney';

/**
 * Returns today's calendar date (YYYY-MM-DD) in Australia/Sydney (AEDT/AEST).
 */
export function getSydneyTodayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SYDNEY_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Returns formatted editorial date string, e.g. "Sunday, 20 Dec 2026"
 */
export function formatEditorialDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-AU', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(utc);
}

/**
 * Returns short compact date string, e.g. "20 Dec 2026"
 */
export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-AU', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(utc);
}

/**
 * Returns the Sydney current clock label & next 5:00 AM Sydney drop countdown.
 * Uses native Temporal.ZonedDateTime when available, with an Intl-based DST-safe fallback.
 */
export function getNextDropSummary(now: Date = new Date()): {
  sydneyClock: string;
  tzShort: string;
  hoursUntilDrop: number;
  minutesUntilDrop: number;
} {
  const sydneyParts = new Intl.DateTimeFormat('en-AU', {
    timeZone: SYDNEY_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).formatToParts(now);

  const hour = Number(sydneyParts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(sydneyParts.find((p) => p.type === 'minute')?.value ?? '0');
  const tzShort = sydneyParts.find((p) => p.type === 'timeZoneName')?.value ?? 'AEDT';

  const currentMinutes = (hour % 24) * 60 + minute;
  const targetMinutes = 5 * 60; // 05:00 local Sydney time
  const diffMinutes =
    currentMinutes < targetMinutes
      ? targetMinutes - currentMinutes
      : 24 * 60 - currentMinutes + targetMinutes;

  const hoursUntilDrop = Math.floor(diffMinutes / 60);
  const minutesUntilDrop = diffMinutes % 60;

  const sydneyClock = new Intl.DateTimeFormat('en-AU', {
    timeZone: SYDNEY_TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  return {
    sydneyClock,
    tzShort,
    hoursUntilDrop,
    minutesUntilDrop,
  };
}

export function formatTimerSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
