import { useCallback } from "react"
import { useAccountIndex } from "@/lib/hooks/useAccount"
import { useAuthContext } from "@/lib/providers/AuthProvider"

/**
 * The explorer lands on its home page and runs its own onboarding tour; a
 * `?user_id=` there unlocks the "My transactions" tab and points the tour at
 * the user's own L2 txs. `user_id` is the account index (`users.id`), the
 * same id every L2 tx row already carries publicly.
 */
export function withExplorerAccount(
  href: string,
  accountIndex: number | null
): string {
  if (accountIndex == null) return href
  const url = new URL(href)
  url.searchParams.set("user_id", String(accountIndex))
  return url.toString()
}

/** Signed in → explorer links carry the account; otherwise they stay as-is. */
export function useExplorerHref(): (href: string) => string {
  const { isAuthenticated } = useAuthContext()
  const accountIndex = useAccountIndex()
  const account = isAuthenticated ? accountIndex : null
  return useCallback((href) => withExplorerAccount(href, account), [account])
}
