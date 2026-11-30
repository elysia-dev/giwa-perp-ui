import { sepolia, giwaSepolia, defineChain } from "@reown/appkit/networks"
import { ASSET_IDS } from "@/lib/constants/assets"
import type { NetworkConfig } from "./network-config.types"

// Testnet-mode network config — selected by the `@network-config` alias when
// `NEXT_PUBLIC_NETWORK` is unset or anything other than "mainnet" (dev / v0 /
// local). Everything testnet-specific lives HERE so mainnet bundles never
// contain these chains or addresses (see network-config.types.ts).

// Arbitrum Sepolia with a dedicated RPC: the public endpoint's baseFee
// estimation is flaky (see lib/contracts/gas.ts for the fee-override story),
// and pinning a provider keeps reads/writes consistent. The URL comes from
// NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC_URL (e.g. an Alchemy/Infura endpoint) and
// falls back to the public Arbitrum Sepolia RPC when that env var is unset.
const arbitrumSepolia = defineChain({
  id: 421_614,
  name: "Arbitrum Sepolia",
  caipNetworkId: "eip155:421614",
  chainNamespace: "eip155",
  nativeCurrency: {
    name: "Arbitrum Sepolia Ether",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: [
        process.env.NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC_URL ||
          "https://sepolia-rollup.arbitrum.io/rpc",
      ],
    },
  },
  blockExplorers: {
    default: {
      name: "Arbiscan",
      url: "https://sepolia.arbiscan.io",
      apiUrl: "https://api-sepolia.arbiscan.io/api",
    },
  },
  contracts: {
    multicall3: {
      address: "0xca11bde05977b3631167028862be2a173976ca11",
      blockCreated: 81930,
    },
  },
  testnet: true,
})

