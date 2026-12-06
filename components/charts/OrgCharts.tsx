"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { OrgView } from "@/lib/types";
import { STAGE_LABELS } from "@/lib/types";
import { Legend } from "@/components/ui/Panel";
import { AXIS_TICK, C, ChartFrame, ChartTooltip, STAGE_COLORS, TERRA_RAMP, gridProps, refLabel, xAxisProps, yAxisProps } from "./theme";

const d1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "—");
const int = (v: number) => (Number.isFinite(v) ? Math.round(v).toLocaleString("en-US") : "—");

/** label only the last point of a series, in ink, right of the mark */
function endLabel(data: unknown[], fmt: (v: number) => string) {
  const EndLabel = (props: { x?: number | string; y?: number | string; value?: unknown; index?: number }) => {
    if (props.index !== data.length - 1 || props.value === null || props.value === undefined) return null;
    return (
      <text x={Number(props.x) + 8} y={Number(props.y) + 4} fontSize={13} fill={C.ink} fontFamily="var(--font-jetbrains), monospace">
        {fmt(Number(props.value))}
      </text>
    );
  };
  return EndLabel;
}

export function TurnaroundTrendChart({ data }: { data: OrgView["turnaroundTrend"] }) {
  const last = data[data.length - 1];
  return (
    <>
      <div className="mb-3">
        <Legend
          items={[
            { label: "Median", color: C.terra, kind: "line" },
            { label: "P90", color: C.steel, kind: "line" },
            { label: "15-day promise", color: C.ink, kind: "dash" },
          ]}
        />
      </div>
      <ChartFrame summary={`Median turnaround ${last?.median ?? "—"} days and P90 ${last?.p90 ?? "—"} days in the latest week, against a 15-day target.`}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 10, right: 48, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...xAxisProps} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...yAxisProps} domain={[0, 30]} ticks={[0, 10, 20, 30]} unit=" d" />
            <ReferenceLine y={15} stroke={C.ink} strokeDasharray="5 4" label={refLabel("15-day promise", "insideTopLeft")} />
            <Tooltip content={<ChartTooltip format={(v) => `${d1(v)} days`} />} cursor={{ stroke: C.faint }} />
            <Line type="monotone" dataKey="p90" name="P90" stroke={C.steel} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false}>
              <LabelList dataKey="p90" content={endLabel(data, (v) => `${d1(v)}`)} />
            </Line>
            <Line type="monotone" dataKey="median" name="Median" stroke={C.terra} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} isAnimationActive={false}>
              <LabelList dataKey="median" content={endLabel(data, (v) => `${d1(v)}`)} />
            </Line>
          </LineChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

