import { Suspense } from "react";
import { getFilterOptions, getIndividualView, getOrgView } from "@/lib/data";
import { parseFilters } from "@/lib/filters";
import { TopBar } from "@/components/shell/TopBar";
import { NavProvider, PendingArea } from "@/components/shell/NavContext";
import { OrgDashboard } from "@/components/org/OrgDashboard";
import { IndividualDashboard } from "@/components/individual/IndividualDashboard";
import { LoadingShell } from "@/components/shell/LoadingShell";

export default function Page(props: PageProps<"/">) {
  return (
    <Suspense fallback={<LoadingShell />}>
      <Dashboard searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const filters = parseFilters(await searchParams);
  const options = await getFilterOptions(filters);

  if (filters.view === "individual") {
    const view = await getIndividualView(filters);
    return (
      <NavProvider>
        <TopBar filters={{ ...filters, retriever: view?.retriever.id ?? null }} options={options} asOf="Fri Dec 4, 2026" />
        <PendingArea>
          {view ? (
            <IndividualDashboard view={view} />
          ) : (
            <p className="mx-auto max-w-[1440px] px-8 py-16 text-muted">No retrievers match these filters.</p>
          )}
        </PendingArea>
      </NavProvider>
    );
  }

  const view = await getOrgView(filters);
  return (
    <NavProvider>
      <TopBar filters={filters} options={options} asOf={view.asOfLabel + ", 2026"} />
      <PendingArea>
        <OrgDashboard view={view} filters={filters} />
      </PendingArea>
    </NavProvider>
  );
}
