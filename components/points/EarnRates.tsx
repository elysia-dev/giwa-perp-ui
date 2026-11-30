"use client"

import { Pill } from "./primitives"
import type { EarnRate } from "@/lib/points/content"

const EARN_STYLES: Record<
  EarnRate["key"],
  { icon: string; iconClass: string; pillClass: string; rateClass: string }
> = {
  trading: {
    icon: "⇅",
    iconClass: "bg-[#0086fc]/15 text-[#0086fc]",
    pillClass: "bg-[#0086fc]/15 text-[#0086fc]",
    rateClass: "text-[#0086fc]",
  },
  deposit: {
    icon: "↓",
    iconClass: "bg-white/5 text-muted-foreground/70",
    pillClass: "bg-white/5 text-muted-foreground",
    rateClass: "text-muted-foreground/70",
  },
  referral: {
    icon: "★",
    iconClass: "bg-white/5 text-muted-foreground/70",
    pillClass: "bg-white/5 text-muted-foreground",
    rateClass: "text-muted-foreground/70",
  },
}

/** The "How to earn" card row — static Season 1 rates. */
export function EarnRates({ rates }: { rates: EarnRate[] }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-foreground">How to earn</h2>
      </div>
      <div className="grid grid-cols-3 gap-5 max-[850px]:grid-cols-1 max-[850px]:gap-3">
        {rates.map((rate) => {
          const style = EARN_STYLES[rate.key]
          return (
            <div
              key={rate.key}
              className={`flex flex-col gap-2.5 rounded-md border px-5 py-4 ${
                rate.disabled
                  ? "border-border/60 bg-card/60"
                  : "border-border bg-card"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex size-7 items-center justify-center rounded-full text-sm font-medium ${style.iconClass}`}
                >
                  {style.icon}
                </span>
                <span
                  className={`text-sm font-medium ${
                    rate.disabled ? "text-muted-foreground" : "text-foreground"
                  }`}
                >
                  {rate.title}
                </span>
                <div className="flex-1" />
                {rate.pill && (
                  <Pill className={style.pillClass}>{rate.pill}</Pill>
                )}
              </div>
              <p className={`font-mono text-lg font-medium ${style.rateClass}`}>
                {rate.rate}
              </p>
              <p
                className={`text-xs ${
                  rate.disabled
                    ? "text-muted-foreground/70"
                    : "text-muted-foreground"
                }`}
              >
                {rate.description}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
