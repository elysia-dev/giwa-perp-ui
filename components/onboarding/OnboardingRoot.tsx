"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"
import type { Driver } from "driver.js"
import type { Checklist } from "driver.js/checklist"
import "driver.js/dist/driver.css"
import "driver.js/dist/checklist.css"
import "./tour.css"
import {
  createOverviewTour,
  isTourRoute,
  TOUR_MOBILE_QUERY,
  TOUR_READY_SELECTOR,
} from "@/lib/onboarding/overviewTour"
import {
  createOnboardingChecklist,
  setDepositPendingNote,
  type ChecklistHandlers,
} from "@/lib/onboarding/checklist"
import {
  hasSeenOverview,
  isChecklistDone,
  loadCompletedItems,
  markChecklistDone,
  markOverviewSeen,
  saveCompletedItems,
} from "@/lib/onboarding/storage"
import { useOnboardingStore } from "@/lib/onboarding/store"
import { useOnboardingStatus } from "@/lib/onboarding/useOnboardingStatus"
import {
  createOrderGuide,
  orderGuideReadySelector,
} from "@/lib/onboarding/orderGuide"
import { whenElementReady } from "@/lib/onboarding/whenElementReady"
import {
  createExplorerGuide,
  explorerGuideReadySelector,
} from "@/lib/onboarding/explorerGuide"
import { TOUR_ANCHOR, tourSelector } from "@/lib/onboarding/anchors"
import { useConnectCta } from "@/lib/hooks/useConnectCta"
import { useDepositWithdrawModal } from "@/lib/stores/useDepositWithdrawModal"
import { useMintModal } from "@/lib/stores/useMintModal"

/**
 * Single mount point for onboarding (root layout). Renders nothing.
 *
 * 1. Overview tour (Linear) — auto-plays on the first visit to the trade
 *    screen, replays from the Guide menu, counts as seen once closed.
 * 2. Checklist (6 items on test deployments, 5 without the Mint faucet) — shown once the overview has been seen, opened
 *    right after it closes. Items are checked off from real data
 *    (`useOnboardingStatus`); clicking one only navigates or opens a modal.
 *    One checklist instance per wallet, so progress never leaks across
 *    accounts; hidden for good once that wallet completes it.
 * 3. Item guides — "Place an order" lands on the trade screen and walks the order
 *    form (side → price → size → submit); Explorer points at the header's
 *    Explorer link. Look-and-type only: they never fill a field, submit, or
 *    click anything for the user.
 *
 * Only one driver tour runs at a time (`tourRef`).
 */
