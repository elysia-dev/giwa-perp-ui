"use client"

// Design: Figma 2026_ELYSIA
//   - Season 2 (reward-pool):   node 3416-9361 (desktop) / 3428-9360 (mobile)
//   - Season 1 (trade-only):    node 2795-9276 (current) / 2797-9437 (past)
//
// The page renders one of two layouts per season, chosen from the season's
// `sources` flag (see `isRewardPoolSeason`): a season that pays staking or
// CRX points shows the reward-pool split (Season 2); a trade-only season
// shows the legacy TOTAL POINTS + daily-chart + How-to-earn layout (Season
// 1). This lets Season 2 code ship to prod while Season 1 is still live —
// the live season keeps its original look until Season 2 actually starts.
//
// Wired to the campaign-points API (/campaigns, /points/me, /points/history,
// /points/daily). Static copy in lib/points/content.ts; display math in
// lib/points/display.ts; sections in components/points/.

import { useMemo, useState } from "react"
import { PageShell } from "@/components/layout/PageShell"
import { DailyPointsChart } from "@/components/points/DailyPointsChart"
import { EarnRates } from "@/components/points/EarnRates"
import { SeasonCard, TotalPointsCard } from "@/components/points/HeroCards"
import { RewardPoolCard } from "@/components/points/RewardPoolCard"
import { REWARD_POOLS, SEASON_CONTENT } from "@/lib/points/content"
import { HistoryTable, useHistoryRows } from "@/components/points/HistoryTable"
import {
  LegacyHistoryTable,
  useLegacyHistoryRows,
} from "@/components/points/HistoryTableLegacy"
import { Pill } from "@/components/points/primitives"
import { SeasonSwitcher } from "@/components/points/SeasonSwitcher"
import {
  useCampaignPointHistory,
  useCampaigns,
  useMyCampaignDailyPoints,
  useMyCampaignPoints,
  useMyCrxHistory,
  useMyStakingPointHistory,
} from "@/lib/hooks/useCampaignPoints"
import {
  campaignPhase,
  formatLocalDate,
  formatLocalDateTime,
  formatPoints,
  formatSeasonName,
  seasonWindow,
  toDailyBuckets,
  weeklyDeltaPoints,
  type CampaignPhase,
} from "@/lib/points/display"
import type { Campaign } from "@/types"

/** A season pays reward-pool (Season 2) points when it credits staking or
 *  CRX on top of trades. Trade-only seasons (or older API responses without
 *  the flag) render the legacy layout. */
function isRewardPoolSeason(campaign: Campaign): boolean {
  return !!(campaign.sources?.staking || campaign.sources?.crx)
}

// ── Reward-pool (Season 2) current view ──────────────────────────────────

