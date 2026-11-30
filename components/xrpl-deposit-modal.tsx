"use client"

// XRPL deposit modal (ELP-520) — the XRP-collateral counterpart to the EVM
// deposit-modal. Instead of an ERC-20 approve + contract call, it creates a
// Xaman Payment payload to the deposit wallet; the user signs it in Xaman (their
// wallet is the sender), sending XRP that the backend ingester attributes to
// their account and credits. Deposit-only — withdrawal is a later step.
//
// After the payload is shown it enters a "waiting" phase: there is no on-chain
// receipt to await (the signer submits from Xaman), so we watch the account's
// XRP balance and treat an increase as the deposit landing — then show a success
// state and auto-close, mirroring the EVM modal's approve→deposit→credited flow.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { CheckCircle2, Loader2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useAccount } from "@/lib/hooks/useAccount"
import { ASSET_IDS } from "@/lib/constants/assets"

type Payload = { uuid: string; deeplink: string; qr_png: string }
type Phase = "form" | "waiting" | "done"

// How often to re-poll the account while waiting for the credit to land.
const POLL_MS = 4000

export function XrplDepositModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const account = useAccount()
  const [address, setAddress] = useState<string | null>(null)
  const [network, setNetwork] = useState("")
  const [amount, setAmount] = useState("25")
  const [payload, setPayload] = useState<Payload | null>(null)
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState(false)
  const [phase, setPhase] = useState<Phase>("form")
  const [gained, setGained] = useState<number | null>(null)
  // Balance at the moment waiting begins — the first reading AFTER we start
  // waiting, so an already-loaded prior balance can't be misread as a credit.
  const baselineRef = useRef<number | null>(null)

  const xrpBalance = useMemo(() => {
    const a = account.data?.accounts?.[0]?.balances?.find(
      (b) => b.asset_id === ASSET_IDS.XRP
    )?.available
    return a != null ? parseFloat(a) : null
  }, [account.data])

  // Reset on open/close; fetch the deposit address when opening.
  useEffect(() => {
    if (!open) {
      setPayload(null)
      setStatus("")
      setPhase("form")
      setGained(null)
      baselineRef.current = null
      return
    }
    fetch("/api/deposit/xrpl/info")
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        if (info) {
          setAddress(info.address ?? null)
          setNetwork(info.network ?? "")
        }
      })
      .catch(() => {})
  }, [open])

  const createDeposit = useCallback(async () => {
    setBusy(true)
    setStatus("Creating deposit request…")
    setPayload(null)
    try {
      const res = await fetch("/api/deposit/xrpl/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error ?? `request failed (${res.status})`)
      }
      const p = await res.json()
      setPayload({ uuid: p.uuid, deeplink: p.deeplink, qr_png: p.qr_png })
      // Enter waiting; the balance-watch effects below set the baseline from the
      // first reading and close the modal once the credit lands.
      baselineRef.current = null
      setPhase("waiting")
      setStatus("")
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`)
      setPhase("form")
    } finally {
      setBusy(false)
    }
  }, [amount])

  // While waiting, keep re-polling the account so the credit is noticed live.
  useEffect(() => {
    if (phase !== "waiting") return
    queryClient.invalidateQueries({ queryKey: ["account"] })
    const id = setInterval(
      () => queryClient.invalidateQueries({ queryKey: ["account"] }),
      POLL_MS
    )
    return () => clearInterval(id)
  }, [phase, queryClient])

  // Set the baseline from the first reading during waiting, then treat any
  // increase as the deposit landing.
  useEffect(() => {
    if (phase !== "waiting" || xrpBalance == null) return
    if (baselineRef.current == null) {
      baselineRef.current = xrpBalance
      return
    }
    if (xrpBalance > baselineRef.current + 1e-9) {
      setGained(xrpBalance - baselineRef.current)
      setPhase("done")
      // Refresh the Deposits history so the new row is there when the user opens
      // that tab (it otherwise only refetches on tab click / pending-poll).
      queryClient.invalidateQueries({ queryKey: ["deposit-history"] })
    }
  }, [xrpBalance, phase, queryClient])

  // Auto-close a moment after the credit lands.
  useEffect(() => {
    if (phase !== "done") return
    const t = setTimeout(() => onOpenChange(false), 1800)
    return () => clearTimeout(t)
  }, [phase, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Deposit XRP</DialogTitle>
          <DialogDescription>
            Send XRP from your Xaman wallet to fund your account.
          </DialogDescription>
        </DialogHeader>

        {phase === "done" ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <CheckCircle2 className="h-12 w-12 text-success" />
            <p className="text-center text-sm font-medium">
              Deposit complete
              {gained != null
                ? ` — +${gained.toLocaleString("en-US", {
                    maximumFractionDigits: 6,
                  })} XRP`
                : ""}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 py-1">
            <div className="text-xs text-muted-foreground">
              Deposit wallet{network ? ` (${network})` : ""}:{" "}
              <span className="break-all font-mono text-foreground">
                {address ?? "not configured"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Send from the wallet you logged in with, so the deposit is
              credited to your account.
            </p>

            {phase === "form" && (
              <div className="flex items-center gap-2">
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="decimal"
                  className="w-32 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  placeholder="XRP amount"
                />
                <Button
                  onClick={createDeposit}
                  disabled={!address || busy}
                  size="sm"
                >
                  Deposit via Xaman
                </Button>
              </div>
            )}

            {payload && (
              <div className="flex flex-col items-center gap-3 pt-1">
                {/* Xaman hosts the QR image — no client QR library needed. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={payload.qr_png}
                  alt="Xaman payment QR"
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
              </div>
            )}

            {phase === "waiting" && (
              <div className="flex items-center justify-center gap-2 pt-1 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  Sign {amount} XRP in Xaman — waiting for the deposit to
                  arrive…
                </span>
              </div>
            )}
            {status && (
              <p className="text-center text-sm text-muted-foreground">
                {status}
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
