import type { Unit } from "./metrics";

const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Big number for a tile: value + unit suffix shown separately */
export function formatValue(unit: Unit, v: number | null): { value: string; suffix: string } {
  if (v === null || Number.isNaN(v)) return { value: "—", suffix: "" };
  switch (unit) {
    case "days":
      return { value: nf1.format(v), suffix: "days" };
    case "pct":
      return { value: nf1.format(v), suffix: "%" };
    case "ratio":
      return { value: nf2.format(v), suffix: "" };
    case "usd":
      return { value: usd.format(v), suffix: "" };
    case "score":
      return { value: nf1.format(v), suffix: "" };
    default:
      return { value: nf0.format(v), suffix: "" };
  }
}

export function formatShort(unit: Unit, v: number | null): string {
  const { value, suffix } = formatValue(unit, v);
  if (value === "—") return value;
  if (unit === "days") return `${value} d`;
  return suffix === "%" ? `${value}%` : value;
}

/** signed delta text, e.g. "+0.4 d", "−1.2 pts" */
export function formatDelta(unit: Unit, d: number | null): string {
  if (d === null || Number.isNaN(d)) return "—";
  const sign = d > 0 ? "+" : d < 0 ? "−" : "±";
  const a = Math.abs(d);
  switch (unit) {
    case "days":
      return `${sign}${nf1.format(a)} d`;
    case "pct":
      return `${sign}${nf1.format(a)} pts`;
    case "ratio":
      return `${sign}${nf2.format(a)}`;
    case "usd":
      return `${sign}${usd.format(a)}`;
    default:
      return `${sign}${nf0.format(a)}`;
  }
}

export const fmtInt = (v: number) => nf0.format(v);
export const fmt1 = (v: number) => nf1.format(v);
export const fmtPct = (v: number | null) => (v === null ? "—" : `${nf1.format(v)}%`);
export const fmtUsd = (v: number) => usd.format(v);

/* ── calendar (UTC, deterministic) ── */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function dayToDate(day0: string, day: number): Date {
  const base = Date.UTC(+day0.slice(0, 4), +day0.slice(5, 7) - 1, +day0.slice(8, 10));
  return new Date(base + Math.floor(day) * 86400000);
}
export const fmtDate = (d: Date) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
export const fmtDayDate = (d: Date) => `${DAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
export const fmtMonth = (d: Date) => MONTHS[d.getUTCMonth()];
export const fmtLong = (d: Date) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