function RewardPoolCurrentSeason({
  campaign,
  phase,
  nextCampaign,
  onViewPast,
}: {
  campaign: Campaign
  phase: Exclude<CampaignPhase, "ended">
  nextCampaign: Campaign | null
  onViewPast: () => void
}) {
  const campaignId = campaign.id
  // Default ON: order-level rows read better; fills are the power-user view.
  const [aggregated, setAggregated] = useState(true)
  const pointsMe = useMyCampaignPoints(campaignId)
  const history = useCampaignPointHistory(campaignId, aggregated)
  // Which sources this season pays (server flag; absent → trade-only).
  const sources = campaign.sources ?? {
    trade: true,
    staking: false,
    crx: false,
  }
  const stakingHistory = useMyStakingPointHistory(campaignId, sources.staking)
  const crxHistory = useMyCrxHistory(campaignId, sources.crx)
  const tradeRows = useHistoryRows(
    history.data?.pages.flatMap((p) => p.entries)
  )

  // Merge the three ledgers into one newest-first list. Each source is
  // paged independently, so the merge re-sorts whatever pages are loaded.
  const rows = useMemo(() => {
    const stakingRows =
      stakingHistory.data?.pages.flatMap((p) =>
        p.entries.map((e) => ({
          id: `stake-${e.day}-${e.vault_id}`,
          date: formatLocalDateTime(e.created_at),
          ts: Date.parse(e.created_at),
          activity: "Pre-staking" as const,
          detail: `${(e.shares / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: 0 })} EL staked · daily accrual`,
          points: `+${formatPoints(e.points)} P`,
        }))
      ) ?? []
    const crxRows =
      crxHistory.data?.entries.map((e) => ({
        id: `crx-${e.grant_set}`,
        date: formatLocalDateTime(e.created_at),
        ts: Date.parse(e.created_at),
        activity: "CRX" as const,
        detail: `CRX ${e.grant_set} points carried over · wallet matched`,
        points: `+${formatPoints(e.points)} P`,
      })) ?? []
    return [...tradeRows, ...stakingRows, ...crxRows].sort(
      (a, b) => b.ts - a.ts
    )
  }, [tradeRows, stakingHistory.data, crxHistory.data])

  const total =
    (history.data?.pages[0]?.total ?? 0) +
    (stakingHistory.data?.pages.flatMap((p) => p.entries).length ?? 0) +
    (crxHistory.data?.entries.length ?? 0)

  const seasonName = formatSeasonName(campaign.name)
  const win = seasonWindow(campaign)
  const isUpcoming = phase === "upcoming"
  // "—" on fetch failure: a silent "0 P" would read as "my points are gone".
  const totalPointsDisplay = pointsMe.isError
    ? "—"
    : pointsMe.data != null
      ? formatPoints(pointsMe.data.points)
      : "0"

  const splitSentence = `${seasonName} splits points ${REWARD_POOLS.map((p) => p.poolPercent).join(" : ")} across ${REWARD_POOLS.map(
    (p) => p.label
  )
    .join(", ")
    .replace(/, ([^,]*)$/, " and $1")}.`

  return (
    <>
      {/* Mobile-only page head (Figma 3428-9360) */}
      <header className="hidden flex-col gap-1 max-[850px]:flex">
        <h1 className="text-xl font-medium text-foreground">Points</h1>
        <p className="text-xs leading-[18px] text-muted-foreground">
          {splitSentence}
        </p>
      </header>

      <SeasonSwitcher
        seasonName={seasonName}
        status={phase}
        linkLabel="View past seasons →"
        onLinkClick={onViewPast}
      />

      {/* Hero: reward-pool breakdown / season (Figma 3416-9361, Season 2 rev) */}
      <section className="grid grid-cols-[3fr_1fr] gap-5 max-[850px]:grid-cols-1 max-[850px]:gap-3">
        <RewardPoolCard
          seasonName={seasonName}
          // Per-source split from points/me (trade/staking/crx_points).
          // Older API responses lack the fields — fall back to the total
          // under Trading. "of N P" totals stay hidden until a per-source
          // pool-totals endpoint exists.
          myPoints={
            pointsMe.isError
              ? {}
              : {
                  trading:
                    pointsMe.data?.trade_points != null
                      ? formatPoints(pointsMe.data.trade_points)
                      : totalPointsDisplay,
                  prestaking:
                    pointsMe.data?.staking_points != null
                      ? formatPoints(pointsMe.data.staking_points)
                      : "0",
                  crx:
                    pointsMe.data?.crx_points != null
                      ? formatPoints(pointsMe.data.crx_points)
                      : "0",
                }
          }
        />
        <SeasonCard
          title={seasonName.toUpperCase()}
          pill={
            isUpcoming ? (
              <Pill className="bg-[#0086fc]/15 text-[#0086fc]">UPCOMING</Pill>
            ) : (
              <Pill className="bg-success/15 text-success">LIVE</Pill>
            )
          }
          headline={`D-${isUpcoming ? win.daysToStart : win.daysLeft}`}
          subline={
            isUpcoming
              ? `Starts ${formatLocalDateTime(campaign.starts_at)}`
              : `Ends ${formatLocalDateTime(campaign.ends_at)}`
          }
          percent={isUpcoming ? 0 : win.elapsedPercent}
          footer={isUpcoming ? "Not started" : `${win.elapsedPercent}% elapsed`}
          extra={
            nextCampaign && (
              <p className="text-xs text-muted-foreground/70">
                Next: {formatSeasonName(nextCampaign.name)} · starts{" "}
                {formatLocalDateTime(nextCampaign.starts_at)}
              </p>
            )
          }
        />
      </section>

      <HistoryTable
        title="Points History"
        rows={rows}
        total={total}
        hasMore={
          (history.hasNextPage ?? false) ||
          (stakingHistory.hasNextPage ?? false)
        }
        isLoadingMore={
          history.isFetchingNextPage || stakingHistory.isFetchingNextPage
        }
        onLoadMore={() => {
          if (history.hasNextPage) history.fetchNextPage()
          if (stakingHistory.hasNextPage) stakingHistory.fetchNextPage()
        }}
        errored={history.isError}
        aggregated={aggregated}
        onToggleAggregate={() => setAggregated((v) => !v)}
      />
    </>
  )
}

