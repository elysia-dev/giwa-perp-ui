"use client"

// Xaman (XRPL) sign-in modal — the XRP-wallet analogue of the EVM
// "Connect Wallet" flow (ELP-520). Creates a Xaman SignIn payload, shows the
// Xaman-hosted QR + deeplink, and polls until the user signs. On success the
// backend has set the same session cookies as an EVM login, so we just flip the
// shared auth state and let the account query refetch.
//
// Raw fetch (not apiClient) so the 202-pending / 200-success / 401-rejected
// status codes drive the poll loop directly, without apiClient's 401
// auto-refresh (there is no session to refresh yet).

import { useCallback, useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  clearUserScopedQueries,
  useAuthContext,
} from "@/lib/providers/AuthProvider"

const POLL_MS = 2500

type Payload = { uuid: string; deeplink: string; qr_png: string }

export function XamanConnectModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const { setAuthenticated } = useAuthContext()
  const [payload, setPayload] = useState<Payload | null>(null)
  const [status, setStatus] = useState("")
  const poll = useRef<ReturnType<typeof setInterval> | null>(null)

  const stop = useCallback(() => {
    if (poll.current) {
      clearInterval(poll.current)
      poll.current = null
    }
  }, [])

  const begin = useCallback(async () => {
    setStatus("Creating sign-in request…")
    setPayload(null)
    try {
      const res = await fetch("/api/auth/xrpl/signin", { method: "POST" })
      if (!res.ok) throw new Error(`sign-in unavailable (${res.status})`)
      const p: Payload = await res.json()
      setPayload(p)
      setStatus("Scan the QR in Xaman, or open the app, then sign.")

      stop()
      poll.current = setInterval(async () => {
        const r = await fetch(`/api/auth/xrpl/signin/${p.uuid}`, {
          credentials: "include", // so the session Set-Cookie lands on success
        })
        if (r.status === 202) {
          setStatus("Waiting for you to sign in Xaman…")
          return
        }
        stop()
        if (r.status === 200) {
          setStatus("Signed in ✓")
          // Same post-login sequence as the EVM flow: purge stale user-scoped
          // cache, flip auth on, let the account query refetch under the cookie.
          clearUserScopedQueries(queryClient)
          setAuthenticated(true)
          queryClient.invalidateQueries({ queryKey: ["account"] })
          onOpenChange(false)
          return
        }
        setStatus(`Sign-in was cancelled or expired (${r.status}). Try again.`)
        setPayload(null)
      }, POLL_MS)
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`)
    }
  }, [queryClient, setAuthenticated, onOpenChange, stop])

  // Kick off a fresh payload each time the modal opens; tear the poll down on
  // close/unmount so it never runs in the background.
  useEffect(() => {
    if (open) {
      begin()
    } else {
      stop()
      setPayload(null)
      setStatus("")
    }
    return () => stop()
  }, [open, begin, stop])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Connect with Xaman</DialogTitle>
          <DialogDescription>
            Sign in with your XRP Ledger wallet.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          {payload ? (
            <>
              {/* Xaman hosts the QR image — no client QR library needed. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={payload.qr_png}
                alt="Xaman sign-in QR"
                className="h-48 w-48 rounded-lg border border-border bg-white p-1"
              />
              <a
                href={payload.deeplink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full rounded-lg bg-primary px-4 py-2 text-center text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Open in Xaman
              </a>
            </>
          ) : (
            <div className="h-48 w-48 animate-pulse rounded-lg bg-muted" />
          )}
          {status && (
            <p className="text-center text-sm text-muted-foreground">
              {status}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
