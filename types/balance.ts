export interface UserBalance {
  address: string
  balances: Balance[]
}

export type RouteType = "perp" | "spot"

export interface Balance {
  asset_id: number
  route_type: RouteType
  available: string
  locked: string
  // ELP-655/656: margin resting orders would need if they all filled (reported,
  // not held). wallet = available + order_margin. Normalized to "0" in useBalance.
  order_margin: string
}

export interface SetBalanceRequest {
  user_id: number
  asset_id: number
  balance: number
}
