"use client"

// XRPL withdraw modal (ELP-520) — the XRP-collateral counterpart to the EVM
// withdraw-modal and the sibling of xrpl-deposit-modal. There is nothing for
// the user to sign: the backend locks the amount in the engine, an admin
// reviews it (every withdrawal starts as `pending_approval`), and the server's
// XRPL loop then signs from the deposit wallet, submits and confirms the
// Payment. So this is a plain form → request → "awaiting approval" flow; the
// Withdrawals history tab is where the tx hash shows up once it is on-ledger.
//
// All form state lives in `WithdrawForm`, which is mounted only while the
// dialog is open — so every open starts fresh and the destination initialises
// from the login address without any reset/prefill effects.

import { useCallback, useEffect, useMemo, useState } from "react"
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
import { apiClient } from "@/lib/api/client"
import { useAccount } from "@/lib/hooks/useAccount"
import { ASSET_IDS } from "@/lib/constants/assets"

type Phase = "form" | "submitting" | "done"

interface XrplWithdrawResponse {
  id: number
  destination: string
  amount: string
  status: string
}

// Server-side minimum: the internal XRP peg is $1 and MIN_AMOUNT is $10.
const MIN_XRP = 10
// Shape check only (r-prefix, 25–35 chars of the XRPL base58 alphabet); the
// server does the real base58check validation.
const CLASSIC_ADDRESS_RE = /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/

export function XrplWithdrawModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Withdraw XRP</DialogTitle>
          <DialogDescription>
            Send XRP from your account to an XRP Ledger address.
          </DialogDescription>
        </DialogHeader>
        {open && <WithdrawForm onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function WithdrawForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const account = useAccount()
  const me = account.data?.accounts?.[0]
  const [amount, setAmount] = useState("")
  // Defaults to the XRPL wallet the user signed in with. For a wallet linked
  // to an account with an EVM address that is `signed_in_with`, not
  // `l1_address`.
  const [destination, setDestination] = useState(
    () =>
      [me?.signed_in_with, me?.l1_address].find((a) => a?.startsWith("r")) ?? ""
  )
  const [error, setError] = useState("")
  const [phase, setPhase] = useState<Phase>("form")
  const [result, setResult] = useState<XrplWithdrawResponse | null>(null)

  const xrpAvailable = useMemo(() => {
    const a = account.data?.accounts?.[0]?.balances?.find(
      (b) => b.asset_id === ASSET_IDS.XRP
    )?.available
    return a != null ? parseFloat(a) : null
  }, [account.data])

  const validate = useCallback((): string | null => {
    const n = Number(amount)
    if (!amount.trim() || !Number.isFinite(n) || n <= 0) {
      return "Enter a valid XRP amount"
    }
    if (n < MIN_XRP) return `Minimum withdrawal is ${MIN_XRP} XRP`
    if (xrpAvailable != null && n > xrpAvailable + 1e-9) {
      return "Insufficient available balance"
    }
    if (!CLASSIC_ADDRESS_RE.test(destination.trim())) {
      return "Enter a valid XRP Ledger address (starts with r)"
    }
    return null
  }, [amount, destination, xrpAvailable])

  const submit = useCallback(async () => {
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setError("")
    setPhase("submitting")
    try {
      const res = await apiClient<XrplWithdrawResponse>(
        "/account/xrpl/withdraw",
        {
          method: "POST",
          body: { amount: amount.trim(), destination: destination.trim() },
          auth: true,
        }
      )
      setResult(res)
      setPhase("done")
      // The amount moved available → locked, and a new history row exists.
      queryClient.invalidateQueries({ queryKey: ["account"] })
      queryClient.invalidateQueries({ queryKey: ["withdrawal-history"] })
    } catch (e) {
      setError((e as Error).message || "Withdrawal request failed")
      setPhase("form")
    }
  }, [amount, destination, validate, queryClient])

  // Auto-close a moment after the request is accepted (same feel as deposit).
  useEffect(() => {
    if (phase !== "done") return
    const t = setTimeout(onClose, 1800)
    return () => clearTimeout(t)
  }, [phase, onClose])

  const setMax = () => {
    if (xrpAvailable == null) return
    // Floor to 6 dp (drops) so "Max" never exceeds the available balance.
    setAmount((Math.floor(xrpAvailable * 1e6) / 1e6).toString())
  }

  if (phase === "done") {
    return (
      <div className="flex flex-col items-center gap-3 py-6">
        <CheckCircle2 className="h-12 w-12 text-success" />
        <p className="text-center text-sm font-medium">
          Withdrawal requested — awaiting approval
        </p>
        {result && (
          <p className="text-center text-xs text-muted-foreground">
            {Number(result.amount).toLocaleString("en-US", {
              maximumFractionDigits: 6,
            })}{" "}
            XRP to{" "}
            <span className="break-all font-mono">{result.destination}</span>
          </p>
        )}
      </div>
    )
  }

  const submitting = phase === "submitting"
  return (
    <div className="flex flex-col gap-3 py-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">Available</span>
        <span>
          {xrpAvailable != null
            ? xrpAvailable.toLocaleString("en-US", { maximumFractionDigits: 6 })
            : "-"}{" "}
          XRP
        </span>
      </div>

      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Amount (XRP)
        <div className="flex items-center gap-2">
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            disabled={submitting}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            placeholder={`min ${MIN_XRP}`}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={setMax}
            disabled={xrpAvailable == null || submitting}
          >
            Max
          </Button>
        </div>
      </label>

      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Destination
        <input
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          spellCheck={false}
          disabled={submitting}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground"
          placeholder="r..."
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Defaults to the wallet you logged in with. Every withdrawal is reviewed
        before it is sent, so it can take up to 48 hours.
      </p>

      {error && <p className="text-center text-sm text-destructive">{error}</p>}

      <Button
        onClick={submit}
        disabled={submitting}
        size="sm"
        className="w-full"
      >
        {submitting ? (
          <span className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Requesting…
          </span>
        ) : (
          "Request withdrawal"
        )}
      </Button>
    </div>
  )
}
