"use client"

import { useMemo, useState } from "react"
import Image from "next/image"
import { useMarkets } from "@/lib/hooks/useMarkets"
import { marketDisplayLabel } from "@/lib/utils/marketLabel"
import { formatPoints } from "@/lib/points/display"
import { formatLocalDateTime } from "@/lib/points/display"
import type { CampaignPointHistoryEntry } from "@/types"

export type PointsRowActivity = "Trading" | "Pre-staking" | "CRX"

export interface HistoryRow {
  id: number | string
  date: string
  /** Epoch ms — merged multi-source lists sort on this. */
  ts: number
  activity: PointsRowActivity
  detail: string
  points: string
}

const ACTIVITY_META: Record<
  PointsRowActivity,
  { icon?: string; iconImg?: string; badge: string }
> = {
  // Maker/Taker fills both render as one "Trading" badge (Figma 3416-9361).
  Trading: { icon: "⇅", badge: "bg-[#0086fc]/15 text-[#0086fc]" },
  "Pre-staking": { icon: "◈", badge: "bg-[#09bb92]/15 text-[#09bb92]" },
  CRX: { iconImg: "/icons/crx.svg", badge: "bg-[#e6f40b]/15 text-[#e6f40b]" },
}

// Inline style (not an arbitrary Tailwind class): the col template changed
// several times during design iteration and a stale JIT cache once shipped
// without the new class, collapsing the table to one column.
const HISTORY_GRID_STYLE = {
  gridTemplateColumns: "140px 110px minmax(0,1fr) 120px",
} as const

