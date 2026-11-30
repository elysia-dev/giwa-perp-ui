"use client"

import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { useAppKit } from "@reown/appkit/react"
import {
  useConnection,
  useChainId,
  useDisconnect,
  useReadContract,
} from "wagmi"
import { erc20Abi, formatUnits } from "viem"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  LogOut,
} from "lucide-react"
import { useAuth } from "@/lib/hooks/useAuth"
import { useMintToken } from "@/lib/hooks/useMintToken"
import { DepositModal } from "@/components/deposit-modal"
import { WithdrawModal } from "@/components/withdraw-modal"
import { XamanConnectModal } from "@/components/xaman-connect-modal"
import { XrplDepositModal } from "@/components/xrpl-deposit-modal"
import { XrplWithdrawModal } from "@/components/xrpl-withdraw-modal"
import { MintModal } from "@/components/mint-modal"
import { AuthModal } from "@/components/auth-modal"
import { AssumeInsuranceFundModal } from "@/components/modals/AssumeInsuranceFundModal"
import { TourMenuItem } from "@/components/onboarding/TourMenuItem"
import { useExplorerHref } from "@/lib/onboarding/explorerLink"
import { TOUR_ANCHOR, type TourAnchor } from "@/lib/onboarding/anchors"
import { DevToolbar } from "@/components/dev/dev-toolbar"
import { usePendingDepositMonitor } from "@/lib/hooks/usePendingDepositMonitor"
import { useBalance } from "@/lib/hooks/useBalance"
import { useAccount } from "@/lib/hooks/useAccount"
import { useIsAdmin } from "@/lib/hooks/useIsAdmin"
import {
  exitAssumeSession,
  ASSUME_EXPIRY_KEY,
} from "@/lib/hooks/useAssumeInsuranceFund"
import { isLoggedInCookiePresent } from "@/lib/utils/cookie"
import { useSelectedPair } from "@/lib/stores"
import { useDepositWithdrawModal } from "@/lib/stores/useDepositWithdrawModal"
import { useSignInRequest } from "@/lib/stores/useSignInRequest"
import { useMintModal } from "@/lib/stores/useMintModal"
import { networks } from "@/lib/constants/wagmi"
import {
  CONTRACTS,
  getTokenAddress,
  ASSET_ID_TO_CHAIN_ID,
} from "@/lib/contracts/addresses"
import { PRIMARY_CHAIN_ID, SHOW_TEST_UI } from "@/lib/constants/network"
import { ASSET_IDS } from "@/lib/constants/assets"
import { XRPL_COLLATERAL_ASSET_ID } from "@/lib/config/markets"
import { formatAddress } from "@/lib/utils"

function MintButton({ address }: { address: `0x${string}` }) {
  const mintOpen = useMintModal((s) => s.open)
  const setMintOpen = useMintModal((s) => s.setOpen)
  return (
    <>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              className="mr-[10px]"
              onClick={() => setMintOpen(true)}
            >
              Mint
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Mint test tokens (EL / USDT)</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <MintModal open={mintOpen} onOpenChange={setMintOpen} address={address} />
    </>
  )
}

/** Book icon for the Guide button (design asset guide_icon.svg, recolored
 *  to currentColor so it follows the button's text color). */
function GuideIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="size-3.5"
      aria-hidden="true"
    >
      <path
        d="M12 20.292C13.6484 18.8134 15.7856 17.997 18 18C19.0218 17.9989 20.0364 18.172 21 18.512V4.26201C20.062 3.93001 19.052 3.75001 18 3.75001C15.7856 3.74686 13.6483 4.56328 12 6.04201C10.3516 4.56337 8.2144 3.74695 6 3.75001C4.948 3.75001 3.938 3.93001 3 4.26201V18.512C3.96362 18.172 4.97816 17.9989 6 18C8.305 18 10.408 18.867 12 20.292ZM12 6.04201V20.292"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const GUIDE_URLS = {
  desktop:
    "https://www.elysia.land/docs/perps/getting-started/user-guide-desktop",
  mobile:
    "https://www.elysia.land/docs/perps/getting-started/user-guide-mobile",
} as const

const TRADINGVIEW_PATH = "/tradingview"

type NavItem = {
  href: string
  label: string
  external?: boolean
  /** Onboarding anchor (`data-tour`), if the tour points at this item. */
  tour?: TourAnchor
}

