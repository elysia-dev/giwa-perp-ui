/**
 * Everything the checklist needs to decide completion, derived from data the
 * app already fetches. The React wiring lives in `useOnboardingStatus`.
 */
export type OnboardingStatus = {
  /** Wallet connected AND signed in (the server knows who the user is). */
  connected: boolean
  /** The wallet holds test USDC (minted from the faucet). */
  minted: boolean
  /** At least one deposit credited (`confirmed`). */
  deposited: boolean
  /** A deposit is on its way (sent on-chain, or detected but not credited). */
  depositPending: boolean
  /** At least one order placed — filled, resting or cancelled alike. */
  ordered: boolean
  /** At least one withdrawal request, whatever its status. */
  withdrew: boolean
  /** Any asset has a positive available balance. */
  hasBalance: boolean
  /** The header's Explorer link has been clicked (local, not server data). */
  explorerVisited: boolean
}
