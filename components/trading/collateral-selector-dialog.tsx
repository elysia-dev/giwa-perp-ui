"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check } from "lucide-react"
import { useConnection, useReadContract } from "wagmi"
import { erc20Abi, formatUnits } from "viem"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { EcosystemLogo } from "@/components/trading/ecosystem-logo"
import { useMarketStore, useSelectedPair } from "@/lib/stores"
import { useMintToken } from "@/lib/hooks/useMintToken"
import { useAccount } from "@/lib/hooks/useAccount"
import { useXrplWalletBalance } from "@/lib/hooks/useXrplWalletBalance"
import {
  ACTIVE_COLLATERAL_ASSET_IDS,
  ASSET_ID_TO_CHAIN_ID,
  CONTRACTS,
  getTokenAddress,
} from "@/lib/contracts/addresses"
import { PRIMARY_CHAIN_ID } from "@/lib/constants/network"
import {
  ECOSYSTEMS,
  XRPL_COLLATERAL_ASSET_ID,
  isPairRoutable,
  type Ecosystem,
} from "@/lib/config/markets"
import { tradingToast } from "@/lib/utils/toast"
import { marketDisplaySymbol } from "@/lib/utils/marketLabel"

/**
 * On-chain WALLET balance of an ecosystem's collateral token, read from the
 * chain that actually hosts it (EL → Sepolia, USDC → Giwa Sepolia, …). Each
 * live row reads its own balance — the old single-read-for-current-quote
 * approach couldn't show amounts on the other selectable rows, and read
 * `decimals` from the primary chain even for tokens living elsewhere (which
 * would misformat 6-decimal USDC by ~10^12).
 */
function useEcoWalletAmount(eco: Ecosystem, enabled: boolean): string | null {
  const { address } = useConnection()
  const assetId = eco.quoteAssetId
  const chainId =
    assetId != null
      ? (ASSET_ID_TO_CHAIN_ID[assetId] ?? PRIMARY_CHAIN_ID)
      : PRIMARY_CHAIN_ID
  const tokenAddress =
    assetId != null
      ? (getTokenAddress(chainId, assetId) ??
        CONTRACTS[chainId]?.collateralToken)
      : undefined
  const { decimals } = useMintToken(tokenAddress, chainId)
  const { data: walletBalance } = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId,
    query: { enabled: enabled && !!address && !!tokenAddress },
  })
  if (walletBalance == null) return null
  return parseFloat(formatUnits(walletBalance, decimals ?? 18)).toLocaleString(
    "en-US",
    { maximumFractionDigits: 2 }
  )
}

interface Props {
  trigger: React.ReactNode
}

/**
 * Collateral (deposit token) picker — Figma node 2236-1528. Lists every
 * ecosystem's collateral token; a token is selectable only when the current
 * market's base actually has a live pair quoted in it (so on mainnet, where
 * only EL pairs exist, EL is the sole live option and the rest read "Soon").
 * Selecting a live collateral routes to the same base market under that quote.
 */
