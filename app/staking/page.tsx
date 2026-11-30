"use client"

// Staking — Figma 2026_ELYSIA node 3247-8355 ("안 A — 디자인 리뷰 반영본").
//
// Wired to the LP-vault API (server ELP-505) for everything it serves today:
//   • Stake      → POST /lp-vault/deposit   (from the perp EL available balance)
//   • Unstake    → POST /lp-vault/redeem    (hold period gates via burnable_at)
//   • Your stake → GET  /lp-vault/shares    (principal, internal-scaled)
//   • Vault id + protocol total → GET /lp-vault/vaults (public, ELP-548)
//   • History    → GET /lp-vault/history (per-op ledger, ELP-535) —
//                  keyset-paged newest-first, Load more when a page is full.
// Still MOCK (no server source exists): protocol-wide total staked and the
// season-points rate. Swap when they land. The season banner countdown is
// wired to the live campaign's end (GET /campaigns — same season the Points
// page drives its current view from).

import { useEffect, useMemo, useState } from "react"
import { tradingToast } from "@/lib/utils/toast"
import { useAuthContext } from "@/lib/providers/AuthProvider"
import { useBalance } from "@/lib/hooks/useBalance"
import { useConnectCta } from "@/lib/hooks/useConnectCta"
import {
  VAULT_UNIT,
  useElVault,
  useVaultDeposit,
  useVaultHistory,
  useVaultRedeem,
  useVaultShares,
} from "@/lib/hooks/useLpVault"
import { ASSET_IDS } from "@/lib/constants/assets"
import { useCampaigns } from "@/lib/hooks/useCampaignPoints"
import { campaignPhase, formatSeasonName } from "@/lib/points/display"

// ── Mock data (no server source yet) ─────────────────────────────────────
/** Season points per EL$ per 30d — Figma: 1,000,000 EL$ → +1,860 P. */
const POINTS_PER_EL_30D = 1_860 / 1_000_000

const FAQ: { q: string; a: string }[] = [
  {
    q: "What am I earning — rewards or points?",
    a: "Both. Staked EL$ accrues season points continuously, and at the end of the season the rewards pool is distributed pro-rata to stakers.",
  },
  {
    q: "When can I unstake?",
    a: "After the hold period on your most recent deposit — currently 1 hour. The Unstake tab shows exactly when your stake unlocks.",
  },
  {
    q: "How long does withdrawing EL$ take?",
    a: "Once unlocked, unstaked EL$ returns to your perp account balance immediately in a single operation.",
  },
  {
    q: "What happens when a season ends?",
    a: "Points are snapshotted, rewards are distributed, and your stake rolls into the next season automatically unless you unstake.",
  },
  {
    q: "What are the risks?",
    a: "Staked EL$ joins the LP vault that backstops the book — vault equity moves with the vault's positions, so your claim can be worth more or less than deposited.",
  },
]

// ── Helpers ──────────────────────────────────────────────────────────────
const fmt = (n: number) => Math.floor(n).toLocaleString("en-US")

/** 1,240,000,000 → "1.24B" — the header's protocol-total style. */
const fmtCompact = (n: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n)

function parseAmount(v: string): number {
  const n = Number.parseFloat(v.replace(/,/g, ""))
  return Number.isFinite(n) && n > 0 ? n : 0
}

function countdownLabel(target: number, now: number): string {
  const ms = target - now
  if (ms <= 0) return "0d 00h"
  const d = Math.floor(ms / 86_400_000)
  const h = Math.floor((ms % 86_400_000) / 3_600_000)
  return `${d}d ${String(h).padStart(2, "0")}h`
}

function formatShortDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

function RowDivider() {
  return <div className="h-px w-full bg-[#1a1a1a]" />
}

// ── Page ─────────────────────────────────────────────────────────────────
type HistoryType = "Stake" | "Unstake" | "Reward"
type HistoryFilter = "All" | HistoryType
type Mode = "Stake" | "Unstake"

interface HistoryRow {
  date: string
  type: HistoryType
  amount: string
  status: "Active" | "Completed" | "Credited"
}

