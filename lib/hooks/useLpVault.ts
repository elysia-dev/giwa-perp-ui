"use client"

// LP vault (server ELP-505/535/548) — the staking page's backend.
//
// Endpoints:
//   GET  /lp-vault/vaults         public — id/asset/status/total_shares/nav
//   GET  /lp-vault/shares         auth   — caller's holdings across vaults
//   GET  /lp-vault/history        auth   — caller's per-op ledger, keyset-paged
//   POST /lp-vault/deposit|redeem auth
//
// The vault id is DISCOVERED from /lp-vault/vaults (ELP-548) — ids differ
// per environment (dev 127, staging 133, …), so nothing is hardcoded.
//
// Units: internal scale is 1 EL = 1_000_000 (NOTIONAL_SCALE). Deposit
// `amount` is HUMAN units as a string; shares/principal/nav come back
// internal-scaled. Phase 1 mints at par (1 share per internal unit), so
// redeeming N EL burns N × 1e6 shares.
//
// ⚠️ No replay protection (idempotency_key is accepted-and-ignored server
// side): a resend after a lost response is a second real operation.
// Mutations never auto-retry; refetch shares instead of resubmitting.

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { apiClient } from "@/lib/api/client"
import { useAuthContext } from "@/lib/providers/AuthProvider"
import { ASSET_IDS } from "@/lib/constants/assets"

/** 1 EL in internal units (server NOTIONAL_SCALE). */
export const VAULT_UNIT = 1_000_000

export interface VaultInfo {
  vault_id: number
  asset_id: number
  status: string
  /** u128-as-string, internal-scaled. */
  total_shares: string
  /** Vault equity, internal units — ÷ VAULT_UNIT for EL. */
  nav: string
  last_nav_at: string | null
}

export interface VaultShareInfo {
  vault_id: number
  /** u128 as a string — exceeds JSON number precision. */
  shares: string
  /** Internal units contributed, net of burns. */
  principal: number
  /** RFC 3339; the hold period runs from here. */
  entry_at: string
  /** RFC 3339; redeeming is refused before this moment. */
  burnable_at: string
}

export interface VaultOpResponse {
  shares: string
  assets: number
  holder_shares: string
  total_shares: string
}

/** One ledger row from GET /lp-vault/history (server ELP-535). */
export interface LpVaultOpInfo {
  /** Paging cursor — pass the last row's id as from_id for the next page. */
  id: number
  vault_id: number
  user_id: number
  kind: "deposit" | "redeem"
  /** Collateral moved, internal units (÷ VAULT_UNIT for EL). */
  assets: number
  shares: string
  shares_after: string
  total_shares_after: string
  nav_after: string
  /** RFC 3339 — when the op became durable (outbox drain), not when accepted. */
  created_at: string
}

export interface LpVaultHistoryPage {
  ops: LpVaultOpInfo[]
  /** Present only when the page was full; an empty next page means the end. */
  next_from_id: number | null
}

/** All vaults — public, no auth. Also the source of protocol totals (nav). */
export function useVaults() {
  return useQuery({
    queryKey: ["lpVaults"],
    queryFn: () => apiClient<VaultInfo[]>("/lp-vault/vaults"),
    refetchInterval: 30_000,
  })
}

/** The active EL vault for this environment (dev 127, staging 133, …). */
export function useElVault(): VaultInfo | undefined {
  const { data } = useVaults()
  return data?.find((v) => v.asset_id === ASSET_IDS.EL && v.status === "active")
}

export function useVaultShares() {
  const { isAuthenticated } = useAuthContext()
  return useQuery({
    queryKey: ["lpVaultShares"],
    queryFn: () =>
      apiClient<VaultShareInfo[]>("/lp-vault/shares", { auth: true }),
    enabled: isAuthenticated,
    refetchInterval: 30_000,
  })
}

/**
 * Holder history for one vault, newest first, keyset-paged. A just-accepted
 * op is absent until the outbox drains (normally ms) — mutations schedule a
 * short delayed refetch on top of the immediate invalidation.
 */
export function useVaultHistory(vaultId: number | undefined) {
  const { isAuthenticated } = useAuthContext()
  return useInfiniteQuery({
    queryKey: ["lpVaultHistory", vaultId],
    queryFn: ({ pageParam }) =>
      apiClient<LpVaultHistoryPage>(
        `/lp-vault/history?vault_id=${vaultId}` +
          (pageParam ? `&from_id=${pageParam}` : ""),
        { auth: true }
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.next_from_id ?? undefined,
    enabled: isAuthenticated && vaultId != null,
    refetchInterval: 30_000,
  })
}

function useVaultMutation(path: "/lp-vault/deposit" | "/lp-vault/redeem") {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiClient<VaultOpResponse>(path, { method: "POST", body, auth: true }),
    retry: false, // no server-side replay protection — never resend blindly
    onSuccess: () => {
      // Balances live on the unified /account query; shares/vault totals on
      // their own keys.
      queryClient.invalidateQueries({ queryKey: ["account"] })
      queryClient.invalidateQueries({ queryKey: ["lpVaultShares"] })
      queryClient.invalidateQueries({ queryKey: ["lpVaults"] })
      // History reads the DB ledger, which trails the engine by the outbox
      // drain (normally ms) — refetch now AND shortly after, so the new row
      // appears without waiting for the 30s poll.
      queryClient.invalidateQueries({ queryKey: ["lpVaultHistory"] })
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["lpVaultHistory"] })
      }, 2_000)
    },
  })
}

export function useVaultDeposit() {
  const mutation = useVaultMutation("/lp-vault/deposit")
  return {
    ...mutation,
    deposit: (vaultId: number, amountEl: number) =>
      mutation.mutateAsync({
        vault_id: vaultId,
        amount: String(amountEl),
      }),
  }
}

export function useVaultRedeem() {
  const mutation = useVaultMutation("/lp-vault/redeem")
  return {
    ...mutation,
    redeem: (vaultId: number, amountEl: number) =>
      mutation.mutateAsync({
        vault_id: vaultId,
        // Par pricing (phase 1): EL → shares is ×1e6. BigInt so large stakes
        // don't lose precision through a float.
        shares: (
          BigInt(Math.round(amountEl * 100)) * BigInt(VAULT_UNIT / 100)
        ).toString(),
      }),
  }
}
