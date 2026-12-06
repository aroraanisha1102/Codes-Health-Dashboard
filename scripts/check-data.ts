/**
 * Sanity-check the mock dataset against the plan assumptions.
 * Run: npx tsx scripts/check-data.ts
 */
import { generateDataset } from "../data/generate";

const t0 = Date.now();
const d = generateDataset();
const ms = Date.now() - t0;
const W = d.meta.currentWeek;
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};
const pct = (a: number, b: number) => ((100 * a) / b).toFixed(1) + "%";

console.log(`generated in ${ms} ms · ${d.closedCases.length} closed cases · ${d.openCases.length} open`);
const activeAt = (w: number) => d.retrievers.filter((r) => r.hireWeek <= w && (r.exitWeek === null || r.exitWeek > w));
for (const w of [0, 4, 8, W]) {
  const a = activeAt(w);
  const us = a.filter((r) => r.site === "US").length;
  const plan = d.plan.find((p) => p.week === w)!;
  console.log(`week ${w}: headcount ${a.length} (plan ${plan.planHeadcount}) US ${pct(us, a.length)} · hires ${d.hiring.filter((h) => h.week === w).reduce((s, h) => s + h.hires, 0)} (plan ${plan.planHires}) · mentors ${plan.mentorsAvailable}`);
}
const teamSizes = d.teams.map((t) => ({ name: t.name, n: d.retrievers.filter((r) => r.teamId === t.id && r.exitWeek === null).length }));
console.log("teams", d.teams.length, "sizes", teamSizes.map((t) => t.n).join(","));
for (const w of [0, 3, 6, 8, 9, 10, W]) {
  const c = d.closedCases.filter((x) => Math.floor(x.closedDay / 7) === w);
  const tat = c.map((x) => x.closedDay - x.createdDay);
  const s = [...tat].sort((a, b) => a - b);
  console.log(
    `w${w}: closed ${c.length} median ${median(tat).toFixed(1)} p90 ${s[Math.floor(s.length * 0.9)].toFixed(1)} complete ${pct(c.filter((x) => x.complete).length, c.length)} rework ${pct(c.filter((x) => x.reworked).length, c.length)} reqSLA ${pct(c.filter((x) => x.requestSlaMet).length, c.length)} human ${pct(c.reduce((s, x) => s + x.touchesHuman, 0), c.reduce((s, x) => s + x.touchesHuman + x.touchesAi, 0))} aiMiss ${c.filter((x) => x.aiMiss).length}`,
  );
}
const cw = d.closedCases.filter((x) => Math.floor(x.closedDay / 7) === W);
for (const lv of ["Pilot", "Key", "General", "Small"]) {
  const c = cw.filter((x) => x.level === lv);
  console.log(lv, c.length, "median", median(c.map((x) => x.closedDay - x.createdDay)).toFixed(1), "complete", pct(c.filter((x) => x.complete).length, c.length));
}
const ages = d.openCases.map((o) => d.meta.asOfDay - o.createdDay);
console.log("open", d.openCases.length, ">15d", pct(ages.filter((a) => a > 15).length, ages.length));
const intake = [...d.closedCases, ...d.openCases].filter((x) => Math.floor(x.createdDay / 7) === W).length;
const intakePrev = [...d.closedCases, ...d.openCases].filter((x) => Math.floor(x.createdDay / 7) === W - 1).length;
console.log("intake w11", intake, "w10", intakePrev);
console.log("leads w/ successor", d.leads.filter((l) => l.readySuccessorId).length, "/", d.leads.length);
console.log("hipaa", d.closedCases.filter((c) => c.hipaaError).map((c) => Math.floor(c.closedDay / 7)));
const r14 = d.retrievers.find((r) => r.id === "R014");
console.log("R014", r14);
