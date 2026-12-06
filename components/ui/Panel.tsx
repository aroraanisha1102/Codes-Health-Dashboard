import type { ReactNode } from "react";
import { getMetric } from "@/lib/metrics";
import { InfoButton } from "./InfoButton";

/** White card with an eyebrow title, (i) definition, optional caption and scope note. */
export function Panel({
  metric,
  title,
  caption,
  scope,
  className = "",
  children,
  right,
}: {
  metric: string;
  title?: string;
  caption?: string;
  scope?: string;
  className?: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  const label = title ?? getMetric(metric)?.label ?? metric;
  return (
    <section className={`flex min-w-0 flex-col border border-line bg-panel p-6 ${className}`} aria-label={label}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="eyebrow text-terra-ink">{label}</h3>
            <InfoButton metric={metric} />
          </div>
          {caption && <p className="mt-1.5 text-[13px] text-muted">{caption}</p>}
          {scope && <p className="mt-1 font-mono text-[11px] text-muted">{scope}</p>}
        </div>
        {right && <div className="flex shrink-0 flex-col items-end gap-1">{right}</div>}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

export function SectionHeading({ id, index, title, kicker }: { id?: string; index: string; title: string; kicker?: string }) {
  return (
    <div id={id} className="mt-14 mb-5 flex scroll-mt-6 items-end justify-between gap-6 border-b border-line pb-3 first:mt-0">
      <h2 className="display text-[30px] font-light text-ink">
        <span className="mr-4 font-mono text-[13px] tracking-normal text-terra-ink align-middle">{index}</span>
        {title}
      </h2>
      {kicker && <p className="max-w-[520px] text-right text-[13px] text-muted">{kicker}</p>}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; kind?: "bar" | "line" | "dash" | "area" }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-2">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {it.kind === "line" ? (
            <span className="inline-block h-[2px] w-4" style={{ background: it.color }} aria-hidden />
          ) : it.kind === "dash" ? (
            <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: it.color }} aria-hidden />
          ) : (
            <span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: it.color }} aria-hidden />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  );
}
