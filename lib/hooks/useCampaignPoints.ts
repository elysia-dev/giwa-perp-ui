"use client"

import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { apiClient } from "@/lib/api/client"
import { useAuthContext } from "@/lib/providers/AuthProvider"
import type {
  CampaignCrxHistoryResponse,
  CampaignDailyPointsResponse,
  CampaignPointHistoryResponse,
  CampaignPointsMeResponse,
  CampaignStakingHistoryResponse,
  CampaignsResponse,
} from "@/types"

// Scale helpers (÷1e6 display conversion) live in lib/points/display.ts.

// 6 per page so each "Load more" click reveals exactly one design row-block.
// Aggregated mode fetches a bigger raw page: the server groups WITHIN the
// fetched page (fills of one order collapse to one row), so a 6-fill page
// could render as a single row and make "Load more" feel broken.
const HISTORY_PAGE_SIZE = 6
const HISTORY_PAGE_SIZE_AGGREGATED = 30

/** Season list — public, no auth. Newest first (server orders by id desc). */
export function useCampaigns() {
  return useQuery({
    queryKey: ["campaigns"],
    queryFn: () => apiClient<CampaignsResponse>("/campaigns"),
    staleTime: 60_000,
  })
}

/** The logged-in user's total points in a campaign (TOTAL POINTS card). */
export function useMyCampaignPoints(campaignId: number | null) {
  const { isAuthenticated } = useAuthContext()
  return useQuery({
    queryKey: ["campaign-points-me", campaignId],
    queryFn: () =>
      apiClient<CampaignPointsMeResponse>(
        `/campaigns/${campaignId}/points/me`,
        { auth: true }
      ),
    enabled: isAuthenticated && campaignId != null,
  })
}

/** Per-day point sums (zero-filled by the server) for the daily chart. */
export function useMyCampaignDailyPoints(campaignId: number | null) {
  const { isAuthenticated } = useAuthContext()
  return useQuery({
    queryKey: ["campaign-points-daily", campaignId],
    queryFn: () =>
      apiClient<CampaignDailyPointsResponse>(
        `/campaigns/${campaignId}/points/daily`,
        { auth: true }
      ),
    enabled: isAuthenticated && campaignId != null,
  })
}

/** The user's point ledger, newest first, keyset-paginated via `before`.
 *  With `aggregate`, the server merges partial fills of the same order
 *  (need_aggregate — same UX as the trade-history toggle). */
export function useCampaignPointHistory(
  campaignId: number | null,
  aggregate = false
) {
  const { isAuthenticated } = useAuthContext()
  const pageSize = aggregate ? HISTORY_PAGE_SIZE_AGGREGATED : HISTORY_PAGE_SIZE
  return useInfiniteQuery({
    queryKey: ["campaign-point-history", campaignId, { aggregate }],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(pageSize) })
      if (pageParam != null) params.set("before", String(pageParam))
      if (aggregate) params.set("need_aggregate", "true")
      return apiClient<CampaignPointHistoryResponse>(
        `/campaigns/${campaignId}/points/history?${params}`,
        { auth: true }
      )
    },
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => {
      // `next_before: null` means exhausted.
      if (lastPage.next_before == null) return undefined
      // Short-page early exit is only valid on RAW pages: an aggregated
      // page is grouped after fetching, so fewer entries than the limit
      // says nothing about whether older fills remain.
      if (!aggregate && lastPage.entries.length < pageSize) return undefined
      return lastPage.next_before
    },
    enabled: isAuthenticated && campaignId != null,
  })
}

/** Daily staking-point snapshots, newest first. Keyset cursor is a PAIR
 *  (day + vault) because a holder in several vaults has several rows per
 *  day — both halves must be echoed back. Enable only when the campaign's
 *  `sources.staking` is true. */
export function useMyStakingPointHistory(
  campaignId: number | null,
  enabled: boolean
) {
  const { isAuthenticated } = useAuthContext()
  return useInfiniteQuery({
    queryKey: ["campaign-staking-history", campaignId],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "50" })
      if (pageParam) {
        params.set("before", pageParam.before)
        params.set("before_vault_id", String(pageParam.beforeVaultId))
      }
      return apiClient<CampaignStakingHistoryResponse>(
        `/campaigns/${campaignId}/points/staking-history?${params}`,
        { auth: true }
      )
    },
    initialPageParam: undefined as
      | { before: string; beforeVaultId: number }
      | undefined,
    getNextPageParam: (last) =>
      last.next_before != null && last.next_before_vault_id != null
        ? {
            before: last.next_before,
            beforeVaultId: last.next_before_vault_id,
          }
        : undefined,
    enabled: isAuthenticated && campaignId != null && enabled,
  })
}

/** The caller's CRX grant for this season (zero or one entry). */
export function useMyCrxHistory(campaignId: number | null, enabled: boolean) {
  const { isAuthenticated } = useAuthContext()
  return useQuery({
    queryKey: ["campaign-crx-history", campaignId],
    queryFn: () =>
      apiClient<CampaignCrxHistoryResponse>(
        `/campaigns/${campaignId}/points/crx-history`,
        { auth: true }
      ),
    enabled: isAuthenticated && campaignId != null && enabled,
  })
}
