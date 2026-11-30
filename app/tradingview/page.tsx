// TradingView partnership page: what the chart offers and how to use it.
// Design: Figma 2026_ELYSIA node 3870:8408 (desktop) / 3871:8407 (mobile).
// Images are live-app captures at 1x. Recapture with deviceScaleFactor 1 if
// app labels change, since 2x pushes the TradingView price axis out of frame.

import type { Metadata } from "next"
import type { ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { TradingViewCaption } from "@/components/trading/tradingview-caption"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Charts by TradingView",
  description:
    "Every market on Elysia Perps, including BTC and US500, is charted with TradingView.",
}

const GUIDE_URL =
  "https://www.tradingview.com/support/solutions/43000746464-getting-started-with-supercharts/"
const IMAGE_DIR = "/images/tradingview"
const FEATURE_IMAGE_SIZES = "(max-width: 850px) 100vw, 360px"

const FEATURES = [
  {
    title: "Live charts for every market",
    body: "Open any market and its chart updates in real time.",
    desktopImage: "card-markets-desktop.png",
    desktopFit: "contain",
    mobileImage: "card-markets-mobile.png",
    mobileFit: "contain",
  },
  {
    title: "Indicators",
    body: "Add technical indicators from the Indicators menu above the chart.",
    desktopImage: "card-indicators-desktop.png",
    desktopFit: "cover",
    mobileImage: "card-indicators-mobile.png",
    mobileFit: "contain",
  },
  {
    title: "Drawing tools",
    body: "Mark levels and trends with lines, shapes and text from the left toolbar. Available on desktop.",
    desktopImage: "card-drawing.png",
    desktopFit: "cover",
    mobileImage: "card-drawing.png",
    mobileFit: "cover",
  },
] as const

const STEPS = [
  {
    title: "Change the interval",
    body: "Pick an interval from 1m to D (daily) in the top toolbar. Each candle covers one interval.",
  },
  {
    title: "Switch the chart type",
    body: "Use the chart type button for candles, bars, line and more.",
  },
  {
    title: "Add indicators",
    body: "Open Indicators (the fx icon), search for one by name, and add it to the chart.",
  },
  {
    title: "Draw on the chart",
    body: "Choose lines, shapes or text from the left toolbar. Available on desktop.",
  },
  {
    title: "Take a snapshot",
    body: "Save or share the current chart with the camera icon. On mobile, swipe the top toolbar to find it.",
  },
] as const

const BODY_TEXT =
  "text-sm leading-[1.4] tracking-[-0.01em] text-[#808080] text-pretty"
const CARD = "rounded-[6px] border border-[#222] bg-[#121212]"
const CTA =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[6px] px-4 text-sm font-medium tracking-[-0.01em] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0086fc] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a]"
const CTA_OUTLINE = "border border-[#222] text-[#eee] hover:bg-[#1a1a1a]"

function GuideLink({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <a
      href={GUIDE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(CTA, CTA_OUTLINE, className)}
    >
      {children}
      <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
    </a>
  )
}

function SectionHead({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-2xl leading-none font-medium tracking-[-0.01em] text-[#eee]">
        {title}
      </h2>
      <p className={BODY_TEXT}>{body}</p>
    </div>
  )
}

function FeatureImage({
  src,
  fit,
  className,
}: {
  src: string
  fit: "contain" | "cover"
  className: string
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-[6px] bg-[#121212]",
        className
      )}
    >
      <Image
        src={`${IMAGE_DIR}/${src}`}
        alt=""
        fill
        sizes={FEATURE_IMAGE_SIZES}
        className={fit === "contain" ? "object-contain" : "object-cover"}
      />
    </div>
  )
}

