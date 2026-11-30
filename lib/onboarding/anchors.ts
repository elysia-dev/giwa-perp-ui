// `data-tour` ids the onboarding tours point at. Business components only
// carry the marker (`data-tour={TOUR_ANCHOR.chart}`); everything else about
// the tours lives under `lib/onboarding` and `components/onboarding`.
//
// Sharing one constant between the marker and the tour step means renaming
// or deleting an anchor is a type error instead of a silently skipped step.
export const TOUR_ANCHOR = {
  /** Header "Trade" nav link (desktop). */
  navTrade: "nav-trade",
  chart: "chart",
  orderbook: "orderbook",
  orderForm: "order-form",
  history: "history",
  wallet: "wallet",
  // Order guide (checklist "Place an order")
  orderSide: "order-side",
  orderPrice: "order-price",
  orderSize: "order-size",
  orderSubmit: "order-submit",
  /** Mobile: fixed Buy / Sell bar that opens the order drawer. */
  tradeBar: "trade-bar",
  /** Header Explorer link (desktop nav + mobile menu); clicks are tracked. */
  explorer: "explorer",
  /** Mobile: hamburger button that opens the header menu. */
  menuButton: "menu-button",
} as const

export type TourAnchor = (typeof TOUR_ANCHOR)[keyof typeof TOUR_ANCHOR]

export const tourSelector = (anchor: TourAnchor) => `[data-tour="${anchor}"]`