export function CollateralSelectorDialog({ trigger }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const pair = useSelectedPair()
  const pairs = useMarketStore((s) => s.pairs)

  const currentQuote = pair.quote_currency
  const base = pair.base.toUpperCase()

  // XRP is held in the user's Xaman (XRP Ledger) wallet, not an EVM wallet, so
  // its row shows the on-chain XRP balance of the wallet this session signed in
  // with — the XRPL counterpart to the EVM rows' wallet balance. Read it from
  // the ledger (via /api/xrpl/balance). No XRPL session → no address → no read.
  const account = useAccount()
  const xrplAddress = [
    account.data?.accounts?.[0]?.signed_in_with,
    account.data?.accounts?.[0]?.l1_address,
  ].find((a) => a?.startsWith("r"))
  const { data: xrpWallet } = useXrplWalletBalance(xrplAddress)
  const xrpWalletAmount =
    xrpWallet != null
      ? xrpWallet.toLocaleString("en-US", { maximumFractionDigits: 2 })
      : null

  // A collateral is selectable when the network config says it's active
  // (ACTIVE_COLLATERAL_ASSET_IDS — mainnet: EL only; testnet: EL + USDT per
  // ELP-499; retired USDC/ARB read "Soon"), isPairRoutable allows it for
  // this base (testnet USDT is scoped to USDKRW — BTC-PERP-USDT still
  // exists on dev but is retired), and a live pair actually exists.
  const isLiveFor = (eco: (typeof ECOSYSTEMS)[number]) =>
    eco.quoteAssetId != null &&
    // XRP is deposited over the XRP Ledger, not an EVM chain, so it is not in
    // the EVM deposit list (ACTIVE_COLLATERAL_ASSET_IDS) — it has its own rail.
    (ACTIVE_COLLATERAL_ASSET_IDS.includes(eco.quoteAssetId) ||
      eco.quoteAssetId === XRPL_COLLATERAL_ASSET_ID) &&
    isPairRoutable(base, eco.quoteAssetId) &&
    pairs.some(
      (p) =>
        p.base.toUpperCase() === base && p.quote_currency === eco.quoteAssetId
    )

  // Order: current collateral first, then other live tokens, then "Soon".
  // (Figma leads with the selected token; the array's own order is otherwise
  // preserved within each group.)
  const ordered = [...ECOSYSTEMS].sort((a, b) => {
    const rank = (eco: (typeof ECOSYSTEMS)[number]) =>
      eco.quoteAssetId != null && eco.quoteAssetId === currentQuote
        ? 0
        : isLiveFor(eco) || eco.displaySoon === true
          ? 1
          : 2
    return rank(a) - rank(b)
  })

  const handleSelect = (eco: (typeof ECOSYSTEMS)[number]) => {
    // Same-collateral tap just closes.
    if (eco.quoteAssetId != null && eco.quoteAssetId === currentQuote) {
      setOpen(false)
      return
    }
    // Enabled rails route; so do "Soon" teasers that are actually tradable
    // (Ecosystem.displaySoon — e.g. XRP). Prefer a pair on the current base,
    // then fall back to the token's own market (XRP only quotes BTC-PERP-XRP,
    // so it opens from any base). Rails with no pair at all hit the toast.
    if (
      eco.quoteAssetId != null &&
      (isLiveFor(eco) || eco.displaySoon === true)
    ) {
      const resolved =
        pairs.find(
          (p) =>
            p.base.toUpperCase() === base &&
            p.quote_currency === eco.quoteAssetId
        ) ?? pairs.find((p) => p.quote_currency === eco.quoteAssetId)
      if (resolved) {
        // Navigate with the DISPLAY slug (SPY→US500); the URL sync resolves it
        // back to the server name for the store.
        router.replace(`/trade/${marketDisplaySymbol(resolved.name)}`)
        setOpen(false)
        return
      }
    }
    tradingToast.info(
      "Coming soon",
      `${eco.collateralToken} (${eco.name}) is not yet available as collateral.`
    )
  }

  return (
    // `modal`: same iframe caveat as MarketSelectorDialog — clicks landing on
    // the TradingView chart iframe are invisible to non-modal outside-click
    // detection, leaving the popover stuck open.
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        sideOffset={8}
        className="w-[320px] overflow-hidden rounded-lg border border-border bg-popover p-0 shadow-xl"
      >
        <div className="border-b border-border px-4 py-3">
          <div className="text-sm font-semibold text-[#0086fc]">
            Trade with any token
          </div>
          <div className="text-xs text-muted-foreground">
            Deposit any asset as collateral
          </div>
        </div>
        <ul className="max-h-[400px] overflow-y-auto py-1">
          {ordered.map((eco) => (
            <CollateralRow
              key={eco.id}
              eco={eco}
              isCurrent={
                eco.quoteAssetId != null && eco.quoteAssetId === currentQuote
              }
              isLive={isLiveFor(eco)}
              xrpWalletAmount={xrpWalletAmount}
              onSelect={() => handleSelect(eco)}
            />
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

/**
 * One collateral row. Split out so each live row can call the wallet-balance
 * hook for ITS OWN chain (hooks can't run inside `.map`) — this is what lets
 * the USDC row show the user's Giwa Sepolia MockUSDC balance next to the EL
 * row's Sepolia balance.
 */
function CollateralRow({
  eco,
  isCurrent,
  isLive,
  xrpWalletAmount,
  onSelect,
}: {
  eco: Ecosystem
  isCurrent: boolean
  isLive: boolean
  /** Xaman wallet XRP balance for the XRPL rail; null when unavailable. */
  xrpWalletAmount: string | null
  onSelect: () => void
}) {
  // XRP lives in a Xaman (XRP Ledger) wallet, not an EVM one, so its balance is
  // the ledger read passed in — never an ERC-20 read, which would fall back to
  // the EL token and mislabel EL as XRP.
  const isXrplRail =
    eco.quoteAssetId != null && eco.quoteAssetId === XRPL_COLLATERAL_ASSET_ID
  // Only genuinely-disabled rails (no live pair, not an announced-later teaser)
  // read "Soon" on the right. Teasers like XRP stay selectable and show their
  // balance, with the "Soon" tag sitting next to the symbol instead.
  const showRightSoon = !isCurrent && !isLive && eco.displaySoon !== true
  // EVM rails read their own chain's wallet balance, and only when the row is
  // actionable (current/live) — "Soon" rows and the XRPL rail skip the RPC.
  const walletAmount = useEcoWalletAmount(
    eco,
    (isCurrent || isLive) && !isXrplRail
  )
  const amount = isXrplRail ? xrpWalletAmount : walletAmount
  return (
    <li>
      <button
        onClick={onSelect}
        className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/40 ${
          isLive || isCurrent || eco.displaySoon === true
            ? "cursor-pointer"
            : "cursor-default opacity-60"
        }`}
      >
        <EcosystemLogo ecosystem={eco} size={28} />
        <span className="flex min-w-0 flex-col">
          {/* Selected collateral shows in its own brand color (EL = blue),
              not a generic accent — Figma 2236-1528. An announced-later rail
              (displaySoon — e.g. XRP) keeps the normal text color even when
              selected, so it doesn't recolor to its muted brand gray. */}
          <span className="flex items-center gap-1.5">
            <span
              className={`text-sm font-semibold ${
                isCurrent && eco.displaySoon !== true ? "" : "text-foreground"
              }`}
              style={
                isCurrent && eco.displaySoon !== true
                  ? { color: eco.color }
                  : undefined
              }
            >
              {eco.collateralToken}
            </span>
            {/* "Soon" sits right next to the symbol for rails we don't announce
                yet but keep selectable (Ecosystem.displaySoon — e.g. XRP). It
                stays even when the rail is the selected collateral. */}
            {eco.displaySoon === true && (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                Soon
              </span>
            )}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {eco.name}
          </span>
        </span>
        {/* Right side: held balance ("✓ 1,000 EL" when selected — brand check
            + amount; live and teaser (XRP) rows show their balance), else
            "Soon" for genuinely-disabled tokens. */}
        <span className="ml-auto flex shrink-0 items-center gap-2 text-sm">
          {isCurrent && (
            <Check className="h-4 w-4" style={{ color: eco.color }} />
          )}
          {showRightSoon ? (
            <span className="text-xs text-muted-foreground/70">Soon</span>
          ) : (
            <span className="font-mono text-foreground">
              {amount ?? "0"} {eco.collateralToken}
            </span>
          )}
        </span>
      </button>
    </li>
  )
}
