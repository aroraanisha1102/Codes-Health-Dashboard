import type { KpiValue } from "@/lib/types";
import { getMetric } from "@/lib/metrics";
import { formatDelta, formatValue } from "@/lib/format";
import { InfoButton } from "./InfoButton";
import { Sparkline } from "./Sparkline";
import { StatusChip } from "./StatusChip";

/** KPI tile: value, target, delta vs last period, sparkline. Optional context row (e.g. team median). */
export function KpiTile({ kpi, context }: { kpi: KpiValue; context?: { label: string; value: string }[] }) {
  const def = getMetric(kpi.metric);
  const { value, suffix } = formatValue(def.unit, kpi.value);
  const target = kpi.targetText ?? def.targetLabel ?? (def.target !== undefined ? String(def.target) : null);
  const arrow = kpi.delta === null || kpi.delta === 0 ? "" : kpi.delta > 0 ? "▲" : "▼";
  return (
    <article className="flex min-w-0 flex-col border border-line bg-panel px-5 pt-4 pb-4" aria-label={def.label}>
      <div className="flex items-center gap-2">
        <h3 className="eyebrow truncate text-terra-ink" title={def.label}>
          {def.label}
        </h3>
        <InfoButton metric={kpi.metric} align={kpi.metric === "humanShare" || kpi.metric === "headcount" ? "right" : "left"} />
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="tnum leading-none text-ink">
          <span className="text-[40px] font-light tracking-tight">{value}</span>
          {suffix && <span className="ml-1 text-[16px] text-muted">{suffix}</span>}
        </p>
        <Sparkline data={kpi.spark} />
      </div>

      <p className="mt-2 min-h-[18px] text-[13px] text-ink-2">{kpi.secondary ?? " "}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line pt-3">
        <span className="text-[12px] text-muted">
          Target <span className="text-ink">{target ?? "—"}</span>
        </span>
        <StatusChip status={kpi.status} text={kpi.statusText} />
      </div>
      <p className="mt-1.5 font-mono text-[11.5px] text-muted">
        <span aria-hidden className="mr-1 text-[9px]">{arrow}</span>
        {formatDelta(def.unit === "people" ? "count" : def.unit, kpi.delta)} {kpi.deltaLabel}
      </p>
      {context && (
        <dl className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-2">
          {context.map((c) => (
            <div key={c.label}>
              <dt className="text-[11px] text-muted">{c.label}</dt>
              <dd className="tnum font-mono text-[13px] text-ink">{c.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}
