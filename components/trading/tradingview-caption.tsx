import { cn } from "@/lib/utils"

const LINKS = {
  tradingView: "https://www.tradingview.com/",
  btcusd: "https://www.tradingview.com/symbols/BTCUSD/",
  screener: "https://www.tradingview.com/crypto-coins-screener/",
} as const

interface TradingViewCaptionProps {
  className?: string
  linkClassName?: string
}

/** Required TradingView attribution: real text with live links, shown under
 *  the trade chart and on /tradingview. Figma 3867:8411 / 3867:8416. */
export function TradingViewCaption({
  className,
  linkClassName,
}: TradingViewCaptionProps) {
  const link = (href: string, label: string) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "underline transition-colors hover:text-[#eeeeee]",
        linkClassName
      )}
    >
      {label}
    </a>
  )

  return (
    <p
      className={cn(
        "text-xs leading-[18px] text-[#808080] text-pretty",
        className
      )}
    >
      Elysia&apos;s charts are powered by{" "}
      {link(LINKS.tradingView, "TradingView")}, where you can also explore the{" "}
      {link(LINKS.btcusd, "BTCUSD")} chart and the{" "}
      {link(LINKS.screener, "crypto screener")}.
    </p>
  )
}
