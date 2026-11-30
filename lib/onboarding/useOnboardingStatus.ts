"use client"

import { useMemo } from "react"
import { useConnection } from "wagmi"
import { useAuthContext } from "@/lib/providers/AuthProvider"
import { useAccount } from "@/lib/hooks/useAccount"
import { useDepositHistory } from "@/lib/hooks/useDepositHistory"
import { useWithdrawalHistory } from "@/lib/hooks/useWithdrawalHistory"
import { usePerpOrderHistory } from "@/lib/hooks/usePerpOrderHistory"
import { usePendingDepositStore } from "@/lib/stores/usePendingDepositStore"
import { useOpenOrdersStore } from "@/lib/stores/useOpenOrdersStore"
import type { OnboardingStatus } from "@/lib/onboarding/status"
import { useWalletHasUsdc } from "@/lib/onboarding/useWalletUsdc"
import { useOnboardingStore } from "@/lib/onboarding/store"

/**
 * Read-only view of the user's onboarding progress, built from the app's
 * existing queries — no endpoint of its own — plus the one local signal
 * (Explorer link clicked). Those queries already
 * refresh at the right moments (order / withdraw mutations invalidate them,
 * deposit history polls while a deposit is pending), so the checklist just
 * follows along. "Ordered" only needs the order to exist: placing one
 * refetches order history and open orders right away, fill or no fill.
 *
 * Returns `owner`, the key the checklist's local cache is stored under
 * (`null` until the user is signed in).
 */
export function useOnboardingStatus(): {
  status: OnboardingStatus
  owner: string | null
} {
  const { isAuthenticated } = useAuthContext()
  const { address: walletAddress } = useConnection()
  const { data: accountData } = useAccount()
  const { data: depositPages } = useDepositHistory()
  const { data: withdrawalPages } = useWithdrawalHistory()
  const { data: orderHistory } = usePerpOrderHistory()
  const openOrderCount = useOpenOrdersStore((s) => s.orders.length)
  const pendingDeposits = usePendingDepositStore((s) => s.deposits)
  const explorerVisited = useOnboardingStore((s) => s.explorerVisited)
  const walletHasUsdc = useWalletHasUsdc()

  const account = accountData?.accounts?.[0]
  // The wallet behind the session: the account's L1 address (covers XRPL
  // sessions with no wagmi wallet), else the connected EVM wallet.
  const ownerAddress = account?.l1_address ?? walletAddress
  const owner =
    isAuthenticated && ownerAddress ? ownerAddress.toLowerCase() : null

  const status = useMemo<OnboardingStatus>(() => {
    const deposits = depositPages?.pages.flatMap((p) => p.deposits) ?? []
    const withdrawals =
      withdrawalPages?.pages.flatMap((p) => p.withdrawals) ?? []
    const hasBalance = (account?.balances ?? []).some(
      (b) => parseFloat(b.available) > 0
    )
    return {
      connected: isAuthenticated,
      minted: walletHasUsdc === true,
      deposited: deposits.some((d) => d.status === "confirmed"),
      depositPending:
        pendingDeposits.length > 0 ||
        deposits.some((d) => d.status === "pending"),
      // Placing is enough: a resting limit order counts before it fills.
      ordered: (orderHistory?.orders.length ?? 0) > 0 || openOrderCount > 0,
      withdrew: withdrawals.length > 0,
      hasBalance,
      explorerVisited,
    }
  }, [
    isAuthenticated,
    depositPages,
    withdrawalPages,
    orderHistory,
    openOrderCount,
    account,
    pendingDeposits,
    explorerVisited,
    walletHasUsdc,
  ])

  return { status, owner }
}
