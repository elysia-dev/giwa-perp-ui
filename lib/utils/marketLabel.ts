/**
 * Display label for a server market name — "BTC-PERP-EL" → "BTC-EL".
 *
 * Server market names are API keys and never change; DISPLAY bases can.
 * SPY trades as SPY-PERP-EL on the engine but is presented as "US500"
 * everywhere in the UI (design 2026-09-08), so the base is mapped here —
 * the one place every history tab, modal, and toast resolves labels from.
 */
const BASE_DISPLAY_OVERRIDES: Record<string, string> = {
  SPY: "US500",
}

// Inverse of BASE_DISPLAY_OVERRIDES (display base → server base), derived so
// the two can never drift. Used to resolve a display URL slug back to the
// server market name.
const DISPLAY_BASE_TO_SERVER: Record<string, string> = Object.fromEntries(
  Object.entries(BASE_DISPLAY_OVERRIDES).map(([server, display]) => [
    display,
    server,
  ])
)

export function marketDisplayLabel(market: string): string {
  const stripped = market.replace("-PERP", "")
  const [base, ...rest] = stripped.split("-")
  const mapped = BASE_DISPLAY_OVERRIDES[base] ?? base
  return [mapped, ...rest].join("-")
}

/**
 * Canonical display symbol / URL slug for a server market name — the FULL
 * form with "-PERP-<collateral>" kept, only the base aliased:
 *   "SPY-PERP-EL" → "US500-PERP-EL"   (base SPY presented as US500)
 *   "BTC-PERP-EL" → "BTC-PERP-EL"     (un-aliased, unchanged)
 * This is what we show in the chart header and put in the /trade/<...> URL,
 * while the server name stays the API key. Distinct from
 * {@link marketDisplayLabel}, which drops "-PERP" for compact table labels.
 */
export function marketDisplaySymbol(market: string): string {
  const [base, ...rest] = market.split("-")
  const mapped = BASE_DISPLAY_OVERRIDES[base] ?? base
  return [mapped, ...rest].join("-")
}

/**
 * Reverse of {@link marketDisplaySymbol}: resolve a URL slug (display form)
 * back to the server market name used for store/API lookups.
 *   "US500-PERP-EL" → "SPY-PERP-EL"
 * Already-internal names and un-aliased markets pass through unchanged
 * ("SPY-PERP-EL", "BTC-PERP-EL" → same), so both the new display slug AND an
 * old bookmark of the internal name still resolve to a live pair.
 */
export function serverMarketName(slug: string): string {
  const [base, ...rest] = slug.split("-")
  const mapped = DISPLAY_BASE_TO_SERVER[base.toUpperCase()] ?? base
  return [mapped, ...rest].join("-")
}
