// Shared shapes for the Get EL page and its /api/el-markets aggregator.
// Kept OUT of the route file so the client page never imports from server
// route code (a value import there would pull server-only code into the
// client bundle; a dedicated types module removes the footgun).

export interface ElMarketRow {
  exchange: string
  /** Stable id for the icon lookup on the client. */
  slug: string
  pair: string
  volumeUsd: number
  type: "cex" | "dex"
  /** Trade page link (referral-coded overrides in the route's TRADE_LINKS). */
  url?: string
}

export interface ElMarketsPayload {
  markets: ElMarketRow[]
  usdKrw: number | null
  updatedAt: string
}
