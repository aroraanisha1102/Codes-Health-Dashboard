/**
 * Typed data contract for the Retrieval Ops dashboard.
 *
 * Two layers:
 *  1. ENTITIES (Dataset): raw records. Mock data today; a warehouse / CRM export later.
 *  2. VIEW MODELS (OrgView, IndividualView): what the UI renders. Built only in lib/data.ts.
 *
 * UI components import view-model types only, so swapping the data source never touches them.
 */

export type Site = "US" | "PH";
export type Tier = "T1" | "T2" | "T3";
export type CustomerLevel = "Pilot" | "Key" | "General" | "Small";
export type Stage = "request" | "retrieval" | "review" | "delivery";
export type FacilityType = "Hospital system" | "Clinic" | "Imaging" | "Billing";

export const SITES: Site[] = ["US", "PH"];
export const TIERS: Tier[] = ["T1", "T2", "T3"];
export const LEVELS: CustomerLevel[] = ["Pilot", "Key", "General", "Small"];
export const STAGES: Stage[] = ["request", "retrieval", "review", "delivery"];
export const STAGE_LABELS: Record<Stage, string> = {
  request: "Request",
  retrieval: "Retrieval & follow-up",
  review: "Review",
  delivery: "Delivery",
};

/* ───────────────────────────── ENTITIES ───────────────────────────── */

/** Calendar is expressed as day offsets from DatasetMeta.day0 (a Monday). Week w = days [7w, 7w+7). */
export interface DatasetMeta {
  day0: string; // ISO date of week 0, day 0
  asOfDay: number; // "today" as a day offset
  currentWeek: number; // the week that contains asOfDay
  firstWeek: number; // earliest week with case data
  generatedWith: string; // e.g. "mock seed 20261211"
}

export interface Team {
  id: string;
  name: string; // "Team 07 · PH"
  site: Site;
  leadId: string;
  opsManagerId: string;
  createdWeek: number;
}

export interface Lead {
  id: string;
  label: string; // "Lead #07"
  site: Site;
  teamId: string;
  readySuccessorId: string | null;
}

export interface Retriever {
  id: string;
  label: string; // "Retriever #014"
  site: Site;
  teamId: string; // current (or last) team
  hireWeek: number;
  exitWeek: number | null; // week they left, null if active
  tier: Tier; // certified tier today
  stagesSignedOff: Stage[];
  isMentor: boolean;
  mentorId: string | null; // assigned mentor (new hires)
  isLeadInTraining: boolean;
}

export interface Facility {
  id: string;
  name: string;
  type: FacilityType;
  state: string;
  hasPlaybook: boolean;
  ownerId: string; // retriever who owns the relationship
}

/** One case that was delivered (closed). Day fields are day offsets. */
export interface ClosedCase {
  id: string;
  retrieverId: string;
  teamId: string;
  site: Site;
  tier: Tier;
  level: CustomerLevel;
  facilityId: string;
  createdDay: number;
  closedDay: number;
  tenureWeek: number; // retriever tenure week when closed (1 = first week)
  stageDays: Record<Stage, number>;
  complete: boolean; // no missing items flagged in QA
  reworked: boolean; // reopened after close
  qaScore: number; // 0–100 rubric score
  requestSlaMet: boolean; // request sent within 1 business day of intake
  qaSlaMet: boolean; // QA within 1 business day of receipt
  statusSlaMet: boolean; // client status updated within 24h of every change
  crmUpdated24h: boolean;
  touchesHuman: number;
  touchesAi: number;
  recordsRequested: number;
  recordsReceived: number;
  aiFlagged: boolean;
  aiFlagReviewed: boolean;
  aiMiss: boolean; // found in weekly ops + engineering review
  hipaaError: boolean;
  errorType: string | null; // QA error category if incomplete/reworked
}

export interface OpenCase {
  id: string;
  retrieverId: string;
  teamId: string;
  site: Site;
  tier: Tier;
  level: CustomerLevel;
  facilityId: string;
  createdDay: number;
  stage: Stage;
  nextFollowUpDay: number;
}

export interface HiringWeek {
  week: number;
  site: Site;
  applicants: number;
  screened: number;
  aiInterview: number | null; // null before the AI interview step existed
  assessment: number;
  interview: number;
  offers: number;
  hires: number;
  planHires: number;
  medianDaysToHire: number;
  bench: number; // passed + accepted, waiting for a start date
}

export interface WeeklyPlan {
  week: number;
  planHeadcount: number;
  planHires: number;
  mentorsAvailable: number;
}

export interface Shoutout {
  retrieverId: string;
  from: string;
  text: string;
  day: number;
}

export interface Dataset {
  meta: DatasetMeta;
  teams: Team[];
  leads: Lead[];
  opsManagers: { id: string; label: string; site: Site }[];
  retrievers: Retriever[];
  facilities: Facility[];
  closedCases: ClosedCase[];
  openCases: OpenCase[];
  hiring: HiringWeek[];
  plan: WeeklyPlan[];
  shoutouts: Shoutout[];
  leadPipeline: { week: number; readySuccessors: number }[]; // forward-looking
}

/* ──────────────────────────── FILTERS ──────────────────────────── */

