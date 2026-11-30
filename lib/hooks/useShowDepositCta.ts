"use client"

import { useConnection, useReadContract } from "wagmi"
import { erc20Abi, parseUnits } from "viem"
import { useBalance } from "@/lib/hooks/useBalance"
import { useSelectedPair } from "@/lib/stores"
import { ASSET_IDS } from "@/lib/constants/assets"
import { networks } from "@/lib/constants/wagmi"
import {
  ASSET_ID_TO_CHAIN_ID,
  getMinDepositTokens,
  getTokenAddress,
} from "@/lib/contracts/addresses"
import type { Balance } from "@/types"

/**
 * Should trade CTAs be replaced with "Deposit to Trade" (Figma 3118-2049)?
 *
 * True when a CONNECTED wallet has zero available balance in the current
 * market's quote collateral — every order attempt would dead-end in
 * "Not Enough Margin", so the real next step is a deposit. Gated on the
 * balance response having ARRIVED (`balanceData != null`): the raw 0 is
 * also the loading default, and without the gate the CTA flashes during
 * the initial fetch. Shared by the desktop trading form's submit button
 * and the mobile sticky Buy/Sell bar so the two can never disagree.
 */
export function useShowDepositCta(): boolean {
  const { address } = useConnection()
  const { data: balanceData } = useBalance()
  const pair = useSelectedPair()

  if (!address || balanceData == null) return false
  const quoteBalance = (balanceData.balances ?? []).find(
    (b: Balance) => b.asset_id === pair.quote_currency
  )
  const available = quoteBalance ? parseFloat(quoteBalance.available) : 0
  return available <= 0
}

export type DepositCtaKind = "deposit" | "get-el"

// EL on the chain that hosts it (Ethereum mainnet / Sepolia), the wallet token
// the deposit flow pulls from.
const EL_CHAIN_ID = ASSET_ID_TO_CHAIN_ID[ASSET_IDS.EL]
const EL_TOKEN =
  EL_CHAIN_ID != null ? getTokenAddress(EL_CHAIN_ID, ASSET_IDS.EL) : undefined

/**
 * Which zero-balance CTA to show, or null for the normal order button.
 *
 * "get-el" (Figma 4185-8435) when the wallet also holds less EL than the
 * minimum deposit and the account holds no EL$ at all (none locked in
 * positions or orders either): a deposit can't succeed, so the next step is
 * getting EL. Only on an EL-quoted market and a supported network; while the
 * wallet balance is still loading (or on any other case) it stays "deposit",
 * so the label never flips from Get EL back to Deposit.
 */
export function useDepositCtaKind(): DepositCtaKind | null {
  const showDepositCta = useShowDepositCta()
  const { address, chainId } = useConnection()
  const { data: balanceData } = useBalance()
  const pair = useSelectedPair()
  const elBalance = balanceData?.balances?.find(
    (b: Balance) => b.asset_id === ASSET_IDS.EL
  )
  const holdsNoEl =
    !elBalance ||
    parseFloat(elBalance.available) +
      parseFloat(elBalance.locked) +
      parseFloat(elBalance.order_margin) <=
      0
  const enabled =
    showDepositCta &&
    pair.quote_currency === ASSET_IDS.EL &&
    holdsNoEl &&
    networks.some((n) => n.id === chainId) &&
    !!address &&
    !!EL_TOKEN

  const { data: decimals } = useReadContract({
    address: EL_TOKEN,
    abi: erc20Abi,
    functionName: "decimals",
    chainId: EL_CHAIN_ID,
    query: { enabled },
  })
  const { data: walletEl } = useReadContract({
    address: EL_TOKEN,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: EL_CHAIN_ID,
    query: { enabled },
  })

  if (!showDepositCta) return null
  if (!enabled || walletEl == null || decimals == null) return "deposit"
  const minEl = parseUnits(String(getMinDepositTokens(ASSET_IDS.EL)), decimals)
  return walletEl < minEl ? "get-el" : "deposit"
}

/** Figma 3118-2049 gradient — one definition so form + mobile bar match. */
export const DEPOSIT_CTA_GRADIENT =
  "linear-gradient(90deg, #4eacff 0%, #0086fc 22%, #0086fc 80%, #4eacff 100%)"
