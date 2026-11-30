"use client"

import { useQuery } from "@tanstack/react-query"
import { useConnection } from "wagmi"
import { apiClient, ApiError } from "@/lib/api/client"
import { useAuthContext } from "@/lib/providers/AuthProvider"

// Is the current session an admin? (ELP-696)
//
// Probed against a READ-ONLY admin endpoint — `GET /api/v1/admin/insurance-fund`
// (`admin_insurance_fund_balance`), behind `AdminGuard`: 200 ⇒ admin, 403 ⇒ not.
// The call has no side effects (it only reads the fund's balance).
//
// Chosen over trusting a client-held login `role`: after a cookie-restored
// reload there IS no login response (AuthProvider rebuilds auth from the
// `logged_in` cookie, not a role), so a stored role would be blank on refresh.
// Probing asks the actual authority every time and also stays correct inside an
// assume session (AdminGuard authorizes on `assumed_by`).
//
// Keyed by `address` so switching to a non-admin wallet can't keep serving a
// cached `true` from the previous (admin) wallet.
export function useIsAdmin(): boolean {
  const { isAuthenticated } = useAuthContext()
  const { address } = useConnection()

  const { data } = useQuery({
    queryKey: ["is-admin", address],
    queryFn: async () => {
      try {
        await apiClient("/admin/insurance-fund", { auth: true })
        return true
      } catch (e) {
        // 403 ⇒ definitively not an admin. A 401 is already handled by
        // apiClient's refresh+retry; anything else that still bubbles up means
        // we can't confirm admin, so fail closed (hide the entry).
        if (e instanceof ApiError && e.status === 403) return false
        return false
      }
    },
    enabled: isAuthenticated && !!address,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  return data === true
}
