/**
 * Seeded mock-data generator for the Retrieval Ops dashboard.
 *
 * It simulates the ramp described in the case presentation, week by week:
 *  - ~15 hires/week up to ~200 retrievers, then 50% month-over-month growth
 *    (plan: 200 → 300 → 450 → 675 → ~1,013; 24 → 37 → 55 → 83 hires/week)
 *  - 60% offshore (PH) / 40% onshore (US), ~3% monthly attrition (higher in the first 90 days and offshore)
 *  - teams of ~20 retrievers per lead, ~10 leads per ops manager, 1 mentor per 5 new hires
 *  - every delivered case, with stage times, QA outcome, SLAs, follow-up touches (human vs AI)
 *
 * Calibrated to sit slightly off target in places (hiring behind plan, % complete under 99%,
 * rework down less than 20%, a few overloaded leads, one HIPAA error) so the dashboard
 * shows realistic flags.
 *
 * Output is deterministic for a given seed. NOT Codes actuals.
 */
import type {
  ClosedCase,
  CustomerLevel,
  Dataset,
  Facility,
  FacilityType,
  HiringWeek,
  Lead,
  OpenCase,
  Retriever,
  Shoutout,
  Site,
  Stage,
  Team,
  Tier,
  WeeklyPlan,
} from "../lib/types";
import { clamp, makeTools, mulberry32, pad } from "./seed";

export const DEFAULT_SEED = 20261211;
const DAY0 = "2026-09-14"; // Monday, week 0
const CURRENT_WEEK = 11; // week of Mon Nov 30, 2026
const AS_OF_DAY = CURRENT_WEEK * 7 + 4; // Fri Dec 4, 2026
const PRE_WEEKS = 12; // history simulated before week 0 (hiring at ~15/week)

/* ─────────────── plan (from the case presentation) ─────────────── */

const PLAN_POINTS: [number, number][] = [
  [0, 200],
  [4, 300],
  [8, 450],
  [12, 675],
  [16, 1013],
];

export function planHeadcount(week: number): number {
  if (week <= 0) return Math.max(40, 200 - 13 * -week);
  for (let i = 1; i < PLAN_POINTS.length; i++) {
    const [w1, h1] = PLAN_POINTS[i];
    const [w0, h0] = PLAN_POINTS[i - 1];
    if (week <= w1) return Math.round(h0 + ((h1 - h0) * (week - w0)) / (w1 - w0));
  }
  return 1013;
}

export function planHires(week: number): number {
  if (week < 0) return 15;
  if (week < 4) return 24;
  if (week < 8) return 37;
  if (week < 12) return 55;
  if (week < 16) return 83;
  return 30;
}

/* ─────────────── reference vocab ─────────────── */

const FAC_PREFIX = [
  "St. Agnes", "Riverbend", "Lakeview", "Northgate", "Cedar Hills", "Mercy Valley", "Harbor Point",
  "Summit Ridge", "Bayside", "Oak Hollow", "Pinecrest", "Westbrook", "Fairhaven", "Stonebridge",
  "Willow Creek", "Granite Peak", "Clearwater", "Maple Grove", "Brookstone", "Silver Lake",
  "Red Mesa", "Eastfield", "Prairie View", "Copper Canyon", "Blue Heron", "Ironwood", "Sandpiper",
  "Hollis", "Ashford", "Kingsley", "Marlowe", "Juniper", "Halcyon", "Calloway", "Thornfield",
  "Wexford", "Larkspur", "Beacon Hill", "Coral Bay", "Falcon Ridge",
];
const FAC_SUFFIX: { s: string; type: FacilityType }[] = [
  { s: "Medical Center", type: "Hospital system" },
  { s: "Regional Health", type: "Hospital system" },
  { s: "Health System", type: "Hospital system" },
  { s: "Family Clinic", type: "Clinic" },
  { s: "Orthopedics", type: "Clinic" },
  { s: "Urgent Care", type: "Clinic" },
  { s: "Physical Therapy", type: "Clinic" },
  { s: "Imaging", type: "Imaging" },
  { s: "Radiology", type: "Imaging" },
  { s: "Billing Services", type: "Billing" },
];
const STATES = ["CA", "TX", "FL", "NY", "GA", "IL", "PA", "OH", "AZ", "NC", "SC", "WA", "NV", "MI", "NJ", "CO"];
export const ERROR_TYPES = [
  "Missing itemized billing",
  "Wrong date range on request",
  "Authorization not attached",
  "Missing imaging reports",
  "Incomplete provider list",
];

