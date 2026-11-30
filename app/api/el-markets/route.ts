import { NextResponse } from "next/server"
import type { ElMarketRow, ElMarketsPayload } from "@/types/elMarkets"

// Server-side aggregator for the Get EL page: where EL trades and each
// venue's 24h volume.
//
// Sources (all keyless; see docs shared 2026-08-21):
//   • CMC data-api (unofficial, what coinmarketcap.com itself renders) —
//     the 7 CMC-tracked pairs with volumeUsd / cex·dex split / marketUrl.
//   • XT.COM public ticker — XT is CMC-excluded (***) so it never appears
//     in the data-api response; fetched directly for the "excluded" section.
//   • GOPAX public stats — effectively a dead market (last trade 2026-08-15,
//     price ~2.5× off-market); shown excluded with its (near-zero) volume.
//   • Bithumb USDT/KRW — the ₩/$ rate for the footer note.
//
// One module-level cache serves all clients; a fresh upstream sweep at most
// every CACHE_TTL_MS. Each source fails independently — a CMC hiccup drops
// to the CoinGecko fallback, a dead XT/GOPAX just omits that row.

const CACHE_TTL_MS = 5 * 60_000

const UA = { "User-Agent": "Mozilla/5.0", accept: "application/json" }

/**
 * Fixed trade links (incl. our referral codes) — these override whatever
 * URL the aggregator reports. Keyed by normalized slug: CMC's exchangeSlug
 * as-is, with aliases for CoinGecko's fallback identifiers (`mxc`,
 * `uniswap_v2`) so the override survives a source switch.
 */
const TRADE_LINKS: Record<string, string> = {
  gate: "https://www.gate.com/trade/EL_USDT?ref=35748359",
  mexc: "https://www.mexc.com/exchange/EL_USDT?shareCode=mexc-3LzxQ",
  mxc: "https://www.mexc.com/exchange/EL_USDT?shareCode=mexc-3LzxQ",
  bithumb: "https://www.bithumb.com/trade/order/EL_KRW",
  "uniswap-v2":
    "https://dex.coinmarketcap.com/token/ethereum/0x2781246fe707bb15cee3e5ea354e2154a2877b16",
  uniswap_v2:
    "https://dex.coinmarketcap.com/token/ethereum/0x2781246fe707bb15cee3e5ea354e2154a2877b16",
  "pancakeswap-v3":
    "https://dex.coinmarketcap.com/token/bsc/0x5357e9c3488c7680e710b46b744e706e484b4ad7",
  pancakeswap_v3_bsc:
    "https://dex.coinmarketcap.com/token/bsc/0x5357e9c3488c7680e710b46b744e706e484b4ad7",
  sushiswap:
    "https://dex.coinmarketcap.com/token/ethereum/0x2781246fe707bb15cee3e5ea354e2154a2877b16",
  bitkub: "https://www.bitkub.com/market/EL",
  xt: "https://www.xt.com/en/trade/el_usdt?ref=KN7WDF",
  gopax: "https://www.gopax.co.kr/exchange/el-krw",
}

function tradeLink(slug: string, fallback?: string): string | undefined {
  return TRADE_LINKS[slug] ?? fallback
}

/**
 * Venues to drop entirely. Perps accepts only ERC-20 (Ethereum) EL for
 * deposit, so BSC-chain EL (PancakeSwap) is not a usable on-ramp here.
 */
const EXCLUDED_SLUGS = new Set(["pancakeswap-v3", "pancakeswap_v3_bsc"])

/**
 * Display-name overrides, keyed by normalized slug. CMC/CoinGecko report the
 * chain inconsistently (Uniswap v2 omits it), so we pin the chain ourselves.
 */
const DISPLAY_NAMES: Record<string, string> = {
  "uniswap-v2": "Uniswap v2 (Ethereum)",
  uniswap_v2: "Uniswap v2 (Ethereum)",
}

