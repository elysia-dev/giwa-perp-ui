// Season (campaign) points — GET /campaigns, /campaigns/{id}/points/*
// Stored integers use volume scale: display P = points / 1e6 (decimals 6).

export type CampaignStatus = "active" | "ended"

export interface Campaign {
  id: number
  name: string
  starts_at: string
  ends_at: string
  status: CampaignStatus | string
  /** Which point sources this season pays (server derives from config).
   *  Absent on old API versions → treat as trade-only. */
  sources?: { trade: boolean; staking: boolean; crx: boolean }
}

export interface CampaignsResponse {
  campaigns: Campaign[]
}

export interface CampaignPointsMeResponse {
  campaign_id: number
  user_id: number
  /** Sum of the parts below — what the leaderboard ranks on. */
  points: number
  trade_points: number
  staking_points: number
  crx_points: number
}

export interface CampaignPointHistoryEntry {
  id: number
  perp_trade_id: number
  side: "maker" | "taker"
  market_id: number
  volume: number
  points: number
  created_at: string
}

export interface CampaignPointHistoryResponse {
  entries: CampaignPointHistoryEntry[]
  /** Pass back as `before` for the next page; null when exhausted */
  next_before: number | null
  total: number
}

export interface CampaignDailyPoint {
  /** UTC date, e.g. "2026-08-05" */
  date: string
  points: number
}

export interface CampaignDailyPointsResponse {
  campaign_id: number
  user_id: number
  /** Zero-filled, oldest first, campaign start → min(today, campaign end) */
  days: CampaignDailyPoint[]
}

/** One daily staking snapshot — GET /campaigns/{id}/points/staking-history. */
export interface CampaignStakingHistoryEntry {
  campaign_id: number
  /** UTC date the snapshot credited, e.g. "2026-09-08". */
  day: string
  user_id: number
  vault_id: number
  /** Internal-scaled share count held at snapshot time (÷1e6 for EL at par). */
  shares: number
  points: number
  created_at: string
}

export interface CampaignStakingHistoryResponse {
  campaign_id: number
  user_id: number
  entries: CampaignStakingHistoryEntry[]
  /** Keyset cursor pair — echo BOTH back for the next page; null when done. */
  next_before: string | null
  next_before_vault_id: number | null
}

/** The caller's CRX grant (zero or one per season) — points/crx-history. */
export interface CampaignCrxGrantEntry {
  campaign_id: number
  user_id: number
  address: string
  /** Which monthly CRX set was converted, e.g. "2026-09". */
  grant_set: string
  points: number
  created_at: string
}

export interface CampaignCrxHistoryResponse {
  campaign_id: number
  user_id: number
  entries: CampaignCrxGrantEntry[]
}
