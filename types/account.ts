export interface AccountPosition {
  market_id: number
  symbol: string
  /** Quote token the position is collateralized/denominated in (multi-token, ELP-133). */
  quote_asset_id: number
  initial_margin_fraction: string
  open_order_count: number
  sign: number
  position: string
  avg_entry_price: string
  position_value: string
  unrealized_pnl: string
  realized_pnl: string
  liquidation_price: string
  margin_mode: number
  allocated_margin: string
  funding_pnl: string
}

/**
 * Per-token balance entry on an account. Multi-token (ELP-133): the server
 * returns one entry per registered deposit token (even when the balance is 0).
 * `available` / `locked` / `order_margin` are decimal strings (NOTIONAL_DECIMALS = 6dp).
 *
 * ELP-655/656: perp orders reserve no margin. `available` is the free balance
 * (wallet − `order_margin`), `locked` holds pending withdrawals only, and
 * `order_margin` is the margin resting orders would need if they all filled
 * (reported, not held). wallet = `available + order_margin`. Optional because
 * the field only exists once the backend ships 1047/1049; treat absent as 0.
 */
export interface TokenBalance {
  asset_id: number
  available: string
  locked: string
  order_margin?: string
}

export interface Account {
  account_type: number
  index: number
  l1_address: string
  /** The wallet this session signed in with, when the server records one. It
   *  differs from `l1_address` for a linked wallet: an XRPL wallet linked to an
   *  account with an EVM address signs in as that account, so `l1_address` is
   *  the EVM one and this is the r-address. */
  signed_in_with?: string
  total_order_count: number
  balances: TokenBalance[]
  positions: AccountPosition[]
}

export interface AccountResponse {
  code: number
  total: number
  accounts: Account[]
}
