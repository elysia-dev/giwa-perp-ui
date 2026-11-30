// Pure display helpers for the Points page — scale conversion, season-window
// math, and chart/weekly aggregation over the API's daily buckets. Kept free
// of React so they stay unit-testable.

import type { Campaign, CampaignDailyPoint } from "@/types"

/** Stored points/volume are integers at 1e6 scale; display P = value / 1e6. */
export const POINT_DISPLAY_SCALE = 1_000_000

export function toDisplayPoints(raw: number): number {
  return raw / POINT_DISPLAY_SCALE
}

export function formatPoints(raw: number): string {
  return toDisplayPoints(raw).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })
}

export const DAY_MS = 24 * 60 * 60 * 1000

/** "season-1" → "Season 1" */
export function formatSeasonName(name: string): string {
  return name
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ")
}

/**
 * "Aug 11, 2026, 18:00 GMT+9" — start/end moments in the VIEWER'S timezone
 * (a KST user sees 18:00 for a 09:00Z start), with the zone made explicit.
 * Safe against hydration mismatch: every call site renders from client-side
 * query data, so the server never emits these strings.
 */
export function formatLocalDateTime(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return "-"
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

/** Date-only in the viewer's timezone (past-season ranges). */
export function formatLocalDate(iso: string, withYear = true): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return "-"
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear && { year: "numeric" }),
  })
}

/** Shared season-window math for the live/ended hero cards. */
export function seasonWindow(campaign: Campaign) {
  const starts = new Date(campaign.starts_at).getTime()
  const ends = new Date(campaign.ends_at).getTime()
  const now = Date.now()
  const daysLeft = Math.max(0, Math.ceil((ends - now) / DAY_MS))
  const daysToStart = Math.max(0, Math.ceil((starts - now) / DAY_MS))
  const elapsedPercent =
    ends > starts
      ? Math.min(100, Math.max(0, ((now - starts) / (ends - starts)) * 100))
      : 100
  const durationDays = Math.max(1, Math.round((ends - starts) / DAY_MS))
  return {
    daysLeft,
    daysToStart,
    elapsedPercent: Math.round(elapsedPercent),
    durationDays,
  }
}

export type CampaignPhase = "upcoming" | "live" | "ended"

/** The server marks a campaign ended lazily (there's no cron flipping
 *  `status` at `ends_at`), so a finished season can still report
 *  `active` — which would keep it "live" forever and let the next season,
 *  once its `starts_at` passes, collide with it. Treat the window as
 *  authoritative: past `ends_at` is ended regardless of `status`, and
 *  "upcoming" (registered, not started) is derived from `starts_at`. */
export function campaignPhase(campaign: Campaign): CampaignPhase {
  const now = Date.now()
  if (
    campaign.status === "ended" ||
    new Date(campaign.ends_at).getTime() <= now
  ) {
    return "ended"
  }
  return new Date(campaign.starts_at).getTime() > now ? "upcoming" : "live"
}

export interface DailyBucket {
  /** Short label, e.g. "Aug 5" */
  day: string
  /** Display-scaled points (÷1e6) */
  points: number
}

const CHART_SLOTS = 30

function dayLabel(ms: number): string {
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
}

/**
 * Chart-ready buckets: the server zero-fills the whole season; show the last
 * 30 days, display-scaled. Young seasons are left-padded with empty
 * pre-season days to a fixed 30-slot window — otherwise a 1-day-old season
 * renders one giant bar spanning the whole chart. Includes today's bucket —
 * a partial sum that grows with each hourly refresh (rendered as the
 * highlighted "in progress" bar).
 */
export function toDailyBuckets(
  days: CampaignDailyPoint[] | undefined
): DailyBucket[] {
  const raw = (days ?? []).slice(-CHART_SLOTS)
  if (raw.length === 0) return []
  const buckets = raw.map((d) => ({
    day: dayLabel(new Date(`${d.date}T00:00:00Z`).getTime()),
    points: toDisplayPoints(d.points),
  }))
  const firstMs = new Date(`${raw[0].date}T00:00:00Z`).getTime()
  const pad = Array.from({ length: CHART_SLOTS - buckets.length }, (_, i) => ({
    day: dayLabel(firstMs - (CHART_SLOTS - buckets.length - i) * DAY_MS),
    points: 0,
  }))
  return [...pad, ...buckets]
}

/**
 * "This week" = Monday 00:00 UTC → now, summed from the same daily buckets
 * (the server's dates are UTC days). Returns RAW scale — format with
 * `formatPoints`.
 */
export function weeklyDeltaPoints(
  days: CampaignDailyPoint[] | undefined
): number {
  if (!days || days.length === 0) return 0
  const now = new Date()
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  )
  const sinceMonday = (new Date(todayUtc).getUTCDay() + 6) % 7
  const weekStartMs = todayUtc - sinceMonday * DAY_MS
  return days.reduce(
    (acc, d) =>
      new Date(`${d.date}T00:00:00Z`).getTime() >= weekStartMs
        ? acc + d.points
        : acc,
    0
  )
}