export const networkConfig: NetworkConfig = {
  // Order matters: AppKit treats index 0 as the primary network for
  // SSR/cookie-state. Sepolia stays index 0 as the LOGIN anchor — the server
  // still signs the login message with Chain ID 11155111 and
  // `LOGIN_CHAIN_ID = PRIMARY_CHAIN_ID` (lib/constants/auth-message.ts), so
  // `primaryChainId` MUST remain Sepolia or login breaks. tee-testnet's real
  // collateral now lives on Giwa Sepolia (MockUSDC, below); the deposit / mint
  // / withdraw flow routes there via `assetIdToChainId`, not the primary chain.
  // Arbitrum Sepolia stays registered for back-compat.
  appKitNetworks: [sepolia, arbitrumSepolia, giwaSepolia],
  defaultNetwork: sepolia,
  // DO NOT point this at Giwa: it is the login chain id and must match the
  // server's 11155111 (see the comment above and auth-message.ts).
  primaryChainId: sepolia.id,

  contracts: {
    [sepolia.id]: {
      // Dev-testnet ElysiaPerp proxy (Sepolia). tee-testnet no longer uses
      // Sepolia — its L1 moved to Giwa (ELP-790) — so the earlier tee-testnet
      // override here is reverted. Kept as the login-chain anchor and for
      // back-compat reads only.
      elysiaPerp: "0x4dbaAcb29928F0C324C836141742a33A28F66778",
      // EL MockToken. Kept as the default/back-compat collateral token address.
      collateralToken: "0x3080B6C3AeE68fa83Ec02f749BA8c4D0a963A7Dc",
    },
    [arbitrumSepolia.id]: {
      // ElysiaPerp UUPS proxy on Arbitrum Sepolia. Do not call the
      // implementation directly (0xEFf8…6E2) — always go through the proxy.
      elysiaPerp: "0xD387fF3de9Ebed5B5aF955d40Bbb245f91a6227c",
      // MockARB — the only deposit collateral on this chain today.
      collateralToken: "0x8e542B665DBa78b1313A4418281962d7190405E8",
    },
    [giwaSepolia.id]: {
      // ElysiaPerpV2 proxy on Giwa Sepolia (OP-Stack, ~1s blocks) — tee-testnet's
      // L1 (ELP-790). The elysia_v5 redeploy (2026-11-24) moved it to a fresh
      // proxy; mirrors config.tee-testnet.toml `contract_address` (proxy block
      // 42,172,959). Deposits to the OLD proxy are not credited on the new chain.
      elysiaPerp: "0xb796D4CAaEb6cbfCFa3470EE201079e846c2F652",
      // MockUSDC — the only tee-testnet collateral (asset 3408, 6 decimals).
      collateralToken: "0xB2bACB93a5046Fa2A9b5709CB06d41dAb0De6D37",
    },
  },

  collateralTokens: {
    [sepolia.id]: [
      // EL moved to Giwa Sepolia (MockEL deployed for tee-testnet, below). The
      // old Sepolia MockEL is not a collateral on the v0/Giwa chain, so it is
      // no longer registered here — its address never appears in Giwa deposit
      // history.
      {
        assetId: ASSET_IDS.USDT,
        address: "0xA82Ac14ac0625461B2A2F00B18Af7b13e00af318",
      },
    ],
    [arbitrumSepolia.id]: [
      {
        assetId: ASSET_IDS.ARB,
        address: "0x8e542B665DBa78b1313A4418281962d7190405E8",
      },
    ],
    [giwaSepolia.id]: [
      {
        // MockUSDC on Giwa (tee-testnet elysia_v5, ELP-790). Public `mint` — the
        // faucet button hands out test USDC here.
        assetId: ASSET_IDS.USDC,
        address: "0xB2bACB93a5046Fa2A9b5709CB06d41dAb0De6D37",
      },
      {
        // MockEL on Giwa (tee-testnet, deployed 2026-11; MockERC20 18 decimals,
        // public `mint` — the faucet button hands out test EL here). Quotes
        // BTC-PERP-EL (server market 100). Mirrors config.tee-testnet.toml
        // [[deposit.tokens]] asset 5382, EL pegged $0.01 (100 EL : $1).
        assetId: ASSET_IDS.EL,
        address: "0x15E07efF4Aae45cd7c5BdF093670102243A25661",
      },
    ],
  },

  assetIdToChainId: {
    // tee-testnet now has MockEL on Giwa too, so EL deposit / mint / withdraw
    // routes to the Giwa proxy (not the Sepolia login-anchor chain), same as
    // USDC. Quotes BTC-PERP-EL (server market 100).
    [ASSET_IDS.EL]: giwaSepolia.id,
    // tee-testnet (ELP-790, elysia_v5): USDC is the collateral on Giwa. This
    // mapping routes the deposit / mint / withdraw of USDC to the Giwa proxy +
    // MockUSDC instead of the Sepolia (login-anchor) chain.
    [ASSET_IDS.USDC]: giwaSepolia.id,
    [ASSET_IDS.ARB]: arbitrumSepolia.id,
  },
  // tee-testnet: USDC (BTC-PERP-USDC / SPY-PERP-USDC) and EL (BTC-PERP-EL,
  // market 100) are both live collateral on Giwa. ARB is off and stays
  // registered above only for history-symbol resolution.
  activeCollateralAssetIds: [ASSET_IDS.USDC, ASSET_IDS.EL],

  // tee-testnet (ELP-790, elysia_v5): USDC is the quote for BTC-PERP-USDC (104)
  // and SPY-PERP-USDC (130). No scope restriction — the server's pair list gates
  // which of those are actually live, so USDC may route to every base it serves.
  collateralBaseScope: {},

  explorerBaseUrl: {
    [sepolia.id]:
      sepolia.blockExplorers?.default?.url ?? "https://sepolia.etherscan.io",
    [arbitrumSepolia.id]: "https://sepolia.arbiscan.io",
    [giwaSepolia.id]:
      giwaSepolia.blockExplorers?.default?.url ??
      "https://sepolia-explorer.giwa.io",
  },
  chainNames: {
    [sepolia.id]: "Sepolia",
    [arbitrumSepolia.id]: "Arbitrum Sepolia",
    [giwaSepolia.id]: "Giwa Sepolia",
  },

  // Giwa Sepolia → 60 confirmations (~1 min at ~1s blocks). Mirrors the
  // server's config.tee-testnet.toml `block_confirmations = 60`: a deposit here
  // becomes an L2 tx the enclave signs and L1 keeps, so a credit later reorged
  // away cannot be undone — hence twice dev's 30.
  depositConfirmations: { [giwaSepolia.id]: 60 },
  // Arbitrum Sepolia ~300ms, Giwa Sepolia (OP-Stack) ~1s; others use the
  // 12s L1 default.
  blockTimeMs: { [arbitrumSepolia.id]: 300, [giwaSepolia.id]: 1_000 },

  // tee-testnet: two live rails on Giwa — USDC (asset 3408; "Giwa" ecosystem,
  // BTC-PERP-USDC / SPY-PERP-USDC) and EL (asset 5382; "Elysia" ecosystem,
  // BTC-PERP-EL market 100). The Elysia ecosystem's quote is hardcoded to 5382
  // in markets.ts, so it needs no entry here; it goes live off
  // `activeCollateralAssetIds` + the server's pair list. ARB (MockARB) and XRP
  // (no XRPL vault in config.tee-testnet.toml) are off, so their ecosystems read
  // "Soon". The USDT ecosystem hardcodes 825 in markets.ts and has no market on
  // this chain, so it reads "Soon" too.
  ecosystemQuoteAssetIds: { usdc: ASSET_IDS.USDC },
}
