"use client"

// Legacy trade-only points history (Season 1): Maker/Taker badges, no
// activity-filter tabs. Kept alongside the multi-source HistoryTable so a
// trade-only season renders its original look. Selected per-campaign in
// app/points/page.tsx via the season's `sources` flag.

import { useMemo } from "react"
import { useMarkets } from "@/lib/hooks/useMarkets"
import { marketDisplayLabel } from "@/lib/utils/marketLabel"
import { formatPoints } from "@/lib/points/display"
import { formatDate } from "@/lib/utils"
import type { CampaignPointHistoryEntry } from "@/types"

export type LegacyPointsRowActivity = "Maker" | "Taker" | "Referral"

export interface LegacyHistoryRow {
  id: number | string
  date: string
  activity: LegacyPointsRowActivity
  detail: string
  points: string
}

const ACTIVITY_META: Record<
  LegacyPointsRowActivity,
  { icon: string; badge: string }
> = {
  Maker: { icon: "⇅", badge: "bg-[#0086fc]/15 text-[#0086fc]" },
  Taker: { icon: "⇅", badge: "bg-[#7abeff]/15 text-[#7abeff]" },
  Referral: { icon: "★", badge: "bg-white/5 text-muted-foreground" },
}

// Inline style (not an arbitrary Tailwind class): the col template changed
// several times during design iteration and a stale JIT cache once shipped
// without the new class, collapsing the table to one column.
const HISTORY_GRID_STYLE = {
  gridTemplateColumns: "140px 110px minmax(0,1fr) 120px",
} as const

/** Ledger entries → display rows (P = raw/1e6, volume $ = raw/1e6). */
export function useLegacyHistoryRows(
  entries: CampaignPointHistoryEntry[] | undefined
): LegacyHistoryRow[] {
  const { data: markets } = useMarkets()
  return useMemo(() => {
    if (!entries) return []
    const nameById = new Map(markets?.map((m) => [m.market_id, m.name]) ?? [])
    return entries.map((e) => ({
      id: e.id,
      date: formatDate(e.created_at),
      activity: e.side === "maker" ? ("Maker" as const) : ("Taker" as const),
      detail: `${nameById.get(e.market_id) ? marketDisplayLabel(nameById.get(e.market_id)!) : `#${e.market_id}`} · $${(
        e.volume / 1_000_000
      ).toLocaleString("en-US", { maximumFractionDigits: 2 })} volume`,
      points: `+${formatPoints(e.points)} P`,
    }))
  }, [entries, markets])
}

interface LegacyHistoryTableProps {
  title: string
  rows: LegacyHistoryRow[]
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

export function LegacyHistoryTable({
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
}: LegacyHistoryTableProps) {
  return (
    <section className="overflow-hidden rounded-md border border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-3.5 max-[850px]:px-3">
        <h2 className="text-sm font-medium text-foreground">{title}</h2>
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

      <div className="overflow-x-auto">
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
          ) : rows.length === 0 ? (
            <div className="px-5 py-6 text-sm text-muted-foreground max-[850px]:px-3">
              No points history.
            </div>
          ) : (
            rows.map((row, index) => {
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
                      className={`inline-flex w-[68px] items-center justify-center gap-1.5 rounded px-2 py-0.5 font-medium whitespace-nowrap ${meta.badge}`}
                    >
                      <span>{meta.icon}</span>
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