/* ─────────────── generator ─────────────── */

interface TeamSim extends Team {
  members: Set<string>;
  bias: number; // >0 → team absorbs more hires (overloaded span)
  speed: number;
  quality: number;
  requestSla: number;
  statusSla: number;
}
interface RetrieverSim extends Retriever {
  rate: number; // cases/week at full pace
  quality: number;
  tierCap: Tier;
  teamHistory: { week: number; teamId: string }[];
}

export function generateDataset(seed = DEFAULT_SEED): Dataset {
  const t = makeTools(mulberry32(seed));
  const { rand, normal, lognormal, chance, pick, weighted, sround, int } = t;

  /* teams & leads */
  const teams: TeamSim[] = [];
  const leads: Lead[] = [];
  const siteTeamCount: Record<Site, number> = { US: 0, PH: 0 };
  const OVERLOADED = new Set([4, 11, 19]); // team numbers that run over span
  const SPEED_TEAMS = new Set([3, 14]); // trade quality for speed
  const SLA_BREACH_TEAMS = new Set([9, 22]); // request SLA slipping

  function createTeam(site: Site, week: number): TeamSim {
    const n = teams.length + 1;
    const id = `T${pad(n, 2)}`;
    const lead: Lead = { id: `L${pad(n, 2)}`, label: `Lead #${pad(n, 2)}`, site, teamId: id, readySuccessorId: null };
    leads.push(lead);
    const siteIdx = siteTeamCount[site]++;
    const team: TeamSim = {
      id,
      name: `Team ${pad(n, 2)} · ${site}`,
      site,
      leadId: lead.id,
      opsManagerId: `OM-${site}-${Math.floor(siteIdx / 10) + 1}`,
      createdWeek: week,
      members: new Set(),
      bias: OVERLOADED.has(n) ? 5 : 0,
      speed: SPEED_TEAMS.has(n) ? 1.2 : clamp(normal(1, 0.05), 0.9, 1.1),
      quality: SPEED_TEAMS.has(n) ? -0.016 : n === 6 ? 0.006 : clamp(normal(0, 0.003), -0.006, 0.006),
      requestSla: SLA_BREACH_TEAMS.has(n) ? 0.855 : clamp(normal(0.948, 0.01), 0.925, 0.975),
      statusSla: n === 22 ? 0.9 : clamp(normal(0.975, 0.006), 0.96, 0.99),
    };
    teams.push(team);
    return team;
  }

  /* retrievers */
  const retrievers: RetrieverSim[] = [];
  const byId = new Map<string, RetrieverSim>();
  let nextNum = 1;

  function hire(site: Site, week: number): RetrieverSim {
    const num = nextNum++;
    const capRoll = rand();
    const r: RetrieverSim = {
      id: `R${pad(num, 3)}`,
      label: `Retriever #${pad(num, 3)}`,
      site,
      teamId: "",
      hireWeek: week,
      exitWeek: null,
      tier: "T1",
      stagesSignedOff: ["retrieval"],
      isMentor: false,
      mentorId: null,
      isLeadInTraining: false,
      rate: clamp(normal(9.2, 1.1), 6.2, 12.5),
      quality: clamp(normal(0, 0.004), -0.01, 0.008),
      tierCap: capRoll < 0.3 ? "T1" : capRoll < 0.75 ? "T2" : "T3",
      teamHistory: [],
    };
    if (num === 14) {
      // the default demo retriever: tenured, solid, still growing
      r.rate = 9.6;
      r.quality = 0.002;
      r.tierCap = "T3";
    }
    retrievers.push(r);
    byId.set(r.id, r);
    return r;
  }

  function placeInTeam(r: RetrieverSim) {
    const siteTeams = teams.filter((tm) => tm.site === r.site);
    let best = siteTeams[0];
    for (const tm of siteTeams) if (tm.members.size - tm.bias < best.members.size - best.bias) best = tm;
    best.members.add(r.id);
    r.teamId = best.id;
    r.teamHistory.push({ week: r.hireWeek, teamId: best.id });
  }

  function rebalance(site: Site, week: number) {
    const active = retrievers.filter((r) => r.site === site && r.exitWeek === null).length;
    while (active / teams.filter((tm) => tm.site === site).length > 19.4) {
      const nt = createTeam(site, week);
      // seed the new team with tenured people from the largest teams
      for (let i = 0; i < 10; i++) {
        const donor = teams
          .filter((tm) => tm.site === site && tm !== nt)
          .sort((a, b) => b.members.size - b.bias - (a.members.size - a.bias))[0];
        const tenured = [...donor.members]
          .map((id) => byId.get(id)!)
          .filter((r) => r.id !== "R014")
          .sort((a, b) => a.hireWeek - b.hireWeek)[0];
        if (!tenured) break;
        donor.members.delete(tenured.id);
        nt.members.add(tenured.id);
        tenured.teamId = nt.id;
        tenured.teamHistory.push({ week, teamId: nt.id });
      }
    }
  }

  // Founding team (~18 people hired before the simulated window)
  createTeam("US", -PRE_WEEKS - 20);
  createTeam("PH", -PRE_WEEKS - 20);
  for (let i = 0; i < 18; i++) {
    const r = hire(i % 5 < 2 ? "US" : "PH", -PRE_WEEKS - int(1, 26));
    placeInTeam(r);
  }

  const hiresByWeekSite = new Map<string, number>();
  const hireFactor = (w: number) => (w < 0 ? 1 : w === CURRENT_WEEK ? 51 / 55 : clamp(normal(0.93, 0.025), 0.88, 0.98));

  const plan: WeeklyPlan[] = [];
  const exitedInWeek = new Map<number, number>();

  for (let w = -PRE_WEEKS; w <= CURRENT_WEEK; w++) {
    // attrition
    for (const r of retrievers) {
      if (r.exitWeek !== null || r.hireWeek >= w || r.id === "R014") continue;
      const tenure = w - r.hireWeek;
      const p = 0.0052 * (tenure < 13 ? 1.45 : 0.8) * (r.site === "PH" ? 1.3 : 0.7);
      if (chance(p)) {
        r.exitWeek = w;
        teams.find((tm) => tm.id === r.teamId)!.members.delete(r.id);
        exitedInWeek.set(w, (exitedInWeek.get(w) ?? 0) + 1);
      }
    }
    // hiring
    const total = w < 0 ? sround(normal(15, 1)) : Math.round(planHires(w) * hireFactor(w));
    const us = Math.round(total * 0.4);
    const counts: Record<Site, number> = { US: us, PH: total - us };
    for (const site of ["US", "PH"] as Site[]) {
      hiresByWeekSite.set(`${w}:${site}`, counts[site]);
      for (let i = 0; i < counts[site]; i++) placeInTeam(hire(site, w));
      rebalance(site, w);
    }
  }

  /* weekly plan rows (incl. 8 forward weeks) */
  for (let w = 0; w <= CURRENT_WEEK + 8; w++) {
    const needed = (hiresByWeekSite.get(`${w}:US`) ?? 0) + (hiresByWeekSite.get(`${w}:PH`) ?? 0)
      + (hiresByWeekSite.get(`${w - 1}:US`) ?? 0) + (hiresByWeekSite.get(`${w - 1}:PH`) ?? 0);
    const coverage = 1.06 - (0.2 * Math.min(w, CURRENT_WEEK)) / CURRENT_WEEK; // mentor bench lags the ramp
    plan.push({
      week: w,
      planHeadcount: planHeadcount(w),
      planHires: planHires(w),
      mentorsAvailable: w <= CURRENT_WEEK ? Math.round((needed / 5) * coverage) : 0,
    });
  }

  /* tiers & sign-offs as of today */
  const tierAt = (r: RetrieverSim, tenure: number): Tier => {
    if (tenure < 10 || r.tierCap === "T1") return "T1";
    if (tenure >= 20 && r.tierCap === "T3") return "T3";
    return "T2";
  };

  /* facilities */
  const facilities: (Facility & { weight: number; response: number })[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < 360; i++) {
    let name = "";
    let type: FacilityType = "Clinic";
    do {
      const suf = pick(FAC_SUFFIX);
      name = `${pick(FAC_PREFIX)} ${suf.s}`;
      type = suf.type;
    } while (usedNames.has(name));
    usedNames.add(name);
    const slow = i % 37 === 5;
    const typeF = type === "Hospital system" ? 1.15 : type === "Billing" ? 1.1 : type === "Imaging" ? 0.9 : 1;
    facilities.push({
      id: `F${pad(i + 1, 3)}`,
      name,
      type,
      state: pick(STATES),
      hasPlaybook: i < 110 ? chance(0.8) : chance(0.3),
      ownerId: "",
      weight: 1 / Math.pow(i + 8, 0.9),
      response: slow ? clamp(lognormal(17, 0.12), 14, 24) : clamp(lognormal(6.2, 0.38) * typeF, 2.5, 16),
    });
  }
  // a few slow, high-volume facilities without playbooks (the table's story)
  for (const i of [2, 7, 15, 23]) {
    facilities[i].response = [13.5, 15.8, 12.4, 14.6][[2, 7, 15, 23].indexOf(i)];
    facilities[i].hasPlaybook = i === 7;
  }
  const facWeights = facilities.map((f) => f.weight);

  /* each retriever owns a small book of facilities (cases are grouped by facility) */
  const book = new Map<string, (typeof facilities)[number][]>();
  const facFor = (r: RetrieverSim) => {
    let b = book.get(r.id);
    if (!b) {
      b = Array.from({ length: 6 }, () => weighted(facilities, facWeights));
      book.set(r.id, b);
    }
    return chance(0.75) ? pick(b) : weighted(facilities, facWeights);
  };

  /* cases */
  const ramp = (tw: number) => [0, 0, 0.35, 0.6, 0.8, 0.92][tw] ?? 1;
  const levelFor = (r: RetrieverSim, tier: Tier): CustomerLevel => {
    const senior = tier !== "T1";
    if (r.site === "US")
      return senior
        ? weighted<CustomerLevel>(["Pilot", "Key", "General", "Small"], [40, 38, 14, 8])
        : weighted<CustomerLevel>(["Key", "General", "Small"], [22, 48, 30]);
    return senior
      ? weighted<CustomerLevel>(["Key", "General", "Small"], [18, 62, 20])
      : weighted<CustomerLevel>(["General", "Small"], [66, 34]);
  };
  const caseTierFor = (rt: Tier): Tier =>
    rt === "T1" ? "T1" : rt === "T2" ? weighted<Tier>(["T1", "T2"], [40, 60]) : weighted<Tier>(["T1", "T2", "T3"], [20, 40, 40]);
  const LEVEL_F: Record<CustomerLevel, number> = { Pilot: 0.6, Key: 0.8, General: 1.03, Small: 1.17 };
  const TIER_F: Record<Tier, number> = { T1: 1, T2: 1.22, T3: 0.82 };
  const weekTrend = (w: number) => 1.1 * (1.14 - 0.14 * (w / CURRENT_WEEK) + (w === 8 || w === 9 ? 0.04 : 0));

  const closedCases: ClosedCase[] = [];
  let caseNum = 1;
  const activeAt = (r: RetrieverSim, w: number) => r.hireWeek <= w && (r.exitWeek === null || r.exitWeek > w);
  const teamById = new Map(teams.map((tm) => [tm.id, tm]));
  const teamAt = (r: RetrieverSim, w: number) => {
    let id = r.teamHistory[0].teamId;
    for (const h of r.teamHistory) if (h.week <= w) id = h.teamId;
    return id;
  };

  for (let w = 0; w <= CURRENT_WEEK; w++) {
    const progress = w / CURRENT_WEEK;
    for (const r of retrievers) {
      if (!activeAt(r, w)) continue;
      const tw = w - r.hireWeek + 1;
      const team = teamById.get(teamAt(r, w))!;
      const n = Math.max(0, sround(r.rate * ramp(tw) * team.speed * normal(1, 0.12)));
      const rTier = tierAt(r, tw);
      for (let k = 0; k < n; k++) {
        const tier = caseTierFor(rTier);
        const level = levelFor(r, tier);
        const fac = facFor(r);
        const tenureF = tw <= 4 ? 1.1 : 1;
        const reqMet = chance(team.requestSla - (tw <= 3 ? 0.02 : 0));
        const request = reqMet ? 0.25 + rand() * 0.75 : 1.2 + rand() * 2.2;
        const retrieval = clamp(fac.response * lognormal(1, 0.36) * LEVEL_F[level] * TIER_F[tier] * tenureF * weekTrend(w), 1, 45);
        const qaMet = chance(0.955);
        const review = clamp(normal(3.5, 0.9) + (qaMet ? 0 : 1.6), 1, 9);
        const delivery = clamp(normal(1.8, 0.5) * (level === "Small" ? 0.8 : 1), 0.5, 5);
        const tat = request + retrieval + review + delivery;
        const closedDay = 7 * w + rand() * 4.99;

        const pComplete = clamp(
          0.9895 + team.quality + r.quality
            + (tw <= 3 ? -0.03 : tw === 4 ? -0.016 : tw <= 8 ? -0.005 : 0)
            + (tier === "T2" ? -0.004 : tier === "T3" ? -0.002 : 0)
            + (level === "Pilot" ? 0.004 : level === "Key" ? 0.002 : 0)
            + 0.0025 * progress,
          0.9,
          0.998,
        );
        const complete = chance(pComplete);
        const reworked = !complete ? chance(0.7) : chance((0.06 - 0.014 * progress) * (tw <= 4 ? 1.3 : 1));
        const bad = !complete || reworked;
        const cohortF = r.hireWeek === 5 ? 1.45 : clamp(1 - 0.07 * (r.hireWeek - 2), 0.45, 1.2); // onboarding improves; the Oct 19 cohort was a rushed batch
        const rampPenalty = ([0, 0, 8.5, 4.5, 2, 0.8][tw] ?? 0) * cohortF;
        const qaScore = clamp(complete ? normal(97.3, 1.5) : normal(85, 5), 50, 100) - rampPenalty - (team.speed > 1.15 ? 1.8 : 0);

        const touches = Math.max(2, Math.round(retrieval * 0.85 + 1 + normal(0, 1)));
        const share = clamp(
          0.665 - 0.085 * progress
            + (level === "Small" ? -0.18 : level === "Pilot" ? 0.12 : level === "Key" ? 0.05 : 0)
            + (tier === "T2" ? 0.06 : tier === "T3" ? 0.1 : 0),
          0.1,
          0.95,
        );
        const human = Math.min(touches, sround(touches * share));
        const requested = int(2, 5);
        const aiFlagged = bad ? chance(0.8 + 0.06 * progress) : chance(0.06);
        const statusMet = chance(team.statusSla - (tw <= 3 ? 0.02 : 0));

        closedCases.push({
          id: `C${pad(caseNum++, 6)}`,
          retrieverId: r.id,
          teamId: team.id,
          site: r.site,
          tier,
          level,
          facilityId: fac.id,
          createdDay: closedDay - tat,
          closedDay,
          tenureWeek: tw,
          stageDays: { request, retrieval, review, delivery },
          complete,
          reworked,
          qaScore: Math.round(qaScore * 10) / 10,
          requestSlaMet: reqMet,
          qaSlaMet: qaMet,
          statusSlaMet: statusMet,
          crmUpdated24h: statusMet ? chance(0.995) : chance(0.4),
          touchesHuman: human,
          touchesAi: touches - human,
          recordsRequested: requested,
          recordsReceived: complete ? requested : requested - 1,
          aiFlagged,
          aiFlagReviewed: aiFlagged && chance(w === CURRENT_WEEK ? 0.82 : 0.9 + 0.06 * progress),
          aiMiss: bad && !aiFlagged && chance(0.55),
          hipaaError: false,
          errorType: bad ? pick(ERROR_TYPES) : null,
        });
      }
    }
  }
  // HIPAA errors: three in the quarter, one in the last four weeks
  for (const [week, site] of [[2, "US"], [6, "PH"], [10, "PH"]] as [number, Site][]) {
    const c = closedCases.find((x) => x.closedDay >= week * 7 && x.site === site && x.tenureWeek <= 6 && x.retrieverId !== "R014");
    if (c) c.hipaaError = true;
  }

  /* open cases (today's backlog) */
  const openCases: OpenCase[] = [];
  for (const r of retrievers) {
    if (!activeAt(r, CURRENT_WEEK)) continue;
    const tw = CURRENT_WEEK - r.hireWeek + 1;
    if (tw < 2) continue;
    const team = teamById.get(r.teamId)!;
    const n = Math.max(0, sround(r.rate * ramp(tw) * team.speed * clamp(normal(1.85, 0.25), 1.2, 2.6)));
    const rTier = tierAt(r, tw);
    for (let k = 0; k < n; k++) {
      const tier = caseTierFor(rTier);
      const level = levelFor(r, tier);
      const fac = facFor(r);
      const maxAge = tw * 7 - 6;
      const daysOpen = clamp(lognormal(6.3, 0.62) * (fac.response > 12 ? 1.5 : 1), 0.2, Math.min(42, maxAge));
      const stage: Stage =
        daysOpen < 1 ? "request" : daysOpen < 10 ? (chance(0.85) ? "retrieval" : "review") : weighted<Stage>(["retrieval", "review", "delivery"], [55, 35, 10]);
      const dueRoll = rand();
      const dueIn = dueRoll < 0.06 ? -int(1, 3) : dueRoll < 0.2 ? 0 : int(1, 5);
      openCases.push({
        id: `C${pad(caseNum++, 6)}`,
        retrieverId: r.id,
        teamId: team.id,
        site: r.site,
        tier,
        level,
        facilityId: fac.id,
        createdDay: AS_OF_DAY - daysOpen,
        stage,
        nextFollowUpDay: AS_OF_DAY + dueIn,
      });
    }
  }

  /* finalize retrievers: tier, sign-offs, mentors, leads-in-training */
  const active = retrievers.filter((r) => r.exitWeek === null);
  for (const r of active) {
    const tw = CURRENT_WEEK - r.hireWeek + 1;
    r.tier = tierAt(r, tw);
    const extra: Stage[] = [];
    if (tw >= 5) extra.push(weighted<Stage>(["review", "request", "delivery"], [45, 35, 20]));
    if (tw >= 12) extra.push(...(["review", "request", "delivery"] as Stage[]).filter((s) => !extra.includes(s)).slice(0, 1));
    if (tw >= 24) extra.push("request", "review", "delivery");
    r.stagesSignedOff = ["request", "retrieval", "review", "delivery"].filter(
      (s) => s === "retrieval" || extra.includes(s as Stage),
    ) as Stage[];
  }
  if (byId.get("R014")) byId.get("R014")!.stagesSignedOff = ["request", "retrieval", "review"];

  const mentorTarget = plan.find((p) => p.week === CURRENT_WEEK)!.mentorsAvailable;
  for (const site of ["US", "PH"] as Site[]) {
    const siteShare = site === "US" ? 0.4 : 0.6;
    const pool = active
      .filter((r) => r.site === site && CURRENT_WEEK - r.hireWeek + 1 >= 8 && r.id !== "R014")
      .sort((a, b) => b.quality + b.rate * 0.001 - (a.quality + a.rate * 0.001));
    const mentors = pool.slice(0, Math.round(mentorTarget * siteShare));
    mentors.forEach((m) => (m.isMentor = true));
    const newbies = active.filter((r) => r.site === site && CURRENT_WEEK - r.hireWeek + 1 <= 4);
    newbies.forEach((nb, i) => (nb.mentorId = mentors.length ? mentors[i % mentors.length].id : null));
    // leads-in-training: tenured mentors
    mentors.filter((m) => CURRENT_WEEK - m.hireWeek + 1 >= 16).forEach((m) => (m.isLeadInTraining = true));
  }
  // R014 is mentored historically by someone on its team for demo purposes
  const r14 = byId.get("R014");
  if (r14) {
    const teamMentor = active.find((r) => r.isMentor && r.teamId === r14.teamId) ?? active.find((r) => r.isMentor && r.site === r14.site);
    r14.mentorId = teamMentor?.id ?? null;
  }

  // ready successors: ~40% of teams have one (the most tenured lead-in-training on the team)
  for (const lead of leads) {
    const n = Number(lead.teamId.slice(1));
    if (n % 2 === 0 || n % 5 === 0) continue;
    const candidate = active
      .filter((r) => r.teamId === lead.teamId && CURRENT_WEEK - r.hireWeek + 1 >= 12 && r.id !== "R014")
      .sort((a, b) => a.hireWeek - b.hireWeek)[0];
    if (candidate) {
      candidate.isLeadInTraining = true;
      lead.readySuccessorId = candidate.id;
    }
  }

  // facility owners: tenured retrievers
  const tenured = active.filter((r) => CURRENT_WEEK - r.hireWeek + 1 >= 8);
  facilities.forEach((f, i) => (f.ownerId = tenured[(i * 7) % tenured.length].id));
  // R014 owns a few facilities (it shows on its queue)
  facilities.slice(30, 33).forEach((f) => (f.ownerId = "R014"));

  /* hiring funnel by week & site */
  const hiring: HiringWeek[] = [];
  for (let w = 0; w <= CURRENT_WEEK; w++) {
    for (const site of ["US", "PH"] as Site[]) {
      const hires = hiresByWeekSite.get(`${w}:${site}`) ?? 0;
      const share = site === "US" ? 0.4 : 0.6;
      const offers = Math.round(hires / clamp(normal(0.85, 0.02), 0.8, 0.9));
      const interview = Math.round(offers / clamp(normal(0.8, 0.03), 0.72, 0.86));
      const assessment = Math.round(interview / clamp(normal(site === "PH" ? 0.6 : 0.65, 0.03), 0.52, 0.72));
      const hasAi = w >= 8;
      const aiInterview = hasAi ? Math.round(assessment / clamp(normal(0.66, 0.03), 0.58, 0.74)) : null;
      const screened = Math.round((aiInterview ?? assessment) / clamp(normal(hasAi ? 0.62 : 0.42, 0.03), 0.35, 0.7));
      const applicants = Math.round(screened / clamp(normal(0.5, 0.03), 0.42, 0.58));
      hiring.push({
        week: w,
        site,
        applicants,
        screened,
        aiInterview,
        assessment,
        interview,
        offers,
        hires,
        planHires: Math.round(planHires(w) * share),
        medianDaysToHire: Math.round((12.6 + 3 * (w / CURRENT_WEEK) + normal(0, 0.4) + (site === "PH" ? 0.8 : 0)) * 10) / 10,
        bench: Math.round((w < 4 ? 20 : w < 8 ? 30 : 38) * share + normal(0, 1.2)),
      });
    }
  }

  /* shout-outs */
  const shoutouts: Shoutout[] = [];
  const templates = [
    (f: string) => `Cracked ${f}: documented the fax-only release path for the team playbook.`,
    () => "Closed an urgent Tier 3 request for a Pilot account two days early.",
    () => "Zero rework for four weeks straight.",
    () => "Covered Review for a teammate who was out. The queue never stalled.",
    (f: string) => `Built rapport with the records desk at ${f}. Responses now come in about 4 days.`,
    () => "Walked two new hires through their first live cases.",
  ];
  for (const r of active) {
    const tw = CURRENT_WEEK - r.hireWeek + 1;
    if (tw < 4) continue;
    const n = r.id === "R014" ? 3 : chance(0.5) ? int(1, 2) : 0;
    for (let i = 0; i < n; i++) {
      const tpl = r.id === "R014" ? templates[[0, 4, 3][i]] : pick(templates);
      const team = teamById.get(r.teamId)!;
      shoutouts.push({
        retrieverId: r.id,
        from: chance(0.75) ? leads.find((l) => l.id === team.leadId)!.label : "Customer Success",
        text: tpl(weighted(facilities, facWeights).name),
        day: AS_OF_DAY - int(1, 40),
      });
    }
  }

  /* lead pipeline (forward 8 weeks) */
  const readyNow = leads.filter((l) => l.readySuccessorId).length;
  const leadPipeline = Array.from({ length: 9 }, (_, i) => ({
    week: CURRENT_WEEK + i,
    readySuccessors: readyNow + Math.round(i * 0.7),
  }));

  return {
    meta: { day0: DAY0, asOfDay: AS_OF_DAY, currentWeek: CURRENT_WEEK, firstWeek: 0, generatedWith: `mock seed ${seed}` },
    teams: teams.map(({ id, name, site, leadId, opsManagerId, createdWeek }) => ({ id, name, site, leadId, opsManagerId, createdWeek })),
    leads,
    opsManagers: [...new Set(teams.map((tm) => tm.opsManagerId))].map((id) => ({
      id,
      label: `Ops Manager ${id.slice(3)}`,
      site: id.includes("US") ? "US" : "PH",
    })),
    retrievers: retrievers.map(({ rate: _r, quality: _q, tierCap: _c, teamHistory: _h, ...rest }) => rest),
    facilities: facilities.map(({ weight: _w, response: _r, ...rest }) => rest),
    closedCases,
    openCases,
    hiring,
    plan,
    shoutouts,
    leadPipeline,
  };
}