// ── Legacy (trade-only, Season 1) current view ───────────────────────────

function LegacyCurrentSeason({
  campaign,
  phase,
  nextCampaign,
  onViewPast,
}: {
  campaign: Campaign
  phase: Exclude<CampaignPhase, "ended">
  nextCampaign: Campaign | null
  onViewPast: () => void
}) {
  const campaignId = campaign.id
  // Default ON: order-level rows read better; fills are the power-user view.
  const [aggregated, setAggregated] = useState(true)
  const pointsMe = useMyCampaignPoints(campaignId)
  const dailyPoints = useMyCampaignDailyPoints(campaignId)
  const history = useCampaignPointHistory(campaignId, aggregated)
  const rows = useLegacyHistoryRows(
    history.data?.pages.flatMap((p) => p.entries)
  )
  const total = history.data?.pages[0]?.total ?? 0

  const daily = useMemo(
    () => toDailyBuckets(dailyPoints.data?.days),
    [dailyPoints.data]
  )
  const weeklyDelta = useMemo(
    () => weeklyDeltaPoints(dailyPoints.data?.days),
    [dailyPoints.data]
  )

  const seasonName = formatSeasonName(campaign.name)
  const win = seasonWindow(campaign)
  const isUpcoming = phase === "upcoming"
  const totalPointsDisplay = pointsMe.isError
    ? "—"
    : pointsMe.data != null
      ? formatPoints(pointsMe.data.points)
      : "0"

  return (
    <>
      {/* Mobile-only page head */}
      <header className="hidden flex-col gap-1 max-[850px]:flex">
        <h1 className="text-xl font-medium text-foreground">Points</h1>
      </header>

      <SeasonSwitcher
        seasonName={seasonName}
        status={phase}
        linkLabel="View past seasons →"
        onLinkClick={onViewPast}
      />

      {/* Hero: total points (+ daily chart) / season */}
      <section className="grid grid-cols-[3fr_1fr] gap-5 max-[850px]:grid-cols-1 max-[850px]:gap-3">
        <TotalPointsCard
          totalPoints={totalPointsDisplay}
          weeklyDelta={
            dailyPoints.isError ? "—" : `+${formatPoints(weeklyDelta)}`
          }
          weeklyPositive={weeklyDelta > 0}
          chart={
            <DailyPointsChart
              data={daily}
              errored={dailyPoints.isError}
              emptyLabel={
                isUpcoming
                  ? "Season hasn't started yet"
                  : "No points earned yet"
              }
            />
          }
        />
        <SeasonCard
          title={seasonName.toUpperCase()}
          pill={
            isUpcoming ? (
              <Pill className="bg-[#0086fc]/15 text-[#0086fc]">UPCOMING</Pill>
            ) : (
              <Pill className="bg-success/15 text-success">LIVE</Pill>
            )
          }
          headline={`D-${isUpcoming ? win.daysToStart : win.daysLeft}`}
          subline={
            isUpcoming
              ? `Starts ${formatLocalDateTime(campaign.starts_at)}`
              : `Ends ${formatLocalDateTime(campaign.ends_at)}`
          }
          percent={isUpcoming ? 0 : win.elapsedPercent}
          footer={isUpcoming ? "Not started" : `${win.elapsedPercent}% elapsed`}
          extra={
            nextCampaign && (
              <p className="text-xs text-muted-foreground/70">
                Next: {formatSeasonName(nextCampaign.name)} · starts{" "}
                {formatLocalDateTime(nextCampaign.starts_at)}
              </p>
            )
          }
        />
      </section>

      <EarnRates rates={SEASON_CONTENT.earnRates} />

      <LegacyHistoryTable
        title="Points History"
        rows={rows}
        total={total}
        hasMore={history.hasNextPage ?? false}
        isLoadingMore={history.isFetchingNextPage}
        onLoadMore={() => history.fetchNextPage()}
        errored={history.isError}
        aggregated={aggregated}
        onToggleAggregate={() => setAggregated((v) => !v)}
      />
    </>
  )
}

