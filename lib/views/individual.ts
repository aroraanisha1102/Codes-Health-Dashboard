import type { ClosedCase, Dataset, Filters, IndividualView, KpiValue, Tier } from "../types";
import { STAGES } from "../types";
import { BONUS_RATES, statusFor, type MetricKey } from "../metrics";
import { dayToDate, fmtDate, fmtDayDate, fmtLong } from "../format";
import { groupBy, isActiveAt, mean, median, round1, round2, share, tat, tenureWeek, weekOf, weekPoint } from "./shared";

export function eligibleRetrievers(d: Dataset, f: Filters) {
  const W = d.meta.currentWeek;
  return d.retrievers
    .filter((r) => isActiveAt(r, W) && tenureWeek(r, W) >= 3)
    .filter((r) => (f.site === "All" || r.site === f.site) && (f.team === "All" || r.teamId === f.team))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function buildIndividualView(d: Dataset, f: Filters): IndividualView | null {
  const W = d.meta.currentWeek;
  const pool = eligibleRetrievers(d, f);
  const me = pool.find((r) => r.id === f.retriever) ?? pool.find((r) => r.id === "R014") ?? pool[0];
  if (!me) return null;

  const team = d.teams.find((t) => t.id === me.teamId)!;
  const lead = d.leads.find((l) => l.teamId === team.id)!;
  const tw = tenureWeek(me, W);
  const date = (day: number) => dayToDate(d.meta.day0, day);

  const mine = d.closedCases.filter((c) => c.retrieverId === me.id);
  const myByWeek = groupBy(mine, (c) => weekOf(c.closedDay));
  const weeksOf = (from: number, to: number) => {
    const out: ClosedCase[] = [];
    for (let w = from; w <= to; w++) out.push(...(myByWeek.get(w) ?? []));
    return out;
  };
  const last4 = weeksOf(W - 3, W);
  const prev4 = weeksOf(W - 7, W - 4);

  /* metric functions over a set of cases */
  type Fn = (cs: ClosedCase[]) => number | null;
  const fns: Record<string, Fn> = {
    myDaysToClose: (cs) => median(cs.map(tat)),
    myPctComplete: (cs) => share(cs.filter((c) => c.complete).length, cs.length),
    myRework: (cs) => share(cs.filter((c) => c.reworked).length, cs.length),
    myRecordsPerTouch: (cs) => {
      const t = cs.reduce((s, c) => s + c.touchesHuman + c.touchesAi, 0);
      return t ? cs.reduce((s, c) => s + c.recordsReceived, 0) / t : null;
    },
    myCrm: (cs) => share(cs.filter((c) => c.crmUpdated24h).length, cs.length),
  };

  /* team median for context (teammates with 5+ weeks tenure; no names) */
  const mates = d.retrievers.filter((r) => r.teamId === team.id && isActiveAt(r, W) && tenureWeek(r, W) >= 5);
  const mateCases = groupBy(
    d.closedCases.filter((c) => c.teamId === team.id && weekOf(c.closedDay) > W - 4),
    (c) => c.retrieverId,
  );
  const teamMedian = (fn: Fn) => median(mates.map((m) => fn(mateCases.get(m.id) ?? [])).filter((v): v is number => v !== null));
  const teamMedianClosed = median(mates.map((m) => (mateCases.get(m.id) ?? []).filter((c) => weekOf(c.closedDay) === W).length));

  const weeks8 = Array.from({ length: 8 }, (_, i) => W - 7 + i);
  const thisWeek = myByWeek.get(W) ?? [];
  const prevAvgClosed = mean([W - 4, W - 3, W - 2, W - 1].map((w) => (myByWeek.get(w) ?? []).length));

  const tile = (metric: MetricKey, fn: Fn): KpiValue & { last4: number | null; teamMedian: number | null } => {
    const v = fn(last4);
    const p = fn(prev4);
    const round = metric === "myRecordsPerTouch" ? round2 : round1;
    return {
      metric,
      value: round(v),
      delta: v === null || p === null ? null : round(v - p),
      deltaLabel: "vs previous 4 weeks",
      status: statusFor(metric, v),
      spark: weeks8.map((w) => fn(myByWeek.get(w) ?? [])).filter((x): x is number => x !== null),
      last4: round(p),
      teamMedian: round(teamMedian(fn)),
    };
  };

  const scorecard = [
    {
      metric: "myCasesClosed",
      value: thisWeek.length,
      delta: prevAvgClosed === null ? null : round1(thisWeek.length - prevAvgClosed),
      deltaLabel: "vs your 4-week average",
      status: statusFor("myCasesClosed", thisWeek.length),
      spark: weeks8.map((w) => (myByWeek.get(w) ?? []).length),
      last4: round1(prevAvgClosed),
      teamMedian: teamMedianClosed,
    },
    tile("myDaysToClose", fns.myDaysToClose),
    tile("myPctComplete", fns.myPctComplete),
    tile("myRework", fns.myRework),
    tile("myRecordsPerTouch", fns.myRecordsPerTouch),
    tile("myCrm", fns.myCrm),
  ];

  /* bonus (last 8 weeks) */
  const bonusWindow = weeksOf(W - 7, W);
  const cutoff = d.meta.asOfDay - 30;
  const rate = (t: Tier) => BONUS_RATES[t];
  const lostCases = bonusWindow.filter((c) => !c.complete || c.reworked);
  const okCases = bonusWindow.filter((c) => c.complete && !c.reworked);
  const earnedCases = okCases.filter((c) => c.closedDay <= cutoff);
  const pendingCases = okCases.filter((c) => c.closedDay > cutoff);
  const bonus = {
    earned: earnedCases.reduce((s, c) => s + rate(c.tier), 0),
    earnedCount: earnedCases.length,
    pending: pendingCases.reduce((s, c) => s + rate(c.tier), 0),
    pendingCount: pendingCases.length,
    lost: lostCases.reduce((s, c) => s + rate(c.tier), 0),
    lostCount: lostCases.length,
    rates: { ...BONUS_RATES },
  };

  /* growth */
  const weeklyQa = [W - 3, W - 2, W - 1, W].map((w) => mean((myByWeek.get(w) ?? []).map((c) => c.qaScore)));
  const qa4 = mean(last4.map((c) => c.qaScore));
  const rework4 = fns.myRework(last4) ?? 0;
  const nextTier: Tier | null = me.tier === "T1" ? "T2" : me.tier === "T2" ? "T3" : null;
  const stagesCount = me.stagesSignedOff.length;
  let checklist: IndividualView["growth"]["checklist"];
  let goalLabel: string;
  let certification: string | null = null;
  if (nextTier) {
    const qaBar = nextTier === "T2" ? 95 : 97;
    const rwBar = nextTier === "T2" ? 5 : 4;
    const volumeTier = me.tier;
    const volumeBar = nextTier === "T2" ? 60 : 40;
    const volume = mine.filter((c) => c.tier === volumeTier).length;
    const qaOk = weeklyQa.every((q) => q !== null && q >= qaBar);
    const moduleDone = tw >= (nextTier === "T2" ? 8 : 18);
    const base = [
      { label: `QA score ${qaBar}+ for 4 straight weeks`, done: qaOk, detail: weeklyQa.map((q) => (q === null ? "—" : q.toFixed(0))).join(" · ") },
      { label: `Rework ${rwBar}% or less, last 4 weeks`, done: rework4 <= rwBar, detail: `${rework4.toFixed(1)}%` },
      { label: `${volumeBar}+ ${volumeTier === "T1" ? "Tier 1" : "Tier 2"} cases closed`, done: volume >= volumeBar, detail: `${volume} closed` },
      { label: `${nextTier === "T2" ? "Tier 2" : "Tier 3"} certification module`, done: moduleDone, detail: moduleDone ? "Completed" : "Unlocks at week " + (nextTier === "T2" ? 8 : 18) },
    ];
    const allDone = base.every((b) => b.done);
    checklist = [...base, { label: "Team lead sign-off", done: false, detail: allDone ? "Ready to request" : "After the steps above" }];
    goalLabel = `Progress to ${nextTier === "T2" ? "Tier 2" : "Tier 3"}`;
    certification = `${nextTier === "T2" ? "Tier 2" : "Tier 3"} certification`;
  } else {
    checklist = [
      { label: "Tenure 8+ weeks", done: tw >= 8, detail: `${tw} weeks` },
      { label: "QA score 96+ over the last 4 weeks", done: (qa4 ?? 0) >= 96, detail: qa4 === null ? "—" : qa4.toFixed(1) },
      { label: "Signed off on 2+ workflow stages", done: stagesCount >= 2, detail: `${stagesCount} of 4` },
      { label: "Rework 4% or less, last 4 weeks", done: rework4 <= 4, detail: `${rework4.toFixed(1)}%` },
      { label: "Mentor training session", done: me.isMentor, detail: me.isMentor ? "Completed" : "Next session Dec 15" },
    ];
    goalLabel = "Progress to mentor";
  }
  const mentorReady = tw >= 8 && (qa4 ?? 0) >= 96 && stagesCount >= 2 && rework4 <= 4;
  const leadReady = me.isLeadInTraining || (me.isMentor && tw >= 16 && stagesCount >= 3);
  const growth: IndividualView["growth"] = {
    tier: me.tier,
    nextTier,
    goalLabel,
    certification,
    checklist,
    stages: STAGES.map((s) => ({ stage: s, signed: me.stagesSignedOff.includes(s) })),
    mentorReady: {
      ready: me.isMentor || mentorReady,
      detail: me.isMentor ? "Mentoring now" : mentorReady ? "Meets the bar. Ask your lead." : "Needs 8+ weeks, QA 96+, 2+ stages, rework ≤ 4%",
    },
    leadReady: {
      ready: leadReady,
      detail: me.isLeadInTraining ? "Lead-in-training" : leadReady ? "Meets the bar" : "Path: mentor → lead-in-training → team lead",
    },
  };

  /* queue */
  const facById = new Map(d.facilities.map((x) => [x.id, x]));
  const myOpen = d.openCases.filter((o) => o.retrieverId === me.id);
  const statusOf = (day: number) => (day < d.meta.asOfDay ? "overdue" : day === d.meta.asOfDay ? "due today" : "on track") as
    | "overdue"
    | "due today"
    | "on track";
  const rank = { overdue: 0, "due today": 1, "on track": 2 };
  const queue = [...groupBy(myOpen, (o) => o.facilityId).entries()]
    .map(([fid, os]) => {
      const fac = facById.get(fid)!;
      const cases = os
        .map((o) => ({
          id: o.id,
          tier: o.tier,
          level: o.level,
          daysOpen: Math.floor(d.meta.asOfDay - o.createdDay),
          nextDue: fmtDayDate(date(o.nextFollowUpDay)),
          status: statusOf(o.nextFollowUpDay),
        }))
        .sort((a, b) => rank[a.status] - rank[b.status] || b.daysOpen - a.daysOpen);
      return { facility: fac.name, facilityType: fac.type, playbook: fac.hasPlaybook, cases };
    })
    .sort((a, b) => rank[a.cases[0].status] - rank[b.cases[0].status] || b.cases.length - a.cases.length);
  const allQ = queue.flatMap((g) => g.cases);
  const queueTotals = {
    open: allQ.length,
    dueToday: allQ.filter((c) => c.status === "due today").length,
    overdue: allQ.filter((c) => c.status === "overdue").length,
  };

  /* trend */
  const trend = weeks8.map((w) => {
    const cs = myByWeek.get(w) ?? [];
    return { ...weekPoint(d, w), closed: cs.length, pctComplete: round1(fns.myPctComplete(cs)) };
  });

  /* training: auto-assigned from QA errors in the last 6 weeks */
  const flagged = mine
    .filter((c) => c.errorType && c.closedDay > d.meta.asOfDay - 42)
    .sort((a, b) => b.closedDay - a.closedDay);
  const seen = new Set<string>();
  const training: IndividualView["training"] = [];
  for (const c of flagged) {
    if (seen.has(c.errorType!)) continue;
    seen.add(c.errorType!);
    const due = c.closedDay + 7;
    training.push({
      module: `${c.errorType}: 10-minute module`,
      reason: `QA flag on case ${c.id}, ${fmtDate(date(c.closedDay))}`,
      due: fmtDayDate(date(due)),
      done: due < d.meta.asOfDay - 2,
    });
  }
  training.push({ module: "HIPAA refresher (quarterly)", reason: "Scheduled for everyone", due: fmtDayDate(date(d.meta.asOfDay + 14)), done: false });

  /* recognition */
  const shoutouts = d.shoutouts
    .filter((s) => s.retrieverId === me.id)
    .sort((a, b) => b.day - a.day)
    .slice(0, 3)
    .map((s) => ({ from: s.from, text: s.text, date: fmtDate(date(s.day)) }));
  const candidates = d.retrievers.filter((r) => isActiveAt(r, W) && tenureWeek(r, W) >= 8);
  const recent = groupBy(
    d.closedCases.filter((c) => weekOf(c.closedDay) > W - 4),
    (c) => c.retrieverId,
  );
  let best = { id: candidates[0]?.id ?? me.id, score: -1, n: 0 };
  for (const r of candidates) {
    const cs = recent.get(r.id) ?? [];
    if (cs.some((c) => !c.complete || c.reworked)) continue;
    const score = cs.length + (mean(cs.map((c) => c.qaScore)) ?? 0) / 10;
    if (score > best.score) best = { id: r.id, score, n: cs.length };
  }
  const sotm = d.retrievers.find((r) => r.id === best.id)!;

  const idNum = Number(me.id.slice(1));
  const mentor = me.mentorId ? d.retrievers.find((r) => r.id === me.mentorId) : null;

  return {
    retriever: {
      id: me.id,
      label: me.label,
      site: me.site,
      team: team.name,
      tier: me.tier,
      tenureWeeks: tw,
      hireDate: fmtLong(date(me.hireWeek * 7)),
    },
    scorecard,
    bonus,
    growth,
    queue,
    queueTotals,
    trend,
    training,
    recognition: {
      shoutouts,
      specialistOfMonth: {
        label: sotm.label,
        site: sotm.site,
        reason: `${best.n} cases in 4 weeks, every one complete with zero rework`,
        isMe: sotm.id === me.id,
      },
    },
    people: {
      lead: lead.label,
      mentor: mentor ? mentor.label : null,
      nextReview: fmtDayDate(date(d.meta.asOfDay + 3 + (idNum % 15))),
    },
  };
}
