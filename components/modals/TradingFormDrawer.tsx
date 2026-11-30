"use client"

import { useEffect, useRef } from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { useAppKitState } from "@reown/appkit/react"
import { X } from "lucide-react"
import { PerpTradingForm } from "@/components/perp-trading-form"

interface TradingFormDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TradingFormDrawer({
  open,
  onOpenChange,
}: TradingFormDrawerProps) {
  // The form's Connect button opens the wallet modal over this drawer. That
  // modal lives outside the drawer, so without this its clicks would dismiss
  // the drawer and lose what the user typed.
  const { open: walletModalOpen } = useAppKitState()
  // Touch input reports "outside" on the click, which can land just after the
  // wallet modal has closed itself, so stay guarded for a moment longer.
  const guardOutside = useRef(false)
  useEffect(() => {
    if (walletModalOpen) {
      guardOutside.current = true
      return
    }
    const id = setTimeout(() => {
      guardOutside.current = false
    }, 400)
    return () => clearTimeout(id)
  }, [walletModalOpen])

  // The drawer's focus trap and scroll lock would also act on the wallet modal,
  // leaving its search field untypeable and its wallet list unscrollable. Hide
  // those events from them.
  useEffect(() => {
    if (!open || !walletModalOpen) return
    const isWalletModal = (node: EventTarget | null) =>
      node instanceof Element && node.tagName === "W3M-MODAL"
    const shield = (e: Event) => {
      const related = e instanceof FocusEvent ? e.relatedTarget : null
      if (isWalletModal(e.target) || isWalletModal(related)) e.stopPropagation()
    }
    const events = ["focusin", "focusout", "wheel", "touchmove"]
    events.forEach((type) => document.addEventListener(type, shield, true))
    return () => {
      events.forEach((type) => document.removeEventListener(type, shield, true))
    }
  }, [open, walletModalOpen])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed bottom-0 left-0 right-0 z-50 flex max-h-[80vh] flex-col rounded-t-xl border-t border-border bg-card shadow-xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom"
          aria-describedby={undefined}
          // Radix autofocuses the first focusable element on open — the close
          // button — which paints a focus ring around the X the moment the
          // sheet slides up (reads as a broken/stray box on mobile, where no
          // keyboard user needs the ring).
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if (guardOutside.current) e.preventDefault()
          }}
          onEscapeKeyDown={(e) => {
            if (guardOutside.current) e.preventDefault()
          }}
        >
          <DialogPrimitive.Title className="sr-only">
            Place Order
          </DialogPrimitive.Title>

          {/* Header bar with drag handle + close button */}
          <div className="relative flex shrink-0 items-center justify-center px-4 pb-2 pt-3">
            <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>

          {/* Scrollable content. The account card + Deposit/Withdraw row are
              hidden in the drawer — they doubled the sheet's scroll length and
              both live in the header wallet menu anyway. */}
          <div className="flex-1 overflow-y-auto p-3 pt-0 [&>div]:!w-full">
            <PerpTradingForm hideAccountSection />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