/** Live/upcoming season — pick the layout from the season's sources. */
function CurrentSeasonView(props: {
  campaign: Campaign
  phase: Exclude<CampaignPhase, "ended">
  nextCampaign: Campaign | null
  onViewPast: () => void
}) {
  // key on the id so switching between a trade-only and a reward-pool season
  // remounts cleanly (the two layouts call different hook sets).
  return isRewardPoolSeason(props.campaign) ? (
    <RewardPoolCurrentSeason key={props.campaign.id} {...props} />
  ) : (
    <LegacyCurrentSeason key={props.campaign.id} {...props} />
  )
}

/** Loading, or no live/upcoming season registered. Renders a NEUTRAL
 *  skeleton — never a season-specific layout — so a refresh doesn't flash
 *  the reward-pool (Season 2) UI before the active season resolves to its
 *  own layout. Every value is dashed out; the switcher shows no season name. */
function NoSeasonView({
  loading,
  onViewPast,
}: {
  loading: boolean
  onViewPast: () => void
}) {
  return (
    <>
      <SeasonSwitcher
        seasonName="—"
        status="ended"
        linkLabel="View past seasons →"
        onLinkClick={onViewPast}
      />

      <section className="grid grid-cols-[3fr_1fr] gap-5 max-[850px]:grid-cols-1 max-[850px]:gap-3">
        <div className="flex min-h-[170px] flex-col gap-2 rounded-md border border-border bg-card p-5">
          <span className="text-xs font-medium text-muted-foreground">
            POINTS
          </span>
          <p className="font-mono text-4xl font-medium tracking-tight text-muted-foreground">
            — <span className="text-base text-muted-foreground/70">P</span>
          </p>
          <div className="flex-1" />
          <p className="text-xs text-muted-foreground/70">
            {loading ? "Loading season…" : "No season is running right now"}
          </p>
        </div>
        <SeasonCard
          title="SEASON"
          headline="—"
          subline={loading ? "Loading…" : "No season is running right now"}
          percent={0}
          footer="—"
        />
      </section>

      {/* Neutral empty history (no Season-2 activity tabs) so nothing
          season-specific paints during the loading window. */}
      <LegacyHistoryTable
        title="Points History"
        rows={[]}
        total={0}
        hasMore={false}
        isLoadingMore={false}
        onLoadMore={() => {}}
      />
    </>
  )
}

// ── Past season views (one per layout) ───────────────────────────────────

function PastSeasonSwitcher({
  campaign,
  campaigns,
  onBack,
  onSelect,
}: {
  campaign: Campaign
  campaigns: Campaign[]
  onBack: () => void
  onSelect: (id: number) => void
}) {
  return (
    <SeasonSwitcher
      seasonName={formatSeasonName(campaign.name)}
      status="ended"
      linkLabel="← Back to current season"
      onLinkClick={onBack}
      options={campaigns.map((c) => ({
        id: c.id,
        label: formatSeasonName(c.name),
      }))}
      selectedId={campaign.id}
      onSelect={onSelect}
    />
  )
}

/** Right-hand ended-season meta card, shared by both past layouts. */
function EndedSeasonCard({ campaign }: { campaign: Campaign }) {
  const win = seasonWindow(campaign)
  return (
    <SeasonCard
      title={formatSeasonName(campaign.name).toUpperCase()}
      headline={`${win.durationDays} days`}
      subline={`${formatLocalDate(campaign.starts_at, false)} – ${formatLocalDate(campaign.ends_at)}`}
      percent={100}
      progressColor="bg-muted-foreground"
      footer="100% complete"
    />
  )
}

function FinalPointsCard({ display }: { display: string }) {
  return (
    <div className="flex min-h-[180px] flex-col gap-2 rounded-md border border-border bg-card p-5">
      <span className="text-xs font-medium text-muted-foreground">
        FINAL POINTS
      </span>
      <p className="font-mono text-4xl font-medium tracking-tight text-foreground">
        {display} <span className="text-base text-[#0086fc]">P</span>
      </p>
      <div className="flex-1" />
      <p className="text-xs text-muted-foreground/70">
        Season totals are frozen at season end
      </p>
    </div>
  )
}

