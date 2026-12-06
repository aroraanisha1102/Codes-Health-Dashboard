import type { CustomerLevel, Filters, RangeWeeks, Site, Tier } from "./types";
import { LEVELS, TIERS } from "./types";

export const DEFAULT_FILTERS: Filters = {
  view: "org",
  range: 12,
  site: "All",
  team: "All",
  level: "All",
  tier: "All",
  retriever: null,
};

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Parse URL search params into validated filters. Unknown values fall back to defaults. */
export function parseFilters(raw: Raw): Filters {
  const view = one(raw.view) === "individual" ? "individual" : "org";
  const rangeN = Number(one(raw.range));
  const range: RangeWeeks = rangeN === 4 || rangeN === 8 ? rangeN : 12;
  const siteRaw = one(raw.site);
  const site: Site | "All" = siteRaw === "US" || siteRaw === "PH" ? siteRaw : "All";
  const teamRaw = one(raw.team);
  const team = teamRaw && /^T\d{2}$/.test(teamRaw) ? teamRaw : "All";
  const levelRaw = one(raw.level) as CustomerLevel | undefined;
  const level = levelRaw && LEVELS.includes(levelRaw) ? levelRaw : "All";
  const tierRaw = one(raw.tier) as Tier | undefined;
  const tier = tierRaw && TIERS.includes(tierRaw) ? tierRaw : "All";
  const rRaw = one(raw.r);
  const retriever = rRaw && /^R\d{3}$/.test(rRaw) ? rRaw : null;
  return { view, range, site, team, level, tier, retriever };
}

/** Serialize filters to a query string, omitting defaults. */
export function toQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.view !== "org") p.set("view", f.view);
  if (f.range !== 12) p.set("range", String(f.range));
  if (f.site !== "All") p.set("site", f.site);
  if (f.team !== "All") p.set("team", f.team);
  if (f.level !== "All") p.set("level", f.level);
  if (f.tier !== "All") p.set("tier", f.tier);
  if (f.retriever) p.set("r", f.retriever);
  const s = p.toString();
  return s ? `?${s}` : "";
}
