import { NextResponse } from "next/server"

// Server-side proxy for a Xaman (XRP Ledger) wallet's XRP balance.
//
// Why a proxy (not a direct browser call):
//   • the public rippled JSON-RPC endpoints don't all send CORS headers, so a
//     browser fetch is unreliable; one server-side call works everywhere,
//   • the endpoint (livenet vs testnet) is chosen here from NEXT_PUBLIC_NETWORK,
//     mirroring the backend's XRPL rail, with an XRPL_RPC_URL override.
//
// GET /api/xrpl/balance?address=r...  →  { xrp: number | null }
//   • xrp: the account's spendable XRP (drops / 1e6), 0 for an unfunded wallet,
//     null when the address is missing/invalid or the ledger can't be reached.

const RPC_URL =
  process.env.XRPL_RPC_URL ||
  (process.env.NEXT_PUBLIC_NETWORK === "mainnet"
    ? "https://xrplcluster.com/"
    : "https://s.altnet.rippletest.net:51234/")

const CACHE_TTL_MS = 15_000

// Module-level cache: at most one upstream call per address per CACHE_TTL_MS,
// shared across all clients hitting this route.
const cache = new Map<string, { at: number; xrp: number | null }>()

// XRPL classic address: base58 'r' + 24–34 of the ripple alphabet.
const R_ADDRESS = /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/

export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address")
  if (!address || !R_ADDRESS.test(address)) {
    return NextResponse.json({ xrp: null }, { status: 400 })
  }

  const hit = cache.get(address)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return NextResponse.json({ xrp: hit.xrp })
  }

  try {
    const res = await fetch(RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method: "account_info",
        params: [{ account: address, ledger_index: "validated" }],
      }),
      cache: "no-store",
    })
    if (!res.ok) return NextResponse.json({ xrp: null }, { status: 502 })

    const data = await res.json()
    const result = data?.result

    // An unfunded (never-activated) wallet returns actNotFound — treat as 0 XRP
    // rather than an error, so the UI shows "0 XRP" instead of nothing.
    if (result?.status === "error") {
      if (result.error === "actNotFound") {
        cache.set(address, { at: Date.now(), xrp: 0 })
        return NextResponse.json({ xrp: 0 })
      }
      return NextResponse.json({ xrp: null }, { status: 502 })
    }

    const drops = result?.account_data?.Balance
    const xrp = drops != null ? Number(drops) / 1_000_000 : null
    cache.set(address, { at: Date.now(), xrp })
    return NextResponse.json({ xrp })
  } catch {
    return NextResponse.json({ xrp: null }, { status: 502 })
  }
}
