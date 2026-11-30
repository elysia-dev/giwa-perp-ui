"use client"

import { useEffect, useLayoutEffect, useRef } from "react"

// Illustration motion for the List a project / Whitelabel pages (Design
// motion SPEC-B, el-design/dev/list-whitelabel-motion). A base image with the
// moving parts drawn inline on top; styles are the "am" block in globals.css.
//
// Wrapper states (data-am on the .am div):
//   none     final picture (server render, no JS, reduced motion)
//   "armed"  below-fold art waiting: parts held at their start state
//   "play"   first run
//   "loop" / "loop-disc"  after the first run: infinite CSS loop whose every
//            cycle starts and ends on the final picture (paused out of view)

/** One inline parts layer, generated from Design's *.parts.svg. */
export type ArtParts = {
  width: number
  height: number
  viewBox: string
  /** Static Design-authored SVG markup (see app/<page>/art-parts.ts). */
  html: string
}

type Img = { src: string; width: number; height: number }

const REDUCED = "(prefers-reduced-motion: reduce)"
/** Hero: start after the base image has loaded. */
const HERO_DELAY = 400
/** Below the fold: start after the card's own reveal (M2) starts. */
const REVEAL_DELAY = 200

export function AnimatedArt({
  src,
  width,
  height,
  mobile,
  parts,
  mobileParts,
  trigger,
  waitForBase = false,
  loop,
  className,
}: Img & {
  /** Mobile (≤850px) base, swapped by <picture>. */
  mobile?: Img
  /** Desktop parts. Hidden on mobile when `mobile` is set. */
  parts: ArtParts
  /** Mobile parts. Without them, mobile shows the mobile base alone. */
  mobileParts?: ArtParts
  /** "hero": plays once the base has loaded. "reveal": plays with its card. */
  trigger: "hero" | "reveal"
  /**
   * Some parts were cut out of the base (List hero disc): keep the parts
   * hidden until the base has loaded, so they don't float on their own.
   */
  waitForBase?: boolean
  /**
   * After the first run, loop continuously. "loop-disc" is the List hero:
   * only the disc floats; its trails and chip flashes stay first-run only.
   */
  loop?: "loop" | "loop-disc"
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  // Hero: never armed, so first paint is the final picture.
  useEffect(() => {
    const root = ref.current
    const img = root?.querySelector("img")
    if (trigger !== "hero" || !root || !img) return
    const reduced = window.matchMedia(REDUCED).matches
    let timer: ReturnType<typeof setTimeout> | undefined

    const onLoaded = () => {
      delete root.dataset.amWait
      if (reduced || root.dataset.am) return
      timer = setTimeout(() => {
        root.dataset.am = "play"
      }, HERO_DELAY)
    }
    // Hydration can come after the load event, so check first.
    if (img.complete) onLoaded()
    else {
      img.addEventListener("load", onLoaded, { once: true })
      img.addEventListener("error", onLoaded, { once: true })
    }
    return () => {
      clearTimeout(timer)
      img.removeEventListener("load", onLoaded)
      img.removeEventListener("error", onLoaded)
    }
  }, [trigger])

  // Below the fold: arm before paint, play 200ms after the card's reveal
  // starts. Follows the section reveal (useReveal) so they stay in step.
  useLayoutEffect(() => {
    const root = ref.current
    if (trigger !== "reveal" || !root) return
    if (window.matchMedia(REDUCED).matches) return
    if (typeof IntersectionObserver === "undefined") return

    root.dataset.am = "armed"
    let timer: ReturnType<typeof setTimeout> | undefined
    const play = (afterMs: number) => {
      timer = setTimeout(() => {
        root.dataset.am = "play"
      }, afterMs + REVEAL_DELAY)
    }

    let stop: () => void
    const item = root.closest<HTMLElement>("[data-reveal]")
    if (item) {
      const delay = () =>
        parseFloat(item.style.getPropertyValue("--reveal-delay")) || 0
      const mo = new MutationObserver(() => {
        if ("revealShown" in item.dataset) {
          mo.disconnect()
          play(delay())
        }
      })
      mo.observe(item, {
        attributes: true,
        attributeFilter: ["data-reveal-shown"],
      })
      stop = () => mo.disconnect()
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            io.disconnect()
            play(0)
          }
        },
        { threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
      )
      io.observe(root)
      stop = () => io.disconnect()
    }

    return () => {
      stop()
      clearTimeout(timer)
      delete root.dataset.am
    }
  }, [trigger])

  // Loop: once the first run has finished, hand over to the infinite CSS
  // loop. Paused while out of view; the browser pauses it in hidden tabs.
  useEffect(() => {
    const root = ref.current
    if (!root || !loop) return
    if (window.matchMedia(REDUCED).matches) return
    if (typeof IntersectionObserver === "undefined") return

    let alive = true
    const startLoop = async () => {
      const runs = root.getAnimations({ subtree: true })
      await Promise.allSettled(runs.map((a) => a.finished))
      if (alive && root.dataset.am === "play") root.dataset.am = loop
    }
    const mo = new MutationObserver(() => {
      if (root.dataset.am === "play") {
        mo.disconnect()
        void startLoop()
      }
    })
    if (root.dataset.am === "play") void startLoop()
    else mo.observe(root, { attributes: true, attributeFilter: ["data-am"] })

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].isIntersecting) {
          delete root.dataset.amPaused
        } else {
          root.dataset.amPaused = ""
        }
      },
      { threshold: 0.15 }
    )
    io.observe(root)

    return () => {
      alive = false
      mo.disconnect()
      io.disconnect()
      delete root.dataset.amPaused
    }
  }, [loop])

  return (
    <div className={className}>
      <div
        ref={ref}
        data-am-wait={waitForBase ? "" : undefined}
        className="am mx-auto w-fit max-w-full"
      >
        <picture className="block">
          {mobile && (
            <source
              media="(max-width: 850px)"
              srcSet={mobile.src}
              width={mobile.width}
              height={mobile.height}
            />
          )}
          <img
            src={src}
            width={width}
            height={height}
            alt=""
            aria-hidden="true"
            draggable={false}
            loading={trigger === "hero" ? "eager" : "lazy"}
            decoding="async"
            className="mx-auto block h-auto max-w-full select-none"
          />
        </picture>
        <PartsLayer
          parts={parts}
          className={mobile ? "max-[850px]:hidden" : undefined}
        />
        {mobileParts && (
          <PartsLayer parts={mobileParts} className="min-[851px]:hidden" />
        )}
      </div>
      {waitForBase && (
        // No JS: nothing would ever reveal the parts, so show them.
        <noscript>
          <style>{".am[data-am-wait] > svg { opacity: 1 }"}</style>
        </noscript>
      )}
    </div>
  )
}

function PartsLayer({
  parts,
  className,
}: {
  parts: ArtParts
  className?: string
}) {
  return (
    <svg
      width={parts.width}
      height={parts.height}
      viewBox={parts.viewBox}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
      // Static markup generated from Design's SVG files; no user input.
      dangerouslySetInnerHTML={{ __html: parts.html }}
    />
  )
}
