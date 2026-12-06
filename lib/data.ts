/**
 * THE data access module. UI code calls only these functions.
 *
 * Today: a seeded mock dataset (data/generate.ts), built once per server instance.
 * To use real data: replace `loadDataset()` so it returns the same `Dataset` shape
 * (from your warehouse, CRM export or API). Nothing in /components changes.
 * At real volumes, move the aggregation in lib/views/* into SQL and return the
 * same OrgView / IndividualView shapes.
 */
import { generateDataset } from "../data/generate";
import type { Dataset, FilterOptions, Filters, IndividualView, OrgView } from "./types";
import { buildOrgView } from "./views/org";
import { buildIndividualView, eligibleRetrievers } from "./views/individual";

let cached: Dataset | null = null;

export async function loadDataset(): Promise<Dataset> {
  if (!cached) cached = generateDataset();
  return cached;
}

export async function getFilterOptions(filters: Filters): Promise<FilterOptions> {
  const d = await loadDataset();
  return {
    teams: d.teams
      .filter((t) => filters.site === "All" || t.site === filters.site)
      .map((t) => ({ id: t.id, name: t.name, site: t.site })),
    retrievers: eligibleRetrievers(d, filters).map((r) => ({ id: r.id, label: r.label, site: r.site, teamId: r.teamId })),
  };
}

export async function getOrgView(filters: Filters): Promise<OrgView> {
  return buildOrgView(await loadDataset(), filters);
}

export async function getIndividualView(filters: Filters): Promise<IndividualView | null> {
  return buildIndividualView(await loadDataset(), filters);
}

export async function getDataLabel(): Promise<string> {
  return (await loadDataset()).meta.generatedWith;
}