function RewardPoolPastSeason({
  campaign,
  campaigns,
  onBack,
  onSelect,
}: {
  campaign: Campaign
  campaigns: Campaign[]
  onBack: () => void
  onSelect: (id: number) => void
}) {
  const campaignId = campaign.id
  const [aggregated, setAggregated] = useState(true)
  const pointsMe = useMyCampaignPoints(campaignId)
  const history = useCampaignPointHistory(campaignId, aggregated)
  const sources = campaign.sources ?? {
    trade: true,
    staking: false,
    crx: false,
  }
  const stakingHistory = useMyStakingPointHistory(campaignId, sources.staking)
  const crxHistory = useMyCrxHistory(campaignId, sources.crx)
  const tradeRows = useHistoryRows(
    history.data?.pages.flatMap((p) => p.entries)
  )

  const rows = useMemo(() => {
    const stakingRows =
      stakingHistory.data?.pages.flatMap((p) =>
        p.entries.map((e) => ({
          id: `stake-${e.day}-${e.vault_id}`,
          date: formatLocalDateTime(e.created_at),
          ts: Date.parse(e.created_at),
          activity: "Pre-staking" as const,
          detail: `${(e.shares / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: 0 })} EL staked · daily accrual`,
          points: `+${formatPoints(e.points)} P`,
        }))
      ) ?? []
    const crxRows =
      crxHistory.data?.entries.map((e) => ({
        id: `crx-${e.grant_set}`,
        date: formatLocalDateTime(e.created_at),
        ts: Date.parse(e.created_at),
        activity: "CRX" as const,
        detail: `CRX ${e.grant_set} points carried over · wallet matched`,
        points: `+${formatPoints(e.points)} P`,
      })) ?? []
    return [...tradeRows, ...stakingRows, ...crxRows].sort(
      (a, b) => b.ts - a.ts
    )
  }, [tradeRows, stakingHistory.data, crxHistory.data])

  const total =
    (history.data?.pages[0]?.total ?? 0) +
    (stakingHistory.data?.pages.flatMap((p) => p.entries).length ?? 0) +
    (crxHistory.data?.entries.length ?? 0)

  const seasonName = formatSeasonName(campaign.name)
  const finalPointsDisplay = pointsMe.isError
    ? "—"
    : pointsMe.data != null
      ? formatPoints(pointsMe.data.points)
      : "0"

  return (
    <>
      <PastSeasonSwitcher
        campaign={campaign}
        campaigns={campaigns}
        onBack={onBack}
        onSelect={onSelect}
      />
      <section className="grid grid-cols-[2fr_1fr] gap-5 max-[850px]:grid-cols-1 max-[850px]:gap-3">
        <FinalPointsCard display={finalPointsDisplay} />
        <EndedSeasonCard campaign={campaign} />
      </section>
      <HistoryTable
        title={`${seasonName} history`}
        rows={rows}
        total={total}
        hasMore={
          (history.hasNextPage ?? false) ||
          (stakingHistory.hasNextPage ?? false)
        }
        isLoadingMore={
          history.isFetchingNextPage || stakingHistory.isFetchingNextPage
        }
        onLoadMore={() => {
          if (history.hasNextPage) history.fetchNextPage()
          if (stakingHistory.hasNextPage) stakingHistory.fetchNextPage()
        }}
        errored={history.isError}
        footerSuffix={` in ${seasonName}`}
        aggregated={aggregated}
        onToggleAggregate={() => setAggregated((v) => !v)}
      />
    </>
  )
}