export type View = "org" | "individual";
export type RangeWeeks = 4 | 8 | 12;

export interface Filters {
  view: View;
  range: RangeWeeks;
  site: Site | "All";
  team: string | "All";
  level: CustomerLevel | "All";
  tier: Tier | "All";
  retriever: string | null;
}

export interface FilterOptions {
  teams: { id: string; name: string; site: Site }[];
  retrievers: { id: string; label: string; site: Site; teamId: string }[];
}

/* ─────────────────────────── VIEW MODELS ─────────────────────────── */

export type Status = "on" | "off" | "neutral";

export interface KpiValue {
  metric: string; // key into METRICS
  value: number | null;
  secondary?: string; // e.g. "P90 23.8 d"
  targetText?: string; // overrides metric target label
  delta: number | null; // vs last period, in metric units
  deltaLabel: string; // "vs last week"
  status: Status;
  statusText?: string;
  spark: number[];
}

export interface WeekPoint {
  week: number;
  label: string; // "Nov 30"
}

export interface OrgView {
  asOfLabel: string;
  weekLabel: string;
  kpis: KpiValue[];
  alerts: {
    hipaaThisMonth: number;
    teamsBreachingSla: { name: string; reason: string }[];
    leadsOverSpan: { label: string; span: number }[];
  };
  turnaroundTrend: (WeekPoint & { median: number | null; p90: number | null })[];
  stageDays: (WeekPoint & Record<Stage, number>)[];
  byLevel: {
    level: CustomerLevel;
    median: number | null;
    pctComplete: number | null;
    cases: number;
    target: number;
    stretch: number | null;
    statusCadence: string;
    staffing: string;
  }[];
  teamScatter: { team: string; site: Site; throughput: number; pctComplete: number; size: number }[];
  scatterTargets: { throughput: number; pctComplete: number };
  aging: { bucket: string; count: number }[];
  slowFacilities: {
    name: string;
    type: FacilityType;
    state: string;
    open: number;
    medianResponse: number;
    playbook: boolean;
    owner: string;
  }[];
  headcount: (WeekPoint & { US: number | null; PH: number | null; plan: number | null; forecast: boolean })[];
  funnel: {
    weekLabel: string;
    steps: { step: string; count: number }[];
    medianDaysToHire: number;
    bench: number;
    benchTarget: number;
    hires: number;
    planHires: number;
  };
  ramp: { cohorts: string[]; rows: ({ tenureWeek: number } & Record<string, number | null>)[] };
  retention: { cohort: string; site: Site; size: number; d30: number | null; d60: number | null; d90: number | null }[];
  siteCompare: { metric: string; key: string; US: number | null; PH: number | null }[];
  leads: {
    lead: string;
    team: string;
    site: Site;
    span: number;
    qaScore: number | null;
    pctComplete: number | null;
    medianTurnaround: number | null;
    aging: number;
    retention: number | null;
    successor: boolean;
    flags: string[];
  }[];
  skills: { teams: string[]; rows: { stage: Stage; cells: { team: string; pct: number; count: number }[] }[] };
  mentorCapacity: (WeekPoint & { newHires: number; capacity: number; mentors: number })[];
  leadBench: (WeekPoint & { needed: number; ready: number })[];
  touches: (WeekPoint & { human: number; ai: number; humanShare: number | null })[];
  aiReview: (WeekPoint & { reviewed: number; pending: number; misses: number; reviewedPct: number | null })[];
  /** shown when the filters match no cases (e.g. PH + Pilot: pilots are staffed onshore) */
  emptyNote: string | null;
  /** filters that a panel ignores, keyed by panel id */
  scopeNotes: Record<string, string>;
}

export interface IndividualView {
  retriever: {
    id: string;
    label: string;
    site: Site;
    team: string;
    tier: Tier;
    tenureWeeks: number;
    hireDate: string;
  };
  scorecard: (KpiValue & { last4: number | null; teamMedian: number | null })[];
  bonus: {
    earned: number;
    earnedCount: number;
    pending: number;
    pendingCount: number;
    lost: number;
    lostCount: number;
    rates: Record<Tier, number>;
  };
  growth: {
    tier: Tier;
    nextTier: Tier | null;
    goalLabel: string; // "Progress to Tier 2" / "Progress to mentor"
    certification: string | null; // certification name for the goal
    checklist: { label: string; done: boolean; detail: string }[];
    stages: { stage: Stage; signed: boolean }[];
    mentorReady: { ready: boolean; detail: string };
    leadReady: { ready: boolean; detail: string };
  };
  queue: {
    facility: string;
    facilityType: FacilityType;
    playbook: boolean;
    cases: { id: string; tier: Tier; level: CustomerLevel; daysOpen: number; nextDue: string; status: "on track" | "due today" | "overdue" }[];
  }[];
  queueTotals: { open: number; dueToday: number; overdue: number };
  trend: (WeekPoint & { closed: number; pctComplete: number | null })[];
  training: { module: string; reason: string; due: string; done: boolean }[];
  recognition: {
    shoutouts: { from: string; text: string; date: string }[];
    specialistOfMonth: { label: string; site: Site; reason: string; isMe: boolean };
  };
  people: { lead: string; mentor: string | null; nextReview: string };
}
