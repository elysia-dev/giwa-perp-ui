"use client"

import type { ReactNode } from "react"
import { ProgressBar } from "./primitives"

/**
 * Left hero card: total points + weekly delta + the daily chart area.
 * Value-injected so the live view and the no-season "—" view render the
 * exact same markup (they drifted apart when this was copy-pasted).
 * Used by the legacy trade-only season layout (Season 1).
 */
export function TotalPointsCard({
  totalPoints,
  weeklyDelta,
  weeklyPositive = false,
  chart,
}: {
  /** Display string — "12,480" or "—" */
  totalPoints: string
  /** Display string — "+320" or "—" */
  weeklyDelta: string
  weeklyPositive?: boolean
  chart: ReactNode
}) {
  return (
    <div className="flex min-h-[170px] gap-6 rounded-md border border-border bg-card bg-gradient-to-r from-[#0086fc]/16 to-transparent p-5 max-[850px]:flex-col">
      <div className="flex w-[300px] shrink-0 flex-col gap-2 max-[850px]:w-full">
        <span className="text-xs font-medium text-muted-foreground">
          TOTAL POINTS
        </span>
        <p className="font-mono text-4xl font-medium tracking-tight text-foreground">
          {totalPoints} <span className="text-base text-[#0086fc]">P</span>
        </p>
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`font-mono font-medium ${
              weeklyPositive ? "text-success" : "text-muted-foreground"
            }`}
          >
            {weeklyDelta}
          </span>
          <span className="text-muted-foreground">this week</span>
        </div>
        <div className="flex-1" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 max-[850px]:h-[120px]">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Daily points</span>
          <span className="text-muted-foreground/70">Last 30 days</span>
        </div>
        <div className="min-h-0 flex-1">{chart}</div>
      </div>
    </div>
  )
}

/** Right hero card: season meta — title/pill, big line, progress, footer. */
export function SeasonCard({
  title,
  pill,
  headline,
  subline,
  percent,
  progressColor = "bg-[#0086fc]",
  footer,
  extra,
}: {
  title: string
  pill?: ReactNode
  headline: string
  subline: string
  percent: number
  progressColor?: string
  footer: string
  extra?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {title}
        </span>
        {pill}
      </div>
      <p className="font-mono text-2xl font-medium tracking-tight text-foreground">
        {headline}
      </p>
      <p className="text-xs text-muted-foreground">{subline}</p>
      <div className="flex-1" />
      <ProgressBar percent={percent} color={progressColor} />
      <p className="text-xs text-muted-foreground/70">{footer}</p>
      {extra}
    </div>
  )
}