function LegacyPastSeason({
  campaign,
  campaigns,
  onBack,
  onSelect,
}: {
  campaign: Campaign
  campaigns: Campaign[]
  onBack: () => void
  onSelect: (id: number) => void
}) {
  const campaignId = campaign.id
  const [aggregated, setAggregated] = useState(true)
  const pointsMe = useMyCampaignPoints(campaignId)
  const history = useCampaignPointHistory(campaignId, aggregated)
  const rows = useLegacyHistoryRows(
    history.data?.pages.flatMap((p) => p.entries)
  )
  const total = history.data?.pages[0]?.total ?? 0

  const seasonName = formatSeasonName(campaign.name)
  const finalPointsDisplay = pointsMe.isError
    ? "—"
    : pointsMe.data != null
      ? formatPoints(pointsMe.data.points)
      : "0"

  return (
    <>
      <PastSeasonSwitcher
        campaign={campaign}
        campaigns={campaigns}
        onBack={onBack}
        onSelect={onSelect}
      />
      <section className="grid grid-cols-[2fr_1fr] gap-5 max-[850px]:grid-cols-1 max-[850px]:gap-3">
        <FinalPointsCard display={finalPointsDisplay} />
        <EndedSeasonCard campaign={campaign} />
      </section>
      <LegacyHistoryTable
        title={`${seasonName} history`}
        rows={rows}
        total={total}
        hasMore={history.hasNextPage ?? false}
        isLoadingMore={history.isFetchingNextPage}
        onLoadMore={() => history.fetchNextPage()}
        errored={history.isError}
        footerSuffix={` in ${seasonName}`}
        aggregated={aggregated}
        onToggleAggregate={() => setAggregated((v) => !v)}
      />
    </>
  )
}

function PastSeasonView({
  campaigns,
  onBack,
}: {
  /** Ended seasons, newest first. */
  campaigns: Campaign[]
  onBack: () => void
}) {
  // Newest ended season by default; the switcher dropdown picks others.
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const campaign =
    campaigns.find((c) => c.id === selectedId) ?? campaigns[0] ?? null

  // No ended season yet → a plain empty state, not the design mock (fake
  // EL amounts / tx hashes must never reach real users). Guarded BEFORE any
  // per-campaign hook/field access so an empty list can't crash the page.
  if (!campaign) {
    return (
      <>
        {/* min-h matches the current view's season-select button row so
            switching views doesn't shift the content up */}
        <div className="flex min-h-8 items-center justify-end">
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer text-xs font-medium text-[#0086fc] transition-colors hover:text-[#0086fc]/80"
          >
            ← Back to current season
          </button>
        </div>
        <section className="flex min-h-[180px] items-center justify-center rounded-md border border-border bg-card">
          <p className="text-sm text-muted-foreground">
            No past seasons yet — the first season is still running.
          </p>
        </section>
      </>
    )
  }

  // Remount per season so the two layouts' differing hook sets stay valid.
  return isRewardPoolSeason(campaign) ? (
    <RewardPoolPastSeason
      key={campaign.id}
      campaign={campaign}
      campaigns={campaigns}
      onBack={onBack}
      onSelect={setSelectedId}
    />
  ) : (
    <LegacyPastSeason
      key={campaign.id}
      campaign={campaign}
      campaigns={campaigns}
      onBack={onBack}
      onSelect={setSelectedId}
    />
  )
}

export default function PointsPage() {
  const [view, setView] = useState<"current" | "past">("current")
  const campaigns = useCampaigns()
  const list = campaigns.data?.campaigns ?? []

  // Newest-first list from the server. The server only knows active/ended;
  // "upcoming" is derived from starts_at. A running season drives the
  // current view; failing that, the next upcoming one (shown as UPCOMING);
  // ended seasons drive the past view.
  const liveCampaign = list.find((c) => campaignPhase(c) === "live") ?? null
  const upcoming = list
    .filter((c) => campaignPhase(c) === "upcoming")
    .sort(
      (a, b) =>
        new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
    )
  const upcomingCampaign = upcoming[0] ?? null
  const endedCampaigns = list.filter((c) => campaignPhase(c) === "ended")

  return (
    <PageShell>
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5">
        {/* Season list failure disables every downstream query — without
            this banner the page would just look permanently empty. */}
        {campaigns.isError && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs text-destructive-foreground">
            Failed to load seasons — refresh to retry.
          </div>
        )}
        {view === "current" ? (
          liveCampaign || upcomingCampaign ? (
            <CurrentSeasonView
              campaign={(liveCampaign ?? upcomingCampaign)!}
              phase={liveCampaign ? "live" : "upcoming"}
              nextCampaign={liveCampaign ? upcomingCampaign : null}
              onViewPast={() => setView("past")}
            />
          ) : (
            <NoSeasonView
              loading={campaigns.isPending}
              onViewPast={() => setView("past")}
            />
          )
        ) : (
          <PastSeasonView
            campaigns={endedCampaigns}
            onBack={() => setView("current")}
          />
        )}
      </div>
    </PageShell>
  )
}