export function StageDaysChart({ data }: { data: OrgView["stageDays"] }) {
  const stages = ["request", "retrieval", "review", "delivery"] as const;
  const last = data[data.length - 1];
  return (
    <>
      <div className="mb-3">
        <Legend items={stages.map((s) => ({ label: STAGE_LABELS[s], color: STAGE_COLORS[s] }))} />
      </div>
      <ChartFrame
        summary={`Average days per stage in the latest week: request ${last?.request}, retrieval and follow-up ${last?.retrieval}, review ${last?.review}, delivery ${last?.delivery}.`}
      >
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 0 }} barCategoryGap="22%">
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...xAxisProps} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...yAxisProps} unit=" d" domain={[0, 20]} ticks={[0, 5, 10, 15, 20]} />
            <Tooltip content={<ChartTooltip format={(v) => `${d1(v)} days`} />} cursor={{ fill: "rgba(28,28,26,0.04)" }} />
            {stages.map((s, i) => (
              <Bar
                key={s}
                dataKey={s}
                name={STAGE_LABELS[s]}
                stackId="a"
                fill={STAGE_COLORS[s]}
                stroke="#fff"
                strokeWidth={1.5}
                radius={i === stages.length - 1 ? [3, 3, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

export function TeamScatterChart({ data, targets }: { data: OrgView["teamScatter"]; targets: OrgView["scatterTargets"] }) {
  const xs = data.map((d) => d.throughput);
  const ys = data.map((d) => d.pctComplete);
  const xMin = Math.floor(Math.min(...xs, targets.throughput) - 0.5);
  const xMax = Math.ceil(Math.max(...xs) + 0.5);
  const yMin = Math.floor(Math.min(...ys, 97) * 2) / 2 - 0.5;
  // label only the teams trading quality for speed (fast but under 97.5% complete)
  const outliers = new Set(data.filter((d) => d.pctComplete < 97.5 && d.throughput >= targets.throughput).map((d) => d.team));
  const inZone = data.filter((d) => d.throughput >= targets.throughput && d.pctComplete >= targets.pctComplete).length;
  const TeamLabel = (p: { x?: number | string; y?: number | string; value?: unknown }) =>
    outliers.has(String(p.value)) ? (
      <text x={Number(p.x) + 10} y={Number(p.y) + 4} fontSize={12} fill={C.ink2}>
        {String(p.value).split(" · ")[0]}
      </text>
    ) : null;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Legend
          items={[
            { label: "US team", color: C.steel },
            { label: "PH team", color: C.terra },
            { label: "Target zone", color: C.sageWash },
          ]}
        />
        <span className="font-mono text-[12px] text-muted">
          {inZone} of {data.length} teams in target zone
        </span>
      </div>
      <ChartFrame summary={`${inZone} of ${data.length} teams are in the target zone of at least ${targets.throughput} cases per retriever per week and ${targets.pctComplete}% complete.`} height={300}>
        <ResponsiveContainer>
          <ScatterChart margin={{ top: 10, right: 24, bottom: 18, left: 0 }}>
            <CartesianGrid stroke={C.grid} />
            <ReferenceArea x1={targets.throughput} x2={xMax} y1={targets.pctComplete} y2={100} fill={C.sageWash} fillOpacity={1} stroke="none" ifOverflow="hidden" />
            <XAxis
              type="number"
              dataKey="throughput"
              name="Cases per retriever per week"
              domain={[xMin, xMax]}
              {...xAxisProps}
              label={{ value: "Cases closed per retriever per week", position: "insideBottom", offset: -12, ...AXIS_TICK }}
            />
            <YAxis
              type="number"
              dataKey="pctComplete"
              name="% complete"
              domain={[yMin, 100]}
              ticks={Array.from({ length: Math.floor(100 - yMin) + 1 }, (_, i) => Math.ceil(yMin) + i).filter((v) => v <= 100)}
              {...yAxisProps}
              tickFormatter={(v: number) => `${v}%`}
              width={52}
            />
            <ZAxis type="number" dataKey="size" range={[50, 260]} name="Team size" />
            <ReferenceLine x={targets.throughput} stroke={C.sage} strokeDasharray="4 4" />
            <ReferenceLine y={targets.pctComplete} stroke={C.sage} strokeDasharray="4 4" label={refLabel("99% complete", "insideTopLeft")} />
            <Tooltip
              cursor={{ strokeDasharray: "3 3", stroke: C.faint }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as OrgView["teamScatter"][number] | undefined;
                if (!active || !p) return null;
                return (
                  <ChartTooltip
                    active
                    label={p.team}
                    payload={[
                      { name: "Cases / retriever / wk", value: p.throughput, color: p.site === "US" ? C.steel : C.terra },
                      { name: "% complete", value: p.pctComplete, color: p.site === "US" ? C.steel : C.terra },
                      { name: "Team size", value: p.size, color: p.site === "US" ? C.steel : C.terra },
                    ]}
                    format={(v, n) => (n === "% complete" ? `${v.toFixed(1)}%` : n === "Team size" ? String(v) : v.toFixed(1))}
                  />
                );
              }}
            />
            {(["US", "PH"] as const).map((site) => (
              <Scatter
                key={site}
                name={`${site} teams`}
                data={data.filter((d) => d.site === site)}
                fill={site === "US" ? C.steel : C.terra}
                fillOpacity={0.85}
                stroke="#fff"
                strokeWidth={2}
                isAnimationActive={false}
              >
                <LabelList dataKey="team" content={TeamLabel} />
              </Scatter>
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

export function AgingChart({ data }: { data: OrgView["aging"] }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const over = data[data.length - 1];
  return (
    <ChartFrame summary={`${over.count} of ${total} open cases are over 15 days old.`} height={300}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 28, right: 8, bottom: 0, left: 8 }} barCategoryGap="18%">
          <XAxis dataKey="bucket" {...xAxisProps} />
          <YAxis hide domain={[0, "dataMax"]} />
          <Tooltip content={<ChartTooltip format={(v) => `${int(v)} cases`} />} cursor={{ fill: "rgba(28,28,26,0.04)" }} />
          <Bar dataKey="count" name="Open cases" radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={d.bucket} fill={i === data.length - 1 ? C.rust : C.terra} />
            ))}
            <LabelList
              dataKey="count"
              position="top"
              offset={8}
              formatter={(v: unknown) => int(Number(v))}
              style={{ fontSize: 15, fill: C.ink, fontFamily: "var(--font-jetbrains), monospace" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function HeadcountChart({ data, showPlan }: { data: OrgView["headcount"]; showPlan: boolean }) {
  const lastActual = [...data].reverse().find((d) => !d.forecast);
  const total = (lastActual?.US ?? 0) + (lastActual?.PH ?? 0);
  return (
    <>
      <div className="mb-3">
        <Legend
          items={[
            { label: "US · onshore", color: C.steel },
            { label: "PH · offshore", color: C.terra },
            ...(showPlan ? [{ label: "Plan", color: C.ink, kind: "dash" as const }] : []),
          ]}
        />
      </div>
      <ChartFrame summary={`Headcount ${total} in the latest week${lastActual?.plan ? ` against a plan of ${lastActual.plan}` : ""}. The next four weeks show plan only.`} height={280}>
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: 0 }} barCategoryGap="20%">
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...xAxisProps} interval="preserveStartEnd" minTickGap={14} />
            <YAxis {...yAxisProps} tickFormatter={(v: number) => int(v)} />
            <Tooltip content={<ChartTooltip format={(v) => int(v)} />} cursor={{ fill: "rgba(28,28,26,0.04)" }} />
            <Bar dataKey="US" name="US · onshore" stackId="h" fill={C.steel} stroke="#fff" strokeWidth={1.5} isAnimationActive={false} />
            <Bar dataKey="PH" name="PH · offshore" stackId="h" fill={C.terra} stroke="#fff" strokeWidth={1.5} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            {showPlan && (
              <Line type="linear" dataKey="plan" name="Plan" stroke={C.ink} strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

export function RampChart({ ramp }: { ramp: OrgView["ramp"] }) {
  const colors = TERRA_RAMP;
  return (
    <>
      <div className="mb-3">
        <Legend items={ramp.cohorts.map((c, i) => ({ label: c.replace("Started ", ""), color: colors[i], kind: "line" as const }))} />
      </div>
      <ChartFrame summary="QA score by tenure week for the last six hiring cohorts. All cohorts reach the 95 standard around week 4." height={260}>
        <ResponsiveContainer>
          <LineChart data={ramp.rows} margin={{ top: 10, right: 16, bottom: 18, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="tenureWeek"
              {...xAxisProps}
              tickFormatter={(v: number) => `Wk ${v}`}
              label={{ value: "Tenure week", position: "insideBottom", offset: -12, ...AXIS_TICK }}
            />
            <YAxis {...yAxisProps} domain={[80, 100]} ticks={[80, 85, 90, 95, 100]} />
            <ReferenceLine y={95} stroke={C.ink} strokeDasharray="5 4" label={refLabel("Team standard 95", "insideBottomRight")} />
            <ReferenceLine x={4} stroke={C.faint} strokeDasharray="2 4" label={refLabel("Ready by wk 4", "insideTopRight")} />
            <Tooltip content={<ChartTooltip format={(v) => d1(v)} title={(l) => `Tenure week ${l}`} />} cursor={{ stroke: C.faint }} />
            {ramp.cohorts.map((c, i) => (
              <Line
                key={c}
                type="monotone"
                dataKey={c}
                name={c}
                stroke={colors[i]}
                strokeWidth={i === ramp.cohorts.length - 1 ? 2.5 : 2}
                dot={{ r: 2.5, strokeWidth: 0, fill: colors[i] }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

export function MentorCapacityChart({ data }: { data: OrgView["mentorCapacity"] }) {
  const last = data[data.length - 1];
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Legend
          items={[
            { label: "New hires in first 2 weeks", color: C.terra },
            { label: "Mentor seats (mentors × 5)", color: C.ink, kind: "line" },
          ]}
        />
        {last && (
          <span className={`font-mono text-[12px] ${last.newHires > last.capacity ? "text-rust-ink" : "text-sage-ink"}`}>
            {last.newHires > last.capacity ? `${last.newHires - last.capacity} new hires without a mentor seat` : "Every new hire has a mentor seat"}
          </span>
        )}
      </div>
      <ChartFrame summary={`Latest week: ${last?.newHires} new hires in their first two weeks and ${last?.capacity} mentor seats from ${last?.mentors} mentors.`} height={240}>
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: 0 }} barCategoryGap="24%">
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...xAxisProps} interval="preserveStartEnd" minTickGap={14} />
            <YAxis {...yAxisProps} />
            <Tooltip content={<ChartTooltip format={(v) => int(v)} />} cursor={{ fill: "rgba(28,28,26,0.04)" }} />
            <Bar dataKey="newHires" name="New hires (first 2 wks)" fill={C.terra} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Line type="stepAfter" dataKey="capacity" name="Mentor seats" stroke={C.ink} strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

export function LeadBenchChart({ data }: { data: OrgView["leadBench"] }) {
  const gapWeeks = data.filter((d) => d.ready < d.needed);
  const worst = gapWeeks.reduce((m, d) => Math.max(m, d.needed - d.ready), 0);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Legend
          items={[
            { label: "New leads needed (cumulative)", color: C.terra },
            { label: "Ready successors", color: C.steel },
          ]}
        />
        <span className={`font-mono text-[12px] ${worst ? "text-rust-ink" : "text-sage-ink"}`}>
          {worst ? `Short by up to ${worst} leads from ${gapWeeks[0].label}` : "Bench covers the plan"}
        </span>
      </div>
      <ChartFrame summary={`Over the next 8 weeks the plan needs up to ${data[data.length - 1]?.needed} new leads; ${data[data.length - 1]?.ready} successors will be ready.`} height={240}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: 0 }} barCategoryGap="22%" barGap={2}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...xAxisProps} />
            <YAxis {...yAxisProps} allowDecimals={false} />
            <Tooltip content={<ChartTooltip format={(v) => int(v)} />} cursor={{ fill: "rgba(28,28,26,0.04)" }} />
            <Bar dataKey="needed" name="Leads needed" fill={C.terra} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="ready" name="Ready successors" fill={C.steel} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

export function TouchesChart({ data }: { data: OrgView["touches"] }) {
  const rows = data.map((d) => {
    const total = d.human + d.ai || 1;
    return { ...d, humanPct: (100 * d.human) / total, aiPct: (100 * d.ai) / total };
  });
  const last = rows[rows.length - 1];
  return (
    <>
      <div className="mb-3">
        <Legend
          items={[
            { label: "Human touches", color: C.terra },
            { label: "AI touches", color: C.steel },
            { label: "Year-one target: 40% human", color: C.ink, kind: "dash" },
          ]}
        />
      </div>
      <ChartFrame summary={`People handled ${last ? last.humanPct.toFixed(0) : "—"}% of follow-up touches in the latest week, against a year-one target of 40%.`} height={260}>
        <ResponsiveContainer>
          <BarChart data={rows} margin={{ top: 10, right: 48, bottom: 0, left: 0 }} barCategoryGap="22%">
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...xAxisProps} interval="preserveStartEnd" minTickGap={14} />
            <YAxis {...yAxisProps} domain={[0, 100]} ticks={[0, 40, 100]} unit="%" width={52} />
            <Tooltip
              content={({ active, payload, label }) => {
                const p = payload?.[0]?.payload as (typeof rows)[number] | undefined;
                if (!active || !p) return null;
                return (
                  <ChartTooltip
                    active
                    label={label}
                    payload={[
                      { name: `Human (${int(p.human)})`, value: p.humanPct, color: C.terra },
                      { name: `AI (${int(p.ai)})`, value: p.aiPct, color: C.steel },
                    ]}
                    format={(v) => `${v.toFixed(1)}%`}
                  />
                );
              }}
              cursor={{ fill: "rgba(28,28,26,0.04)" }}
            />
            <Bar dataKey="humanPct" name="Human" stackId="t" fill={C.terra} stroke="#fff" strokeWidth={1.5} isAnimationActive={false}>
              <LabelList dataKey="humanPct" content={endLabelInside(rows.length)} />
            </Bar>
            <Bar dataKey="aiPct" name="AI" stackId="t" fill={C.steel} stroke="#fff" strokeWidth={1.5} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <ReferenceLine y={40} stroke={C.ink} strokeWidth={1.5} strokeDasharray="6 4" />
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

function endLabelInside(n: number) {
  const L = (p: { x?: number | string; y?: number | string; width?: number | string; value?: unknown; index?: number }) => {
    if (p.index !== n - 1) return null;
    return (
      <text x={Number(p.x) + Number(p.width) + 6} y={Number(p.y) + 14} fontSize={13} fill={C.ink} fontFamily="var(--font-jetbrains), monospace">
        {Number(p.value).toFixed(0)}%
      </text>
    );
  };
  return L;
}

export function AiReviewCharts({ data }: { data: OrgView["aiReview"] }) {
  const last = data[data.length - 1];
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      <div>
        <p className="mb-1 text-[13px] text-ink-2">AI flags, by review status</p>
        <div className="mb-2">
          <Legend
            items={[
              { label: "Reviewed", color: C.steel },
              { label: "Awaiting review", color: C.terra },
            ]}
          />
        </div>
        <ChartFrame summary={`Latest week: ${last?.reviewed} AI flags reviewed by people and ${last?.pending} awaiting review.`} height={200}>
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%">
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="label" {...xAxisProps} interval="preserveStartEnd" minTickGap={24} />
              <YAxis {...yAxisProps} width={36} />
              <Tooltip content={<ChartTooltip format={(v) => int(v)} />} cursor={{ fill: "rgba(28,28,26,0.04)" }} />
              <Bar dataKey="reviewed" name="Reviewed" stackId="f" fill={C.steel} stroke="#fff" strokeWidth={1.5} isAnimationActive={false} />
              <Bar dataKey="pending" name="Awaiting review" stackId="f" fill={C.terra} stroke="#fff" strokeWidth={1.5} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <p className="mt-2 font-mono text-[12px] text-muted">
          This week: {last?.reviewedPct?.toFixed(0) ?? "—"}% reviewed so far
        </p>
      </div>
      <div>
        <p className="mb-1 text-[13px] text-ink-2">AI misses found in weekly review</p>
        <div className="mb-2">
          <Legend items={[{ label: "Misses", color: C.kraft }]} />
        </div>
        <ChartFrame summary={`Latest week: ${last?.misses} AI misses found in the weekly ops and engineering review.`} height={200}>
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%">
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="label" {...xAxisProps} interval="preserveStartEnd" minTickGap={24} />
              <YAxis {...yAxisProps} width={36} allowDecimals={false} />
              <Tooltip content={<ChartTooltip format={(v) => int(v)} />} cursor={{ fill: "rgba(28,28,26,0.04)" }} />
              <Bar dataKey="misses" name="AI misses" fill={C.kraft} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <p className="mt-2 font-mono text-[12px] text-muted">Each miss becomes a facility rule or model fix</p>
      </div>
    </div>
  );
}
