"use client"

import { useAppKit } from "@reown/appkit/react"
import { useConnection } from "wagmi"
import { useAuthContext } from "@/lib/providers/AuthProvider"
import { useSignInRequest } from "@/lib/stores/useSignInRequest"

/**
 * The call to action for a user with no session. No wallet: "Connect" opens the
 * wallet modal. Wallet but no session: "Sign In" asks for the signature, since
 * the modal would only show its account view. Shared by the trade form and
 * Staking so the two can't disagree.
 */
export function useConnectCta() {
  const { address } = useConnection()
  const { isAuthReady, isRefreshing } = useAuthContext()
  const { open } = useAppKit()
  const requestSignIn = useSignInRequest((s) => s.requestSignIn)

  return {
    label: address ? "Sign In" : "Connect",
    // A session may still be restoring; don't ask for a needless signature.
    disabled: !!address && (!isAuthReady || isRefreshing),
    onClick: () => (address ? requestSignIn() : open()),
  }
}
