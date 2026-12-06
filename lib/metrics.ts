/**
 * Every metric on the dashboard: label, definition, formula, target, direction.
 * The info (i) popover on each tile and chart reads from here, so this file is the single source of truth.
 *
 * `proposal: true` marks targets that come from the case presentation as proposals,
 * to be reset against Codes' real baseline.
 */

export type Unit = "days" | "pct" | "count" | "ratio" | "usd" | "score" | "people";
export type Direction = "higher" | "lower" | "neutral";

export interface MetricDef {
  label: string;
  definition: string;
  formula: string;
  unit: Unit;
  direction: Direction;
  target?: number;
  targetLabel?: string;
  proposal?: boolean;
  promise?: string; // the customer promise or operating decision this metric serves
}

export const METRICS = {
  /* ── customer outcomes ── */
  turnaround: {
    label: "Median turnaround",
    definition: "How long customers wait for records. Median across cases delivered in the period; P90 shows the slow tail.",
    formula: "Turnaround = request created → records delivered (calendar days). Median and 90th percentile.",
    unit: "days",
    direction: "lower",
    target: 15,
    targetLabel: "≤ 15 days",
    promise: "Records in ~15 days",
  },
  pctComplete: {
    label: "Complete at delivery",
    definition: "Share of delivered records with nothing missing. The quality bar customers pay for.",
    formula: "% complete = records delivered with no missing items flagged in QA ÷ records delivered",
    unit: "pct",
    direction: "higher",
    target: 99,
    targetLabel: "99%",
    promise: "Complete, accurate records",
  },
  rework: {
    label: "Rework rate",
    definition: "Share of closed cases that had to be reopened. Rework costs us time and costs the customer trust.",
    formula: "Rework rate = cases reopened ÷ cases closed. Target = baseline (first 4 weeks of the quarter) × 0.8",
    unit: "pct",
    direction: "lower",
    targetLabel: "−20% vs baseline",
    promise: "Complete, accurate records",
  },
  backlog: {
    label: "Open backlog",
    definition: "Cases requested but not yet delivered, and the share already older than the 15-day promise.",
    formula: "Backlog = open cases at period end. Aging share = open cases > 15 days old ÷ open cases",
    unit: "count",
    direction: "neutral",
    target: 10,
    targetLabel: "≤ 10% aging",
    proposal: true,
    promise: "Records in ~15 days",
  },
  casesClosed: {
    label: "Cases closed",
    definition: "Cases delivered to the customer this week, against the capacity plan for the people in scope.",
    formula: "Count of cases delivered in the week. Plan = Σ (9 cases/week × ramp factor by tenure week) for retrievers in scope",
    unit: "count",
    direction: "higher",
    targetLabel: "Capacity plan",
    proposal: true,
    promise: "Every follow-up handled by Codes",
  },
  requestSla: {
    label: "Request sent ≤ 1 bus. day",
    definition: "Share of cases where the records request went to the facility within 1 business day of intake.",
    formula: "Request SLA = cases with request sent ≤ 1 business day after intake ÷ cases",
    unit: "pct",
    direction: "higher",
    target: 95,
    targetLabel: "95%",
    proposal: true,
    promise: "Records in ~15 days",
  },
  qaSla: {
    label: "QA ≤ 1 business day",
    definition: "Share of cases QA-reviewed within 1 business day of records arriving.",
    formula: "QA SLA = cases reviewed ≤ 1 business day after receipt ÷ cases",
    unit: "pct",
    direction: "higher",
    target: 95,
    targetLabel: "95%",
    proposal: true,
  },
  statusSla: {
    label: "Status updated ≤ 24 h",
    definition: "Share of cases where the client's case system was updated within 24 hours of every status change.",
    formula: "Status SLA = cases with every update ≤ 24 h ÷ cases",
    unit: "pct",
    direction: "higher",
    target: 98,
    targetLabel: "98%",
    proposal: true,
    promise: "Live status in their case system",
  },
  headcount: {
    label: "Headcount vs plan",
    definition: "Active retrievers against the hiring plan (200 → 300 → 450 → 675 → ~1,013 at 50% MoM).",
    formula: "Active retrievers at week end ÷ planned headcount. Hires = new starters this week vs planned hires",
    unit: "people",
    direction: "higher",
    targetLabel: "Plan",
  },
  humanShare: {
    label: "Human share of follow-ups",
    definition: "Share of follow-up touches (fax, email, portal, phone) done by people instead of AI. Falls as AI takes routine follow-ups.",
    formula: "Human share = human follow-up touches ÷ all follow-up touches. Glide path: straight line from week 0 to 40% at week 52",
    unit: "pct",
    direction: "lower",
    target: 40,
    targetLabel: "~40% by end of year one",
  },
  hipaa: {
    label: "HIPAA errors",
    definition: "Confirmed privacy or disclosure errors in the last 4 weeks. Any error triggers an immediate review.",
    formula: "Count of confirmed HIPAA incidents, last 4 weeks",
    unit: "count",
    direction: "lower",
    target: 0,
    targetLabel: "0",
  },
  teamsBreaching: {
    label: "Teams breaching SLA",
    definition: "Teams this week below 88% on request SLA or below 92% on status SLA (min. 30 cases).",
    formula: "Teams where request SLA < 88% or status SLA < 92%",
    unit: "count",
    direction: "lower",
    target: 0,
    proposal: true,
  },
  leadSpan: {
    label: "Leads over span",
    definition: "Team leads with more than 20 retrievers. Span widens to ~30 only once AI QA matures.",
    formula: "Count of leads with active retrievers on team > 20",
    unit: "count",
    direction: "lower",
    target: 0,
  },

  /* ── panels ── */
  turnaroundTrend: {
    label: "Turnaround trend",
    definition: "Weekly median and P90 turnaround of delivered cases against the 15-day promise.",
    formula: "Per week: median and 90th percentile of (delivered − created) in calendar days",
    unit: "days",
    direction: "lower",
    target: 15,
  },
  stageDays: {
    label: "Where the time goes",
    definition: "Average days spent in each workflow stage for cases delivered that week. Retrieval & follow-up is mostly facility response time, the biggest lever ops has.",
    formula: "Per week: mean days in Request (intake → request sent), Retrieval & follow-up (sent → records received), Review (received → QA passed), Delivery (QA → delivered)",
    unit: "days",
    direction: "lower",
  },
  byLevel: {
    label: "By customer level",
    definition: "Turnaround and completeness for each customer level. All levels are held to 15 days; Pilot and Key carry a 12-day stretch target. Levels differ by status cadence and staffing. All proposals.",
    formula: "Median turnaround and % complete of cases delivered in the range, by customer level",
    unit: "days",
    direction: "lower",
    target: 15,
    proposal: true,
  },
  teamScatter: {
    label: "Speed vs quality by team",
    definition: "Each dot is a team. Right = more cases per retriever; up = more complete. Teams bottom-right are trading quality for speed.",
    formula: "x = cases closed ÷ retriever-weeks (tenure ≥ 2 weeks); y = % complete; dot size = team size. Target zone: ≥ 7.5 cases/retriever/week and ≥ 99% complete",
    unit: "ratio",
    direction: "higher",
  },
  aging: {
    label: "Backlog aging",
    definition: "Open cases by how long they have been open. Anything over 15 days has already missed the promise.",
    formula: "Open cases bucketed by (today − created), in calendar days",
    unit: "count",
    direction: "lower",
  },
  slowFacilities: {
    label: "Slowest facilities",
    definition: "Facilities with the slowest response among those with 3+ open requests. Missing playbooks are the first fix.",
    formula: "Median response = median Retrieval & follow-up days of cases delivered in the range. Open = open cases now",
    unit: "days",
    direction: "lower",
  },
  headcountTrend: {
    label: "Headcount vs plan",
    definition: "Active retrievers by site against the plan, with the next 4 weeks of plan.",
    formula: "Active retrievers at week end, by site. Plan = interpolated 200 → 300 → 450 → 675 → 1,013",
    unit: "people",
    direction: "higher",
  },
  funnel: {
    label: "Hiring funnel this week",
    definition: "Candidates at each step this week. The assessment bar never gets easier as volume grows.",
    formula: "Conversion = count at step ÷ count at previous step. Time to hire = median days from application to start. Bench target = one week of planned hires",
    unit: "count",
    direction: "higher",
  },
  ramp: {
    label: "Ramp curves",
    definition: "Average QA score by tenure week for the last 6 weekly hiring cohorts. New hires should reach the team standard (95) by week 4.",
    formula: "Mean QA rubric score (0–100) of cases closed in each tenure week, per hiring cohort",
    unit: "score",
    direction: "higher",
    target: 95,
  },
  retention: {
    label: "30 / 60 / 90-day retention",
    definition: "Share of each monthly hiring cohort still here after 30, 60 and 90 days. Blank = cohort not old enough yet.",
    formula: "Retained = cohort members still employed N days after start ÷ cohort size",
    unit: "pct",
    direction: "higher",
    target: 90,
    proposal: true,
  },
  siteCompare: {
    label: "Onshore vs offshore",
    definition: "Same scorecard, both sites, over the selected range.",
    formula: "Throughput = cases ÷ retriever-weeks; attrition = exits in last 4 weeks ÷ average headcount",
    unit: "ratio",
    direction: "neutral",
  },
  leadTable: {
    label: "Team leads",
    definition: "Each lead is judged on their team's results, not their own cases. Flags: span over 20, QA score under 95, no ready successor.",
    formula: "Span = active retrievers on team. QA = mean QA score. Aging = open cases > 15 days. Retention = 1 − exits in range ÷ (team + exits)",
    unit: "count",
    direction: "neutral",
  },
  skills: {
    label: "Skills coverage",
    definition: "Share of each team signed off on each workflow stage. A stage with fewer than 2 people signed off has no backup.",
    formula: "Coverage = retrievers signed off on stage ÷ team size",
    unit: "pct",
    direction: "higher",
  },
  mentorCapacity: {
    label: "Mentor capacity",
    definition: "New hires in their first 2 weeks vs mentor seats (5 new hires per mentor).",
    formula: "Demand = hires this week + last week. Capacity = mentors available × 5",
    unit: "people",
    direction: "higher",
  },
  leadBench: {
    label: "Leadership bench",
    definition: "New team leads the plan needs (1 per 20 retrievers) vs ready successors, next 8 weeks.",
    formula: "Needed = ⌈planned headcount ÷ 20⌉ − current leads (cumulative). Ready = named successors + leads-in-training finishing",
    unit: "people",
    direction: "higher",
  },
  touchesTrend: {
    label: "Follow-up touches: human vs AI",
    definition: "Weekly split of follow-up touches. Headcount can only grow slower than volume if this share keeps falling.",
    formula: "Human share = human follow-up touches ÷ all follow-up touches",
    unit: "pct",
    direction: "lower",
    target: 40,
  },
  aiReview: {
    label: "AI flags and misses",
    definition: "Cases the AI completeness check flagged and whether a human reviewed them, plus misses found in the weekly ops + engineering review.",
    formula: "Reviewed % = flagged cases reviewed by a person ÷ flagged cases. Miss = incomplete or reworked case the AI did not flag",
    unit: "count",
    direction: "neutral",
  },

  /* ── individual ── */
  myCasesClosed: {
    label: "Cases closed this week",
    definition: "Cases you delivered this week.",
    formula: "Count of your cases delivered this week. Compared with your average over the previous 4 weeks",
    unit: "count",
    direction: "higher",
    target: 8,
    targetLabel: "8+ per week",
    proposal: true,
  },
  myDaysToClose: {
    label: "Median days to close",
    definition: "How long your cases took from request to delivery, last 4 weeks.",
    formula: "Median of (delivered − created) for your cases, last 4 weeks",
    unit: "days",
    direction: "lower",
    target: 15,
    targetLabel: "≤ 15 days",
  },
  myPctComplete: {
    label: "Complete at delivery",
    definition: "Share of your delivered records with nothing missing, last 4 weeks.",
    formula: "Your records with no missing items flagged in QA ÷ your records delivered",
    unit: "pct",
    direction: "higher",
    target: 99,
    targetLabel: "99%",
  },
  myRework: {
    label: "Rework rate",
    definition: "Share of your closed cases that were reopened, last 4 weeks.",
    formula: "Your cases reopened ÷ your cases closed",
    unit: "pct",
    direction: "lower",
    target: 5,
    targetLabel: "≤ 5%",
    proposal: true,
  },
  myRecordsPerTouch: {
    label: "Records per touchpoint",
    definition: "How much each follow-up yields. Rises as you learn each facility's best channel and contact.",
    formula: "Records received ÷ follow-up touchpoints (human + AI) on your cases, last 4 weeks",
    unit: "ratio",
    direction: "higher",
    target: 0.35,
    targetLabel: "≥ 0.35",
    proposal: true,
  },
  myCrm: {
    label: "CRM updated ≤ 24 h",
    definition: "Share of your cases where every status change reached the CRM and the client within 24 hours.",
    formula: "Your cases with every update ≤ 24 h ÷ your cases, last 4 weeks",
    unit: "pct",
    direction: "higher",
    target: 98,
    targetLabel: "98%",
  },
  bonus: {
    label: "My bonus",
    definition: "Bonuses pay 30 days after close for complete records. Higher per record for Tier 2 and Tier 3.",
    formula: "Earned = complete, not reworked, closed 30+ days ago. Pending = closed in the last 30 days. Lost = incomplete or reworked. Last 8 weeks",
    unit: "usd",
    direction: "higher",
    proposal: true,
  },
  growth: {
    label: "My growth",
    definition: "Your tier, what it takes to reach the next one, and the stages you are signed off on.",
    formula: "Criteria are checked from your last 4 weeks of cases",
    unit: "count",
    direction: "neutral",
  },
  queue: {
    label: "My queue",
    definition: "Your open cases, grouped by facility so you can work each facility in one sitting.",
    formula: "Status: overdue = next follow-up date passed; due today; otherwise on track",
    unit: "count",
    direction: "neutral",
  },
  myTrend: {
    label: "My 8-week trend",
    definition: "Cases closed and % complete per week, on two aligned charts.",
    formula: "Weekly count of your delivered cases; weekly % complete",
    unit: "count",
    direction: "higher",
  },
  training: {
    label: "Training assigned",
    definition: "Short modules assigned automatically when QA flags an error on one of your cases, plus scheduled refreshers. Training follows the errors, not the calendar.",
    formula: "One module per QA error type in the last 6 weeks; due 7 days after the flag",
    unit: "count",
    direction: "neutral",
  },
  recognition: {
    label: "Recognition",
    definition: "Shout-outs for quality, not just volume. Retrieval Specialist of the month is the tenured retriever with the most cases in 4 weeks, every one complete with zero rework.",
    formula: "Specialist of the month = max cases closed (last 4 weeks) among retrievers with 100% complete and 0 rework",
    unit: "count",
    direction: "neutral",
  },
  myPeople: {
    label: "My people",
    definition: "Who to ask first (your mentor), who owns your coaching (your team lead), and when your next monthly 1:1 is.",
    formula: "1:1 performance reviews run monthly",
    unit: "count",
    direction: "neutral",
  },
} satisfies Record<string, MetricDef>;

export type MetricKey = keyof typeof METRICS;

export function getMetric(key: string): MetricDef {
  return (METRICS as Record<string, MetricDef>)[key];
}

/** on / off target for a value, using the metric's target and direction */
export function statusFor(key: MetricKey, value: number | null, target?: number): "on" | "off" | "neutral" {
  const def: MetricDef = METRICS[key];
  const t = target ?? def.target;
  if (value === null || t === undefined || def.direction === "neutral") return "neutral";
  return def.direction === "higher" ? (value >= t ? "on" : "off") : value <= t ? "on" : "off";
}

/** Customer-level service design (all proposals, from the case presentation). */
export const LEVEL_POLICY = {
  Pilot: { target: 15, stretch: 12, statusCadence: "Daily", staffing: "Named lead" },
  Key: { target: 15, stretch: 12, statusCadence: "Daily", staffing: "Dedicated pod" },
  General: { target: 15, stretch: null, statusCadence: "On every change", staffing: "Pooled" },
  Small: { target: 15, stretch: null, statusCadence: "Automated", staffing: "AI-first" },
} as const;

/** Bonus per complete record, by tier (proposal). */
export const BONUS_RATES = { T1: 4, T2: 6, T3: 8 } as const;