export default function TradingViewPage() {
  return (
    <main className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[1168px] flex-col gap-24 px-6 pt-20 pb-[120px] max-[850px]:gap-16 max-[850px]:px-4 max-[850px]:pt-10 max-[850px]:pb-16">
        <section className="grid grid-cols-[minmax(0,520fr)_minmax(0,560fr)] items-center gap-10 max-[850px]:grid-cols-1 max-[850px]:gap-5">
          <div className="flex flex-col items-start gap-5">
            <span className="rounded-[6px] bg-[rgba(0,134,252,0.14)] px-3 py-1.5 text-xs leading-[18px] font-medium text-[#0086fc]">
              Partnership
            </span>
            <h1 className="text-[40px] leading-none font-medium tracking-[-0.01em] text-[#eee]">
              Built with
              <br />
              TradingView
            </h1>
            <p className="text-base leading-[1.4] tracking-[-0.01em] text-[#808080] text-pretty">
              Every market on Elysia Perps, including BTC and US500, is charted
              with TradingView. Read price action with TradingView&rsquo;s
              charting tools, right on the trading screen.
            </p>
            {/* Mobile shows this caption once, under the chart card below. */}
            <TradingViewCaption
              className="text-sm leading-[1.4] tracking-[-0.01em] max-[850px]:hidden"
              linkClassName="text-[#eee]"
            />
            <div className="flex items-center gap-2 max-[850px]:w-full max-[850px]:flex-col">
              <Link
                href="/trade"
                className={cn(
                  CTA,
                  "bg-[#0086fc] text-white hover:bg-[#0086fc]/90 max-[850px]:w-full"
                )}
              >
                View markets
              </Link>
              <GuideLink className="max-[850px]:w-full">
                TradingView guide
              </GuideLink>
            </div>
          </div>

          <div className="relative aspect-[560/308] w-full overflow-hidden rounded-[6px] border border-[#222] max-[850px]:hidden">
            <Image
              src={`${IMAGE_DIR}/hero-desktop.png`}
              alt=""
              fill
              loading="eager"
              sizes="560px"
              className="object-cover"
            />
          </div>

          <div className="hidden overflow-hidden rounded-[8px] border border-[#222] bg-[#121212] max-[850px]:block">
            <div className="relative aspect-[351/398] w-full">
              <Image
                src={`${IMAGE_DIR}/hero-mobile.png`}
                alt=""
                fill
                loading="eager"
                sizes="100vw"
                className="object-cover"
              />
            </div>
            <TradingViewCaption className="px-[9px] pt-2 pb-2.5" />
          </div>
        </section>

        <section className="flex flex-col gap-6 max-[850px]:gap-5">
          <SectionHead
            title="TradingView on Elysia Perps"
            body="Chart tools available on every market."
          />
          <div className="grid grid-cols-3 gap-4 max-[850px]:grid-cols-1 max-[850px]:gap-5">
            {FEATURES.map((feature) => (
              <article
                key={feature.title}
                className={cn(CARD, "flex flex-col gap-3.5 p-5")}
              >
                <FeatureImage
                  src={feature.desktopImage}
                  fit={feature.desktopFit}
                  className="h-[143px] max-[850px]:hidden"
                />
                <FeatureImage
                  src={feature.mobileImage}
                  fit={feature.mobileFit}
                  className="hidden h-[134px] max-[850px]:block"
                />
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-base leading-none font-medium text-[#eee]">
                    {feature.title}
                  </h3>
                  <p className={BODY_TEXT}>{feature.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-6 max-[850px]:gap-5">
          <SectionHead
            title="How to use the chart"
            body="The basics, step by step."
          />
          <div className="grid grid-cols-[minmax(0,740fr)_minmax(0,364fr)] items-start gap-4 max-[850px]:grid-cols-1 max-[850px]:gap-5">
            <ol className={cn(CARD, "flex flex-col px-5 py-1")}>
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="flex items-start gap-4 border-b border-[#1a1a1a] py-4 last:border-b-0 max-[850px]:gap-3"
                >
                  <span className="w-6 shrink-0 font-mono text-xs leading-5 text-[#0086fc] max-[850px]:w-5">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h3 className="text-sm leading-5 font-medium tracking-[-0.01em] text-[#eee]">
                      {step.title}
                    </h3>
                    <p className={BODY_TEXT}>{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <aside className={cn(CARD, "flex flex-col gap-3.5 p-5")}>
              <h3 className="text-base leading-none font-medium text-[#eee]">
                Want the full walkthrough?
              </h3>
              <p className={BODY_TEXT}>
                TradingView&apos;s official guide walks through the chart and
                its tools.
              </p>
              <GuideLink className="w-full">Open TradingView guide</GuideLink>
              <p className="text-xs leading-[18px] text-[#808080]">
                This opens tradingview.com in a new tab.
              </p>
            </aside>
          </div>
        </section>
      </div>
    </main>
  )
}