export default function StakingPage() {
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("All")
  const [mode, setMode] = useState<Mode>("Stake")
  const [amountInput, setAmountInput] = useState("")
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  // Render-pure clock: ticks every 30s so the hold gate and banner countdown
  // stay fresh without calling Date.now() during render (react-hooks/purity).
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  // Rewards distribution lands at the season's end. Target the live season
  // (fallback: the next upcoming one) — the same campaign the Points page
  // drives its current view from — so the banner never freezes on a stale
  // hardcoded date. No live/upcoming season → no target, so hide the clock.
  const campaigns = useCampaigns()
  // The live season (fallback: next upcoming) — same campaign the Points page
  // drives its view from. Supplies both the banner label and the countdown
  // target so neither freezes on a hardcoded value.
  const activeSeason = useMemo(() => {
    const list = campaigns.data?.campaigns ?? []
    return (
      list.find((c) => campaignPhase(c) === "live") ??
      list
        .filter((c) => campaignPhase(c) === "upcoming")
        .sort(
          (a, b) =>
            new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
        )[0] ??
      null
    )
  }, [campaigns.data])
  const seasonName = activeSeason ? formatSeasonName(activeSeason.name) : ""
  const distributionAt = useMemo(() => {
    const ends = activeSeason ? Date.parse(activeSeason.ends_at) : NaN
    return Number.isFinite(ends) ? ends : null
  }, [activeSeason])

  const { isAuthenticated } = useAuthContext()
  const connectCta = useConnectCta()
  const { data: balanceData } = useBalance()
  const elVault = useElVault()
  const { data: shareHoldings } = useVaultShares()
  const history = useVaultHistory(elVault?.vault_id)
  const depositMutation = useVaultDeposit()
  const redeemMutation = useVaultRedeem()
  const isPending = depositMutation.isPending || redeemMutation.isPending

  // Perp-account EL available — deposits draw from here, not the wallet.
  const walletAvailable = useMemo(() => {
    const el = balanceData?.balances.find(
      (b) => b.asset_id === ASSET_IDS.EL
    )?.available
    const n = el ? Number.parseFloat(el) : 0
    return Number.isFinite(n) ? n : 0
  }, [balanceData])

  const holding = useMemo(
    () => shareHoldings?.find((s) => s.vault_id === elVault?.vault_id),
    [shareHoldings, elVault?.vault_id]
  )
  const yourStake = holding ? holding.principal / VAULT_UNIT : 0
  const lockedUntil = holding ? Date.parse(holding.burnable_at) : 0
  const isLocked = holding != null && now < lockedUntil

  const available = mode === "Stake" ? walletAvailable : yourStake
  const amount = parseAmount(amountInput)
  const overMax = amount > available
  const blockedByHold = mode === "Unstake" && isLocked
  const placeable =
    isAuthenticated &&
    elVault != null &&
    amount > 0 &&
    !overMax &&
    !blockedByHold &&
    !isPending

  // History — the per-op ledger (deposit/redeem rows, newest first). Reward
  // rows will join once season distribution lands server-side; the Reward
  // filter stays for design parity and simply shows the empty state.
  const historyRows = useMemo<HistoryRow[]>(() => {
    const ops = history.data?.pages.flatMap((p) => p.ops) ?? []
    const rows: HistoryRow[] = ops.map((op) => ({
      date: formatShortDate(op.created_at),
      type: op.kind === "deposit" ? ("Stake" as const) : ("Unstake" as const),
      amount:
        op.kind === "deposit"
          ? `+${fmt(op.assets / VAULT_UNIT)} EL$`
          : `${fmt(op.assets / VAULT_UNIT)} EL$`,
      status:
        op.kind === "deposit" ? ("Active" as const) : ("Completed" as const),
    }))
    return historyFilter === "All"
      ? rows
      : rows.filter((r) => r.type === historyFilter)
  }, [history.data, historyFilter])

  const setPercent = (pct: number) =>
    setAmountInput(fmt((available * pct) / 100))

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      connectCta.onClick()
      return
    }
    try {
      if (mode === "Stake") {
        await depositMutation.deposit(elVault!.vault_id, amount)
        tradingToast.info("Staked", `${fmt(amount)} EL$ staked to the vault.`)
      } else {
        await redeemMutation.redeem(elVault!.vault_id, amount)
        tradingToast.info(
          "Unstaked",
          `${fmt(amount)} EL$ returned to your balance.`
        )
      }
      setAmountInput("")
    } catch (e) {
      tradingToast.error(
        `${mode} failed`,
        e instanceof Error ? e.message : "Please try again."
      )
    }
  }

  const pointsDelta = Math.round(amount * POINTS_PER_EL_30D)

  const buttonLabel = () => {
    if (isPending) return "Submitting…"
    if (!isAuthenticated) return connectCta.label
    if (blockedByHold)
      return `Locked until ${formatShortDate(holding!.burnable_at)}`
    if (overMax) return `Not enough ${mode === "Stake" ? "EL$" : "staked EL$"}`
    return mode
  }

  return (
    <main className="flex flex-1 flex-col overflow-y-auto">
      {/* Season banner — full-bleed strip under the global header */}
      <div className="flex w-full items-center gap-2 bg-[#0086fc]/[0.08] px-6 py-[11px] text-xs leading-[18px]">
        <span className="font-medium text-[#eee]">
          {seasonName || "Season 3"}
        </span>
        {distributionAt != null && (
          <>
            <span className="text-[#808080]">·</span>
            <span className="text-[#808080]">Rewards distribution in</span>
            <span className="font-mono font-medium text-[#eee]">
              {countdownLabel(distributionAt, now)}
            </span>
          </>
        )}
        <span className="flex-1" />
        <a
          href="https://www.elysia.land/docs/perps"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#808080] transition-colors hover:text-[#eee]"
        >
          Learn more ↗
        </a>
      </div>

      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 p-6 max-[850px]:p-3">
        {/* Page head */}
        <header className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-medium leading-none tracking-[-0.24px] text-[#eee]">
              Pre-Staking
            </h1>
            <span className="rounded bg-success/15 px-2 py-0.5 text-xs font-medium leading-[18px] text-success">
              Live
            </span>
          </div>
          <span className="font-mono text-xs font-medium leading-[18px] text-[#eee]">
            {elVault
              ? `${fmtCompact(Number(elVault.nav) / VAULT_UNIT)} EL$ staked`
              : "— EL$ staked"}
          </span>
        </header>

        <div className="flex w-full items-start gap-4 max-[850px]:flex-col">
          {/* ── Main column ── */}
          <div className="flex min-w-0 flex-1 flex-col gap-4 max-[850px]:w-full">
            {/* Your stake */}
            <section className="flex flex-col gap-2.5 rounded-[6px] border border-[#222] bg-[#121212] p-5">
              <span className="text-xs font-medium leading-[18px] text-[#808080]">
                Your stake
              </span>
              <span className="font-mono text-2xl font-medium leading-none text-[#eee]">
                {fmt(yourStake)} EL$
              </span>
            </section>

            {/* History */}
            <section className="rounded-[6px] border border-[#222] bg-[#121212]">
              <div className="flex items-center justify-between px-5 pb-3 pt-4">
                <span className="text-sm font-medium tracking-[-0.14px] text-[#eee]">
                  History
                </span>
                <div className="flex items-center gap-1">
                  {(["All", "Stake", "Unstake", "Reward"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setHistoryFilter(f)}
                      className={`cursor-pointer rounded-[6px] px-2.5 py-[5px] text-xs font-medium leading-[18px] transition-colors ${
                        historyFilter === f
                          ? "bg-[#222] text-[#eee]"
                          : "text-[#808080] hover:text-[#eee]"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-[minmax(0,180fr)_minmax(0,150fr)_minmax(0,200fr)_minmax(0,170fr)] px-5 py-2.5 text-xs font-medium leading-none text-[#808080]">
                <span>Date</span>
                <span>Type</span>
                <span className="text-right">Amount</span>
                <span className="text-right">Status</span>
              </div>
              <RowDivider />
              {historyRows.length === 0 ? (
                <div className="flex h-24 items-center justify-center text-sm text-[#808080]">
                  {isAuthenticated
                    ? "No staking history yet."
                    : "Connect your wallet to see staking history."}
                </div>
              ) : (
                historyRows.map((r, i) => (
                  <div key={`${r.date}:${r.type}:${r.amount}:${i}`}>
                    {i > 0 && <RowDivider />}
                    <div className="grid grid-cols-[minmax(0,180fr)_minmax(0,150fr)_minmax(0,200fr)_minmax(0,170fr)] items-center px-5 py-[13px]">
                      <span className="font-mono text-xs font-medium leading-[18px] text-[#808080]">
                        {r.date}
                      </span>
                      <span className="text-sm tracking-[-0.14px] text-[#eee]">
                        {r.type}
                      </span>
                      <span className="text-right font-mono text-sm font-medium text-[#eee]">
                        {r.amount}
                      </span>
                      <span
                        className={`text-right text-xs font-medium leading-[18px] ${
                          r.status === "Active"
                            ? "text-[#09bb92]"
                            : "text-[#808080]"
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
              {history.hasNextPage && (
                <>
                  <RowDivider />
                  <div className="flex justify-center px-5 py-3">
                    <button
                      onClick={() => history.fetchNextPage()}
                      disabled={history.isFetchingNextPage}
                      className="cursor-pointer rounded-[6px] border border-[#222] px-3.5 py-1.5 text-xs font-medium text-[#eee] transition-colors hover:bg-[#1a1a1a] disabled:opacity-60"
                    >
                      {history.isFetchingNextPage ? "Loading…" : "Load more"}
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>

          {/* ── Action rail ── */}
          <div className="flex w-[364px] shrink-0 flex-col gap-4 max-[850px]:w-full">
            {/* Stake / Unstake panel */}
            <section className="flex flex-col gap-3.5 rounded-[6px] border border-[#222] bg-[#121212] p-5">
              <div className="flex overflow-hidden rounded-[6px] border border-[#222]">
                {(["Stake", "Unstake"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      setMode(m)
                      setAmountInput("")
                    }}
                    className={`flex-1 cursor-pointer py-[9px] text-center text-sm font-medium tracking-[-0.14px] transition-colors ${
                      mode === m
                        ? "bg-[#222] text-[#eee]"
                        : "text-[#808080] hover:text-[#eee]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs leading-[18px]">
                <span className="text-[#808080]">Amount</span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[#808080]">
                    {mode === "Stake" ? "Available" : "Staked"}
                  </span>
                  <span className="font-mono font-medium text-[#eee]">
                    {fmt(available)} EL$
                  </span>
                </span>
              </div>

              <div
                className={`flex items-center justify-between rounded-[6px] border bg-[#0a0a0a] px-3 py-[11px] transition-colors ${
                  overMax
                    ? "border-[#f15044]"
                    : amountInput
                      ? "border-[#0086fc]"
                      : "border-[#222] focus-within:border-[#0086fc]"
                }`}
              >
                <input
                  value={amountInput}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d,]/g, "")
                    const n = parseAmount(raw)
                    setAmountInput(raw === "" ? "" : n > 0 ? fmt(n) : raw)
                  }}
                  placeholder="0"
                  inputMode="numeric"
                  className="min-w-0 flex-1 bg-transparent font-mono text-sm font-medium text-[#eee] outline-none placeholder:text-[#808080]"
                />
                <span className="flex shrink-0 items-center gap-2 text-xs font-medium leading-[18px]">
                  <span className="text-[#eee]">EL$</span>
                  <button
                    onClick={() => setPercent(100)}
                    className="cursor-pointer text-[#0086fc] hover:underline"
                  >
                    MAX
                  </button>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    onClick={() => setPercent(pct)}
                    className="flex-1 cursor-pointer rounded-[6px] border border-[#222] py-1.5 text-center text-xs font-medium leading-[18px] text-[#808080] transition-colors hover:border-[#2e2e2e] hover:text-[#eee]"
                  >
                    {pct}%
                  </button>
                ))}
              </div>

              {/* Hold-period notice — redeem is refused before burnable_at */}
              {mode === "Unstake" && isLocked && (
                <p className="text-xs leading-[18px] text-[#f5a623]">
                  Your stake is in its hold period — unstaking unlocks at{" "}
                  {formatShortDate(holding!.burnable_at)}.
                </p>
              )}

              <RowDivider />

              <div className="flex items-center justify-between text-xs leading-[18px]">
                <span className="text-[#808080]">Season points / 30d</span>
                <span className="font-mono font-medium text-[#0086fc]">
                  {mode === "Stake" ? "+" : "−"}
                  {pointsDelta.toLocaleString("en-US")} P
                </span>
              </div>

              <button
                onClick={handleSubmit}
                disabled={isAuthenticated ? !placeable : connectCta.disabled}
                className={`w-full rounded-[6px] px-4 py-2.5 text-sm font-medium tracking-[-0.14px] transition-opacity ${
                  placeable || (!isAuthenticated && !connectCta.disabled)
                    ? "cursor-pointer bg-[#0086fc] text-white hover:opacity-90"
                    : "cursor-not-allowed bg-[#0086fc]/40 text-white/40"
                }`}
              >
                {buttonLabel()}
              </button>
            </section>

            {/* FAQ */}
            <section className="flex flex-col gap-3.5 rounded-[6px] border border-[#222] bg-[#121212] p-5">
              <span className="text-sm font-medium tracking-[-0.14px] text-[#eee]">
                FAQ
              </span>
              <div className="flex flex-col">
                {FAQ.map((item, i) => (
                  <div key={item.q}>
                    {i > 0 && <RowDivider />}
                    <button
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="flex w-full cursor-pointer items-center gap-2 py-[9px] text-left text-xs leading-[18px]"
                    >
                      <span className="min-w-0 flex-1 text-[#eee]">
                        {item.q}
                      </span>
                      <span className="shrink-0 text-[#808080]">
                        {openFaq === i ? "−" : "+"}
                      </span>
                    </button>
                    {openFaq === i && (
                      <p className="pb-2.5 pr-5 text-xs leading-[18px] text-[#808080]">
                        {item.a}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}
