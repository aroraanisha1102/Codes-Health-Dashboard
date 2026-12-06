import type { Filters, OrgView } from "@/lib/types";
import { STAGE_LABELS } from "@/lib/types";
import { fmtInt, fmtPct } from "@/lib/format";
import { KpiTile } from "@/components/ui/KpiTile";
import { Panel, SectionHeading } from "@/components/ui/Panel";
import { InfoButton } from "@/components/ui/InfoButton";
import {
  AgingChart,
  AiReviewCharts,
  HeadcountChart,
  LeadBenchChart,
  MentorCapacityChart,
  RampChart,
  StageDaysChart,
  TeamScatterChart,
  TouchesChart,
  TurnaroundTrendChart,
} from "@/components/charts/OrgCharts";

export function OrgDashboard({ view, filters }: { view: OrgView; filters: Filters }) {
  const rangeLabel = `Last ${filters.range} weeks`;
  const scopeBits = [
    filters.site !== "All" ? filters.site : null,
    filters.team !== "All" ? view.leads[0]?.team ?? filters.team : null,
    filters.level !== "All" ? filters.level : null,
    filters.tier !== "All" ? filters.tier : null,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-[1440px] px-8 pt-8 pb-20">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[14px] text-ink-2">
          <span className="eyebrow mr-3 text-terra-ink">This week</span>
          {view.weekLabel} · KPIs compare with last week
          {scopeBits.length > 0 && <span className="text-muted"> · Filtered: {scopeBits.join(" · ")}</span>}
        </p>
        <p className="text-[13px] text-muted">Charts show {rangeLabel.toLowerCase()}</p>
      </div>

      {view.emptyNote && (
        <p role="status" className="mb-4 border-l-2 border-terra bg-terra-wash/60 px-4 py-3 text-[14px] text-ink">
          {view.emptyNote}
        </p>
      )}

      {/* Row 1: KPIs */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {view.kpis.map((k) => (
          <KpiTile key={k.metric} kpi={k} />
        ))}
      </section>
      <AlertStrip alerts={view.alerts} />

      {/* Row 2: customer outcomes */}
      <SectionHeading id="outcomes" index="01" title="Customer outcomes" kicker="Every metric traces back to a promise: records in ~15 days, complete, with live status." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel metric="turnaroundTrend" caption={`${rangeLabel} · median and P90, calendar days`} className="lg:col-span-7">
          <TurnaroundTrendChart data={view.turnaroundTrend} />
        </Panel>
        <Panel metric="stageDays" caption={`${rangeLabel} · average days per stage`} className="lg:col-span-5">
          <StageDaysChart data={view.stageDays} />
        </Panel>
        <Panel metric="byLevel" title="Turnaround and completeness by customer level" caption={`${rangeLabel} · service design by level is a proposal`} className="lg:col-span-12">
          <ByLevel rows={view.byLevel} />
        </Panel>
      </div>

      {/* Row 3: throughput & quality */}
      <SectionHeading id="throughput" index="02" title="Throughput and quality" kicker="Volume never counts without quality. Find who is trading one for the other." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel metric="teamScatter" caption={`${rangeLabel} · dot size = team size`} className="lg:col-span-7">
          <TeamScatterChart data={view.teamScatter} targets={view.scatterTargets} />
        </Panel>
        <Panel metric="aging" title="Backlog aging" caption="Open cases today, by days open" className="lg:col-span-5">
          <AgingChart data={view.aging} />
        </Panel>
        <Panel metric="slowFacilities" caption={`Facilities with 3+ open requests · response measured over ${rangeLabel.toLowerCase()}`} className="lg:col-span-12">
          <SlowFacilities rows={view.slowFacilities} />
        </Panel>
      </div>

      {/* Row 4: people engine */}
      <SectionHeading id="people" index="03" title="People engine" kicker="One hiring bar, two sites. New hires at full pace within four weeks." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel metric="headcountTrend" caption={`${rangeLabel} plus 4 weeks of plan`} scope={view.scopeNotes.headcount} className="lg:col-span-7">
          <HeadcountChart data={view.headcount} showPlan={filters.team === "All"} />
        </Panel>
        <Panel metric="funnel" caption={`${view.funnel.weekLabel}`} scope={view.scopeNotes.funnel} className="lg:col-span-5">
          <Funnel funnel={view.funnel} />
        </Panel>
        <Panel metric="ramp" caption="Average QA score by tenure week · last 6 weekly cohorts" scope={view.scopeNotes.ramp} className="lg:col-span-5">
          <RampChart ramp={view.ramp} />
        </Panel>
        <Panel metric="retention" caption="Monthly hiring cohorts · blank = not old enough yet" scope={view.scopeNotes.retention} className="lg:col-span-4">
          <RetentionTable rows={view.retention} />
        </Panel>
        <Panel metric="siteCompare" caption={rangeLabel} scope="Both sites shown" className="lg:col-span-3">
          <SiteCompare rows={view.siteCompare} />
        </Panel>
      </div>

      {/* Row 5: leadership & capacity */}
      <SectionHeading id="leadership" index="04" title="Leadership and capacity" kicker="Mentors carry new hires so leads can lead. One ready successor for every lead." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel metric="leadTable" caption={`${rangeLabel} · sorted by number of flags`} scope={view.scopeNotes.leads} className="lg:col-span-12">
          <LeadTable rows={view.leads} />
        </Panel>
        <Panel metric="skills" caption="Share of each team signed off per workflow stage, today" scope={view.scopeNotes.skills} className="lg:col-span-12">
          <SkillsHeatmap skills={view.skills} />
        </Panel>
        <Panel metric="mentorCapacity" caption={rangeLabel} scope={view.scopeNotes.mentor} className="lg:col-span-6">
          <MentorCapacityChart data={view.mentorCapacity} />
        </Panel>
        <Panel metric="leadBench" caption="Next 8 weeks against the headcount plan" scope={view.scopeNotes.bench} className="lg:col-span-6">
          <LeadBenchChart data={view.leadBench} />
        </Panel>
      </div>

      {/* Row 6: people + AI */}
      <SectionHeading id="ai" index="05" title="People and AI" kicker="Headcount can't keep growing with volume. AI takes routine follow-ups; people take what's hard." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel metric="touchesTrend" caption={`${rangeLabel} · share of follow-up touches`} className="lg:col-span-6">
          <TouchesChart data={view.touches} />
        </Panel>
        <Panel metric="aiReview" caption={rangeLabel} className="lg:col-span-6">
          <AiReviewCharts data={view.aiReview} />
        </Panel>
      </div>
    </div>
  );
}

/* ───────────── pieces ───────────── */

function AlertStrip({ alerts }: { alerts: OrgView["alerts"] }) {
  const items = [
    {
      metric: "hipaa",
      label: "HIPAA errors · last 4 weeks",
      value: alerts.hipaaThisMonth,
      detail: alerts.hipaaThisMonth ? "Target 0 · under immediate review" : "Target 0",
    },
    {
      metric: "teamsBreaching",
      label: "Teams breaching SLA this week",
      value: alerts.teamsBreachingSla.length,
      detail: alerts.teamsBreachingSla.map((t) => `${t.name.split(" · ")[0]}: ${t.reason}`).join(" · ") || "None",
    },
    {
      metric: "leadSpan",
      label: "Leads over a span of 20",
      value: alerts.leadsOverSpan.length,
      detail: alerts.leadsOverSpan.map((l) => `${l.label.split(" (")[0]}: ${l.span}`).join(" · ") || "None",
    },
  ];
  return (
    <section aria-label="Alerts" className="mt-4 grid grid-cols-1 border border-line bg-panel md:grid-cols-3">
      {items.map((it, i) => {
        const bad = it.value > 0;
        return (
          <div key={it.metric} className={`flex items-start gap-4 px-5 py-4 ${i ? "border-t border-line md:border-t-0 md:border-l" : ""}`}>
            <span
              className={`tnum mt-0.5 flex h-9 min-w-9 items-center justify-center px-2 font-mono text-[18px] ${
                bad ? "bg-rust-wash text-rust-ink" : "bg-sage-wash text-sage-ink"
              }`}
            >
              {it.value}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="eyebrow text-[10.5px] text-ink">{it.label}</p>
                <InfoButton metric={it.metric} align={i === 2 ? "right" : "left"} />
              </div>
              <p className="mt-1 text-[12.5px] leading-snug text-muted">{it.detail}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}

function ByLevel({ rows }: { rows: OrgView["byLevel"] }) {
  const max = 20;
  return (
    <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
      {rows.map((r) => {
        const hitsTarget = r.median !== null && r.median <= r.target;
        const hitsStretch = r.stretch !== null && r.median !== null && r.median <= r.stretch;
        const completeOk = r.pctComplete !== null && r.pctComplete >= 99;
        return (
          <div key={r.level} className="bg-panel p-5">
            <div className="flex items-baseline justify-between">
              <h4 className="display text-[24px] text-ink">{r.level}</h4>
              <span className="font-mono text-[12px] text-muted">{fmtInt(r.cases)} cases</span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 text-[12px]">
              <dt className="text-muted">Staffing</dt>
              <dt className="text-muted">Status updates</dt>
              <dd className="text-ink">{r.staffing}</dd>
              <dd className="text-ink">{r.statusCadence}</dd>
            </dl>

            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-muted">Median turnaround</span>
                <span className="tnum text-[22px] font-light text-ink">
                  {r.median?.toFixed(1) ?? "—"}
                  <span className="ml-1 text-[13px] text-muted">days</span>
                </span>
              </div>
              <div className="relative mt-2 h-2 bg-paper" aria-hidden>
                <div className="absolute inset-y-0 left-0 bg-terra" style={{ width: `${Math.min(100, ((r.median ?? 0) / max) * 100)}%` }} />
                <div className="absolute -top-1 -bottom-1 w-[2px] bg-ink" style={{ left: `${(r.target / max) * 100}%` }} />
                {r.stretch !== null && (
                  <div className="absolute -top-1 -bottom-1 w-0 border-l-2 border-dashed border-ink" style={{ left: `${(r.stretch / max) * 100}%` }} />
                )}
              </div>
              <p className="mt-2 text-[12px] text-ink-2">
                <span className={hitsTarget ? "text-sage-ink" : "text-rust-ink"}>{hitsTarget ? "Within" : "Over"} 15 days</span>
                {r.stretch !== null && (
                  <>
                    {" · "}
                    <span className={hitsStretch ? "text-sage-ink" : "text-rust-ink"}>
                      {hitsStretch ? "Meets" : "Misses"} {r.stretch}-day stretch
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
              <span className="text-[12px] text-muted">Complete at delivery</span>
              <span className={`tnum font-mono text-[15px] ${completeOk ? "text-sage-ink" : "text-rust-ink"}`}>{fmtPct(r.pctComplete)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const th = "eyebrow px-3 py-2.5 text-left text-[10px] font-semibold text-muted";
const td = "px-3 py-2.5 text-[13.5px] text-ink";

function SlowFacilities({ rows }: { rows: OrgView["slowFacilities"] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">Slowest facilities by median response days</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className={th}>Facility</th>
            <th scope="col" className={th}>Type</th>
            <th scope="col" className={`${th} text-right`}>Open requests</th>
            <th scope="col" className={`${th} text-right`}>Median response</th>
            <th scope="col" className={th}>Playbook</th>
            <th scope="col" className={th}>Owner</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-line last:border-0">
              <td className={td}>
                {r.name} <span className="text-muted">· {r.state}</span>
              </td>
              <td className={`${td} text-ink-2`}>{r.type}</td>
              <td className={`${td} tnum text-right font-mono`}>{r.open}</td>
              <td className={`${td} tnum text-right font-mono`}>
                {r.medianResponse.toFixed(1)} <span className="text-muted">days</span>
              </td>
              <td className={td}>
                {r.playbook ? (
                  <span className="text-sage-ink">Yes</span>
                ) : (
                  <span className="font-medium text-rust-ink">No · write one</span>
                )}
              </td>
              <td className={`${td} text-ink-2`}>{r.owner}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Funnel({ funnel }: { funnel: OrgView["funnel"] }) {
  const max = funnel.steps[0]?.count || 1;
  return (
    <div>
      <ol className="space-y-2">
        {funnel.steps.map((s, i) => {
          const prev = i ? funnel.steps[i - 1].count : null;
          const conv = prev ? Math.round((100 * s.count) / prev) : null;
          return (
            <li key={s.step} className="grid grid-cols-[112px_1fr_44px] items-center gap-3">
              <span className="text-[13px] text-ink-2">{s.step}</span>
              <div className="relative h-6 bg-paper">
                <div className={`h-full ${s.step === "Hires" ? "bg-terra" : "bg-terra/70"}`} style={{ width: `${Math.max(2, (100 * s.count) / max)}%` }} />
                <span className="tnum absolute inset-y-0 left-2 flex items-center font-mono text-[12.5px] text-ink">{fmtInt(s.count)}</span>
              </div>
              <span className="tnum text-right font-mono text-[12px] text-muted">{conv !== null ? `${conv}%` : ""}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-1 text-right text-[11px] text-faint">% = conversion from previous step</p>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
        <Stat label="Hires vs plan" value={`${funnel.hires} / ${funnel.planHires}`} bad={funnel.hires < funnel.planHires} />
        <Stat label="Time to hire" value={`${funnel.medianDaysToHire.toFixed(1)} d`} sub="target ~14" bad={funnel.medianDaysToHire > 14} />
        <Stat label="Bench" value={`${funnel.bench}`} sub={`target ${funnel.benchTarget}`} bad={funnel.bench < funnel.benchTarget} />
      </dl>
    </div>
  );
}

function Stat({ label, value, sub, bad }: { label: string; value: string; sub?: string; bad?: boolean }) {
  return (
    <div>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className={`tnum mt-0.5 text-[22px] font-light ${bad ? "text-rust-ink" : "text-ink"}`}>{value}</dd>
      {sub && <dd className="font-mono text-[11px] text-muted">{sub}</dd>}
    </div>
  );
}

function RetentionTable({ rows }: { rows: OrgView["retention"] }) {
  const cell = (v: number | null) =>
    v === null ? (
      <span className="text-faint" aria-label="not yet available">·</span>
    ) : (
      <span className={v < 90 ? "font-medium text-rust-ink" : "text-ink"}>{v.toFixed(0)}%</span>
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">Retention at 30, 60 and 90 days by hiring cohort and site</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className={th}>Cohort</th>
            <th scope="col" className={`${th} text-right`}>Hired</th>
            <th scope="col" className={`${th} text-right`}>30 d</th>
            <th scope="col" className={`${th} text-right`}>60 d</th>
            <th scope="col" className={`${th} text-right`}>90 d</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.cohort}-${r.site}`} className="border-b border-line last:border-0">
              <th scope="row" className={`${td} text-left font-normal`}>
                {r.cohort} <span className="text-muted">· {r.site}</span>
              </th>
              <td className={`${td} tnum text-right font-mono text-ink-2`}>{r.size}</td>
              <td className={`${td} tnum text-right font-mono`}>{cell(r.d30)}</td>
              <td className={`${td} tnum text-right font-mono`}>{cell(r.d60)}</td>
              <td className={`${td} tnum text-right font-mono`}>{cell(r.d90)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-muted">Under 90% shown in rust (proposal target)</p>
    </div>
  );
}

function SiteCompare({ rows }: { rows: OrgView["siteCompare"] }) {
  const fmt = (key: string, v: number | null) =>
    v === null ? "—" : key === "pct" ? `${v.toFixed(1)}%` : key === "days" ? v.toFixed(1) : v.toFixed(1);
  return (
    <table className="w-full border-collapse">
      <caption className="sr-only">Onshore versus offshore comparison</caption>
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className={th}>
            <span className="sr-only">Metric</span>
          </th>
          <th scope="col" className={`${th} text-right`}>US</th>
          <th scope="col" className={`${th} text-right`}>PH</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.metric} className="border-b border-line last:border-0">
            <th scope="row" className="py-2.5 pr-2 text-left text-[12.5px] font-normal leading-snug text-ink-2">
              {r.metric}
            </th>
            <td className="tnum py-2.5 pl-2 text-right font-mono text-[13px] text-ink">{fmt(r.key, r.US)}</td>
            <td className="tnum py-2.5 pl-2 text-right font-mono text-[13px] text-ink">{fmt(r.key, r.PH)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LeadTable({ rows }: { rows: OrgView["leads"] }) {
  const flagged = rows.filter((r) => r.flags.length).length;
  return (
    <div>
      <p className="mb-3 text-[13px] text-ink-2">
        <span className="font-mono text-rust-ink">{flagged}</span> of {rows.length} leads have at least one flag
      </p>
      <div className="max-h-[460px] overflow-auto">
        <table className="w-full border-collapse">
          <caption className="sr-only">Team lead scorecard</caption>
          <thead className="sticky top-0 bg-panel">
            <tr className="border-b border-line">
              <th scope="col" className={th}>Lead</th>
              <th scope="col" className={th}>Team</th>
              <th scope="col" className={`${th} text-right`}>Span</th>
              <th scope="col" className={`${th} text-right`}>QA score</th>
              <th scope="col" className={`${th} text-right`}>% complete</th>
              <th scope="col" className={`${th} text-right`}>Median TAT</th>
              <th scope="col" className={`${th} text-right`}>Aging &gt;15 d</th>
              <th scope="col" className={`${th} text-right`}>Retention</th>
              <th scope="col" className={th}>Successor</th>
              <th scope="col" className={th}>Flags</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.lead} className="border-b border-line last:border-0">
                <th scope="row" className={`${td} text-left font-medium`}>{r.lead}</th>
                <td className={`${td} text-ink-2`}>{r.team}</td>
                <td className={`${td} tnum text-right font-mono ${r.span > 20 ? "font-medium text-rust-ink" : ""}`}>{r.span}</td>
                <td className={`${td} tnum text-right font-mono ${r.qaScore !== null && r.qaScore < 95 ? "font-medium text-rust-ink" : ""}`}>
                  {r.qaScore?.toFixed(1) ?? "—"}
                </td>
                <td className={`${td} tnum text-right font-mono`}>{fmtPct(r.pctComplete)}</td>
                <td className={`${td} tnum text-right font-mono`}>{r.medianTurnaround?.toFixed(1) ?? "—"} d</td>
                <td className={`${td} tnum text-right font-mono`}>{r.aging}</td>
                <td className={`${td} tnum text-right font-mono`}>{fmtPct(r.retention)}</td>
                <td className={td}>{r.successor ? <span className="text-sage-ink">Yes</span> : <span className="text-rust-ink">No</span>}</td>
                <td className={td}>
                  <span className="flex flex-wrap gap-1.5">
                    {r.flags.map((f) => (
                      <span key={f} className="whitespace-nowrap bg-rust-wash px-2 py-0.5 text-[11.5px] text-rust-ink">
                        {f}
                      </span>
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SkillsHeatmap({ skills }: { skills: OrgView["skills"] }) {
  // sequential single hue: more coverage = darker terracotta
  const bg = (pct: number) => {
    const a = 0.06 + 0.64 * (pct / 100);
    return `rgba(192, 105, 63, ${a.toFixed(2)})`;
  };
  const noBackup = skills.rows.flatMap((r) => r.cells.filter((c) => c.count < 2).map((c) => `${STAGE_LABELS[r.stage]} on Team ${c.team}`));
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-[2px]">
          <caption className="sr-only">Percent of each team signed off on each workflow stage</caption>
          <thead>
            <tr>
              <th scope="col" className="eyebrow pr-3 text-left text-[10px] text-muted">
                Stage \ Team
              </th>
              {skills.teams.map((t) => (
                <th key={t} scope="col" className="tnum w-[38px] text-center font-mono text-[11px] font-normal text-muted">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {skills.rows.map((row) => (
              <tr key={row.stage}>
                <th scope="row" className="whitespace-nowrap pr-3 text-left text-[13px] font-normal text-ink-2">
                  {STAGE_LABELS[row.stage]}
                </th>
                {row.cells.map((c) => {
                  const none = c.count < 2;
                  return (
                    <td
                      key={c.team}
                      title={`Team ${c.team} · ${STAGE_LABELS[row.stage]}: ${c.pct}% (${c.count} people)`}
                      className={`tnum h-9 w-[38px] text-center font-mono text-[11px] text-ink ${none ? "outline-2 -outline-offset-2 outline-rust" : ""}`}
                      style={{ background: bg(c.pct) }}
                    >
                      {c.pct}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-ink-2">
        <span className="flex items-center gap-2">
          <span className="flex" aria-hidden>
            {[0, 25, 50, 75, 100].map((p) => (
              <span key={p} className="inline-block h-3 w-3" style={{ background: bg(p) }} />
            ))}
          </span>
          0% → 100% signed off
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 outline-2 -outline-offset-2 outline-rust" aria-hidden />
          Fewer than 2 people: no backup
        </span>
        <span className="text-rust-ink">
          {noBackup.length ? `${noBackup.length} stage${noBackup.length > 1 ? "s" : ""} with no backup` : "Every stage has backup"}
        </span>
      </div>
    </div>
  );
}
