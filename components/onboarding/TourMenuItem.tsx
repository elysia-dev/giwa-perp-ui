"use client"

import { usePathname, useRouter } from "next/navigation"
import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import { isTourRoute } from "@/lib/onboarding/overviewTour"
import { useOnboardingStore } from "@/lib/onboarding/store"

const LABEL = "1-minute Tour"

function useReplayOverview() {
  const pathname = usePathname()
  const router = useRouter()
  const requestOverview = useOnboardingStore((s) => s.requestOverview)

  return () => {
    requestOverview()
    // The overview runs on the trade screen; `OnboardingRoot` picks up the
    // pending request once that layout is in.
    if (!isTourRoute(pathname)) router.push("/trade")
  }
}

/**
 * "1-minute Tour" entry in the Header's Guide menu. Styling mirrors the
 * sibling items there (desktop dropdown / mobile hamburger group).
 */
export function TourMenuItem({
  variant,
  onSelect,
}: {
  variant: "desktop" | "mobile"
  /** Mobile: lets the Header close its menu before the tour opens. */
  onSelect?: () => void
}) {
  const replay = useReplayOverview()
  const handleSelect = () => {
    onSelect?.()
    replay()
  }

  if (variant === "desktop") {
    return (
      <DropdownMenu.Item
        onSelect={handleSelect}
        className="flex cursor-pointer flex-col gap-0.5 rounded-[4px] px-3 py-2 outline-none data-[highlighted]:bg-[#1a1a1a]"
      >
        <span className="text-sm leading-5 font-medium text-[#eee]">
          {LABEL}
        </span>
        <span className="text-xs leading-[18px] text-[#808080]">
          A quick look around the trading screen
        </span>
      </DropdownMenu.Item>
    )
  }

  return (
    <button
      type="button"
      onClick={handleSelect}
      className="cursor-pointer border-b border-[#1a1a1a] py-3.5 pr-6 pl-10 text-left text-sm leading-5 font-medium text-[#808080] transition-colors hover:bg-[#1a1a1a] hover:text-[#eee]"
    >
      {LABEL}
    </button>
  )
}
