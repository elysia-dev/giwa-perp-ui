"use client"

// Get EL — where to buy EL, with live 24h volumes per venue.
// Design: Figma 2026_ELYSIA node 3147-2756 (page) / 3147-2915 (mobile).
// One flat list in fixed design order (no separate "excluded" zone).
//
// Data: /api/el-markets (server aggregate — CMC data-api for the listed
// pairs, XT/GOPAX fetched directly, Bithumb for the ₩/$ rate; 5-min server
// cache). This page only filters and renders.

import { useMemo, useState } from "react"
import Image from "next/image"
import { ExternalLink } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { PageShell } from "@/components/layout/PageShell"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { ElMarketRow, ElMarketsPayload } from "@/types/elMarkets"

type VenueFilter = "all" | "cex" | "dex"

const FILTERS: { id: VenueFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "cex", label: "CEX" },
  { id: "dex", label: "DEX" },
]

// Column widths straight from Figma (360/200/280 at 880px) expressed as
// ratios so the table degrades proportionally below the max width.
const COLS =
  "grid grid-cols-[minmax(0,360fr)_minmax(0,200fr)_minmax(0,280fr)] items-center"

function formatUsd(v: number): string {
  if (v >= 1000)
    return `$${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Figma's bordered ⓘ dot (14px circle) with our tooltip behavior. */
function InfoDot({ text }: { text: string }) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="flex size-[14px] shrink-0 cursor-default items-center justify-center rounded-full border border-[#808080]/70 text-[10px] leading-none text-[#808080]">
            i
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-[280px]">
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

/** Real logo pngs (exported from Figma 3147-2768). Per-design circle
 *  backgrounds: dark logos (Gate/MEXC/Bithumb) sit on a white disc with
 *  padding, full-bleed marks on a faint one; CG fallback slugs use `_`,
 *  files use `-`. */
const ICON_STYLE: Record<string, { bg: string; pad: boolean }> = {
  gate: { bg: "#ffffff", pad: true },
  mexc: { bg: "#ffffff", pad: true },
  bithumb: { bg: "#ffffff", pad: true },
  gopax: { bg: "#2c2b2a", pad: false },
}

function ExchangeIcon({ slug, name }: { slug: string; name: string }) {
  const [errored, setErrored] = useState(false)
  const norm = slug.replace(/_/g, "-")
  const style = ICON_STYLE[norm] ?? {
    bg: "rgba(255,255,255,0.07)",
    pad: false,
  }
  if (errored) {
    return (
      <span className="inline-block size-[30px] shrink-0 rounded-full bg-muted" />
    )
  }
  return (
    <span
      className="flex size-[30px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#222]"
      style={{ backgroundColor: style.bg }}
    >
      <Image
        src={`/icons/exchanges/${norm}.png`}
        alt={name}
        width={30}
        height={30}
        onError={() => setErrored(true)}
        className={style.pad ? "size-[21px]" : "size-[30px]"}
      />
    </span>
  )
}

function TypeChip({ type }: { type: "cex" | "dex" }) {
  return (
    <span className="rounded-[4px] bg-white/[0.06] px-1.5 py-0.5 text-xs font-medium uppercase leading-none text-[#808080]">
      {type}
    </span>
  )
}

function PairLink({ row }: { row: ElMarketRow }) {
  if (!row.url) return <span className="text-[#808080]">{row.pair}</span>
  return (
    <a
      href={row.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-[#0086fc] hover:underline"
    >
      {row.pair}
      <ExternalLink className="size-3" />
    </a>
  )
}

function MarketRow({ row }: { row: ElMarketRow }) {
  return (
    <>
      {/* Desktop: 3-column grid (Figma 3147-2768) */}
      <div className={`${COLS} px-6 py-4 max-[850px]:hidden`}>
        <span className="flex min-w-0 items-center gap-3">
          <ExchangeIcon slug={row.slug} name={row.exchange} />
          <span className="truncate text-sm tracking-[-0.14px] text-[#eee]">
            {row.exchange}
          </span>
          <TypeChip type={row.type} />
        </span>
        <span className="text-sm tracking-[-0.14px]">
          <PairLink row={row} />
        </span>
        <span className="text-right font-mono text-sm leading-[18px] text-[#eee]">
          {formatUsd(row.volumeUsd)}
        </span>
      </div>

      {/* Mobile: icon + two-line stack, volume right (Figma 3147-2915) */}
      <div className="hidden items-center gap-3 px-4 py-3 max-[850px]:flex">
        <ExchangeIcon slug={row.slug} name={row.exchange} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-sm tracking-[-0.14px] text-[#eee]">
            {row.exchange}
          </span>
          <span className="flex items-center gap-1.5 text-xs">
            <span className="font-medium uppercase text-[#808080]">
              {row.type}
            </span>
            <span className="text-[#808080]/60">·</span>
            <PairLink row={row} />
          </span>
        </span>
        <span className="shrink-0 text-right font-mono text-sm leading-[18px] text-[#eee]">
          {formatUsd(row.volumeUsd)}
        </span>
      </div>
    </>
  )
}

function RowDivider({ strong }: { strong?: boolean }) {
  return (
    <div className={`h-px w-full ${strong ? "bg-[#222]" : "bg-[#1a1a1a]"}`} />
  )
}

export default function GetElPage() {
  const [filter, setFilter] = useState<VenueFilter>("all")

  const { data, isLoading, isError } = useQuery<ElMarketsPayload>({
    queryKey: ["elMarkets"],
    queryFn: async () => {
      const res = await fetch("/api/el-markets")
      if (!res.ok) throw new Error("el-markets fetch failed")
      return res.json()
    },
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  })

  const markets = useMemo(
    () =>
      (data?.markets ?? []).filter(
        (r) => filter === "all" || r.type === filter
      ),
    [data, filter]
  )
  const marketCount = data?.markets.length ?? 0

  return (
    <PageShell>
      <div className="mx-auto flex w-full max-w-[880px] flex-col gap-5 py-4 max-[850px]:gap-4 max-[850px]:px-1 max-[850px]:py-3">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-medium leading-none text-[#eee]">
              Get EL
            </h1>
            <p className="max-w-[430px] text-xs leading-[18px] text-[#808080]">
              EL is listed on the exchanges below. Volumes are 24-hour, sourced
              from CoinMarketCap.
            </p>
          </div>
          {/* All / CEX / DEX segmented filter — Figma: px16/py7, 12px Medium */}
          <div className="flex overflow-hidden rounded-[6px] border border-[#222] max-[850px]:w-full">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-4 py-[7px] text-xs font-medium leading-[18px] transition-colors max-[850px]:flex-1 max-[850px]:py-[11px] max-[850px]:text-center ${
                  filter === f.id
                    ? "bg-[#222] text-[#eee]"
                    : "text-[#808080] hover:text-[#eee]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </header>

        <div className="overflow-hidden rounded-[6px] border border-[#222] bg-[#121212]">
          {/* Column header — no background tint per design */}
          <div
            className={`${COLS} px-6 py-3.5 text-xs font-medium text-[#808080] max-[850px]:flex max-[850px]:justify-between max-[850px]:px-4 max-[850px]:py-3`}
          >
            <span>Exchange</span>
            <span className="max-[850px]:hidden">Pair</span>
            <span className="flex items-center justify-end gap-1.5">
              24h volume (USD)
              <InfoDot text="24-hour rolling quote volume, converted to USD." />
            </span>
          </div>
          <RowDivider strong />

          {isLoading && (
            <div className="flex h-40 items-center justify-center text-sm text-[#808080]">
              Loading markets…
            </div>
          )}
          {isError && !isLoading && (
            <div className="flex h-40 items-center justify-center text-sm text-[#808080]">
              Couldn’t load market data. Try again shortly.
            </div>
          )}

          {!isLoading && !isError && (
            <>
              {markets.map((row, i) => (
                <div key={`${row.slug}:${row.pair}`}>
                  {i > 0 && <RowDivider />}
                  <MarketRow row={row} />
                </div>
              ))}

              <RowDivider strong />
              {/* Footer note */}
              <div className="flex items-center justify-between gap-2 px-6 pb-4 pt-3.5 text-xs text-[#808080] max-[850px]:flex-col max-[850px]:items-start max-[850px]:gap-1 max-[850px]:px-4 max-[850px]:pb-3.5 max-[850px]:pt-3">
                <span className="leading-[18px]">
                  {data?.usdKrw
                    ? `Converted at ₩${Math.round(data.usdKrw).toLocaleString("en-US")} / $1. `
                    : ""}
                  Volumes are 24-hour, converted to USD.
                </span>
                <span className="shrink-0 leading-[18px]">
                  {marketCount} markets
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </PageShell>
  )
}