export function OnboardingRoot() {
  const pathname = usePathname()
  const router = useRouter()
  const onTourRoute = isTourRoute(pathname)
  const pendingOverview = useOnboardingStore((s) => s.pendingOverview)
  const consumeOverview = useOnboardingStore((s) => s.consumeOverview)
  const markExplorerVisited = useOnboardingStore((s) => s.markExplorerVisited)
  const { status, owner } = useOnboardingStatus()
  const connectCta = useConnectCta()
  const setDepositOpen = useDepositWithdrawModal((s) => s.setDepositOpen)
  const setMintOpen = useMintModal((s) => s.setOpen)
  const setWithdrawOpen = useDepositWithdrawModal((s) => s.setWithdrawOpen)

  // Renders nothing, so reading storage in the initializer can't cause a
  // hydration mismatch.
  const [overviewSeen, setOverviewSeen] = useState(
    () => typeof window !== "undefined" && hasSeenOverview()
  )
  // The active driver tour (overview or order guide), if any.
  const tourRef = useRef<Driver | null>(null)
  // Cancels an order guide still waiting for the trade screen to render.
  const cancelPendingGuide = useRef<(() => void) | null>(null)
  const checklistRef = useRef<Checklist | null>(null)
  // Open the checklist panel (not just its launcher) on its next creation.
  const openChecklistNext = useRef(false)

  // ---- Checklist item guides (order, Explorer) -----------------------------

  /** Start a one-off guide once its target is on screen (after navigation). */
  const runGuide = useCallback(
    (
      readySelector: (isMobile: boolean) => string,
      create: (isMobile: boolean, onDestroyed: () => void) => Driver
    ) => {
      if (tourRef.current?.isActive()) return
      cancelPendingGuide.current?.()
      const isMobile = window.matchMedia(TOUR_MOBILE_QUERY).matches
      cancelPendingGuide.current = whenElementReady(
        readySelector(isMobile),
        () => {
          cancelPendingGuide.current = null
          if (tourRef.current?.isActive()) return
          const guide = create(isMobile, () => {
            tourRef.current = null
          })
          tourRef.current = guide
          guide.drive()
        },
        // Usually already on screen → only a short beat for state to settle.
        { settleMs: 300 }
      )
    },
    []
  )

  const startOrderGuide = useCallback(
    () =>
      runGuide(orderGuideReadySelector, (isMobile, onDestroyed) =>
        createOrderGuide({ isMobile, onDestroyed })
      ),
    [runGuide]
  )

  const startExplorerGuide = useCallback(
    () =>
      runGuide(explorerGuideReadySelector, (isMobile, onDestroyed) =>
        createExplorerGuide({ isMobile, onDestroyed })
      ),
    [runGuide]
  )

  // The Explorer link leaves the app, so its click is the only evidence the
  // user went there. Delegated + capture phase: works for the desktop nav and
  // the mobile menu without touching the header's handlers; `auxclick`
  // covers middle-click "open in new tab".
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null
      if (target?.closest?.(tourSelector(TOUR_ANCHOR.explorer))) {
        markExplorerVisited()
      }
    }
    document.addEventListener("click", onClick, true)
    document.addEventListener("auxclick", onClick, true)
    return () => {
      document.removeEventListener("click", onClick, true)
      document.removeEventListener("auxclick", onClick, true)
    }
  }, [markExplorerVisited])

  // Checklist callbacks are created once per instance; they read the latest
  // status / handlers through these refs.
  const statusRef = useRef(status)
  const handlersRef = useRef<Omit<ChecklistHandlers, "getStatus"> | null>(null)
  useEffect(() => {
    handlersRef.current = {
      connect: connectCta.onClick,
      openMint: () => setMintOpen(true),
      openDeposit: () => setDepositOpen(true),
      goTrade: () => {
        // Navigate and point; side, size, price and submit stay the user's.
        if (!isTourRoute(pathname)) router.push("/trade")
        startOrderGuide()
      },
      openWithdraw: () => setWithdrawOpen(true),
      showExplorer: startExplorerGuide,
      notify: (message) => toast.info(message),
    }
  }, [
    connectCta.onClick,
    setMintOpen,
    setDepositOpen,
    setWithdrawOpen,
    pathname,
    router,
    startOrderGuide,
    startExplorerGuide,
  ])

  // ---- Overview tour -------------------------------------------------------

  const startOverview = useCallback(() => {
    if (tourRef.current?.isActive()) return
    checklistRef.current?.close()
    const tour = createOverviewTour({
      isMobile: window.matchMedia(TOUR_MOBILE_QUERY).matches,
      onDestroyed: () => {
        markOverviewSeen()
        tourRef.current = null
        // Hand off to the checklist: open it now if it exists (replay),
        // otherwise as soon as it's created.
        if (checklistRef.current) checklistRef.current.open()
        else openChecklistNext.current = true
        setOverviewSeen(true)
      },
    })
    tourRef.current = tour
    tour.drive()
  }, [])

  // Start (first visit or replay request) once the trade layout is in.
  useEffect(() => {
    if (!onTourRoute) return
    if (!pendingOverview && hasSeenOverview()) return

    // Wait for the trade layout (a market load error never renders it, and
    // then the tour simply doesn't start).
    return whenElementReady(TOUR_READY_SELECTOR, () => {
      consumeOverview()
      startOverview()
    })
  }, [onTourRoute, pendingOverview, consumeOverview, startOverview])

  // Leaving the trade screen must not strand the overlay over another page.
  useEffect(() => {
    if (onTourRoute) return
    tourRef.current?.destroy()
  }, [onTourRoute])

  useEffect(
    () => () => {
      cancelPendingGuide.current?.()
      tourRef.current?.destroy()
    },
    []
  )

  // ---- Checklist -----------------------------------------------------------

  // Keep the status ref current, then re-judge completion. Declared before
  // the creation effect so a fresh instance's first check sees fresh data.
  useEffect(() => {
    statusRef.current = status
    checklistRef.current?.refresh()
    setDepositPendingNote(status.depositPending && !status.deposited)
  }, [status])

  // One instance per wallet (`guest` before sign-in).
  useEffect(() => {
    if (!overviewSeen) return
    if (owner && isChecklistDone(owner)) return

    const handlers: ChecklistHandlers = {
      getStatus: () => statusRef.current,
      connect: () => handlersRef.current?.connect(),
      openMint: () => handlersRef.current?.openMint(),
      openDeposit: () => handlersRef.current?.openDeposit(),
      goTrade: () => handlersRef.current?.goTrade(),
      openWithdraw: () => handlersRef.current?.openWithdraw(),
      showExplorer: () => handlersRef.current?.showExplorer(),
      notify: (message) => handlersRef.current?.notify(message),
    }
    const instance = createOnboardingChecklist({
      owner: owner ?? "guest",
      handlers,
      completed: owner ? loadCompletedItems(owner) : [],
      onProgress: ({ completed }) => {
        if (owner) saveCompletedItems(owner, completed)
      },
      onComplete: () => {
        // Celebrate: open the panel on its "Congrats" screen even if it was closed.
        instance.open()
        if (owner) markChecklistDone(owner)
      },
    })
    instance.show()
    if (openChecklistNext.current) instance.open()
    openChecklistNext.current = false
    setDepositPendingNote(
      statusRef.current.depositPending && !statusRef.current.deposited
    )
    checklistRef.current = instance

    return () => {
      // Signing in swaps guest → wallet instance; keep the panel's state.
      openChecklistNext.current = instance.isOpen()
      instance.hide()
      checklistRef.current = null
    }
  }, [overviewSeen, owner])

  return null
}
