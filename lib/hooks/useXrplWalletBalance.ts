"use client"

import { useQuery } from "@tanstack/react-query"

/**
 * On-chain XRP balance of a Xaman (XRP Ledger) wallet, read from the ledger via
 * the `/api/xrpl/balance` proxy. This is the XRPL counterpart to the EVM rows'
 * wallet balance in the collateral picker — what the user holds in their Xaman
 * wallet, not their deposited perp collateral.
 *
 * Returns `null` while loading, when there is no XRPL session (no r-address),
 * or when the ledger can't be reached; `0` for an unfunded wallet.
 */
export function useXrplWalletBalance(address?: string | null) {
  return useQuery<number | null>({
    queryKey: ["xrpl-wallet-balance", address],
    enabled: !!address && address.startsWith("r"),
    staleTime: 15_000,
    refetchInterval: 30_000,
    queryFn: async () => {
      const res = await fetch(
        `/api/xrpl/balance?address=${encodeURIComponent(address as string)}`
      )
      if (!res.ok) return null
      const data = await res.json()
      return typeof data?.xrp === "number" ? data.xrp : null
    },
  })
}
