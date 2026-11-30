"use client"

// Season reward-pool breakdown card — Figma 3416-9361 (Season 2 rev).
// Replaces the old TOTAL POINTS + daily-chart hero: one row per earning
// source (Trading / Pre-staking / CRX) with its share of the season reward
// pool and the caller's points earned through that source.

import Image from "next/image"
import { REWARD_POOLS, type RewardPoolSource } from "@/lib/points/content"

export interface RewardPoolCardProps {
  seasonName: string
  /** Formatted points per source key; missing key renders "—". */
  myPoints: Partial<Record<RewardPoolSource["key"], string>>
  /** Formatted source totals ("of N P"); omitted while the server has no
   *  per-source totals endpoint. */
  poolTotals?: Partial<Record<RewardPoolSource["key"], string>>
}

function SourceIcon({ source }: { source: RewardPoolSource }) {
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-full"
      style={{ backgroundColor: `${source.color}24` }}
    >
      {source.iconImg ? (
        <Image src={source.iconImg} alt={source.label} width={13} height={12} />
      ) : (
        <span
          className="text-sm font-medium leading-5"
          style={{ color: source.color }}
        >
          {source.icon}
        </span>
      )}
    </span>
  )
}

export function RewardPoolCard({
  seasonName,
  myPoints,
  poolTotals,
}: RewardPoolCardProps) {
  return (
    <div
      className="flex flex-col rounded-md border border-[#1e1e1e] p-5"
      style={{
        backgroundImage:
          "linear-gradient(90deg, rgba(0,134,252,0.16) 0%, rgba(0,134,252,0) 100%), linear-gradient(90deg, #121212 0%, #121212 100%)",
      }}
    >
      <div className="pb-3 text-sm font-medium tracking-[-0.14px] text-[#eee]">
        {seasonName} reward pool
      </div>
      <div className="h-px w-full bg-[#1a1a1a]" />
      {REWARD_POOLS.map((source, i) => (
        <div key={source.key}>
          {i > 0 && <div className="h-px w-full bg-[#1a1a1a]" />}
          <div className="flex items-center gap-2.5 py-3">
            <SourceIcon source={source} />
            <span className="text-sm font-medium tracking-[-0.14px] text-[#eee]">
              {source.label}
            </span>
            <span
              className="rounded px-2 py-[3px] text-xs font-medium leading-[18px]"
              style={{
                backgroundColor: `${source.color}24`,
                color: source.color,
              }}
            >
              <span className="max-[850px]:hidden">
                {source.poolPercent}% of reward pool
              </span>
              <span className="hidden max-[850px]:inline">
                {source.poolPercent}%
              </span>
            </span>
            <span className="flex-1" />
            <span
              className="font-mono text-sm font-medium"
              style={{ color: source.color }}
            >
              {myPoints[source.key] ?? "—"} P
            </span>
            {poolTotals?.[source.key] && (
              <span className="text-xs leading-[18px] text-[#808080]">
                of {poolTotals[source.key]} P
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
