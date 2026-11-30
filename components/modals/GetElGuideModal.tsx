"use client"

// "You need EL to start" — opened by the Get EL to Trade CTA when the wallet
// holds less EL than the minimum deposit (useDepositCtaKind). Design: Figma
// 4185-8437 (desktop modal) / 4185-8439 (mobile bottom sheet).

import { useEffect, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useConnection } from "wagmi"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { ArrowUpRight, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { ASSET_IDS } from "@/lib/constants/assets"
import { getMinDepositTokens } from "@/lib/contracts/addresses"
import { useMediaQuery } from "@/lib/hooks/useMediaQuery"
import { useDepositCtaKind } from "@/lib/hooks/useShowDepositCta"
import { useGetElGuideModal } from "@/lib/stores/useGetElGuideModal"
import {
  trackEl0GuideClick as trackGaGuideClick,
  trackEl0GuideView as trackGaGuideView,
} from "@/lib/analytics/ga"
import {
  trackEl0GuideClick,
  trackEl0GuideView,
  type El0GuideButton,
} from "@/lib/analytics/posthog"

const FIRST_TRADE_GUIDE_URL =
  "https://www.elysia.land/docs/perps/getting-started/your-first-trade-in-el"

const fmt = (n: number) => n.toLocaleString("en-US")

// Description and steps share one 14px style (Design 5-1, option B: no grey).
const BODY_TEXT = "text-sm leading-[1.4] tracking-[-0.01em] text-[#eeeeee]"

export function GetElGuideModal() {
  const open = useGetElGuideModal((s) => s.open)
  const setOpen = useGetElGuideModal((s) => s.setOpen)
  const isNarrow = useMediaQuery("(max-width: 850px)")
  const router = useRouter()
  const { address, chainId } = useConnection()
  const ctaKind = useDepositCtaKind()

  // The minimum deposit comes from the deposit config, not a literal.
  const minEl = getMinDepositTokens(ASSET_IDS.EL)

  // The store outlives the trade page: close on unmount so going Back and
  // returning doesn't reopen it (and re-fire the view event).
  useEffect(() => () => setOpen(false), [setOpen])

  // Close once the condition no longer holds (EL arrived, account switched).
  useEffect(() => {
    if (open && ctaKind !== "get-el") setOpen(false)
  }, [open, ctaKind, setOpen])

  useEffect(() => {
    if (!open) return
    trackEl0GuideView({ wallet: address, chainId })
    trackGaGuideView()
    // Once per open; a wallet/chain change while open isn't a new view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const trackClick = (button: El0GuideButton) => {
    trackEl0GuideClick({ wallet: address, chainId, button })
    trackGaGuideClick(button)
  }

  const handleGetEl = () => {
    trackClick("get_el")
    setOpen(false)
    router.push("/get-el")
  }

  const body = (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <DialogPrimitive.Title className="text-lg leading-none font-medium tracking-[-0.01em] text-[#eeeeee]">
          You need EL to start
        </DialogPrimitive.Title>
        <DialogPrimitive.Close
          aria-label="Close"
          className="shrink-0 cursor-pointer rounded-md text-[#808080] transition-colors hover:text-[#eeeeee]"
        >
          <X aria-hidden strokeWidth={2.5} className="h-5 w-5" />
        </DialogPrimitive.Close>
      </div>

      <DialogPrimitive.Description className={BODY_TEXT}>
        On Elysia Perps, you trade with EL as collateral. This wallet needs at
        least <Key>{fmt(minEl)} EL</Key> on Ethereum to make a deposit.
      </DialogPrimitive.Description>

      <ol className="flex flex-col gap-3 rounded-[6px] bg-[#0a0a0a] p-3">
        <Step n={1}>Get EL on an exchange or from another wallet.</Step>
        <Step n={2}>
          Send it to this wallet on <Key>Ethereum (ERC-20)</Key>.{" "}
          {/* Sending on the wrong network loses the EL, so it reads heavier. */}
          <span className="font-medium">
            {"EL on other networks can't be deposited."}
          </span>
        </Step>
        <Step n={3}>Keep a little ETH here for gas.</Step>
      </ol>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={handleGetEl}
          className="h-10 w-full cursor-pointer rounded-[6px] bg-[#0086fc] px-4 py-2.5 text-sm leading-5 font-medium text-white transition-colors hover:bg-[#0086fc]/90"
        >
          Get EL
        </button>
        <a
          href={FIRST_TRADE_GUIDE_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackClick("guide")}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-[6px] border border-[#222222] px-4 py-2.5 text-sm leading-5 font-medium text-[#eeeeee] transition-colors hover:bg-[#1a1a1a]"
        >
          Read the first trade guide
          <ArrowUpRight aria-hidden strokeWidth={2.5} className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  )

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[8px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed z-50 max-h-[90vh] overflow-y-auto border border-[#222222] bg-[#121212] shadow-xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out",
            isNarrow
              ? "bottom-0 left-0 right-0 rounded-t-[6px] border-b-0 px-4 pb-6 pt-5 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom"
              : "left-1/2 top-1/2 w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-[6px] p-5 data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          )}
        >
          {body}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// Key figures (the minimum, the network name) stay on one line.
function Key({ children }: { children: ReactNode }) {
  return <span className="whitespace-nowrap font-medium">{children}</span>
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className={cn("flex gap-2.5", BODY_TEXT)}>
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border border-[#222222] font-mono text-xs leading-[18px] text-[#eeeeee]">
        {n}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  )
}
