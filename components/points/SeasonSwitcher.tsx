"use client"

import { useState } from "react"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover"
import { Pill } from "./primitives"

export interface SeasonOption {
  id: number
  label: string
}

interface SeasonSwitcherProps {
  seasonName: string
  status: "live" | "upcoming" | "ended"
  linkLabel: string
  onLinkClick: () => void
  /** When 2+ seasons are selectable the name button becomes a dropdown. */
  options?: SeasonOption[]
  selectedId?: number
  onSelect?: (id: number) => void
}

export function SeasonSwitcher({
  seasonName,
  status,
  linkLabel,
  onLinkClick,
  options,
  selectedId,
  onSelect,
}: SeasonSwitcherProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const hasPicker = (options?.length ?? 0) > 1 && onSelect != null

  const nameButton = (
    <button
      type="button"
      className={`flex items-center gap-2 rounded-md border border-border bg-card py-1.5 pl-3 pr-2.5 text-xs transition-colors ${
        hasPicker ? "cursor-pointer hover:bg-muted" : "cursor-default"
      }`}
    >
      <span className="font-medium text-foreground">{seasonName}</span>
      {hasPicker && <span className="text-muted-foreground">▾</span>}
    </button>
  )

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        {hasPicker ? (
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>{nameButton}</PopoverTrigger>
            <PopoverContent align="start" className="w-56 p-1">
              <div className="flex flex-col">
                {options!.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      onSelect!(option.id)
                      setPickerOpen(false)
                    }}
                    className={`cursor-pointer rounded px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted ${
                      option.id === selectedId
                        ? "font-medium text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : (
          nameButton
        )}
        {status === "live" ? (
          <Pill className="bg-success/15 text-success">LIVE</Pill>
        ) : status === "upcoming" ? (
          <Pill className="bg-[#0086fc]/15 text-[#0086fc]">UPCOMING</Pill>
        ) : (
          <Pill className="bg-muted-foreground/15 text-muted-foreground">
            ENDED
          </Pill>
        )}
      </div>
      <button
        type="button"
        onClick={onLinkClick}
        className="cursor-pointer text-xs font-medium text-[#0086fc] transition-colors hover:text-[#0086fc]/80"
      >
        {linkLabel}
      </button>
    </div>
  )
}
