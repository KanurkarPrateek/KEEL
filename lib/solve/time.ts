export const HOUR = 3600_000;
export const DAY = 24 * HOUR;

export const iso = (d: Date | number) => new Date(d).toISOString();

export function daysBetween(fromISO: string, toISO: string): number {
  return (new Date(toISO).getTime() - new Date(fromISO).getTime()) / DAY;
}

export function addDays(fromISO: string, days: number): string {
  return iso(new Date(fromISO).getTime() + days * DAY);
}

export function addHours(fromISO: string, hours: number): string {
  return iso(new Date(fromISO).getTime() + hours * HOUR);
}

/** Whole days from `now` until `target`, floored at 0. Used for deadline maths. */
export function daysUntil(nowISO: string, targetISO: string): number {
  return Math.max(0, daysBetween(nowISO, targetISO));
}

export function fmtShort(isoStr: string): string {
  const d = new Date(isoStr);
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

export function fmtINR(n: number): string {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}
