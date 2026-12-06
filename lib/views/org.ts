import type { ClosedCase, Dataset, Filters, KpiValue, OrgView, Site, Stage } from "../types";
import { LEVELS, SITES, STAGES } from "../types";
import { LEVEL_POLICY, statusFor } from "../metrics";
import { dayToDate, fmtDate, fmtDayDate, fmtMonth, fmtPct } from "../format";
import {
  FULL_PACE_CASES,
  RAMP,
  caseMatch,
  groupBy,
  isActiveAt,
  mean,
  median,
  personMatch,
  quantile,
  rangeWeeks,
  round1,
  round2,
  share,
  tat,
  tenureWeek,
  weekOf,
  weekPoint,
} from "./shared";

const TEAM_TARGET_THROUGHPUT = 7.5;

export function buildOrgView(d: Dataset, f: Filters): OrgView {
  const W = d.meta.currentWeek;
  const weeks = rangeWeeks(d, f);
  const inRange = (w: number) => w >= weeks[0] && w <= W;
  const cm = caseMatch(f);
  const pm = personMatch(f);
  const siteShare = f.site === "All" ? 1 : f.site === "US" ? 0.4 : 0.6;

  const closed = d.closedCases.filter(cm);
  const open = d.openCases.filter(cm);
  const byWeek = groupBy(closed, (c) => weekOf(c.closedDay));
  const wk = (w: number) => byWeek.get(w) ?? [];
  const rangeCases = closed.filter((c) => inRange(weekOf(c.closedDay)));
  const people = d.retrievers.filter(pm);
  const teams = d.teams.filter((t) => (f.site === "All" || t.site === f.site) && (f.team === "All" || t.id === f.team));

  const pctComplete = (cs: ClosedCase[]) => share(cs.filter((c) => c.complete).length, cs.length);
  const reworkRate = (cs: ClosedCase[]) => share(cs.filter((c) => c.reworked).length, cs.length);
  const humanShare = (cs: ClosedCase[]) =>
    share(cs.reduce((s, c) => s + c.touchesHuman, 0), cs.reduce((s, c) => s + c.touchesHuman + c.touchesAi, 0));
  const sla = (cs: ClosedCase[], k: "requestSlaMet" | "statusSlaMet" | "qaSlaMet") => share(cs.filter((c) => c[k]).length, cs.length);
  const spark = (fn: (w: number) => number | null) => weeks.map((w) => fn(w) ?? NaN).filter((v) => !Number.isNaN(v));
  const diff = (a: number | null, b: number | null) => (a === null || b === null ? null : round2(a - b));

  /* backlog history: open at end of week w (exact, from case intervals) */
  const allOpenIntervals = [
    ...closed.map((c) => ({ created: c.createdDay, closed: c.closedDay })),
    ...open.map((o) => ({ created: o.createdDay, closed: Infinity })),
  ];
  const backlogAt = (w: number) => {
    const e = w * 7 + 5;
    let n = 0;
    let aged = 0;
    for (const iv of allOpenIntervals)
      if (iv.created <= e && iv.closed > e) {
        n++;
        if (e - iv.created > 15) aged++;
      }
    return { n, aged };
  };
  const backlogNow = { n: open.length, aged: open.filter((o) => d.meta.asOfDay - o.createdDay > 15).length };
  const backlogPrev = backlogAt(W - 1);

  /* headcount */
  const activeCount = (w: number, site?: Site) => people.filter((r) => isActiveAt(r, w) && (!site || r.site === site)).length;
  const planFor = (w: number) => {
    const p = d.plan.find((x) => x.week === w);
    if (!p || f.team !== "All") return null;
    return Math.round(p.planHeadcount * siteShare);
  };
  const hiringFor = (w: number) => d.hiring.filter((h) => h.week === w && (f.site === "All" || h.site === f.site));
  const hiresThisWeek = hiringFor(W).reduce((s, h) => s + h.hires, 0);
  const planHiresThisWeek = hiringFor(W).reduce((s, h) => s + h.planHires, 0);

  /* capacity plan for cases closed */
  const capacityPlan = (w: number) =>
    Math.round(people.filter((r) => isActiveAt(r, w)).reduce((s, r) => s + FULL_PACE_CASES * RAMP(tenureWeek(r, w)), 0));
  const capacityApplies = f.level === "All" && f.tier === "All";

  /* rework baseline: first 4 weeks of the quarter */
  const baselineCases = closed.filter((c) => weekOf(c.closedDay) <= 3);
  const reworkBaseline = reworkRate(baselineCases);
  const reworkTarget = reworkBaseline === null ? null : reworkBaseline * 0.8;
  const reworkNow = reworkRate(wk(W));
  const reworkChange = reworkBaseline && reworkNow !== null ? ((reworkNow - reworkBaseline) / reworkBaseline) * 100 : null;

  /* human share glide path */
  const hsBase = humanShare(wk(0)) ?? 63;
  const glide = (w: number) => hsBase - ((hsBase - 40) * w) / 52;
  const hsNow = humanShare(wk(W));

  const cur = wk(W);
  const prev = wk(W - 1);
  const medNow = median(cur.map(tat));
  const kpis: KpiValue[] = [
    {
      metric: "turnaround",
      value: round1(medNow),
      secondary: `P90 ${round1(quantile(cur.map(tat), 0.9))?.toFixed(1) ?? "—"} days`,
      delta: diff(round1(medNow), round1(median(prev.map(tat)))),
      deltaLabel: "vs last week",
      status: statusFor("turnaround", medNow),
      spark: spark((w) => median(wk(w).map(tat))),
    },
    {
      metric: "pctComplete",
      value: round1(pctComplete(cur)),
      delta: diff(round1(pctComplete(cur)), round1(pctComplete(prev))),
      deltaLabel: "vs last week",
      status: statusFor("pctComplete", pctComplete(cur)),
      spark: spark((w) => pctComplete(wk(w))),
    },
    {
      metric: "rework",
      value: round1(reworkNow),
      secondary:
        reworkChange === null || reworkBaseline === null
          ? undefined
          : `${reworkChange <= 0 ? "−" : "+"}${Math.abs(reworkChange).toFixed(0)}% vs baseline ${reworkBaseline.toFixed(1)}%`,
      targetText: reworkTarget === null ? undefined : `≤ ${reworkTarget.toFixed(1)}% (−20%)`,
      delta: diff(round1(reworkNow), round1(reworkRate(prev))),
      deltaLabel: "vs last week",
      status: statusFor("rework", reworkNow, reworkTarget ?? undefined),
      spark: spark((w) => reworkRate(wk(w))),
    },
    {
      metric: "backlog",
      value: backlogNow.n,
      secondary: `${fmtPct(share(backlogNow.aged, backlogNow.n))} aging > 15 days`,
      delta: backlogNow.n - backlogPrev.n,
      deltaLabel: "vs last week",
      status: (share(backlogNow.aged, backlogNow.n) ?? 0) <= 10 ? "on" : "off",
      statusText: (share(backlogNow.aged, backlogNow.n) ?? 0) <= 10 ? "Aging on target" : "Aging off target",
      spark: weeks.map((w) => (w === W ? backlogNow.n : backlogAt(w).n)),
    },
    {
      metric: "casesClosed",
      value: cur.length,
      secondary: `${(cur.length / Math.max(1, activeCount(W))).toFixed(1)} per retriever`,
      targetText: capacityApplies ? `Plan ${capacityPlan(W).toLocaleString("en-US")}` : "Plan n/a with level or tier filter",
      delta: cur.length - prev.length,
      deltaLabel: "vs last week",
      status: capacityApplies ? (cur.length >= capacityPlan(W) * 0.97 ? "on" : "off") : "neutral",
      spark: spark((w) => wk(w).length),
    },
    {
      metric: "requestSla",
      value: round1(sla(cur, "requestSlaMet")),
      secondary: `QA ≤ 1 day ${fmtPct(round1(sla(cur, "qaSlaMet")))} · Status ≤ 24 h ${fmtPct(round1(sla(cur, "statusSlaMet")))}`,
      delta: diff(round1(sla(cur, "requestSlaMet")), round1(sla(prev, "requestSlaMet"))),
      deltaLabel: "vs last week",
      status: statusFor("requestSla", sla(cur, "requestSlaMet")),
      spark: spark((w) => sla(wk(w), "requestSlaMet")),
    },
    {
      metric: "headcount",
      value: activeCount(W),
      secondary: `Hires this week ${hiresThisWeek} of ${planHiresThisWeek} planned`,
      targetText: planFor(W) === null ? "Plan n/a for one team" : `Plan ${planFor(W)}`,
      delta: activeCount(W) - activeCount(W - 1),
      deltaLabel: "vs last week",
      status: planFor(W) === null ? "neutral" : activeCount(W) >= planFor(W)! * 0.98 ? "on" : "off",
      spark: weeks.map((w) => activeCount(w)),
    },
    {
      metric: "humanShare",
      value: round1(hsNow),
      secondary: `Glide path this week ${glide(W).toFixed(0)}%`,
      delta: diff(round1(hsNow), round1(humanShare(prev))),
      deltaLabel: "vs last week",
      status: hsNow === null ? "neutral" : hsNow <= glide(W) ? "on" : "off",
      statusText: hsNow === null ? undefined : hsNow <= glide(W) ? "On glide path" : "Behind glide path",
      spark: spark((w) => humanShare(wk(w))),
    },
  ];

  /* alerts */
  const last4 = closed.filter((c) => weekOf(c.closedDay) > W - 4);
  const teamsBreaching = teams
    .map((t) => {
      const cs = cur.filter((c) => c.teamId === t.id);
      if (cs.length < 30) return null;
      const req = sla(cs, "requestSlaMet")!;
      const st = sla(cs, "statusSlaMet")!;
      const reasons = [req < 88 ? `request SLA ${req.toFixed(0)}%` : "", st < 92 ? `status SLA ${st.toFixed(0)}%` : ""].filter(Boolean);
      return reasons.length ? { name: t.name, reason: reasons.join(", ") } : null;
    })
    .filter((x): x is { name: string; reason: string } => x !== null);
  const teamSize = (tid: string) => d.retrievers.filter((r) => r.teamId === tid && r.exitWeek === null).length;
  const leadLabel = new Map(d.leads.map((l) => [l.teamId, l.label]));
  const leadsOverSpan = teams
    .map((t) => ({ label: `${leadLabel.get(t.id)} (${t.name})`, span: teamSize(t.id) }))
    .filter((x) => x.span > 20)
    .sort((a, b) => b.span - a.span);

  /* customer outcomes */
  const turnaroundTrend = weeks.map((w) => ({
    ...weekPoint(d, w),
    median: round1(median(wk(w).map(tat))),
    p90: round1(quantile(wk(w).map(tat), 0.9)),
  }));
  const stageDays = weeks.map((w) => {
    const cs = wk(w);
    const avg = (s: Stage) => round1(mean(cs.map((c) => c.stageDays[s]))) ?? 0;
    return { ...weekPoint(d, w), request: avg("request"), retrieval: avg("retrieval"), review: avg("review"), delivery: avg("delivery") };
  });
  const byLevel = LEVELS.map((level) => {
    const cs = rangeCases.filter((c) => c.level === level);
    const p = LEVEL_POLICY[level];
    return {
      level,
      median: round1(median(cs.map(tat))),
      pctComplete: round1(pctComplete(cs)),
      cases: cs.length,
      target: p.target,
      stretch: p.stretch,
      statusCadence: p.statusCadence,
      staffing: p.staffing,
    };
  });

  /* throughput & quality */
  // retriever-weeks worked on each team, from the cases themselves (handles team moves)
  const rangeByTeam = groupBy(rangeCases, (c) => c.teamId);
  const retrieverWeeks = (teamId: string) =>
    new Set((rangeByTeam.get(teamId) ?? []).map((c) => `${c.retrieverId}:${weekOf(c.closedDay)}`)).size;
  const teamScatter = teams
    .map((t) => {
      const cs = rangeByTeam.get(t.id) ?? [];
      const rw = retrieverWeeks(t.id);
      return {
        team: t.name,
        site: t.site,
        throughput: round1(rw ? cs.length / rw : 0) ?? 0,
        pctComplete: round1(pctComplete(cs)) ?? 0,
        size: teamSize(t.id),
        n: cs.length,
      };
    })
    .filter((t) => t.n >= 40)
    .map(({ n: _n, ...rest }) => rest);

  const ages = open.map((o) => d.meta.asOfDay - o.createdDay);
  const aging = [
    { bucket: "0–5 days", count: ages.filter((a) => a <= 5).length },
    { bucket: "6–10 days", count: ages.filter((a) => a > 5 && a <= 10).length },
    { bucket: "11–15 days", count: ages.filter((a) => a > 10 && a <= 15).length },
    { bucket: "Over 15 days", count: ages.filter((a) => a > 15).length },
  ];

  const facById = new Map(d.facilities.map((x) => [x.id, x]));
  const labelOf = new Map(d.retrievers.map((r) => [r.id, r.label]));
  const openByFac = groupBy(open, (o) => o.facilityId);
  const rangeByFac = groupBy(rangeCases, (c) => c.facilityId);
  const slowFacilities = [...openByFac.entries()]
    .filter(([, os]) => os.length >= 3)
    .map(([fid, os]) => {
      const fac = facById.get(fid)!;
      const resp = median((rangeByFac.get(fid) ?? []).map((c) => c.stageDays.retrieval));
      return {
        name: fac.name,
        type: fac.type,
        state: fac.state,
        open: os.length,
        medianResponse: round1(resp) ?? 0,
        playbook: fac.hasPlaybook,
        owner: labelOf.get(fac.ownerId) ?? "—",
        n: (rangeByFac.get(fid) ?? []).length,
      };
    })
    .filter((x) => x.n >= 3)
    .sort((a, b) => b.medianResponse - a.medianResponse)
    .slice(0, 8)
    .map(({ n: _n, ...rest }) => rest);

  /* people engine */
  const headcount = [
    ...weeks.map((w) => ({
      ...weekPoint(d, w),
      US: f.site === "PH" ? null : activeCount(w, "US"),
      PH: f.site === "US" ? null : activeCount(w, "PH"),
      plan: planFor(w),
      forecast: false,
    })),
    ...[1, 2, 3, 4].map((i) => ({ ...weekPoint(d, W + i), US: null, PH: null, plan: planFor(W + i), forecast: true })),
  ];

  const hw = hiringFor(W);
  const sum = (k: "applicants" | "screened" | "assessment" | "interview" | "offers" | "hires") => hw.reduce((s, h) => s + h[k], 0);
  const aiSum = hw.every((h) => h.aiInterview !== null) ? hw.reduce((s, h) => s + (h.aiInterview ?? 0), 0) : null;
  const steps = [
    { step: "Applicants", count: sum("applicants") },
    { step: "Screened", count: sum("screened") },
    ...(aiSum !== null ? [{ step: "AI interview", count: aiSum }] : []),
    { step: "Assessment", count: sum("assessment") },
    { step: "Lead interview", count: sum("interview") },
    { step: "Offers", count: sum("offers") },
    { step: "Hires", count: sum("hires") },
  ];
  const funnel = {
    weekLabel: `Week of ${fmtDate(dayToDate(d.meta.day0, W * 7))}`,
    steps,
    medianDaysToHire: round1(mean(hw.map((h) => h.medianDaysToHire))) ?? 0,
    bench: hw.reduce((s, h) => s + h.bench, 0),
    benchTarget: hw.reduce((s, h) => s + h.planHires, 0),
    hires: sum("hires"),
    planHires: hw.reduce((s, h) => s + h.planHires, 0),
  };

  // ramp curves: last 6 weekly cohorts with ≥ 5 weeks of tenure
  const cohortWeeks = [W - 9, W - 8, W - 7, W - 6, W - 5, W - 4];
  const cohortLabel = (w: number) => `Started ${fmtDate(dayToDate(d.meta.day0, w * 7))}`;
  const peopleIds = new Set(people.map((r) => r.id));
  const hireWeekOf = new Map(d.retrievers.map((r) => [r.id, r.hireWeek]));
  const qaByCohortTenure = new Map<string, number[]>();
  for (const c of d.closedCases) {
    if (!peopleIds.has(c.retrieverId)) continue;
    const hwk = hireWeekOf.get(c.retrieverId)!;
    if (!cohortWeeks.includes(hwk) || c.tenureWeek > 8) continue;
    const k = `${hwk}:${c.tenureWeek}`;
    const arr = qaByCohortTenure.get(k);
    if (arr) arr.push(c.qaScore);
    else qaByCohortTenure.set(k, [c.qaScore]);
  }
  const ramp = {
    cohorts: cohortWeeks.map(cohortLabel),
    rows: [2, 3, 4, 5, 6, 7, 8].map((tw) => {
      const row: { tenureWeek: number } & Record<string, number | null> = { tenureWeek: tw };
      for (const cw of cohortWeeks) {
        const scores = qaByCohortTenure.get(`${cw}:${tw}`) ?? [];
        row[cohortLabel(cw)] = scores.length >= 5 ? round1(mean(scores)) : null;
      }
      return row;
    }),
  };

  // retention by monthly cohort × site
  const monthOf = (w: number) => fmtMonth(dayToDate(d.meta.day0, w * 7));
  const retention: OrgView["retention"] = [];
  const cohortMonths = ["Jul", "Aug", "Sep", "Oct", "Nov"];
  for (const m of cohortMonths) {
    for (const site of SITES) {
      if (f.site !== "All" && f.site !== site) continue;
      const cohort = d.retrievers.filter(
        (r) => monthOf(r.hireWeek) === m && r.hireWeek >= -16 && r.site === site && pm(r),
      );
      if (!cohort.length) continue;
      const lastStart = Math.max(...cohort.map((r) => r.hireWeek)) * 7;
      const ret = (days: number) =>
        lastStart + days > d.meta.asOfDay
          ? null
          : round1(share(cohort.filter((r) => r.exitWeek === null || (r.exitWeek - r.hireWeek) * 7 > days).length, cohort.length));
      retention.push({ cohort: m, site, size: cohort.length, d30: ret(30), d60: ret(60), d90: ret(90) });
    }
  }

  // onshore vs offshore (ignores site filter by design)
  const siteCases = (site: Site) => d.closedCases.filter((c) => c.site === site && inRange(weekOf(c.closedDay)) && (f.level === "All" || c.level === f.level) && (f.tier === "All" || c.tier === f.tier));
  const siteRW = (site: Site) => {
    let n = 0;
    for (const w of weeks) for (const r of d.retrievers) if (r.site === site && isActiveAt(r, w) && tenureWeek(r, w) >= 2) n++;
    return n;
  };
  const attrition = (site: Site) => {
    const exits = d.retrievers.filter((r) => r.site === site && r.exitWeek !== null && r.exitWeek > W - 4).length;
    const avgHc = mean([W - 3, W - 2, W - 1, W].map((w) => d.retrievers.filter((r) => r.site === site && isActiveAt(r, w)).length)) ?? 1;
    return round1((100 * exits) / avgHc);
  };
  const ret90 = (site: Site) => retention.find((r) => r.site === site && r.d90 !== null)?.d90 ?? null;
  const sc = { US: siteCases("US"), PH: siteCases("PH") };
  const siteCompare = [
    { metric: "Cases per retriever per week", key: "ratio", US: round1(sc.US.length / Math.max(1, siteRW("US"))), PH: round1(sc.PH.length / Math.max(1, siteRW("PH"))) },
    { metric: "Median turnaround (days)", key: "days", US: round1(median(sc.US.map(tat))), PH: round1(median(sc.PH.map(tat))) },
    { metric: "Complete at delivery", key: "pct", US: round1(pctComplete(sc.US)), PH: round1(pctComplete(sc.PH)) },
    { metric: "Rework rate", key: "pct", US: round1(reworkRate(sc.US)), PH: round1(reworkRate(sc.PH)) },
    { metric: "Monthly attrition", key: "pct", US: attrition("US"), PH: attrition("PH") },
    { metric: "90-day retention (latest cohort)", key: "pct", US: f.site === "PH" ? null : ret90("US"), PH: f.site === "US" ? null : ret90("PH") },
  ];

  /* leadership */
  const openAgedByTeam = groupBy(
    d.openCases.filter((o) => d.meta.asOfDay - o.createdDay > 15),
    (o) => o.teamId,
  );
  const leads = teams
    .map((t) => {
      const lead = d.leads.find((l) => l.teamId === t.id)!;
      const cs = d.closedCases.filter((c) => c.teamId === t.id && inRange(weekOf(c.closedDay)));
      const span = teamSize(t.id);
      const members = d.retrievers.filter((r) => r.teamId === t.id);
      const exits = members.filter((r) => r.exitWeek !== null && inRange(r.exitWeek)).length;
      const retentionPct = round1(share(span, span + exits));
      const qa = round1(mean(cs.map((c) => c.qaScore)));
      const flags: string[] = [];
      if (span > 20) flags.push("Span over 20");
      if (qa !== null && qa < 95) flags.push("QA under 95");
      if (!lead.readySuccessorId) flags.push("No successor");
      return {
        lead: lead.label,
        team: t.name,
        site: t.site,
        span,
        qaScore: qa,
        pctComplete: round1(pctComplete(cs)),
        medianTurnaround: round1(median(cs.map(tat))),
        aging: (openAgedByTeam.get(t.id) ?? []).length,
        retention: retentionPct,
        successor: !!lead.readySuccessorId,
        flags,
      };
    })
    .sort((a, b) => b.flags.length - a.flags.length || b.span - a.span);

  const skills = {
    teams: teams.map((t) => t.name.split(" · ")[0].replace("Team ", "")),
    rows: STAGES.map((stage) => ({
      stage,
      cells: teams.map((t) => {
        const members = d.retrievers.filter((r) => r.teamId === t.id && r.exitWeek === null);
        const count = members.filter((r) => r.stagesSignedOff.includes(stage)).length;
        return { team: t.name.split(" · ")[0].replace("Team ", ""), pct: Math.round(share(count, members.length) ?? 0), count };
      }),
    })),
  };

  const hiresAt = (w: number) => d.hiring.filter((h) => h.week === w && (f.site === "All" || h.site === f.site)).reduce((s, h) => s + h.hires, 0);
  const mentorCapacity = weeks.map((w) => {
    const mentors = Math.round((d.plan.find((p) => p.week === w)?.mentorsAvailable ?? 0) * siteShare);
    return { ...weekPoint(d, w), newHires: hiresAt(w) + hiresAt(w - 1), capacity: mentors * 5, mentors };
  });

  const currentLeads = d.teams.filter((t) => f.site === "All" || t.site === f.site).length;
  const leadBench = d.leadPipeline
    .filter((p) => p.week > W)
    .map((p) => {
      const planHc = d.plan.find((x) => x.week === p.week)?.planHeadcount ?? 1013;
      return {
        ...weekPoint(d, p.week),
        needed: Math.max(0, Math.ceil((planHc * siteShare) / 20) - currentLeads),
        ready: Math.round(p.readySuccessors * siteShare),
      };
    });

  /* people + AI */
  const touches = weeks.map((w) => {
    const cs = wk(w);
    const human = cs.reduce((s, c) => s + c.touchesHuman, 0);
    const ai = cs.reduce((s, c) => s + c.touchesAi, 0);
    return { ...weekPoint(d, w), human, ai, humanShare: round1(share(human, human + ai)) };
  });
  const aiReview = weeks.map((w) => {
    const cs = wk(w);
    const flagged = cs.filter((c) => c.aiFlagged);
    const reviewed = flagged.filter((c) => c.aiFlagReviewed).length;
    return {
      ...weekPoint(d, w),
      reviewed,
      pending: flagged.length - reviewed,
      misses: cs.filter((c) => c.aiMiss).length,
      reviewedPct: round1(share(reviewed, flagged.length)),
    };
  });

  return {
    asOfLabel: fmtDayDate(dayToDate(d.meta.day0, d.meta.asOfDay)),
    weekLabel: `Week of ${fmtDate(dayToDate(d.meta.day0, W * 7))}`,
    kpis,
    alerts: {
      hipaaThisMonth: last4.filter((c) => c.hipaaError).length,
      teamsBreachingSla: teamsBreaching,
      leadsOverSpan,
    },
    turnaroundTrend,
    stageDays,
    byLevel,
    teamScatter,
    scatterTargets: { throughput: TEAM_TARGET_THROUGHPUT, pctComplete: 99 },
    aging,
    slowFacilities,
    headcount,
    funnel,
    ramp,
    retention,
    siteCompare,
    leads,
    skills,
    mentorCapacity,
    leadBench,
    touches,
    aiReview,
    emptyNote:
      rangeCases.length > 0
        ? null
        : f.level === "Pilot" && f.site === "PH"
          ? "No cases match: Pilot accounts are staffed by tenured onshore (US) retrievers by design. Try site = US."
          : f.level === "Pilot" && f.tier === "T1"
            ? "No cases match: Pilot accounts get Tier 2 and Tier 3 retrievers. Try another tier."
            : "No cases match these filters in the selected range. People panels below still apply.",
    scopeNotes: {
      headcount: "Site and team filters only",
      funnel: "Site filter only",
      ramp: "Site and team filters only",
      retention: "Site and team filters only",
      siteCompare: "Shows both sites; level and tier filters apply",
      leads: "Site and team filters only",
      skills: "Site and team filters only",
      mentor: "Site filter only",
      bench: "Site filter only",
    },
  };
}
