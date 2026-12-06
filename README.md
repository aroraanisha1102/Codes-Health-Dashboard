# Retrieval Ops dashboard (sample data)

An internal operations dashboard for the Codes Health Retrieval team. It shows the operating model from the "Scaling the Retrieval Team" case. Every metric ties to a customer promise or an operating decision.

> **All numbers are mock data from a seeded generator. They are not Codes actuals.** The header says so on every page.

- **Org view:** for leadership and the Strategy & Ops Lead. It has 8 KPI tiles and an alert strip, then customer outcomes, throughput and quality, the people engine, leadership and capacity, and people + AI.
- **Individual view:** for each retriever. It shows their scorecard against targets and their own last 4 weeks, bonus tracker, growth path, queue grouped by facility, 8-week trend, training, recognition, and their lead and mentor. It shows the team median for context but never a ranking of named peers.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Recharts 3. No backend, database or auth.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

Other scripts:

```bash
npm run build        # production build (what Vercel runs)
npm run lint
npm run check:data   # prints headcount, hiring, turnaround, quality by week, to check the mock against the plan
npm run check:views  # prints the computed Org and Individual view models
```

Filters live in the URL, so any view can be shared or bookmarked, for example:
`/?site=PH&range=4`, `/?view=individual&r=R014`.

## Deploy to Vercel

1. Push this folder to a GitHub, GitLab or Bitbucket repo.
2. In Vercel, choose **Add New → Project** and import the repo. Vercel detects Next.js; keep the default settings (build `next build`, no environment variables).
3. Click **Deploy**.

Or deploy from the command line: `npx vercel` (preview) and `npx vercel --prod`.

The page shell is prerendered. The data is computed on the server per request from the seeded generator, which is cached in memory per instance (about 100 ms cold, about 30 ms warm).

## How the code is organized

```
app/                  layout (fonts), page (reads URL filters, loads view models)
components/
  shell/              top bar, view toggle, filters, pending state
  ui/                 KPI tile, sparkline, panel, info popover, status chip, legend
  charts/             one shared chart theme + every Recharts chart
  org/                Org view layout, tables, funnel, heatmap
  individual/         Individual view layout
data/
  seed.ts             seeded random number generator (mulberry32)
  generate.ts         builds the whole mock dataset deterministically
lib/
  types.ts            typed entities (Dataset) and view models (OrgView, IndividualView)
  data.ts             THE data access module: the only thing the UI calls
  views/org.ts        Dataset + filters → OrgView
  views/individual.ts Dataset + filters → IndividualView
  metrics.ts          every metric's label, definition, formula, target (feeds the (i) popovers)
  filters.ts          URL ⇄ filters
  format.ts           number and date formatting
scripts/              calibration checks for the mock data
```

## Swap the mock data for real data

UI components only use the view-model types (`OrgView`, `IndividualView`), so the UI does not change.

**Option A: same entities, real source.** This is the fastest path.
Replace the body of `loadDataset()` in `lib/data.ts` so it returns a `Dataset` built from your sources:

| `Dataset` field | Likely source |
|---|---|
| `closedCases`, `openCases` | Case system / CRM (one row per case: created, stage timestamps, delivered, QA result, reopen flag, SLA flags, touch counts by channel and actor) |
| `retrievers`, `teams`, `leads`, `opsManagers` | HRIS + org chart (hire date, exit date, site, team, tier certification, stage sign-offs, mentor flag) |
| `facilities` | Facility master + playbook registry (owner, playbook yes/no) |
| `hiring` | ATS export, weekly by site (applicants → hires, time to hire, bench) |
| `plan`, `leadPipeline` | Headcount plan sheet |
| `shoutouts` | Recognition channel or form |

Keep the field meanings in `lib/types.ts`; the comments there define them. Then delete `data/`.

**Option B: aggregate in the warehouse.** Use this at real volume.
`lib/views/*.ts` aggregates in TypeScript, which is fine for tens of thousands of cases. At scale, compute the same numbers in SQL and have `getOrgView()` / `getIndividualView()` in `lib/data.ts` return the `OrgView` / `IndividualView` shapes directly. The metric definitions in `lib/metrics.ts` say what each query must calculate.

Finally, remove the "Sample data" label in `components/shell/TopBar.tsx` once the numbers are real.

## Mock data assumptions

From the case presentation:
- Headcount plan 200 → 300 → 450 → 675 → ~1,013 at 50% month over month; hires 24 → 37 → 55 → 83 a week. The view is set at **week of Nov 30, 2026**, about month 3 of the ramp.
- About 60% offshore (PH) and 40% onshore (US). Monthly attrition is about 3%, higher in the first 90 days and offshore.
- 1 team lead per 20 retrievers, 1 ops manager per ~10 leads, 1 mentor per 5 new hires (first 2 weeks).
- Workflow: Request → Retrieval & follow-up → Review → Delivery. Retrieval & follow-up (facility response) is the largest stage.
- Tiers: new hires work Tier 1 only. Tier 2 from about week 10, Tier 3 from about week 20 for top performers. Pilot accounts get tenured US retrievers.
- Customer levels (proposal): all levels ≤ 15 days; Pilot and Key ≤ 12-day stretch target. Status updates: Pilot daily, Key daily, General on every change, Small automated. Staffing: named lead, dedicated pod, pooled, AI-first.
- Bonus per complete record (proposal): T1 $4, T2 $6, T3 $8, paid after the 30-day check.

Deliberately slightly off target, so the dashboard shows real flags:
- hiring about 4% behind plan
- 98.7% complete (target 99%)
- rework down about 19% (goal 20%)
- request SLA about 94% (target 95%)
- 3 leads over span
- 2 teams breaching an SLA
- 1 HIPAA error in the last 4 weeks
- mentor seats short of new-hire demand
- a leadership bench gap from early January

Targets marked **Proposal** in the (i) popovers are starting points, to be reset against Codes' real baseline.
