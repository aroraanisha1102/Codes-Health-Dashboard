"use client";

import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { IndividualView } from "@/lib/types";
import { C, ChartFrame, ChartTooltip, gridProps, xAxisProps, yAxisProps } from "./theme";

/**
 * "Cases closed and % complete": two aligned charts sharing the week axis
 * (instead of one dual-axis chart, so neither scale distorts the other).
 */
export function MyTrendChart({ data }: { data: IndividualView["trend"] }) {
  const last = data[data.length - 1];
  return (
    <div>
      <p className="mb-1 text-[13px] text-ink-2">Cases closed per week <span className="text-muted">· dashed line = target 8</span></p>
      <ChartFrame summary={`You closed ${last?.closed} cases in the latest week.`} height={150}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 22, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...xAxisProps} hide />
            <YAxis {...yAxisProps} allowDecimals={false} width={48} />
            <ReferenceLine y={8} stroke={C.ink} strokeDasharray="5 4" />
            <Tooltip content={<ChartTooltip format={(v) => `${v} cases`} />} cursor={{ fill: "rgba(28,28,26,0.04)" }} />
            <Bar dataKey="closed" name="Cases closed" fill={C.terra} radius={[3, 3, 0, 0]} isAnimationActive={false}>
              <LabelList dataKey="closed" position="top" offset={6} style={{ fontSize: 12, fill: C.ink, fontFamily: "var(--font-jetbrains), monospace" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
      <p className="mt-4 mb-1 text-[13px] text-ink-2">% complete at delivery <span className="text-muted">· dashed line = target 99%</span></p>
      <ChartFrame summary={`Your records were ${last?.pctComplete ?? "—"}% complete in the latest week, against a 99% target.`} height={150}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...xAxisProps} interval="preserveStartEnd" />
            <YAxis {...yAxisProps} domain={[80, 100]} ticks={[80, 90, 100]} unit="%" width={48} />
            <ReferenceLine y={99} stroke={C.ink} strokeDasharray="5 4" />
            <Tooltip content={<ChartTooltip format={(v) => `${v.toFixed(1)}%`} />} cursor={{ stroke: C.faint }} />
            <Line type="monotone" dataKey="pctComplete" name="% complete" stroke={C.steel} strokeWidth={2} dot={{ r: 3, fill: C.steel, strokeWidth: 0 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  );
}
