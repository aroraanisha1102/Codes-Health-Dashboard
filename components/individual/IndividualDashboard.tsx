import type { IndividualView } from "@/lib/types";
import { STAGE_LABELS } from "@/lib/types";
import { getMetric } from "@/lib/metrics";
import { fmtUsd, formatShort } from "@/lib/format";
import { KpiTile } from "@/components/ui/KpiTile";
import { Panel, SectionHeading } from "@/components/ui/Panel";
import { MyTrendChart } from "@/components/charts/IndividualCharts";

const TIER_NAME = { T1: "Tier 1 · Standard", T2: "Tier 2 · Difficult facilities", T3: "Tier 3 · Urgent and high-priority" } as const;

export function IndividualDashboard({ view }: { view: IndividualView }) {
  const r = view.retriever;
  return (
    <div className="mx-auto max-w-[1440px] px-8 pt-8 pb-20">
      {/* Intro */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="eyebrow text-terra-ink">My scorecard</p>
          <h2 className="display mt-2 text-[40px] font-light text-ink">{r.label}</h2>
          <p className="mt-2 text-[14px] text-ink-2">
            {r.team} · {TIER_NAME[r.tier]} · {r.tenureWeeks} weeks with the team (since {r.hireDate})
          </p>
        </div>
        <p className="max-w-[440px] text-[13px] leading-relaxed text-muted">
          Your own numbers, with your team&apos;s median for context. No one else sees a ranking: this page is for you and your lead.
        </p>
      </div>

      {/* Row 1: scorecard */}
      <section aria-label="My scorecard" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {view.scorecard.map((k) => {
          const unit = getMetric(k.metric).unit;
          return (
            <KpiTile
              key={k.metric}
              kpi={k}
              context={[
                { label: k.metric === "myCasesClosed" ? "My 4-week avg" : "My previous 4 weeks", value: formatShort(unit, k.last4) },
                { label: "Team median", value: formatShort(unit, k.teamMedian) },
              ]}
            />
          );
        })}
      </section>

      {/* Row 2: bonus + growth */}
      <SectionHeading index="01" title="Pay and growth" kicker="Pay follows complete records. Growth follows proven quality." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel metric="bonus" title="My bonus tracker" caption="Last 8 weeks" className="lg:col-span-5">
          <BonusTracker bonus={view.bonus} />
        </Panel>
        <Panel metric="growth" caption={`Current: ${TIER_NAME[view.growth.tier]}`} className="lg:col-span-7">
          <Growth growth={view.growth} />
        </Panel>
      </div>

      {/* Row 3: queue + trend */}
      <SectionHeading index="02" title="My work" kicker="Cases are pre-assigned and grouped by facility, so you can build rapport with each one." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel
          metric="queue"
          caption={`${view.queueTotals.open} open cases across ${view.queue.length} facilities`}
          className="lg:col-span-7"
          right={
            <span className="flex gap-3 font-mono text-[12px]">
              <span className="text-rust-ink">{view.queueTotals.overdue} overdue</span>
              <span className="text-terra-ink">{view.queueTotals.dueToday} due today</span>
            </span>
          }
        >
          <Queue queue={view.queue} />
        </Panel>
        <Panel metric="myTrend" caption="Last 8 weeks" className="lg:col-span-5">
          <MyTrendChart data={view.trend} />
        </Panel>
      </div>

      {/* Row 4: training, recognition, people */}
      <SectionHeading index="03" title="Support and recognition" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel metric="training" caption="Assigned automatically when QA flags an error" className="lg:col-span-5">
          <ul className="divide-y divide-line">
            {view.training.map((t) => (
              <li key={t.module} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className={`text-[14px] ${t.done ? "text-muted line-through decoration-faint" : "text-ink"}`}>{t.module}</p>
                  <p className="mt-0.5 text-[12px] text-muted">{t.reason}</p>
                </div>
                <span className={`shrink-0 font-mono text-[12px] ${t.done ? "text-sage-ink" : "text-ink-2"}`}>
                  {t.done ? "Done" : `Due ${t.due}`}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel metric="recognition" caption="Shout-outs from your lead and Customer Success" className="lg:col-span-4">
          <Recognition rec={view.recognition} />
        </Panel>
        <Panel metric="myPeople" className="lg:col-span-3">
          <dl className="space-y-4">
            <div>
              <dt className="text-[12px] text-muted">Team lead</dt>
              <dd className="mt-0.5 text-[16px] text-ink">{view.people.lead}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Mentor</dt>
              <dd className="mt-0.5 text-[16px] text-ink">{view.people.mentor ?? "Not assigned"}</dd>
            </div>
            <div className="border-t border-line pt-4">
              <dt className="text-[12px] text-muted">Next 1:1 performance review</dt>
              <dd className="mt-0.5 font-mono text-[16px] text-ink">{view.people.nextReview}</dd>
            </div>
          </dl>
        </Panel>
      </div>
    </div>
  );
}

function BonusTracker({ bonus }: { bonus: IndividualView["bonus"] }) {
  const total = bonus.earned + bonus.pending + bonus.lost || 1;
  const parts = [
    { key: "Earned", value: bonus.earned, count: bonus.earnedCount, cls: "bg-sage", text: "text-sage-ink", note: "Passed the 30-day check" },
    { key: "Pending", value: bonus.pending, count: bonus.pendingCount, cls: "bg-terra", text: "text-terra-ink", note: "Inside the 30-day window" },
    { key: "Lost to rework", value: bonus.lost, count: bonus.lostCount, cls: "bg-faint", text: "text-muted", note: "Incomplete or reopened" },
  ];
  return (
    <div>
      <p className="rounded-none border-l-2 border-terra bg-terra-wash/60 px-3 py-2 text-[13px] text-ink-2">
        Bonuses pay 30 days after close for complete records.
      </p>
      <div className="mt-5 flex h-3 w-full gap-[2px]" aria-hidden>
        {parts.map((p) => (
          <div key={p.key} className={p.cls} style={{ width: `${(100 * p.value) / total}%` }} />
        ))}
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-4">
        {parts.map((p) => (
          <div key={p.key}>
            <dt className="text-[12px] text-muted">{p.key}</dt>
            <dd className={`tnum mt-1 text-[28px] font-light leading-none ${p.key === "Lost to rework" ? "text-ink-2" : "text-ink"}`}>{fmtUsd(p.value)}</dd>
            <dd className={`mt-1 font-mono text-[11.5px] ${p.text}`}>
              {p.count} records · {p.note}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 border-t border-line pt-3 font-mono text-[12px] text-muted">
        Per complete record: Tier 1 {fmtUsd(bonus.rates.T1)} · Tier 2 {fmtUsd(bonus.rates.T2)} · Tier 3 {fmtUsd(bonus.rates.T3)} (proposal)
      </p>
    </div>
  );
}

function Check({ done }: { done: boolean }) {
  return done ? (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-label="Done" role="img" className="shrink-0">
      <circle cx="9" cy="9" r="9" className="fill-sage" />
      <path d="M5 9.2l2.6 2.6L13 6.4" stroke="#fff" strokeWidth="1.6" fill="none" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-label="Not yet" role="img" className="shrink-0">
      <circle cx="9" cy="9" r="8.25" fill="none" stroke="#A39E92" strokeWidth="1.5" />
    </svg>
  );
}

function Growth({ growth }: { growth: IndividualView["growth"] }) {
  const done = growth.checklist.filter((c) => c.done).length;
  const steps = ["T1", "T2", "T3"] as const;
  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_220px]">
      <div>
        {/* tier ladder */}
        <ol className="mb-5 flex items-center gap-2" aria-label="Tier ladder">
          {steps.map((t, i) => {
            const reached = steps.indexOf(growth.tier) >= i;
            return (
              <li key={t} className="flex items-center gap-2">
                <span
                  className={`eyebrow flex h-8 items-center border px-3 text-[11px] ${
                    t === growth.tier ? "border-terra bg-ink text-cream" : reached ? "border-terra text-terra-ink" : "border-line text-muted"
                  }`}
                  aria-current={t === growth.tier ? "step" : undefined}
                >
                  Tier {i + 1}
                </span>
                {i < steps.length - 1 && <span className="h-px w-6 bg-line" aria-hidden />}
              </li>
            );
          })}
        </ol>
        <div className="flex items-baseline justify-between">
          <p className="display text-[20px] text-ink">{growth.goalLabel}</p>
          <span className="font-mono text-[12px] text-muted">
            {done} of {growth.checklist.length} done
          </span>
        </div>
        <div className="mt-2 h-1.5 bg-paper" aria-hidden>
          <div className="h-full bg-terra" style={{ width: `${(100 * done) / growth.checklist.length}%` }} />
        </div>
        <ul className="mt-4 divide-y divide-line">
          {growth.checklist.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-4 py-2.5">
              <span className="flex items-center gap-3 text-[14px] text-ink">
                <Check done={c.done} />
                {c.label}
              </span>
              <span className="tnum shrink-0 font-mono text-[12px] text-muted">{c.detail}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-5 md:border-l md:border-line md:pl-6">
        <div>
          <p className="eyebrow mb-2 text-[10.5px] text-muted">Stages signed off</p>
          <ul className="space-y-2">
            {growth.stages.map((s) => (
              <li key={s.stage} className="flex items-center gap-2.5 text-[13.5px] text-ink">
                <Check done={s.signed} />
                <span className={s.signed ? "" : "text-muted"}>{STAGE_LABELS[s.stage]}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-line pt-4">
          <p className="eyebrow mb-1 text-[10.5px] text-muted">Mentor-ready</p>
          <p className={`text-[14px] ${growth.mentorReady.ready ? "text-sage-ink" : "text-ink"}`}>{growth.mentorReady.ready ? "Yes" : "Not yet"}</p>
          <p className="mt-0.5 text-[12px] text-muted">{growth.mentorReady.detail}</p>
        </div>
        <div>
          <p className="eyebrow mb-1 text-[10.5px] text-muted">Lead-ready</p>
          <p className={`text-[14px] ${growth.leadReady.ready ? "text-sage-ink" : "text-ink"}`}>{growth.leadReady.ready ? "Yes" : "Not yet"}</p>
          <p className="mt-0.5 text-[12px] text-muted">{growth.leadReady.detail}</p>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: "on track" | "due today" | "overdue" }) {
  const cls =
    status === "overdue" ? "bg-rust-wash text-rust-ink" : status === "due today" ? "bg-terra-wash text-terra-ink" : "bg-sage-wash text-sage-ink";
  const label = status[0].toUpperCase() + status.slice(1);
  return <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-[11.5px] font-medium ${cls}`}>{label}</span>;
}

function Queue({ queue }: { queue: IndividualView["queue"] }) {
  if (!queue.length) return <p className="text-[14px] text-muted">No open cases. Nice work.</p>;
  return (
    <div className="max-h-[520px] overflow-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">My open cases grouped by facility</caption>
        <thead className="sticky top-0 z-10 bg-panel">
          <tr className="border-b border-line">
            <th scope="col" className="eyebrow px-3 py-2 text-left text-[10px] text-muted">Case</th>
            <th scope="col" className="eyebrow px-3 py-2 text-left text-[10px] text-muted">Tier</th>
            <th scope="col" className="eyebrow px-3 py-2 text-left text-[10px] text-muted">Customer</th>
            <th scope="col" className="eyebrow px-3 py-2 text-right text-[10px] text-muted">Days open</th>
            <th scope="col" className="eyebrow px-3 py-2 text-left text-[10px] text-muted">Next follow-up</th>
            <th scope="col" className="eyebrow px-3 py-2 text-left text-[10px] text-muted">Status</th>
          </tr>
        </thead>
        {queue.map((g) => (
          <tbody key={g.facility}>
            <tr className="bg-paper/70">
              <th scope="rowgroup" colSpan={6} className="px-3 py-2 text-left">
                <span className="text-[13.5px] font-medium text-ink">{g.facility}</span>
                <span className="ml-2 text-[12px] font-normal text-muted">
                  {g.facilityType} · {g.cases.length} case{g.cases.length > 1 ? "s" : ""} · {g.playbook ? "Playbook available" : "No playbook yet"}
                </span>
              </th>
            </tr>
            {g.cases.map((c) => (
              <tr key={c.id} className="border-b border-line">
                <td className="px-3 py-2 font-mono text-[12.5px] text-ink-2">{c.id}</td>
                <td className="px-3 py-2 text-[13px] text-ink">{c.tier}</td>
                <td className="px-3 py-2 text-[13px] text-ink-2">{c.level}</td>
                <td className={`tnum px-3 py-2 text-right font-mono text-[13px] ${c.daysOpen > 15 ? "text-rust-ink" : "text-ink"}`}>{c.daysOpen}</td>
                <td className="px-3 py-2 font-mono text-[12.5px] text-ink-2">{c.nextDue}</td>
                <td className="px-3 py-2">
                  <StatusPill status={c.status} />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function Recognition({ rec }: { rec: IndividualView["recognition"] }) {
  return (
    <div>
      <div className="border border-line bg-paper/60 p-4">
        <p className="eyebrow text-[10.5px] text-terra-ink">Retrieval Specialist of the month</p>
        <p className="display mt-1.5 text-[22px] text-ink">{rec.specialistOfMonth.isMe ? "You!" : rec.specialistOfMonth.label}</p>
        <p className="mt-1 text-[12.5px] text-ink-2">
          {rec.specialistOfMonth.site} · {rec.specialistOfMonth.reason}
        </p>
      </div>
      {rec.shoutouts.length ? (
        <ul className="mt-4 space-y-4">
          {rec.shoutouts.map((s, i) => (
            <li key={i} className="border-l-2 border-terra pl-3">
              <p className="text-[13.5px] leading-snug text-ink">{s.text}</p>
              <p className="mt-1 font-mono text-[11.5px] text-muted">
                {s.from} · {s.date}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-[13px] text-muted">No shout-outs yet this month. Cracking a hard facility and writing the playbook is a great way to earn one.</p>
      )}
    </div>
  );
}
