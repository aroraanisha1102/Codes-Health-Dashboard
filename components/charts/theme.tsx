"use client";

import type { ReactNode } from "react";

/** One chart style everywhere: same axis font, colors, gridlines and tooltip. */
export const C = {
  terra: "#C0693F",
  steel: "#3D6F9E",
  kraft: "#A47551",
  ink: "#1C1C1A",
  ink2: "#3A3833",
  muted: "#6B665C",
  faint: "#A39E92",
  grid: "#ECE8DF",
  line: "#E3DED3",
  sage: "#5E7A5A",
  sageWash: "#E7EDE4",
  rust: "#A4442B",
  terraWash: "#F2D9CB",
};

/** sequential terracotta ramp, light → dark (ordered things: stages, cohorts) */
export const TERRA_RAMP = ["#EBCDBB", "#DCAA8C", "#CE8A63", "#C0693F", "#99502E", "#6E3820"];
export const STAGE_COLORS = { request: "#E3B79C", retrieval: "#C0693F", review: "#8F4A2A", delivery: "#55301F" };

export const AXIS_TICK = { fontSize: 12, fill: C.muted, fontFamily: "var(--font-inter), Inter, sans-serif" };
export const xAxisProps = {
  tick: AXIS_TICK,
  tickLine: false,
  axisLine: { stroke: C.line },
  tickMargin: 8,
} as const;
export const yAxisProps = {
  tick: AXIS_TICK,
  tickLine: false,
  axisLine: false,
  width: 44,
  tickMargin: 6,
} as const;
export const gridProps = { stroke: C.grid, vertical: false } as const;
export const refLabel = (value: string, position: "insideTopLeft" | "insideTopRight" | "insideBottomRight" | "top" | "right" | "insideTop" = "insideTopRight") => ({
  value,
  position,
  fill: C.ink2,
  fontSize: 12,
  fontFamily: "var(--font-inter), Inter, sans-serif",
});

/** Wraps every chart: a fixed height and an accessible text summary. */
export function ChartFrame({ summary, height = 260, children }: { summary: string; height?: number; children: ReactNode }) {
  return (
    <figure role="img" aria-label={summary} className="m-0 w-full" style={{ height }}>
      {children}
    </figure>
  );
}

type TipRow = { name?: string | number; value?: unknown; color?: string; dataKey?: unknown; payload?: Record<string, unknown> };

/** Shared tooltip: white card, thin border, mono numbers. */
export function ChartTooltip({
  active,
  payload,
  label,
  format,
  title,
}: {
  active?: boolean;
  payload?: readonly TipRow[];
  label?: string | number;
  format?: (v: number, name: string) => string;
  title?: (label: string | number | undefined, payload?: readonly TipRow[]) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[160px] border border-line bg-panel px-3 py-2.5 shadow-[0_6px_18px_rgba(28,28,26,0.08)]">
      <p className="eyebrow mb-1.5 text-[10px] text-terra-ink">{title ? title(label, payload) : label}</p>
      <ul className="space-y-1">
        {payload
          .filter((p) => p.value !== null && p.value !== undefined)
          .map((p, i) => (
            <li key={i} className="flex items-center justify-between gap-4 text-[12px] text-ink-2">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-[2px]" style={{ background: p.color }} aria-hidden />
                {String(p.name)}
              </span>
              <span className="tnum font-mono text-ink">
                {format ? format(Number(p.value), String(p.name)) : String(p.value)}
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}