async function getJson<T>(url: string, headers?: Record<string, string>) {
  const res = await fetch(url, {
    headers: { ...UA, ...headers },
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`${url} -> ${res.status}`)
  return (await res.json()) as T
}

interface CmcPair {
  exchangeName: string
  exchangeSlug: string
  marketPair: string
  volumeUsd: number
  centerType: "cex" | "dex"
  marketUrl?: string
}

async function fetchTrackedFromCmc(): Promise<ElMarketRow[]> {
  const d = await getJson<{ data: { marketPairs: CmcPair[] } }>(
    "https://api.coinmarketcap.com/data-api/v3/cryptocurrency/market-pairs/latest?slug=elysia&start=1&limit=50&category=spot&centerType=all",
    { Referer: "https://coinmarketcap.com/" }
  )
  return d.data.marketPairs.map((m) => ({
    exchange: m.exchangeName,
    slug: m.exchangeSlug,
    pair: m.marketPair,
    volumeUsd: m.volumeUsd ?? 0,
    type: m.centerType,
    url: tradeLink(m.exchangeSlug, m.marketUrl),
  }))
}

interface CgTicker {
  market: { name: string; identifier: string }
  base: string
  target: string
  converted_volume: { usd: number }
  trade_url: string | null
}

/** Fallback when the (unofficial) CMC endpoint breaks: CoinGecko tickers.
 *  Close enough (±few %) but misses PancakeSwap — acceptable for a fallback. */
async function fetchTrackedFromCoinGecko(): Promise<ElMarketRow[]> {
  const d = await getJson<{ tickers: CgTicker[] }>(
    "https://api.coingecko.com/api/v3/coins/elysia/tickers"
  )
  const DEX_IDS = new Set(["uniswap_v2", "sushiswap"])
  return d.tickers
    .filter((t) => t.market.identifier !== "xt") // XT belongs to `excluded`
    .map((t) => ({
      exchange: t.market.name,
      slug: t.market.identifier,
      // CG reports DEX pairs as raw contract addresses — normalize to EL/USDT.
      pair: t.base.startsWith("0X") ? "EL/USDT" : `${t.base}/${t.target}`,
      volumeUsd: t.converted_volume?.usd ?? 0,
      type: DEX_IDS.has(t.market.identifier)
        ? ("dex" as const)
        : ("cex" as const),
      url: tradeLink(t.market.identifier, t.trade_url ?? undefined),
    }))
}

/** XT.COM — CMC tracks it as volume-excluded, so it only exists here. */
async function fetchXt(): Promise<ElMarketRow | null> {
  try {
    const d = await getJson<{ result: { v: string }[] }>(
      "https://sapi.xt.com/v4/public/ticker/24h?symbol=el_usdt"
    )
    const v = parseFloat(d.result?.[0]?.v ?? "0")
    if (!Number.isFinite(v)) return null
    // Quote volume is USDT ≈ USD.
    return {
      exchange: "XT.COM",
      slug: "xt",
      pair: "EL/USDT",
      volumeUsd: v,
      type: "cex",
      url: tradeLink("xt"),
    }
  } catch {
    return null
  }
}

async function fetchGopax(usdKrw: number | null): Promise<ElMarketRow | null> {
  try {
    const d = await getJson<{ quoteVolume: number }>(
      "https://api.gopax.co.kr/trading-pairs/EL-KRW/ticker"
    )
    const krw = d.quoteVolume ?? 0
    return {
      exchange: "GOPAX",
      slug: "gopax",
      pair: "EL/KRW",
      volumeUsd: usdKrw ? krw / usdKrw : 0,
      type: "cex",
      url: tradeLink("gopax"),
    }
  } catch {
    return null
  }
}

async function fetchUsdKrw(): Promise<number | null> {
  try {
    const d = await getJson<{ data: { closing_price: string } }>(
      "https://api.bithumb.com/public/ticker/USDT_KRW"
    )
    const rate = parseFloat(d.data.closing_price)
    return Number.isFinite(rate) && rate > 0 ? rate : null
  } catch {
    return null
  }
}

let cache: { at: number; data: ElMarketsPayload } | null = null

export async function GET() {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return NextResponse.json(cache.data)
  }

  const usdKrw = await fetchUsdKrw()

  let tracked: ElMarketRow[] = []
  try {
    tracked = await fetchTrackedFromCmc()
  } catch {
    try {
      tracked = await fetchTrackedFromCoinGecko()
    } catch {
      // Both listings down: serve the stale cache if we have one.
      if (cache) return NextResponse.json(cache.data)
    }
  }
  // Fixed display order per Figma 3147-2768 — NOT volume-sorted, so rows
  // don't reshuffle between refreshes. Unknown venues (newly listed on CMC)
  // append at the end in their reported order.
  const ORDER = [
    "gate",
    "mexc",
    "mxc",
    "bithumb",
    "bitkub",
    "sushiswap",
    "uniswap-v2",
    "uniswap_v2",
  ]
  const orderOf = (slug: string) => {
    const i = ORDER.indexOf(slug)
    return i === -1 ? ORDER.length : i
  }

  const direct = (await Promise.all([fetchXt(), fetchGopax(usdKrw)])).filter(
    (r): r is ElMarketRow => r !== null
  )
  const markets = [...tracked, ...direct]
    .filter((m) => !EXCLUDED_SLUGS.has(m.slug))
    .map((m) => ({ ...m, exchange: DISPLAY_NAMES[m.slug] ?? m.exchange }))
  markets.sort((a, b) => orderOf(a.slug) - orderOf(b.slug))

  const data: ElMarketsPayload = {
    markets,
    usdKrw,
    updatedAt: new Date().toISOString(),
  }
  if (markets.length > 0) cache = { at: Date.now(), data }
  return NextResponse.json(data)
}
