import type { ClosedCase, Dataset, Filters, OpenCase, Retriever, WeekPoint } from "../types";
import { dayToDate, fmtDate } from "../format";

export const median = (a: number[]): number | null => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const quantile = (a: number[], q: number): number | null => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
export const mean = (a: number[]): number | null => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export const share = (n: number, d: number): number | null => (d ? (100 * n) / d : null);
export const round1 = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);
export const round2 = (v: number | null) => (v === null ? null : Math.round(v * 100) / 100);

export const weekOf = (day: number) => Math.floor(day / 7);
export const tat = (c: ClosedCase) => c.closedDay - c.createdDay;

export function weekPoint(d: Dataset, w: number): WeekPoint {
  return { week: w, label: fmtDate(dayToDate(d.meta.day0, w * 7)) };
}

export function rangeWeeks(d: Dataset, f: Filters): number[] {
  const W = d.meta.currentWeek;
  return Array.from({ length: f.range }, (_, i) => W - f.range + 1 + i).filter((w) => w >= d.meta.firstWeek);
}

/** case filter: site, team, customer level, tier */
export function caseMatch(f: Filters) {
  return (c: ClosedCase | OpenCase) =>
    (f.site === "All" || c.site === f.site) &&
    (f.team === "All" || c.teamId === f.team) &&
    (f.level === "All" || c.level === f.level) &&
    (f.tier === "All" || c.tier === f.tier);
}

/** people filter: site and team only */
export function personMatch(f: Filters) {
  return (r: Retriever) => (f.site === "All" || r.site === f.site) && (f.team === "All" || r.teamId === f.team);
}

export const isActiveAt = (r: Retriever, w: number) => r.hireWeek <= w && (r.exitWeek === null || r.exitWeek > w);
export const tenureWeek = (r: Retriever, w: number) => w - r.hireWeek + 1;

/** expected weekly ramp factor by tenure week (week 1 = training, full pace from week 6) */
export const RAMP = (tw: number) => [0, 0, 0.35, 0.6, 0.8, 0.92][tw] ?? 1;
export const FULL_PACE_CASES = 9;

export function groupBy<T, K>(items: T[], key: (t: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const it of items) {
    const k = key(it);
    const arr = m.get(k);
    if (arr) arr.push(it);
    else m.set(k, [it]);
  }
  return m;
}
