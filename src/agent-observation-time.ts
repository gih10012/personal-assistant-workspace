/** Display freshness only: it does not attest execution, presence or capability. */
export type ObservationAge = 'recent' | 'stale' | 'unknown';
const RECENT_MS = 5 * 60 * 1_000;
const TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

export function observationAge(timestamp: string | undefined, nowMs: number): ObservationAge {
  const parts = timestamp?.match(TIMESTAMP);
  if (!parts || parts[0] !== timestamp || !Number.isFinite(nowMs)) return 'unknown';
  const year = Number(parts[1]); const month = Number(parts[2]); const day = Number(parts[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > (daysInMonth[month - 1] ?? 0)) return 'unknown';
  const observedMs = Date.parse(parts[0]);
  if (!Number.isFinite(observedMs) || observedMs > nowMs) return 'unknown';
  return nowMs - observedMs < RECENT_MS ? 'recent' : 'stale';
}
