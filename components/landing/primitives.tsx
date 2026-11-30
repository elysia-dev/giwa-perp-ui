/* eslint-disable @next/next/no-img-element -- static SVG art exported from
   Figma; <picture> swaps the mobile crop, which next/image can't do. */
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

// Shared building blocks for the List a project and Whitelabel pages.
// Design: Figma RpcMsTNSE4AvBeyjECQSFw, section 4395:12976 (v5) and
// el-design/dev/list-whitelabel-1130/SPEC.md. Desktop frame 1728 with a
// 1120 content column; mobile frame 390 with 16px gutters. The app's
// mobile breakpoint is 850px (same as the header).

/** Scroll container for a landing page (the app shell is h-screen). */
export function LandingMain({ children }: { children: ReactNode }) {
  return (
    <main className="flex-1 overflow-y-auto bg-[#0a0a0a] text-[#eee]">
      {children}
      <Disclaimer />
    </main>
  )
}

/** 1120px content column, 16px gutters below that. */
export function Container({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("mx-auto w-full max-w-[1152px] px-4", className)}>
      {children}
    </div>
  )
}

export function SectionTitle({
  children,
  reveal = true,
}: {
  children: ReactNode
  /** First item of its section's reveal group (see useReveal). */
  reveal?: boolean
}) {
  return (
    <h2
      data-reveal={reveal ? "" : undefined}
      className="text-2xl leading-none font-medium tracking-[-0.24px] max-[850px]:text-lg max-[850px]:tracking-[-0.18px]"
    >
      {children}
    </h2>
  )
}

/**
 * Decorative art with an optional mobile version. Renders at the SVG's own
 * size and scales down with the container (never up).
 */
export function Art({
  src,
  width,
  height,
  mobile,
  className,
  eager = false,
  reveal = false,
}: {
  src: string
  width: number
  height: number
  mobile?: { src: string; width: number; height: number }
  className?: string
  /** Above the fold (hero): load right away. Everything else is lazy. */
  eager?: boolean
  /** An item of its section's reveal group (see useReveal). */
  reveal?: boolean
}) {
  return (
    <picture
      data-reveal={reveal ? "" : undefined}
      className={cn("block", className)}
    >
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
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="mx-auto block h-auto max-w-full select-none"
      />
    </picture>
  )
}

/** Brand grid (+ optional orbit) behind the hero and closing sections. */
export function Backdrop({
  src,
  height,
  orbit = false,
}: {
  /** 1728px-wide brand grid SVG, centred. */
  src: string
  height: number
  orbit?: boolean
}) {
  // Fills (and is clipped by) the parent section, which must be `relative`.
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <img
        src={src}
        width={1728}
        height={height}
        alt=""
        className="absolute top-0 left-1/2 max-w-none -translate-x-1/2"
      />
      {orbit && (
        <>
          <img
            src="/list-a-project/orbit.svg"
            width={1728}
            height={964}
            alt=""
            className="absolute top-0 left-1/2 max-w-none -translate-x-1/2"
          />
          <OrbitMarkers />
        </>
      )}
    </div>
  )
}

/**
 * One dot on each orbit ring, turning around the ring centre (864, 680):
 * outer 120s, inner 80s, clockwise. Inline so CSS can reach the groups.
 * Hidden on mobile; with reduced motion they stay at their start angles.
 * Design: el-design/dev/list-whitelabel-motion/orbit-markers.svg.
 */
function OrbitMarkers() {
  return (
    <svg
      width={1728}
      height={964}
      viewBox="0 0 1728 964"
      fill="none"
      aria-hidden="true"
      className="absolute top-0 left-1/2 max-w-none -translate-x-1/2 max-[850px]:hidden"
    >
      {/* Outer ring, starts at -150deg (upper left). */}
      <g className="landing-orbit-dot [--orbit-duration:120s]">
        <circle cx="214.93" cy="305.25" r="3" fill="#0086FC" />
      </g>
      {/* Inner ring, starts at -30deg (upper right). */}
      <g className="landing-orbit-dot [--orbit-duration:80s]">
        <circle cx="1322.56" cy="415.25" r="2" fill="#808080" />
      </g>
    </svg>
  )
}

export function PrimaryLink({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <a
      href={href}
      className="inline-flex items-center justify-center rounded-[6px] bg-[#0086fc] px-4 py-2.5 text-sm leading-[1.4] font-medium tracking-[-0.14px] text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0086fc]"
    >
      {children}
    </a>
  )
}

/** Pair icon (base coin + token slot badge), 20px. */
export function PairIcon({
  pair,
}: {
  pair: "btc" | "eth" | "us500" | "gold" | "token-el"
}) {
  // The SVG is 25x20: the badge overhangs the 20px coin by 5px, as in Figma
  // (the icon frame is 20 wide, so the overhang doesn't push the label).
  return (
    <img
      src={`/list-a-project/pairs/${pair}.svg`}
      width={25}
      height={20}
      alt=""
      aria-hidden="true"
      className="-mr-[5px] shrink-0"
    />
  )
}

/** Footer line on both pages (Marketing copy, word for word). */
export function Disclaimer() {
  return (
    <footer className="border-t border-[#1a1a1a] bg-[#0a0a0a] pt-6 pb-8">
      <Container>
        <p className="text-xs leading-[18px] text-[#808080]">
          ELYSIA builds RWA perpetual DEX modules. It does not operate any
          exchange or act as a counterparty to trades.
        </p>
      </Container>
    </footer>
  )
}
