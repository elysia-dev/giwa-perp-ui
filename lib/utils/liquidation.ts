import type { OrderBookDetail, Position } from "@/types"
import { MARGIN_TICK, MMF_FRACTION } from "@/lib/constants/scaling"

/**
 * Resolve the maintenance margin fraction (0..1) for a market.
 * Prefers the per-market value the backend exposes on `OrderBookDetail`;
 * falls back to the global constant.
 */
export function mmfFractionOf(
  detail: OrderBookDetail | undefined | null
): number {
  const ticks = detail?.maintenance_margin_fraction
  if (ticks == null || ticks <= 0) return MMF_FRACTION
  return ticks / MARGIN_TICK
}

/**
 * Estimate liquidation price using the same formula the backend uses
 * (mirrors `common::position::margin`):
 *
 *   positionValue = size × markPrice
 *   mm            = positionValue × mmf
 *   equity        = margin + unrealizedFunding
 *   Long  → entry - (equity - mm) / size
 *   Short → entry + (equity - mm) / size
 *
 * `unrealizedFunding` mirrors the liquidation engine, which settles equity as
 * `margin + unrealized_pnl + unrealized_funding` (see ELP-321). Pass the
 * position's `funding_pnl` (signed; negative = paying) so the preview matches
 * the real liquidation point. Defaults to 0 for pre-trade previews (a brand-new
 * order has no accrued funding yet).
 *
 * Returns 0 when inputs are invalid (size ≤ 0).
 *
 * For pre-trade previews use `markPrice = entryPrice` (the order's
 * intended fill price) — that's the best information we have before
 * the trade executes.
 */
export function computeLiquidationPrice(args: {
  side: "Long" | "Short"
  entryPrice: number
  size: number
  margin: number
  markPrice: number
  mmf: number
  unrealizedFunding?: number
}): number {
  const { side, entryPrice, size, margin, markPrice, mmf } = args
  const unrealizedFunding = args.unrealizedFunding ?? 0
  if (size <= 0) return 0
  const positionValue = size * markPrice
  const mm = positionValue * mmf
  const delta = (margin + unrealizedFunding - mm) / size
  return side === "Long" ? entryPrice - delta : entryPrice + delta
}

/**
 * Displayed liquidation price for an OPEN position (Positions tab / chart /
 * Modify-Margin "current" row).
 *
 * Returns the backend `position.liquidation_price` as-is. The liquidation
 * engine computes it from `margin + unrealized_funding` (ELP-519,
 * server/src/position/margin.rs), so unrealized funding is ALREADY included.
 * An earlier `funding / size` correction here (from ELP-321, when the backend
 * omitted funding) now double-counted it — removed.
 */
export function positionLiquidationPrice(position: Position): number {
  return parseFloat(position.liquidation_price)
}
