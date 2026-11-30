import { create } from "zustand"

/**
 * Open state for the "You need EL to start" guide. The desktop order form and
 * the mobile Buy/Sell bar both open the single instance rendered on the trade
 * page.
 */
interface GetElGuideModalState {
  open: boolean
  setOpen: (open: boolean) => void
}

export const useGetElGuideModal = create<GetElGuideModalState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}))
