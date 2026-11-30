import {
  checklist,
  type Checklist,
  type ChecklistItem,
  type ChecklistProgress,
} from "driver.js/checklist"
import type { OnboardingStatus } from "@/lib/onboarding/status"
import { SHOW_TEST_UI } from "@/lib/constants/network"

export type ChecklistItemId =
  | "connect"
  | "mint"
  | "deposit"
  | "order"
  | "withdraw"
  | "explorer"

/** App capabilities the checklist items call into (provided by the root). */
export type ChecklistHandlers = {
  /** Latest derived status — read at click time, never stale. */
  getStatus: () => OnboardingStatus
  connect: () => void
  openMint: () => void
  openDeposit: () => void
  /** Navigate to the trade screen and walk the order form. */
  goTrade: () => void
  openWithdraw: () => void
  /** Point at the header's Explorer link (the user clicks it themselves). */
  showExplorer: () => void
  /** Explain an unmet prerequisite instead of navigating. */
  notify: (message: string) => void
}

type ItemSpec = {
  id: ChecklistItemId
  title: string
  description: string
  isDone: (s: OnboardingStatus) => boolean
  /** Returns the reason the item can't be started yet, if any. */
  blockedBy?: (s: OnboardingStatus) => string | null
  run: (h: ChecklistHandlers) => void
}

// The faucet (Mint) exists only on test deployments.
const WITH_MINT = SHOW_TEST_UI

const ALL_ITEMS: ItemSpec[] = [
  {
    id: "connect",
    title: "Connect your wallet",
    description: "Connect and sign in to get started.",
    isDone: (s) => s.connected,
    run: (h) => h.connect(),
  },
  {
    id: "mint",
    title: "Mint test USDC",
    description:
      "Get test USDC from the faucet. Already have USDC? It checks off on its own.",
    // Holding USDC (or having already deposited it) makes minting moot.
    isDone: (s) => s.minted || s.deposited,
    blockedBy: (s) => (s.connected ? null : "Connect your wallet first."),
    run: (h) => h.openMint(),
  },
  {
    id: "deposit",
    title: "Make a deposit",
    description: "Fund your trading account.",
    isDone: (s) => s.deposited,
    blockedBy: (s) =>
      !s.connected
        ? "Connect your wallet first."
        : WITH_MINT && !s.minted
          ? "Mint test USDC first."
          : null,
    run: (h) => h.openDeposit(),
  },
  {
    id: "order",
    title: "Place an order",
    description: "Buy / Long or Sell / Short. It counts even before it fills.",
    isDone: (s) => s.ordered,
    blockedBy: (s) => (s.deposited ? null : "Make a deposit first."),
    run: (h) => h.goTrade(),
  },
  {
    id: "withdraw",
    title: "Request a withdrawal",
    description: "Send funds back to your wallet.",
    isDone: (s) => s.withdrew,
    blockedBy: (s) =>
      s.hasBalance ? null : "You need a balance to withdraw. Deposit first.",
    run: (h) => h.openWithdraw(),
  },
  {
    id: "explorer",
    title: "Go to the Explorer",
    description: "Look up your transactions on the block explorer.",
    isDone: (s) => s.explorerVisited,
    run: (h) => h.showExplorer(),
  },
]

const ITEMS = WITH_MINT ? ALL_ITEMS : ALL_ITEMS.filter((i) => i.id !== "mint")

export const DEPOSIT_PENDING_NOTE = "Deposit detected — confirming on-chain…"
const DEPOSIT_DESCRIPTION =
  ALL_ITEMS.find((i) => i.id === "deposit")?.description ?? ""

function toItem(spec: ItemSpec, h: ChecklistHandlers): ChecklistItem {
  return {
    id: spec.id,
    title: spec.title,
    description: spec.description,
    // Every item has `completeWhen`: completion is always judged from real
    // data, never from merely clicking the item.
    completeWhen: () => spec.isDone(h.getStatus()),
    action: (_item, { checklist }) => {
      const status = h.getStatus()
      if (spec.isDone(status)) return
      const blocked = spec.blockedBy?.(status)
      if (blocked) {
        h.notify(blocked)
        return
      }
      // Get the panel out of the way of the screen the user is sent to.
      checklist.close()
      spec.run(h)
    },
  }
}

export function createOnboardingChecklist({
  owner,
  handlers,
  completed,
  onProgress,
  onComplete,
}: {
  /** Per-wallet id; `guest` before sign-in. */
  owner: string
  handlers: ChecklistHandlers
  completed: string[]
  onProgress: (progress: ChecklistProgress) => void
  onComplete: () => void
}): Checklist {
  return checklist({
    id: `onboarding-${owner}`,
    title: "Start tour",
    description: `${WITH_MINT ? "Six" : "Five"} steps to get to know Elysia Perps.`,
    launcherText: "Start tour",
    completeTitle: "🎉 Congrats! You finished all the tasks!",
    completeDescription: "Enjoy fast, secure trading on Elysia Perps.",
    completeLauncherText: "🎉 All done",
    progressText: "{{done}} of {{total}} done",
    position: "bottom-left",
    className: "elysia-checklist",
    items: ITEMS.map((spec) => toItem(spec, handlers)),
    completed,
    onProgress,
    onComplete,
  })
}

/**
 * driver.js descriptions are fixed at creation; the deposit item's note is
 * the one piece of live state shown in the panel.
 */
export function setDepositPendingNote(pending: boolean) {
  const el = document.querySelector(
    '.elysia-checklist [data-item-id="deposit"] .driver-checklist-item-description'
  )
  if (el) el.textContent = pending ? DEPOSIT_PENDING_NOTE : DEPOSIT_DESCRIPTION
}