const NAV_ITEMS: readonly NavItem[] = [
  // `/trade` (without a market segment) bounces to the user's last-visited
  // market via `app/trade/page.tsx`. Pointing the Trade nav here — rather
  // than at `/` — means clicking it from another section feels like
  // "return to where I was" rather than "reset to the global default".
  { href: "/trade", label: "Trade", tour: TOUR_ANCHOR.navTrade },
  // External block explorer, opened in a new tab.
  {
    href: "https://beta.explorer.elysia.finance",
    label: "Explorer",
    external: true,
    tour: TOUR_ANCHOR.explorer,
  },
  { href: "/list-a-project", label: "List a project" },
  { href: "/whitelabel", label: "Whitelabel" },
]

function isNavActive(href: string, pathname: string | null) {
  // Trade tab is active for the root redirect (`/`) AND for any
  // `/trade/<market>` page. Without the `/` clause the nav highlight
  // would briefly clear during the root→/trade/[market] redirect.
  if (href === "/trade") {
    // "/trade/" keeps /tradingview from matching the Trade tab.
    return (
      pathname === "/" ||
      pathname === "/trade" ||
      !!pathname?.startsWith("/trade/")
    )
  }
  return !!pathname?.startsWith(href)
}

export function Header() {
  const { status, address, isConnected } = useConnection() // 'connecting' | 'connected' | 'disconnected' | 'reconnecting'
  const chainId = useChainId()
  const pathname = usePathname()
  const { open } = useAppKit()
  // Signed-in users land on the explorer with `?user_id=` (its own tour).
  const explorerHref = useExplorerHref()
  const signInRequestCount = useSignInRequest((s) => s.requestCount)
  const {
    isAuthenticated,
    login,
    isLoggingIn,
    accountSwitched,
    clearAccountSwitched,
    isRefreshing,
    isAuthReady,
    showAuthModal,
    setShowAuthModal,
    signOut,
  } = useAuth()
  const { disconnect } = useDisconnect()
  // Shared with the trade panel's Deposit/Withdraw buttons via a store so a
  // single modal instance (below) serves both entry points.
  const depositOpen = useDepositWithdrawModal((s) => s.depositOpen)
  const setDepositOpen = useDepositWithdrawModal((s) => s.setDepositOpen)
  const withdrawOpen = useDepositWithdrawModal((s) => s.withdrawOpen)
  const setWithdrawOpen = useDepositWithdrawModal((s) => s.setWithdrawOpen)
  const [assumeModalOpen, setAssumeModalOpen] = useState(false)
  // ELP-696: the "Assume IF" entry is shown to admins (probed read-only), which
  // replaces the old `@dev` localStorage gate on the now-removed password-login
  // modal.
  const isAdmin = useIsAdmin()

  // Whether this session is currently acting as the Insurance Fund. Driven by
  // the sessionStorage expiry the assume mutation writes (a UI hint only — the
  // httpOnly cookie is the real authority). Re-checked periodically so the Exit
  // control disappears once the ≈5-min assume token lapses.
  const [assumeActive, setAssumeActive] = useState(false)
  useEffect(() => {
    const read = () => {
      try {
        const exp = Number(sessionStorage.getItem(ASSUME_EXPIRY_KEY) || 0)
        setAssumeActive(exp > Date.now())
      } catch {
        setAssumeActive(false)
      }
    }
    read()
    const id = setInterval(read, 15_000)
    return () => clearInterval(id)
  }, [])

  // Detect Insurance Fund session via account's zero address
  const { data: accountData } = useAccount()
  const l1Address = accountData?.accounts?.[0]?.l1_address
  const isInsuranceFund =
    l1Address === "0x0000000000000000000000000000000000000000"
  // The XRPL wallet behind this session: the one it signed in with, which is
  // not `l1_address` when the wallet is linked to an account with an EVM
  // address.
  const xrplAddress = [
    accountData?.accounts?.[0]?.signed_in_with,
    l1Address,
  ].find((a) => a?.startsWith("r"))
  // XRPL (Xaman) session (ELP-520): a session with no wagmi wallet behind it.
  // Xaman is the only way to open one here besides the Insurance Fund. The
  // address is NOT the test: an XRPL wallet linked to an account that also has
  // an EVM address signs in as that account, and `l1_address` is then the EVM
  // one. `status` rather than `isConnected`, so a wallet that is merely
  // reconnecting after a reload does not read as an XRPL session.
  const isXrplSession =
    XRPL_COLLATERAL_ASSET_ID != null &&
    isAuthenticated &&
    status === "disconnected" &&
    !!l1Address &&
    !isInsuranceFund
  // Multi-token + multi-chain (ELP-133 / ELP-230): wallet + perp balances
  // follow the active market's quote token, which itself lives on a specific
  // chain (EL/USDT on Sepolia, ARB on Arbitrum Sepolia). Pin the read to
  // *that* chain so the pill keeps showing the right balance even when the
  // wallet is currently connected to a different network.
  const selectedPair = useSelectedPair()
  // Unknown assets fall back to the env's primary chain (Ethereum mainnet
  // in mainnet mode, Sepolia in testnet) so the read still resolves to
  // *something* — same behaviour as before the env switch, just per-env.
  const quoteChainId =
    ASSET_ID_TO_CHAIN_ID[selectedPair.quote_currency] ?? PRIMARY_CHAIN_ID
  const quoteTokenAddress =
    getTokenAddress(quoteChainId, selectedPair.quote_currency) ??
    CONTRACTS[quoteChainId]?.collateralToken
  // chainId MUST be pinned here: without it the decimals read defaults to the
  // primary chain (Sepolia), where a Giwa-hosted token like USDC doesn't
  // exist — decimals came back undefined, fell back to 18, and the 6-decimal
  // USDC wallet balance rendered ~10^12 too small (e.g. "0.000001 USDC").
  const { decimals: tokenDecimals } = useMintToken(
    quoteTokenAddress,
    quoteChainId
  )
  usePendingDepositMonitor()
  const { data: balanceData } = useBalance()
  const { data: walletBalance } = useReadContract({
    address: quoteTokenAddress,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: quoteChainId,
    query: {
      enabled: !!address && !!quoteTokenAddress,
      refetchInterval: 5000,
    },
  })
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [guideMenuOpen, setGuideMenuOpen] = useState(false)
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false)
  const isTradingViewPage = !!pathname?.startsWith(TRADINGVIEW_PATH)
  // XRPL (Xaman) entry points (ELP-520).
  const [connectOpen, setConnectOpen] = useState(false)
  const [xamanOpen, setXamanOpen] = useState(false)
  const [xrplPopoverOpen, setXrplPopoverOpen] = useState(false)

  // Close mobile menu on route change; keep Guide expanded on its own page
  useEffect(() => {
    setMobileMenuOpen(false)
    setMobileGuideOpen(isTradingViewPage)
  }, [pathname, isTradingViewPage])

  const formattedWalletBalance = useMemo(() => {
    if (walletBalance == null) return "-"
    const num = parseFloat(formatUnits(walletBalance, tokenDecimals ?? 18))
    if (isNaN(num)) return "-"
    const truncated = Math.floor(num * 1e6) / 1e6
    return truncated.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    })
  }, [walletBalance, tokenDecimals])
  const perpAvailable = balanceData?.balances?.find(
    (b) => b.asset_id === selectedPair.quote_currency
  )?.available
  const perpNum = perpAvailable != null ? parseFloat(perpAvailable) : null
  const formattedPerpBalance =
    perpNum != null
      ? (Math.floor(perpNum * 100) / 100).toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : "-"
  // XRP balance for the XRPL (Xaman) session popover — the XRPL wallet holds XRP
  // regardless of which market is selected, so it must not follow selectedPair
  // (which defaults to an EL market and would read "… EL$").
  const xrpAvailable = balanceData?.balances?.find(
    (b) => b.asset_id === ASSET_IDS.XRP
  )?.available
  const xrpNum = xrpAvailable != null ? parseFloat(xrpAvailable) : null
  const formattedXrpBalance =
    xrpNum != null
      ? (Math.floor(xrpNum * 100) / 100).toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : "-"
  // Track mounted state for hydration safety
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Track if we've attempted login for current connection
  const hasAttemptedLogin = useRef(false)
  const prevStatus = useRef(status)

  const handleWithdraw = () => {
    setWithdrawOpen(true)
  }

  // Auto-login when wallet connects
  useEffect(() => {
    // Reset flag when disconnected or auth cleared
    if (status === "disconnected" || !isAuthenticated) {
      hasAttemptedLogin.current = false
    }

    // Wait for auth state to be ready (cookie checked after hydration)
    if (!isAuthReady) return

    // Skip if already authenticated (checked via logged_in cookie)
    if (isAuthenticated) {
      hasAttemptedLogin.current = true
      return
    }

    // Skip if refresh is in progress (AuthProvider is attempting to refresh token)
    if (isRefreshing) return

    // Detect transition to 'connected' state
    const justConnected =
      prevStatus.current !== "connected" && status === "connected"
    prevStatus.current = status

    // Trigger login when freshly connected
    if (justConnected && !hasAttemptedLogin.current) {
      hasAttemptedLogin.current = true
      setTimeout(() => {
        // Re-check at fire time: the session may have recovered during the
        // delay (cookie reconcile / a concurrent login). Skip the redundant
        // signature prompt if we're already logged in.
        if (isLoggedInCookiePresent()) return
        login()
      }, 300)
      return
    }

    // Re-login when auth is lost while still connected (e.g. 401 refresh failure)
    if (
      status === "connected" &&
      !isAuthenticated &&
      !hasAttemptedLogin.current &&
      isAuthReady &&
      !isRefreshing
    ) {
      hasAttemptedLogin.current = true
      setTimeout(() => {
        if (isLoggedInCookiePresent()) return
        login()
      }, 500)
    }
  }, [status, isAuthenticated, isRefreshing, isAuthReady, login])

  // Sign-in requested from the trade form's "Sign In" button.
  const handledSignInRequest = useRef(signInRequestCount)
  useEffect(() => {
    if (handledSignInRequest.current === signInRequestCount) return
    handledSignInRequest.current = signInRequestCount
    login()
  }, [signInRequestCount, login])

  // Auto-login when account is switched (after logout completes)
  useEffect(() => {
    if (
      accountSwitched &&
      status === "connected" &&
      !isAuthenticated &&
      !isLoggingIn
    ) {
      clearAccountSwitched()
      // Small delay to ensure logout is fully processed
      setTimeout(() => {
        login()
      }, 300)
    }
  }, [
    accountSwitched,
    status,
    isAuthenticated,
    isLoggingIn,
    login,
    clearAccountSwitched,
  ])

  // (Wake-from-sleep handling: we deliberately do NOT auto-open the wallet
  // modal here. The page itself stays viewable — chart, orderbook, market
  // stats are all public data — and the header keeps a visible "Connect"
  // button. The user can re-authenticate when they want to trade,
  // without being interrupted by a forced modal the moment they refocus
  // the tab.)

  // "Right network" = any chain this build's wallet config offers
  // (lib/constants/wagmi#networks): mainnet mode → Ethereum mainnet; testnet
  // mode → Sepolia / Arbitrum Sepolia / Giwa Sepolia. Derived from the shared
  // list so adding a chain there can never leave this check stale again (Giwa
  // deposits used to flag "Wrong Network" because this was a hardcoded
  // two-chain check).
  const isWrongNetwork = !networks.some((n) => n.id === chainId)
  const showWrongNetworkChip =
    mounted && isConnected && !!address && !isLoggingIn && isWrongNetwork

  return (
    <>
      <header className="relative flex items-center justify-between border-b border-border bg-card px-6 py-3 max-[850px]:px-4">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-1.5 max-[359px]:gap-1">
            <Image
              src="/icons/logo/el_perps.svg"
              alt="Elysia Perps"
              width={125}
              height={22}
              className="h-auto w-[125px] cursor-pointer max-[359px]:w-[114px]"
            />
            {/* BETA badge — Figma node 2480:15249 */}
            <span
              className={`rounded-[3px] border-[0.5px] border-[#4eacff] px-1 py-0.5 text-[8px] font-medium leading-none tracking-[-0.08px] text-[#49aaff] max-[850px]:border-[#0086fc] max-[850px]:text-[10px] max-[850px]:text-[#0086fc] ${
                showWrongNetworkChip ? "max-[374px]:hidden" : ""
              }`}
            >
              BETA
            </span>
          </div>

          <nav className="flex items-center gap-6 max-[850px]:hidden">
            {NAV_ITEMS.map((item) =>
              item.external ? (
                <a
                  key={item.href}
                  href={explorerHref(item.href)}
                  data-tour={item.tour}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {item.label}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  data-tour={item.tour}
                  className={`text-sm font-medium transition-colors ${
                    isNavActive(item.href, pathname)
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3 max-[359px]:gap-2">
          {/* Dev tools (QA-only) */}
          <DevToolbar />

          {isAdmin && !assumeActive && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAssumeModalOpen(true)}
            >
              Assume IF
            </Button>
          )}

          {assumeActive && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void exitAssumeSession()}
              className="border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
              title="Return to your admin session"
            >
              🛡️ Exit IF
            </Button>
          )}

          {/* Guide menu, desktop only; mobile gets its own group in the
              hamburger menu (different guide URL). Figma 3875:8415 */}
          <DropdownMenu.Root
            modal={false}
            open={guideMenuOpen}
            onOpenChange={setGuideMenuOpen}
          >
            <DropdownMenu.Trigger asChild>
              <Button
                size="sm"
                variant="outline"
                className={`max-[850px]:hidden ${
                  guideMenuOpen || isTradingViewPage
                    ? "bg-[#1a1a1a] text-[#eee] dark:bg-[#1a1a1a]"
                    : ""
                }`}
              >
                <GuideIcon />
                Guide
                {guideMenuOpen ? (
                  <ChevronUp className="size-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="size-3" aria-hidden="true" />
                )}
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 flex w-[260px] flex-col gap-0.5 rounded-[6px] border border-[#222] bg-[#121212] p-1 shadow-[0_8px_24px_0_rgba(0,0,0,0.5)]"
              >
                <DropdownMenu.Item asChild>
                  <a
                    href={GUIDE_URLS.desktop}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-2 rounded-[4px] px-3 py-2 outline-none data-[highlighted]:bg-[#1a1a1a]"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm leading-5 font-medium text-[#eee]">
                        User guide
                      </span>
                      <span className="text-xs leading-[18px] text-[#808080]">
                        How to use Elysia Perps, on GitBook
                      </span>
                    </span>
                    <ArrowUpRight
                      className="size-3.5 shrink-0 text-[#808080]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </a>
                </DropdownMenu.Item>
                <TourMenuItem variant="desktop" />
                <DropdownMenu.Item asChild>
                  <Link
                    href={TRADINGVIEW_PATH}
                    aria-current={isTradingViewPage ? "page" : undefined}
                    className={`flex flex-col gap-0.5 rounded-[4px] px-3 py-2 outline-none data-[highlighted]:bg-[#1a1a1a] ${
                      isTradingViewPage ? "bg-[#1a1a1a]" : ""
                    }`}
                  >
                    <span className="text-sm leading-5 font-medium text-[#eee]">
                      Charts by TradingView
                    </span>
                    <span className="text-xs leading-[18px] text-[#808080]">
                      The chart tools and how to use them
                    </span>
                  </Link>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {/* Wallet connect / address popover */}
          <div
            data-tour={TOUR_ANCHOR.wallet}
            {...(!mounted && {
              "aria-hidden": true,
              style: {
                opacity: 0,
                pointerEvents: "none",
                userSelect: "none",
              },
            })}
          >
            {!mounted || !isConnected || !address ? (
              isInsuranceFund ? (
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
                  title="Click to log out"
                >
                  🛡️ Insurance Fund
                  <LogOut className="h-3 w-3" />
                </button>
              ) : isXrplSession ? (
                <Popover
                  open={xrplPopoverOpen}
                  onOpenChange={setXrplPopoverOpen}
                >
                  <PopoverTrigger asChild>
                    <Button size="sm" variant="outline">
                      {xrplAddress ? formatAddress(xrplAddress) : "Xaman"} · XRP
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-64 p-3">
                    <div className="flex flex-col gap-1">
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-muted-foreground">Available</span>
                        <span>{formattedXrpBalance} XRP</span>
                      </div>
                      <div className="my-1 border-t border-border" />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start gap-2"
                        onClick={() => {
                          setXrplPopoverOpen(false)
                          setDepositOpen(true)
                        }}
                      >
                        <ArrowDownToLine className="h-4 w-4" />
                        Deposit XRP
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start gap-2"
                        onClick={() => {
                          setXrplPopoverOpen(false)
                          setWithdrawOpen(true)
                        }}
                      >
                        <ArrowUpFromLine className="h-4 w-4" />
                        Withdraw XRP
                      </Button>
                      <div className="my-1 border-t border-border" />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start gap-2 text-destructive hover:text-destructive"
                        onClick={() => {
                          setXrplPopoverOpen(false)
                          signOut()
                        }}
                      >
                        <LogOut className="h-4 w-4" />
                        Disconnect
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              ) : XRPL_COLLATERAL_ASSET_ID == null ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => open()}
                  className="max-[850px]:rounded-[6px] max-[850px]:border-[#222222] max-[850px]:px-3.5"
                >
                  Connect
                </Button>
              ) : (
                <Popover open={connectOpen} onOpenChange={setConnectOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      className="max-[850px]:rounded-[6px] max-[850px]:border-[#222222] max-[850px]:px-3.5"
                    >
                      Connect
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-56 p-2">
                    <div className="flex flex-col gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start"
                        onClick={() => {
                          setConnectOpen(false)
                          open()
                        }}
                      >
                        EVM Wallet
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start"
                        onClick={() => {
                          setConnectOpen(false)
                          setXamanOpen(true)
                        }}
                      >
                        Xaman (XRP Ledger)
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              )
            ) : (
              <>
                {SHOW_TEST_UI && (
                  <MintButton address={address as `0x${string}`} />
                )}
                <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isLoggingIn}
                      className="max-[850px]:min-w-[95px] max-[359px]:min-w-[85px] max-[359px]:px-2.5 max-[359px]:text-xs"
                    >
                      {isLoggingIn ? (
                        "Signing..."
                      ) : isWrongNetwork ? (
                        <>
                          {/* The address doesn't fit beside the brand on
                              mobile, so the chip keeps only the warning. */}
                          <span className="max-[850px]:hidden">
                            {formatAddress(address)} (Wrong Network)
                          </span>
                          <span className="text-xs min-[851px]:hidden">
                            Wrong Network
                          </span>
                        </>
                      ) : (
                        <>
                          {/* The full form would run into BETA below 375. */}
                          <span className="max-[374px]:hidden">
                            {formatAddress(address)}
                          </span>
                          <span className="min-[375px]:hidden">
                            {address.slice(0, 4)}…{address.slice(-4)}
                          </span>
                        </>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-64 p-3">
                    <div className="flex flex-col gap-1">
                      <div className="mb-1 space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">
                            Wallet Balance
                          </span>
                          <span>
                            {/* Wallet Balance is the on-chain token amount →
                                bare token unit (EL), not the EL$ quote unit. */}
                            {formattedWalletBalance}{" "}
                            {selectedPair.quote.replace(/\$$/, "")}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">
                            Available
                          </span>
                          <span>
                            {formattedPerpBalance} {selectedPair.quote}
                          </span>
                        </div>
                      </div>
                      <div className="my-1 border-t border-border" />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start gap-2"
                        onClick={() => {
                          setPopoverOpen(false)
                          setDepositOpen(true)
                        }}
                        disabled={!isAuthenticated}
                      >
                        <ArrowDownToLine className="h-4 w-4" />
                        Deposit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start gap-2"
                        onClick={() => {
                          setPopoverOpen(false)
                          handleWithdraw()
                        }}
                        disabled={!isAuthenticated}
                      >
                        <ArrowUpFromLine className="h-4 w-4" />
                        Withdraw
                      </Button>
                      <div className="my-1 border-t border-border" />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start gap-2 text-destructive hover:text-destructive"
                        onClick={() => {
                          setPopoverOpen(false)
                          disconnect()
                        }}
                      >
                        <LogOut className="h-4 w-4" />
                        Disconnect
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </>
            )}
          </div>

          <Button
            variant="ghost"
            size="icon"
            data-tour={TOUR_ANCHOR.menuButton}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            className="-mr-2 hidden size-11 max-[850px]:inline-flex"
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            <span className="relative block size-6">
              <span
                className={`absolute left-[3px] right-[3px] h-[1.5px] rounded-full bg-current transition-all duration-300 ease-in-out ${
                  mobileMenuOpen
                    ? "top-1/2 -translate-y-1/2 rotate-45"
                    : "top-[6px]"
                }`}
              />
              <span
                className={`absolute left-[3px] right-[3px] top-1/2 h-[1.5px] -translate-y-1/2 rounded-full bg-current transition-opacity duration-200 ${
                  mobileMenuOpen ? "opacity-0" : "opacity-100"
                }`}
              />
              <span
                className={`absolute left-[3px] right-[3px] h-[1.5px] rounded-full bg-current transition-all duration-300 ease-in-out ${
                  mobileMenuOpen
                    ? "top-1/2 -translate-y-1/2 -rotate-45"
                    : "bottom-[6px]"
                }`}
              />
            </span>
          </Button>
        </div>

        {/* Mobile dropdown menu — uses grid-rows trick for smooth open/close */}
        <div
          className={`absolute inset-x-0 top-full z-40 grid overflow-hidden bg-[#121212] transition-[grid-template-rows,opacity] duration-300 ease-out min-[851px]:hidden ${
            mobileMenuOpen
              ? "grid-rows-[1fr] border-b border-border opacity-100 shadow-lg"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <nav className="overflow-hidden">
            <div className="flex flex-col">
              {NAV_ITEMS.map((item) => (
                <Fragment key={item.href}>
                  {item.external ? (
                    <a
                      href={explorerHref(item.href)}
                      data-tour={item.tour}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-1 border-b border-[#1a1a1a] px-6 py-[18px] text-base leading-[22px] font-medium text-[#808080] transition-colors last:border-b-0 hover:bg-[#1a1a1a] hover:text-[#eee]"
                    >
                      {item.label}
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      className={`border-b border-[#1a1a1a] px-6 py-[18px] text-base leading-[22px] font-medium transition-colors last:border-b-0 ${
                        isNavActive(item.href, pathname)
                          ? "text-[#eee]"
                          : "text-[#808080] hover:bg-[#1a1a1a] hover:text-[#eee]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  )}
                  {/* Guide group sits right below Trade. Figma 3875:8463 */}
                  {item.href === "/trade" && (
                    <>
                      <button
                        type="button"
                        aria-expanded={mobileGuideOpen}
                        onClick={() => setMobileGuideOpen((v) => !v)}
                        className={`flex cursor-pointer items-center justify-between border-b border-[#1a1a1a] px-6 py-[18px] text-base leading-[22px] font-medium transition-colors ${
                          mobileGuideOpen
                            ? "bg-[#1a1a1a] text-[#eee]"
                            : "text-[#808080] hover:bg-[#1a1a1a] hover:text-[#eee]"
                        }`}
                      >
                        Guide
                        {mobileGuideOpen ? (
                          <ChevronUp className="size-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="size-4" aria-hidden="true" />
                        )}
                      </button>
                      {mobileGuideOpen && (
                        <>
                          <a
                            href={GUIDE_URLS.mobile}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 border-b border-[#1a1a1a] py-3.5 pr-6 pl-10 text-sm leading-5 font-medium text-[#808080] transition-colors hover:bg-[#1a1a1a] hover:text-[#eee]"
                          >
                            User guide
                            <ArrowUpRight
                              className="size-3.5"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </a>
                          <TourMenuItem
                            variant="mobile"
                            onSelect={() => setMobileMenuOpen(false)}
                          />
                          <Link
                            href={TRADINGVIEW_PATH}
                            onClick={() => setMobileMenuOpen(false)}
                            aria-current={
                              isTradingViewPage ? "page" : undefined
                            }
                            className={`border-b border-[#1a1a1a] py-3.5 pr-6 pl-10 text-sm leading-5 font-medium transition-colors ${
                              isTradingViewPage
                                ? "bg-[#1a1a1a] text-[#eee]"
                                : "text-[#808080] hover:bg-[#1a1a1a] hover:text-[#eee]"
                            }`}
                          >
                            Charts by TradingView
                          </Link>
                        </>
                      )}
                    </>
                  )}
                </Fragment>
              ))}
            </div>
          </nav>
        </div>
      </header>

      {address && (
        <>
          <DepositModal
            open={depositOpen}
            onOpenChange={setDepositOpen}
            address={address}
          />
          <WithdrawModal
            open={withdrawOpen}
            onOpenChange={setWithdrawOpen}
            address={address}
          />
        </>
      )}

      <AssumeInsuranceFundModal
        open={assumeModalOpen}
        onOpenChange={setAssumeModalOpen}
      />

      {/* XRPL (Xaman) sign-in + deposit + withdraw — no wagmi wallet needed
          (ELP-520). The modals share the deposit/withdraw-open store, so every
          Deposit / Withdraw entry point (header, trade panel, zero-balance CTA)
          routes to the XRPL flow while an XRPL session is active. */}
      <XamanConnectModal open={xamanOpen} onOpenChange={setXamanOpen} />
      <XrplDepositModal
        open={depositOpen && isXrplSession}
        onOpenChange={setDepositOpen}
      />
      <XrplWithdrawModal
        open={withdrawOpen && isXrplSession}
        onOpenChange={setWithdrawOpen}
      />

      <AuthModal
        open={showAuthModal}
        onOpenChange={setShowAuthModal}
        onTryAgain={() => open()}
      />
    </>
  )
}
