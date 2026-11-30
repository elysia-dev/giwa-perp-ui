import posthog from "posthog-js"

// Centralized PostHog product-analytics helpers. Mirrors lib/analytics/ga.ts:
//
//   • No-op wherever NEXT_PUBLIC_POSTHOG_KEY is unset (local dev / previews
//     without a key) — every helper early-returns, so call sites stay thin and
//     calling them off-config is harmless.
//   • Analytics can never break app flow — any throw is swallowed.
//   • The wallet-address policy lives in ONE place (identify + `common`): the
//     lowercased address is the join key to on-chain data (deposits, trades).
//
// GA (lib/analytics/ga.ts) stays for aggregate marketing/traffic; PostHog is the
// wallet-keyed product funnel (connect → deposit → first trade). The two run in
// parallel and don't share state.
//
// The project API key (phc_…) is a PUBLIC, client-side token by design (it ships
// in the browser bundle), so exposing it via NEXT_PUBLIC_ is expected — it is
// NOT the secret "Personal API key".

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com"

let ready = false

/** Initialize once on the client. Safe to call repeatedly (guarded). */
export function initPostHog() {
  if (ready || typeof window === "undefined" || !KEY) return
  try {
    posthog.init(KEY, {
      api_host: HOST,
      // Only materialize a person profile once a wallet is identified; keeps the
      // free-tier event quota off anonymous sessions.
      person_profiles: "identified_only",
      capture_pageview: true,
      capture_pageleave: true,
      // Explicit named events only (the funnel below) — autocapture would bury
      // the funnel in incidental clicks.
      autocapture: false,
    })
    ready = true
  } catch {
    // never let analytics init surface to the user
  }
}

function capture(event: string, props: Record<string, unknown> = {}) {
  if (!KEY) return
  try {
    posthog.capture(event, props)
  } catch {
    // swallow — analytics must not break app flow
  }
}

// Wallets excluded from product analytics, supplied per-deploy via
// NEXT_PUBLIC_INTERNAL_WALLETS (comma-separated addresses). Lowercased to match
// the distinct_id; empty when the env var is unset.
const INTERNAL_WALLETS = new Set<string>(
  (process.env.NEXT_PUBLIC_INTERNAL_WALLETS ?? "")
    .split(",")
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
)

/**
 * Tie the current browser's events to a wallet. Lowercased so one wallet never
 * splits across casings. Call on connect; re-identify is cheap and idempotent.
 *
 * Wallets listed in NEXT_PUBLIC_INTERNAL_WALLETS get a `is_internal: true`
 * person property so they can be filtered out of every insight — automatically,
 * the moment they connect. PostHog filter: `is_internal is not set`.
 */
export function identifyWallet(address: string | undefined) {
  if (!address || !KEY) return
  try {
    const w = address.toLowerCase()
    posthog.identify(w)
    if (INTERNAL_WALLETS.has(w)) {
      posthog.setPersonProperties({ is_internal: true })
    }
  } catch {
    // swallow
  }
}

/**
 * Register super properties attached to EVERY subsequent event, so the common
 * params (chain_id, wallet_type) ride on all events without threading them
 * through each call. `wallet` itself is already the distinct_id (see
 * `identifyWallet`), so it is present on every event without registering.
 * Called at connect.
 */
export function registerSessionProps(p: {
  chainId?: number
  walletType?: string
}) {
  if (!KEY) return
  try {
    posthog.register({ chain_id: p.chainId, wallet_type: p.walletType })
  } catch {
    // swallow
  }
}

/** Clear the identified person on disconnect/logout so the next wallet starts clean. */
export function resetAnalytics() {
  if (!KEY) return
  try {
    posthog.reset()
  } catch {
    // swallow
  }
}

// ── Balance buckets ────────────────────────────────────────────────────────
// Never send the raw amount — the bucket is enough to judge "had EL / had gas",
// and the exact figure is always recoverable on-chain by the wallet address.
// Boundaries are in EL units; tune them here in one place.
export type BalanceBucket = "0" | "lt_1k" | "1k_10k" | "10k_100k" | "gte_100k"

export function balanceBucket(
  amount: number | undefined | null
): BalanceBucket {
  const n = typeof amount === "number" && Number.isFinite(amount) ? amount : 0
  if (n <= 0) return "0"
  if (n < 1_000) return "lt_1k"
  if (n < 10_000) return "1k_10k"
  if (n < 100_000) return "10k_100k"
  return "gte_100k"
}

