"use client"

import { useEffect, useRef } from "react"
import { useConnection, useReadContract, useBalance } from "wagmi"
import { erc20Abi, formatUnits } from "viem"
import { networkConfig } from "@network-config"
import { PRIMARY_CHAIN_ID } from "@/lib/constants/network"
import { ASSET_IDS } from "@/lib/constants/assets"
import {
  initPostHog,
  identifyWallet,
  registerSessionProps,
  resetAnalytics,
  trackWalletConnect,
  balanceBucket,
  ethGasOk,
} from "./posthog"

// EL collateral token on the primary chain — the on-chain balance bucketed at
// connect (`el_balance_bucket`). Resolved once from the network config.
const EL_TOKEN = networkConfig.collateralTokens[PRIMARY_CHAIN_ID]?.find(
  (t) => t.assetId === ASSET_IDS.EL
)?.address

/**
 * PostHog bootstrap + wallet-connect funnel entry. Rendered once inside
 * Web3Provider (needs wagmi context). It:
 *   • inits PostHog on mount (no-op without a key),
 *   • `identify`s the wallet so every later event is keyed to it (the on-chain
 *     join key — so downstream events don't each need to thread the address),
 *   • fires `wallet_connect` once per connected address with the connection-time
 *     EL/ETH balance buckets and `is_reconnect`,
 *   • resets on disconnect.
 */
export function AnalyticsTracker() {
  const { address, status, chainId, connector } = useConnection()

  // EL wallet balance — bucketed, never sent raw.
  const { data: elDecimals } = useReadContract({
    address: EL_TOKEN,
    abi: erc20Abi,
    functionName: "decimals",
    chainId: PRIMARY_CHAIN_ID,
    query: { enabled: !!EL_TOKEN },
  })
  const { data: elRaw, isLoading: elLoading } = useReadContract({
    address: EL_TOKEN,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: PRIMARY_CHAIN_ID,
    query: { enabled: !!address && !!EL_TOKEN },
  })
  // Native ETH (gas) balance.
  const { data: ethBal } = useBalance({
    address,
    chainId: PRIMARY_CHAIN_ID,
    query: { enabled: !!address },
  })

  const prevStatus = useRef(status)
  const isReconnectRef = useRef(false)
  const firedFor = useRef<string | null>(null)

  useEffect(() => {
    initPostHog()
  }, [])

  // Classify the transition INTO "connected": a reload auto-reconnect passes
  // through "reconnecting", a fresh user click through "connecting". Captured
  // here (not in the fire effect) so a later re-run while balances load can't
  // lose the reconnect flag.
  useEffect(() => {
    const prev = prevStatus.current
    prevStatus.current = status
    if (status === "disconnected") {
      firedFor.current = null
      isReconnectRef.current = false
      resetAnalytics()
      return
    }
    if (status === "connected" && prev === "reconnecting") {
      isReconnectRef.current = true
    } else if (status === "connected" && prev === "connecting") {
      isReconnectRef.current = false
    }
  }, [status])

  // Fire once per connected address, after the EL balance resolves so the bucket
  // is accurate (an account switch re-fires: `firedFor` is keyed by address).
  useEffect(() => {
    if (status !== "connected" || !address) return
    const key = address.toLowerCase()
    if (firedFor.current === key) return
    if (EL_TOKEN && elLoading) return

    firedFor.current = key
    identifyWallet(address)
    // Super properties → attached to every subsequent event (common params).
    registerSessionProps({ chainId, walletType: connector?.name })

    const el =
      elRaw != null
        ? parseFloat(formatUnits(elRaw as bigint, (elDecimals as number) ?? 18))
        : undefined
    const eth = ethBal
      ? parseFloat(formatUnits(ethBal.value, ethBal.decimals))
      : undefined

    trackWalletConnect({
      wallet: address,
      chainId,
      walletType: connector?.name,
      elBalanceBucket: el != null ? balanceBucket(el) : undefined,
      ethGasOk: eth != null ? ethGasOk(eth) : undefined,
      isReconnect: isReconnectRef.current,
    })
    isReconnectRef.current = false
  }, [
    status,
    address,
    elLoading,
    elRaw,
    elDecimals,
    ethBal,
    chainId,
    connector,
  ])

  return null
}
