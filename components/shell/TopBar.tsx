import type { FilterOptions, Filters } from "@/lib/types";
import { FilterBar } from "./FilterBar";

export function TopBar({ filters, options, asOf }: { filters: Filters; options: FilterOptions; asOf: string }) {
  return (
    <header className="bg-ink text-cream">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-8 pt-5 pb-4">
        <div className="flex items-baseline gap-4">
          <h1 className="display text-[26px] font-light text-cream">
            Codes Health <span className="text-terra-light">·</span> Retrieval Ops
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="font-mono text-[12px] text-faint">As of {asOf}</span>
          <span
            className="border border-terra-light/70 px-2.5 py-1 font-mono text-[12px] text-terra-light"
            role="note"
          >
            Sample data. Not Codes actuals.
          </span>
        </div>
      </div>
      <div className="border-t border-line-dark">
        <FilterBar filters={filters} options={options} />
      </div>
    </header>
  );
}