/** Ledger entries → display rows (P = raw/1e6, volume $ = raw/1e6). */
export function useHistoryRows(
  entries: CampaignPointHistoryEntry[] | undefined
): HistoryRow[] {
  const { data: markets } = useMarkets()
  return useMemo(() => {
    if (!entries) return []
    const nameById = new Map(markets?.map((m) => [m.market_id, m.name]) ?? [])
    return entries.map((e) => ({
      id: e.id,
      date: formatLocalDateTime(e.created_at),
      ts: Date.parse(e.created_at),
      activity: "Trading" as const,
      detail: `${nameById.get(e.market_id) ? marketDisplayLabel(nameById.get(e.market_id)!) : `#${e.market_id}`} · $${(
        e.volume / 1_000_000
      ).toLocaleString("en-US", { maximumFractionDigits: 2 })} volume`,
      points: `+${formatPoints(e.points)} P`,
    }))
  }, [entries, markets])
}

interface HistoryTableProps {
  title: string
  rows: HistoryRow[]
  /** Server-side total (all activities). */
  total: number
  hasMore: boolean
  isLoadingMore: boolean
  onLoadMore: () => void
  /** Fetch failed — render distinct from "no entries yet". */
  errored?: boolean
  footerSuffix?: string
  /** Provided → renders the Aggregate toggle (same UX as trade history). */
  aggregated?: boolean
  onToggleAggregate?: () => void
}

export function HistoryTable({
  title,
  rows,
  total,
  hasMore,
  isLoadingMore,
  onLoadMore,
  errored = false,
  footerSuffix = "",
  aggregated,
  onToggleAggregate,
}: HistoryTableProps) {
  // Activity filter tabs (Figma 2795-9276 rev. 2026-09-01). Client-side over
  // the loaded pages: "Trading" covers Maker+Taker fills, "Pre-staking" the
  // staking daily accruals (entries appear once the campaign API emits
  // them). Referral is design-disabled until that program opens.
  type ActivityFilter = "All" | "Trading" | "Pre-staking" | "CRX"
  const [filter, setFilter] = useState<ActivityFilter>("All")
  const visibleRows =
    filter === "All" ? rows : rows.filter((r) => r.activity === filter)
  return (
    <section className="overflow-hidden rounded-md border border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-3.5 max-[850px]:flex-col max-[850px]:items-start max-[850px]:px-3">
        <h2 className="text-sm font-medium text-foreground">{title}</h2>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            {(["All", "Trading", "Pre-staking", "CRX"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  filter === f
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          {onToggleAggregate && (
            <label className="flex w-fit cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                className="sr-only"
                checked={aggregated ?? false}
                onChange={onToggleAggregate}
              />
              <span
                className={`flex size-2.5 shrink-0 items-center justify-center rounded-[2px] border ${
                  aggregated
                    ? "border-primary bg-primary"
                    : "border-muted-foreground bg-transparent"
                }`}
              >
                {aggregated && (
                  <svg
                    className="transition"
                    width="6"
                    height="5"
                    viewBox="0 0 8 6"
                    stroke="currentColor"
                    fill="none"
                  >
                    <path
                      d="M1 3L3 5L7 1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
              <span className="text-xs text-muted-foreground">Aggregate</span>
            </label>
          )}
        </div>
      </div>

      <div className="overflow-x-auto max-[850px]:hidden">
        <div className="min-w-[720px]">
          <div
            style={HISTORY_GRID_STYLE}
            className="grid gap-3 border-b border-border bg-background/40 px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70 max-[850px]:px-3"
          >
            <span>Date</span>
            <span>Activity</span>
            <span>Detail</span>
            <span className="text-right">Points</span>
          </div>

          {errored ? (
            <div className="px-5 py-6 text-sm text-destructive-foreground max-[850px]:px-3">
              Failed to load points history — refresh to retry.
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="px-5 py-6 text-sm text-muted-foreground max-[850px]:px-3">
              {filter === "All"
                ? "No points history."
                : `No ${filter.toLowerCase()} entries.`}
            </div>
          ) : (
            visibleRows.map((row, index) => {
              const meta = ACTIVITY_META[row.activity]
              return (
                <div
                  key={row.id}
                  style={HISTORY_GRID_STYLE}
                  className={`grid items-center gap-3 px-5 py-2 text-xs max-[850px]:px-3 ${
                    index % 2 === 1 ? "bg-muted/20" : ""
                  }`}
                >
                  <span className="text-muted-foreground">{row.date}</span>
                  <span>
                    <span
                      className={`inline-flex min-w-[68px] items-center justify-center gap-1.5 rounded px-2 py-0.5 font-medium whitespace-nowrap ${meta.badge}`}
                    >
                      {meta.iconImg ? (
                        <Image
                          src={meta.iconImg}
                          alt={row.activity}
                          width={11}
                          height={10}
                        />
                      ) : (
                        <span>{meta.icon}</span>
                      )}
                      <span>{row.activity}</span>
                    </span>
                  </span>
                  <span className="truncate text-foreground">{row.detail}</span>
                  <span className="text-right font-mono text-sm font-medium whitespace-nowrap text-foreground">
                    {row.points}
                  </span>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Mobile: two-line stacked rows (Figma 3428-9360) — badge+points,
          then detail+date. Replaces the desktop grid's horizontal scroll. */}
      <div className="hidden max-[850px]:block">
        {errored ? (
          <div className="px-3 py-6 text-sm text-destructive-foreground">
            Failed to load points history — refresh to retry.
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="px-3 py-6 text-sm text-muted-foreground">
            {filter === "All"
              ? "No points history."
              : `No ${filter.toLowerCase()} entries.`}
          </div>
        ) : (
          visibleRows.map((row, index) => {
            const meta = ACTIVITY_META[row.activity]
            return (
              <div
                key={row.id}
                className={`flex flex-col gap-1 px-3 py-2.5 ${
                  index % 2 === 1 ? "bg-muted/20" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${meta.badge}`}
                  >
                    {meta.iconImg ? (
                      <Image
                        src={meta.iconImg}
                        alt={row.activity}
                        width={11}
                        height={10}
                      />
                    ) : (
                      <span>{meta.icon}</span>
                    )}
                    <span>{row.activity}</span>
                  </span>
                  <span className="font-mono text-sm font-medium text-foreground">
                    {row.points}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate text-foreground">
                    {row.detail}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {row.date}
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border px-5 py-3.5 max-[850px]:px-3">
        <span className="text-xs text-muted-foreground/70">
          {errored
            ? "—"
            : aggregated
              ? // Aggregated rows are orders while the server total counts
                // fills — mixing them ("1 of 2") reads like a bug, so name
                // both units instead.
                `Showing ${rows.length} order${rows.length === 1 ? "" : "s"} · ${total} fill${total === 1 ? "" : "s"}${footerSuffix}`
              : `Showing ${rows.length} of ${total} entries${footerSuffix}`}
        </span>
        {!errored && hasMore && (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="cursor-pointer rounded-md border border-border px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-default disabled:opacity-60"
          >
            {isLoadingMore ? "Loading..." : "Load more"}
          </button>
        )}
      </div>
    </section>
  )
}
