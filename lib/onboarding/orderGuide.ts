import { driver, type DriveStep, type Driver } from "driver.js"
import { TOUR_ANCHOR, tourSelector } from "@/lib/onboarding/anchors"

// Price only exists for Limit orders, and the submit button is swapped for a
// Deposit CTA when there's no collateral — skip those steps instead of
// stalling on them.
const optional = { waitForElement: 0, skipMissingElement: true } as const

/** Element the guide waits for before starting (per layout). */
export const orderGuideReadySelector = (isMobile: boolean) =>
  tourSelector(isMobile ? TOUR_ANCHOR.tradeBar : TOUR_ANCHOR.orderSide)

function desktopSteps(): DriveStep[] {
  return [
    {
      element: tourSelector(TOUR_ANCHOR.orderSide),
      popover: {
        title: "Pick a side",
        description:
          "<b>Buy / Long</b> if you expect the price to rise, " +
          "<b>Sell / Short</b> if you expect it to fall.",
        side: "left",
        align: "start",
        showButtons: ["next", "close"],
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.orderPrice),
      ...optional,
      popover: {
        title: "Set a price",
        description:
          "A Limit order fills at this price or better. Want to fill right " +
          "away? Pick <b>Market</b> above instead.",
        side: "left",
        align: "start",
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.orderSize),
      popover: {
        title: "Enter a size",
        description:
          "Type an amount, or drag the slider to use a share of your balance.",
        side: "left",
        align: "start",
      },
    },
    {
      element: tourSelector(TOUR_ANCHOR.orderSubmit),
      ...optional,
      popover: {
        title: "Place the order",
        description:
          "Review it and press the button. The <b>Place an order</b> step " +
          "checks off as soon as your order is placed, filled or not.",
        side: "left",
        align: "center",
      },
    },
  ]
}

function mobileSteps(): DriveStep[] {
  return [
    {
      element: tourSelector(TOUR_ANCHOR.tradeBar),
      // Tapping Buy / Sell opens the order drawer — get out of its way.
      advanceOn: "click",
      popover: {
        title: "Tap Buy / Long or Sell / Short",
        description:
          "It opens the order form: set a price and size, then place the " +
          "order. This step checks off as soon as it's placed.",
        side: "top",
        align: "center",
        showButtons: ["next", "close"],
      },
    },
  ]
}

export function createOrderGuide({
  isMobile,
  onDestroyed,
}: {
  isMobile: boolean
  onDestroyed?: () => void
}): Driver {
  return driver({
    steps: isMobile ? mobileSteps() : desktopSteps(),
    showProgress: !isMobile,
    progressText: "{{current}} / {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Got it",
    popoverClass: "elysia-tour",
    stagePadding: 4,
    stageRadius: 8,
    // A guide, not a script: the highlighted field stays usable so the user
    // can type the price / size while reading — but the tour never types or
    // submits anything itself.
    disableActiveInteraction: false,
    // Arrow keys belong to the inputs the user is typing in.
    allowKeyboardControl: false,
    onDestroyed,
  })
}
