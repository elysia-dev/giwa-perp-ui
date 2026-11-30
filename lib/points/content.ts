// Static content for the Points page — NOT mock data.
//
// Live data (totals, history, season meta) comes from the campaign-points
// API — see lib/hooks/useCampaignPoints.ts. This file holds only static
// product copy: the Season 2 reward-pool split (Figma 3416-9361), mirroring
// how the season's reward pool is allocated across earning sources.

export interface RewardPoolSource {
  key: "trading" | "prestaking" | "crx"
  label: string
  /** Share of the season reward pool, percent. */
  poolPercent: number
  /** Brand color for icon disc / pill / points figure. */
  color: string
  /** Text glyph icon; ignored when `iconImg` is set. */
  icon?: string
  /** Image icon (CRX logo). */
  iconImg?: string
}

export const REWARD_POOLS: RewardPoolSource[] = [
  {
    key: "trading",
    label: "Trading",
    poolPercent: 50,
    color: "#0086fc",
    icon: "⇅",
  },
  {
    key: "prestaking",
    label: "Pre-staking",
    poolPercent: 50,
    color: "#09bb92",
    icon: "◈",
  },
]

// --- Legacy (trade-only season) content ---------------------------------
// The "How to earn" earn-rate cards for a trade-only season (Season 1).
// Rendered when a campaign pays trade points only (no staking/crx sources);
// the reward-pool split above governs multi-source seasons instead.

export interface EarnRate {
  key: "trading" | "deposit" | "referral"
  title: string
  pill?: string
  rate: string
  description: string
  /** Not yet launched — rendered muted */
  disabled?: boolean
}

export interface SeasonContent {
  earnRates: EarnRate[]
}

export const SEASON_CONTENT: SeasonContent = {
  earnRates: [
    {
      key: "trading",
      title: "Trading",
      rate: "1 P / $1",
      description: "Earn on every taker & maker fill",
    },
    {
      key: "deposit",
      title: "Deposit",
      pill: "Coming soon",
      rate: "0.5 P / EL$",
      description: "Deposit rewards open in a later season",
      disabled: true,
    },
    {
      key: "referral",
      title: "Referral",
      pill: "Coming soon",
      rate: "10%",
      description: "Referral rewards open in a later season",
      disabled: true,
    },
  ],
}
