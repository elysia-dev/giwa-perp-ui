import { create } from "zustand"

/**
 * Open state for the test-token Mint modal (rendered by the header's Mint
 * button). Lifted into a store so the onboarding checklist can open the same
 * modal instance.
 */
interface MintModalState {
  open: boolean
  setOpen: (open: boolean) => void
}

export const useMintModal = create<MintModalState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}))
