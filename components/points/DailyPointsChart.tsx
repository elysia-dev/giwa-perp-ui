"use client"

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts"
import type { DailyBucket } from "@/lib/points/display"

interface DailyPointsChartProps {
  data: DailyBucket[]
  /** Fetch failed — render distinct from "no points yet". */
  errored?: boolean
  /** Override for the empty state (e.g. season not started yet). */
  emptyLabel?: string
}

/** The 30-slot daily bar chart in the TOTAL POINTS hero card. The last bar
 *  (today, a partial sum that grows with each refresh) renders solid. */
export function DailyPointsChart({
  data,
  errored = false,
  emptyLabel = "No points earned yet",
}: DailyPointsChartProps) {
  if (errored) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-destructive-foreground">
        Failed to load daily points
      </div>
    )
  }
  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-muted-foreground/70">
        {emptyLabel}
      </div>
    )
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        barCategoryGap={2}
      >
        <XAxis dataKey="day" hide />
        <Tooltip
          cursor={{ fill: "rgba(255,255,255,0.04)" }}
          contentStyle={{
            backgroundColor: "oklch(0.18 0 0)",
            border: "1px solid oklch(0.269 0 0)",
            borderRadius: 6,
            fontSize: 12,
          }}
          labelStyle={{ color: "oklch(0.985 0 0)" }}
          itemStyle={{ color: "#eee" }}
          formatter={(value) => [
            `${Number(value).toLocaleString("en-US", {
              maximumFractionDigits: 2,
            })} P`,
            "Points",
          ]}
        />
        <Bar dataKey="points" radius={[1.5, 1.5, 0, 0]}>
          {data.map((d, i) => (
            <Cell
              key={d.day}
              fill={i === data.length - 1 ? "#0086fc" : "rgba(0,134,252,0.32)"}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
