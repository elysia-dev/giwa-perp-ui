import { driver, type Driver } from "driver.js"
import { TOUR_ANCHOR, tourSelector } from "@/lib/onboarding/anchors"

/** Element the guide waits for before starting (per layout). */
export const explorerGuideReadySelector = (isMobile: boolean) =>
  tourSelector(isMobile ? TOUR_ANCHOR.menuButton : TOUR_ANCHOR.explorer)

/**
 * One-step pointer at the header's Explorer link (desktop) or the menu
 * button that reveals it (mobile). Clicking the highlighted element closes
 * the pointer; the click itself is what the checklist counts.
 */
export function createExplorerGuide({
  isMobile,
  onDestroyed,
}: {
  isMobile: boolean
  onDestroyed?: () => void
}): Driver {
  return driver({
    steps: [
      {
        element: explorerGuideReadySelector(isMobile),
        advanceOn: "click",
        popover: isMobile
          ? {
              title: "Open the menu",
              description:
                "Tap the menu, then <b>Explorer</b> to look up blocks and " +
                "your transactions.",
              side: "bottom",
              align: "end",
            }
          : {
              title: "Open the Explorer",
              description:
                "Click <b>Explorer</b> to look up blocks and your " +
                "transactions. It opens in a new tab.",
              side: "bottom",
              align: "start",
            },
      },
    ],
    showProgress: false,
    // Single step: nothing to go back to.
    showButtons: ["next", "close"],
    doneBtnText: "Got it",
    popoverClass: "elysia-tour",
    stagePadding: 4,
    stageRadius: 8,
    disableActiveInteraction: false,
    onDestroyed,
  })
}
