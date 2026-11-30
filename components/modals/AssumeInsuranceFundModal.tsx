"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useAssumeInsuranceFund } from "@/lib/hooks/useAssumeInsuranceFund"
import { tradingToast } from "@/lib/utils/toast"

interface AssumeInsuranceFundModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

// ELP-696: replaces the dead password "IF Login" modal (its backend endpoint
// was removed in ELP-325). There is no password — an admin whose wallet is
// already signed in and whitelisted swaps their session to act as the Insurance
// Fund (uid = 1) for ≈5 minutes.
//
// IMPORTANT: this is NOT a read-only view. The assumed session keeps
// `role: Admin`, so it can place/close orders AND withdraw as the fund. The
// confirmation spells that out so it can't be mistaken for a viewer mode.
export function AssumeInsuranceFundModal({
  open,
  onOpenChange,
}: AssumeInsuranceFundModalProps) {
  const assume = useAssumeInsuranceFund()

  const handleConfirm = () => {
    assume.mutate(undefined, {
      // onSuccess reloads the page (see the hook), so there's no success toast —
      // the app comes back already acting as the fund.
      onError: (err) => {
        tradingToast.error?.(
          "Assume failed",
          err instanceof Error
            ? err.message
            : "Could not assume the Insurance Fund"
        )
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] bg-card border-border">
        <DialogHeader>
          <DialogTitle>Assume Insurance Fund</DialogTitle>
          <DialogDescription className="sr-only">
            Switch your admin session to act as the Insurance Fund account.
          </DialogDescription>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          Your admin session will act as the Insurance Fund (uid 1) for about 5
          minutes. The page reloads and every screen shows the fund&apos;s
          account. Exit returns you to your own admin session.
        </p>

        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          ⚠️ This is not a view-only mode. While assumed you can place and close
          orders <strong>and withdraw funds</strong> as the Insurance Fund. Exit
          as soon as you are done.
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={assume.isPending}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={assume.isPending}
            className="flex-1"
          >
            {assume.isPending ? "Assuming…" : "Assume Insurance Fund"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
