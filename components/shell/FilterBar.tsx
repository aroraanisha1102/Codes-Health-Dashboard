"use client";

import type { FilterOptions, Filters } from "@/lib/types";
import { toQuery } from "@/lib/filters";
import { useNav } from "./NavContext";

const LEVEL_OPTS = ["All", "Pilot", "Key", "General", "Small"] as const;
const TIER_OPTS = [
  ["All", "All tiers"],
  ["T1", "T1 · Standard"],
  ["T2", "T2 · Difficult facility"],
  ["T3", "T3 · Urgent"],
] as const;

export function FilterBar({ filters, options }: { filters: Filters; options: FilterOptions }) {
  const { navigate } = useNav();
  const set = (patch: Partial<Filters>) => navigate(toQuery({ ...filters, ...patch }));
  const isOrg = filters.view === "org";

  return (
    <div className="mx-auto flex max-w-[1440px] flex-wrap items-end gap-x-6 gap-y-3 px-8 py-3">
      <div role="group" aria-label="View" className="flex self-stretch border border-line-dark">
        {(["org", "individual"] as const).map((v) => {
          const active = filters.view === v;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={active}
              onClick={() => set({ view: v })}
              className={`eyebrow px-4 py-2 transition-colors ${
                active ? "bg-ink-2 text-terra-light shadow-[inset_0_-2px_0_var(--color-terra)]" : "text-cream hover:bg-ink-2"
              }`}
            >
              {v === "org" ? "Org" : "Individual"}
            </button>
          );
        })}
      </div>

      {isOrg && (
        <Select
          id="f-range"
          label="Date range"
          value={String(filters.range)}
          onChange={(v) => set({ range: Number(v) as Filters["range"] })}
          options={[
            ["4", "Last 4 weeks"],
            ["8", "Last 8 weeks"],
            ["12", "Last 12 weeks"],
          ]}
        />
      )}
      <Select
        id="f-site"
        label="Site"
        value={filters.site}
        onChange={(v) => {
          const site = v as Filters["site"];
          const teamOk = filters.team === "All" || options.teams.some((t) => t.id === filters.team && (site === "All" || t.site === site));
          set({ site, team: teamOk ? filters.team : "All", retriever: null });
        }}
        options={[
          ["All", "All sites"],
          ["US", "US · onshore"],
          ["PH", "PH · offshore"],
        ]}
      />
      <Select
        id="f-team"
        label="Team"
        value={filters.team}
        onChange={(v) => set({ team: v, retriever: null })}
        options={[["All", "All teams"], ...options.teams.map((t) => [t.id, t.name] as [string, string])]}
      />
      {isOrg ? (
        <>
          <Select
            id="f-level"
            label="Customer level"
            value={filters.level}
            onChange={(v) => set({ level: v as Filters["level"] })}
            options={LEVEL_OPTS.map((l) => [l, l === "All" ? "All levels" : l] as [string, string])}
          />
          <Select
            id="f-tier"
            label="Case tier"
            value={filters.tier}
            onChange={(v) => set({ tier: v as Filters["tier"] })}
            options={TIER_OPTS.map(([a, b]) => [a, b] as [string, string])}
          />
        </>
      ) : (
        <Select
          id="f-retriever"
          label="Retriever"
          value={filters.retriever ?? ""}
          onChange={(v) => set({ retriever: v })}
          options={options.retrievers.map((r) => [r.id, `${r.label} · ${r.site}`] as [string, string])}
          wide
        />
      )}
    </div>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  options,
  wide,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  wide?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="eyebrow text-[10px] text-faint">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`filter-select border border-line-dark bg-ink py-1.5 pl-3 text-[14px] text-cream hover:border-faint ${
          wide ? "min-w-[220px]" : "min-w-[150px]"
        }`}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}
