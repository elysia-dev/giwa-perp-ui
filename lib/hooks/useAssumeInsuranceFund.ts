"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api/client"

// Response of `POST /api/v1/admin/insurance/assume` (ELP-696 / ELP-325).
//
// This replaces the removed password login `POST /auth/admin/insurance-login`.
// It is a SESSION SWAP, not a login: on success the `access_token` httpOnly
// cookie becomes a short (≈5 min) token that acts as the Insurance Fund
// (uid = 1), while the `refresh_token` stays the admin's own — so exiting is a
// single `/auth/refresh`, not a fresh login. No request body: the admin is
// already signed in (wallet signature) and whitelisted, so `AdminGuard` on the
// cookie is the whole authorization.
export interface AssumeInsuranceFundResponse {
  acting_as: string
  assumed_by: string
  expires_in: number
}

// sessionStorage key holding the assume-session expiry (epoch ms). Written on a
// successful assume and read by the header to show the "acting as IF" Exit
// control. This is a UI hint only — the httpOnly cookie is the real authority;
// a stale flag at worst shows an Exit button that harmlessly refreshes back to
// the admin session.
export const ASSUME_EXPIRY_KEY = "@if-assume-expiry"

export function useAssumeInsuranceFund() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      apiClient<AssumeInsuranceFundResponse>("/admin/insurance/assume", {
        method: "POST",
        auth: true,
      }),
    onSuccess: (res) => {
      try {
        sessionStorage.setItem(
          ASSUME_EXPIRY_KEY,
          String(Date.now() + res.expires_in * 1000)
        )
      } catch {
        // sessionStorage can throw in private mode — the Exit banner just won't
        // show; the assume itself (cookie) still took effect.
      }
      // The access cookie now acts as uid = 1, so every user-scoped view must
      // refetch as the fund. A full reload is the ticket's prescribed path and
      // the simplest way to re-run every query + WS under the new identity;
      // invalidating ["account"] first keeps the pre-reload frame from flashing
      // the admin's own account.
      queryClient.invalidateQueries({ queryKey: ["account"] })
      window.location.reload()
    },
  })
}

// Exit the assume session and return to the admin's own session.
//
// Forces a real `/auth/refresh` round-trip — NOT the shared `refreshToken()`
// helper in client.ts, which short-circuits when a refresh "just succeeded" and
// would leave the assume access-token in place. The refresh mints a fresh ADMIN
// access_token from the admin's untouched refresh_token; we then clear the UI
// flag and reload back into the admin session.
export async function exitAssumeSession(): Promise<void> {
  try {
    await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    })
  } finally {
    try {
      sessionStorage.removeItem(ASSUME_EXPIRY_KEY)
    } catch {
      // ignore — the reload re-reads an absent/expired flag either way.
    }
    window.location.reload()
  }
}
