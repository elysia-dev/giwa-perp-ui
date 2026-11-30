import { driver, type DriveStep, type Driver } from "driver.js"
import { TOUR_ANCHOR, tourSelector } from "@/lib/onboarding/anchors"
import { SHOW_TEST_UI } from "@/lib/constants/network"

// Viewport breakpoint the trade page switches layouts at (nav collapses into
// the hamburger, order form moves into a drawer). Below it, the elements the
// desktop tour points at are hidden or relocated, so mobile gets the
// element-less modal steps only.
export const TOUR_MOBILE_QUERY = "(max-width: 850px)"

// The overview runs on the trade screen only (`/trade/<market>`); the bare
// `/trade` route just redirects there.
export const isTourRoute = (pathname: string | null) =>
  !!pathname?.startsWith("/trade/")

// The trade page shows a skeleton until its markets load. The chart is the
// first anchor to appear once the real layout is in, so the tour waits for it
// before starting — otherwise every element step would find nothing.
export const TOUR_READY_SELECTOR = tourSelector(TOUR_ANCHOR.chart)

// Steps whose target may legitimately be absent (e.g. the order book wrapper
// isn't rendered while the dev data-check layout is on). Without the 0-wait,
// a global wait would stall the tour on that step before skipping it.
const optional = { waitForElement: 0, skipMissingElement: true } as const

// The Mint faucet exists only on test deployments (same gate as the header's
// Mint button and the checklist's Mint item).
const GETTING_STARTED_STEPS = [
  "Connect your wallet",
  ...(SHOW_TEST_UI
    ? ["Mint test USDC <i>(skip if you already have USDC)</i>"]
    : []),
  "Deposit",
  "Place an order",
  "Withdraw",
  "Check it on the Explorer",
]

const GETTING_STARTED =
  "Here's a 1-minute look around. Getting started takes " +
  `${GETTING_STARTED_STEPS.length === 6 ? "six" : "five"} moves:<br>` +
  GETTING_STARTED_STEPS.map((step, i) => `<b>${i + 1}.</b> ${step}`).join(
    "<br>"
  )

const welcome = (isMobile: boolean): DriveStep => ({
  popover: {
    title: "Welcome to Elysia Perps",
    description: isMobile
      ? GETTING_STARTED
      : // Keyboard hint only where there is a keyboard.
        GETTING_STARTED +
        "<br><br>Tip: use the <b>←</b> <b>→</b> arrow keys to move through the tour.",
    // Nothing to go back to on the first step.
    showButtons: ["next", "close"],
  },
})

const REPLAY_HINT_DESKTOP =
  "You can replay this tour any time from the <b>📖 Guide</b> menu."
const REPLAY_HINT_MOBILE =
  "You can replay this tour any time from <b>📖 Guide</b> in the menu."

function desktopSteps(): DriveStep[] {
  return [
    welcome(false),
    {
      element: tourSelector(TOUR_ANCHOR.navTrade),
      ...optional,
      popover: {
        title: "Trade",
        description:
          "Where you are now. Charts, the order book and your orders all " +
          "live on this screen.",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.explorer),
      ...optional,
      popover: {
        title: "Explorer",
        description:
          "Look up blocks and your transactions on the Elysia block " +
          "explorer. It opens in a new tab.",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.chart),
      ...optional,
      popover: {
        title: "Market & chart",
        description:
          "Pick a market from the selector at the top-left, then follow its " +
          "price and market stats here.",
        side: "right",
        align: "start",
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.orderbook),
      ...optional,
      popover: {
        title: "Order book",
        description:
          "Live bids and asks, plus a feed of the latest trades in this market.",
        side: "left",
        align: "start",
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.orderForm),
      ...optional,
      popover: {
        title: "Place orders",
        description:
          "Choose <b>Buy / Long</b> or <b>Sell / Short</b>, set size and " +
          "leverage, and submit.",
        side: "left",
        align: "start",
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.history),
      ...optional,
      popover: {
        title: "Your activity",
        description:
          "Positions, orders, trades, and your deposit & withdrawal history " +
          "show up here once you're connected.",
        side: "top",
        align: "start",
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.wallet),
      ...optional,
      popover: {
        title: "Start here",
        description: `Connect your wallet to begin.<br><br>${REPLAY_HINT_DESKTOP}`,
        side: "bottom",
        align: "end",
      },
    },
  ]
}

function mobileSteps(): DriveStep[] {
  return [
    welcome(true),
    {
      popover: {
        title: "Trading on mobile",
        description:
          "Pick a market at the top, check the chart and order book tabs, " +
          "then use the <b>Buy / Long</b> and <b>Sell / Short</b> buttons at " +
          "the bottom of the screen.",
      },
    },
    {
      popover: {
        title: "Explorer",
        description:
          "Open the menu and tap <b>Explorer</b> to look up blocks and your " +
          "transactions.",
      },
    },
    {
      popover: {
        title: "Start here",
        description: `Tap <b>Connect</b> at the top to begin.<br><br>${REPLAY_HINT_MOBILE}`,
      },
    },
  ]
}

export function createOverviewTour({
  isMobile,
  onDestroyed,
}: {
  isMobile: boolean
  onDestroyed: () => void
}): Driver {
  return driver({
    steps: isMobile ? mobileSteps() : desktopSteps(),
    showProgress: true,
    progressText: "{{current}} / {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    popoverClass: "elysia-tour",
    stagePadding: 4,
    stageRadius: 8,
    // Overview is look-only: highlighted UI must not be clickable mid-tour,
    // so the tour can never place an order or open a wallet on the user's
    // behalf.
    disableActiveInteraction: true,
    onDestroyed,
  })
}
