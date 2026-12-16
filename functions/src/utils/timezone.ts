// ============================================
// SCRIPTUREQUEST — Server Timezone & Day-Key Utilities
// Authoritative day-boundary calculations based on
// each user's saved IANA timezone, with explicit fallback.
// ============================================

export const DEFAULT_TIMEZONE = 'UTC';

/**
 * Validates whether a value is a recognized IANA timezone string
 * (e.g. "Africa/Lagos", "America/New_York", "UTC").
 */
export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string') return false;
  const trimmed = tz.trim();
  if (!trimmed || trimmed.length > 100) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves a caller/stored timezone into a safe IANA timezone.
 * Missing or invalid values explicitly fall back to DEFAULT_TIMEZONE ('UTC').
 */
export function resolveTimeZone(tz: unknown): { timeZone: string; usedFallback: boolean } {
  if (isValidTimeZone(tz)) {
    return { timeZone: tz.trim(), usedFallback: false };
  }
  return { timeZone: DEFAULT_TIMEZONE, usedFallback: true };
}

/**
 * Returns the calendar date string (YYYY-MM-DD) for the given instant
 * in the specified IANA timezone.
 */
export function getDateKeyForTimeZone(date: Date, timeZone: string): string {
  const resolved = resolveTimeZone(timeZone).timeZone;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: resolved,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    return date.toISOString().split('T')[0];
  }
  return `${year}-${month}-${day}`;
}

/**
 * Given a YYYY-MM-DD date key, returns the previous calendar day's YYYY-MM-DD
 * using pure calendar math (immune to DST shifts).
 */
export function getPreviousDateKey(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new Error(`Invalid dateKey format: ${dateKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const prev = new Date(Date.UTC(year, month - 1, day - 1));
  return prev.toISOString().split('T')[0];
}

/**
 * Given a YYYY-MM-DD date key, returns the next calendar day's YYYY-MM-DD.
 */
export function getNextDateKey(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new Error(`Invalid dateKey format: ${dateKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return next.toISOString().split('T')[0];
}

function getLocalWallClockMs(instantMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(instantMs));

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
}

/**
 * Computes the exact UTC epoch milliseconds of the next local midnight
 * in the given IANA timezone (with safe UTC fallback).
 */
export function getNextMidnightMsForTimeZone(date: Date, timeZone: string): number {
  const resolved = resolveTimeZone(timeZone).timeZone;
  const todayKey = getDateKeyForTimeZone(date, resolved);
  const tomorrowKey = getNextDateKey(todayKey);
  const [y, m, d] = tomorrowKey.split('-').map(Number);
  const targetWallMs = Date.UTC(y, m - 1, d, 0, 0, 0);

  let guess = targetWallMs;
  for (let i = 0; i < 3; i += 1) {
    const actualWallMs = getLocalWallClockMs(guess, resolved);
    const diff = targetWallMs - actualWallMs;
    if (diff === 0) break;
    guess += diff;
  }
  return guess;
}
