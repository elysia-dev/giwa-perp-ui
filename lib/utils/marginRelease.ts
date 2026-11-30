// Preview of how much margin an isolated *partial close* (Decrease) releases.
//
// Mirrors the backend engine rule introduced in ELP-658 / PR #1069
// (`common::calc_decrease_margin_release` + `ImrFloor::new`), source of truth:
//   contract/elysia-perp `common/src/scaling.rs`.
//
// Why this exists: the old preview released the *proportional* share
// (`margin × close/size`). The engine now never releases so much that the REST
// of the position drops below its initial margin (IMR) at the mark. So for an
// under-margined position (a loss has pushed the margin ratio below the IMF),
// a partial close frees FAR LESS than the proportional amount — the old preview
// over-stated it (e.g. showed 2000 back when the server only releases 500).
//
// This is a PREVIEW only. The authoritative released amount is computed
// server-side at fill (returned as `margin_delta` on the close response); the
// modal reconciles the two in dev to catch this port drifting from the engine.
//
// Rust rule (balance-unit integers; here reproduced in human decimals — exact
// to sub-cent, which is all a preview needs):
//   proportional      = margin × close/size
//   keeps_rest_at_imr  = margin + rest_uPnL(@mark) − rest_IMR(@mark, effective imf)
//   credits_nothing    = fee − realized_pnl
//   release            = min(proportional, max(keeps_rest_at_imr, credits_nothing))
//
// The `credits_nothing` floor means a partial close never pushes money FROM
// available INTO the position (it releases at least its own fee net of PnL).

export interface DecreaseMarginReleaseInput {
  /** Position's current (post-funding) margin. */
  margin: number
  /** Full position size (base units). */
  positionSize: number
  /** Size being closed (base units); clamped to positionSize. */
  closeSize: number
  /** Position entry price. */
  entryPrice: number
  /** Current mark — values the REMAINING position (IMR + uPnL), per the engine. */
  markPrice: number
  /** true for a Long position. */
  isLong: boolean
  /**
   * Effective initial-margin fraction of the REST, as a fraction (e.g. 0.10).
   * Backend reports it per position (`initial_margin_fraction` ticks / MARGIN_TICK);
   * it already resolves the user override and the market-minimum floor.
   * Pass 0 when unknown → falls back to the proportional release.
   */
  imfFraction: number
  /** Signed realized PnL on the CLOSED part (profit positive). */
  realizedPnl: number
  /** Trade fee on the close (>= 0). */
  fee: number
}

export interface DecreaseMarginReleaseResult {
  /** Margin released from the position back toward available (>= 0). */
  released: number
  /** Margin remaining in the position after the close (>= 0). */
  remainingMargin: number
}

export function calcDecreaseMarginRelease(
  input: DecreaseMarginReleaseInput
): DecreaseMarginReleaseResult {
  const {
    margin,
    positionSize,
    entryPrice,
    markPrice,
    isLong,
    imfFraction,
    realizedPnl,
    fee,
  } = input

  const closeSize = Math.min(
    Math.max(input.closeSize, 0),
    Math.max(positionSize, 0)
  )
  const closeRatio = positionSize > 0 ? closeSize / positionSize : 0
  const restSize = positionSize - closeSize
  const sideSign = isLong ? 1 : -1

  // Proportional share of the post-funding margin (= old preview, = engine's
  // `calc_signed_margin_release`). Signed: a funding deficit can make it negative.
  const proportional = margin * closeRatio

  // Rest of the position valued at the mark (mirrors `ImrFloor::new`).
  const restUpnl = (markPrice - entryPrice) * restSize * sideSign
  const restImr = restSize * markPrice * imfFraction

  const keepsRestAtImr = margin + restUpnl - restImr
  const creditsNothing = fee - realizedPnl

  const released = Math.min(
    proportional,
    Math.max(keepsRestAtImr, creditsNothing)
  )

  return {
    released: Math.max(0, released),
    remainingMargin: Math.max(0, margin - released),
  }
}
