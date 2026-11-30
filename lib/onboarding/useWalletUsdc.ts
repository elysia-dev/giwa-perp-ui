"use client"

import { erc20Abi } from "viem"
import { useConnection, useReadContract } from "wagmi"
import { ASSET_IDS } from "@/lib/constants/assets"
import { PRIMARY_CHAIN_ID } from "@/lib/constants/network"
import {
  ASSET_ID_TO_CHAIN_ID,
  getTokenAddress,
} from "@/lib/contracts/addresses"

/**
 * Whether the connected wallet holds any USDC on its home chain — the
 * onboarding "Mint" step's evidence (the faucet mints test USDC to the
 * wallet). `undefined` while unknown (no wallet, no USDC rail, loading).
 */
export function useWalletHasUsdc(): boolean | undefined {
  const { address } = useConnection()
  const chainId = ASSET_ID_TO_CHAIN_ID[ASSET_IDS.USDC] ?? PRIMARY_CHAIN_ID
  const token = getTokenAddress(chainId, ASSET_IDS.USDC)
  const { data } = useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId,
    query: { enabled: !!address && !!token, refetchInterval: 5000 },
  })
  return data === undefined ? undefined : data > BigInt(0)
}
