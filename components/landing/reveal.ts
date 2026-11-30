"use client"

import { useLayoutEffect, useRef } from "react"

// Section reveal for the List a project / Whitelabel pages (Design motion
// SPEC M2). Styles live in app/globals.css under "Landing pages motion".

/** Spread on each element that should fade up, in reading order. */
export const REVEAL = { "data-reveal": "" } as const

const REDUCED = "(prefers-reduced-motion: reduce)"
const MOBILE = "(max-width: 850px)"
/** Items past the 5th reuse the 5th's delay. */
const MAX_STAGGER_INDEX = 4

/**
 * Attach to a section. Its `[data-reveal]` items fade up once when it scrolls
 * into view, `step` ms apart. On mobile each item is watched on its own, with
 * no stagger. The hidden start state is only set here, after JS has loaded
 * and only when reduced motion is off, so content never stays hidden if
 * scripts fail.
 */
export function useReveal<T extends HTMLElement>(step = 60) {
  const ref = useRef<T>(null)

  // Layout effect: hide before the first paint after hydration, so a section
  // that is already in view (a visit straight to #listing-form) doesn't blink.
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || typeof IntersectionObserver === "undefined") return
    if (window.matchMedia(REDUCED).matches) return
    const items = Array.from(
      root.querySelectorAll<HTMLElement>("[data-reveal]")
    )
    if (items.length === 0) return

    const mobile = window.matchMedia(MOBILE).matches
    items.forEach((el, i) => {
      const delay = mobile ? 0 : Math.min(i, MAX_STAGGER_INDEX) * step
      el.style.setProperty("--reveal-delay", `${delay}ms`)
    })
    // Set on the DOM directly: React doesn't own these attributes, so a
    // re-render (typing in the form) can't reset them.
    root.dataset.revealArmed = ""

    const show = (el: HTMLElement) => {
      el.dataset.revealShown = ""
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          if (mobile) {
            show(entry.target as HTMLElement)
            io.unobserve(entry.target)
          } else {
            items.forEach(show)
            io.disconnect()
            return
          }
        }
      },
      { root: null, threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
    )
    if (mobile) items.forEach((el) => io.observe(el))
    else io.observe(root)

    return () => {
      io.disconnect()
      delete root.dataset.revealArmed
      items.forEach((el) => {
        delete el.dataset.revealShown
        el.style.removeProperty("--reveal-delay")
      })
    }
  }, [step])

  return ref
}