// Rough "enough ETH to pay for approve + deposit (2 txs)" gate. The exact
// threshold is a product judgment call — kept here for easy tuning. Compared
// against the wallet's ETH balance in whole ETH.
export const GAS_OK_ETH_THRESHOLD = 0.0015

export function ethGasOk(ethBalance: number | undefined | null): boolean {
  const n =
    typeof ethBalance === "number" && Number.isFinite(ethBalance)
      ? ethBalance
      : 0
  return n >= GAS_OK_ETH_THRESHOLD
}

// ── Common params ──────────────────────────────────────────────────────────
// Every event carries wallet / chain_id / wallet_type when known.
type Common = {
  wallet?: string
  chainId?: number
  walletType?: string
}

function common(c: Common): Record<string, unknown> {
  return {
    wallet: c.wallet?.toLowerCase(),
    chain_id: c.chainId,
    wallet_type: c.walletType,
  }
}

// ── Funnel events ──────────────────────────────────────────────────────────

/** Wallet connected (incl. auto-reconnect on page revisit — see `isReconnect`). */
export function trackWalletConnect(
  p: Common & {
    elBalanceBucket?: BalanceBucket
    ethGasOk?: boolean
    isReconnect: boolean
  }
) {
  capture("wallet_connect", {
    ...common(p),
    el_balance_bucket: p.elBalanceBucket,
    eth_gas_ok: p.ethGasOk,
    is_reconnect: p.isReconnect,
  })
}

/**
 * Login signature (EIP-191 personal_sign) completed and the backend session is
 * set. Transition-only — remove when elysia-perps moves to a pure DEX with no
 * server login.
 */
export function trackSignIn(p: Common) {
  capture("sign_in", common(p))
}

/** Deposit modal opened. */
export function trackDepositOpen(
  p: Common & { elBalanceBucket?: BalanceBucket; ethGasOk?: boolean }
) {
  capture("deposit_open", {
    ...common(p),
    el_balance_bucket: p.elBalanceBucket,
    eth_gas_ok: p.ethGasOk,
  })
}

/** ERC-20 approve: signature requested. */
export function trackApproveRequest(
  p: Common & { amountBucket?: BalanceBucket }
) {
  capture("approve_request", { ...common(p), amount_bucket: p.amountBucket })
}

/** ERC-20 approve: transaction confirmed. */
export function trackApproveSuccess(
  p: Common & { amountBucket?: BalanceBucket }
) {
  capture("approve_success", { ...common(p), amount_bucket: p.amountBucket })
}

/** Deposit: signature requested. */
export function trackDepositRequest(
  p: Common & { amountBucket?: BalanceBucket }
) {
  capture("deposit_request", { ...common(p), amount_bucket: p.amountBucket })
}

/** Deposit: transaction confirmed. */
export function trackDepositSuccess(
  p: Common & { amountBucket?: BalanceBucket; txHash?: string }
) {
  capture("deposit_success", {
    ...common(p),
    amount_bucket: p.amountBucket,
    tx_hash: p.txHash,
  })
}

export type DepositFailReason =
  | "insufficient_el"
  | "insufficient_gas"
  | "user_rejected"
  | "tx_failed"
  | "other"

/** Deposit flow failed or was cancelled. */
export function trackDepositFail(p: Common & { reason: DepositFailReason }) {
  capture("deposit_fail", { ...common(p), reason: p.reason })
}

/** Perp order submitted (accepted by the backend). */
export function trackOrderSubmit(p: Common & { market: string; side: string }) {
  capture("order_submit", { ...common(p), market: p.market, side: p.side })
}

/** First fill notification of the session (once per session is enough). */
export function trackOrderFilled(p: Common & { market: string }) {
  capture("order_filled", { ...common(p), market: p.market })
}

/** Withdrawal requested. */
export function trackWithdrawRequest(
  p: Common & { amountBucket?: BalanceBucket }
) {
  capture("withdraw_request", { ...common(p), amount_bucket: p.amountBucket })
}

/** Button inside the "You need EL to start" guide. */
export type El0GuideButton = "get_el" | "guide"

/** "You need EL to start" guide opened from the Get EL to Trade CTA. */
export function trackEl0GuideView(p: Common) {
  capture("el0_guide_view", common(p))
}

/** A button inside the guide was clicked. */
export function trackEl0GuideClick(p: Common & { button: El0GuideButton }) {
  capture("el0_guide_click", { ...common(p), button: p.button })
}
