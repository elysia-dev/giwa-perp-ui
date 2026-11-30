import { create } from "zustand"
import {
  hasVisitedExplorer,
  markExplorerVisited,
} from "@/lib/onboarding/storage"

/**
 * Cross-component onboarding state.
 *
 * - `pendingOverview`: the replay entry point (`TourMenuItem`, in the
 *   Header's Guide menu) and the tour runner (`OnboardingRoot`) live in
 *   different trees. The menu item raises it; `OnboardingRoot` consumes it
 *   once the trade screen is ready, so replay works from any page.
 * - `explorerVisited`: set when the header's Explorer link is clicked
 *   (mirrored to localStorage), so the checklist re-judges immediately.
 */
interface OnboardingState {
  pendingOverview: boolean
  requestOverview: () => void
  consumeOverview: () => void
  explorerVisited: boolean
  markExplorerVisited: () => void
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  pendingOverview: false,
  requestOverview: () => set({ pendingOverview: true }),
  consumeOverview: () => set({ pendingOverview: false }),
  explorerVisited: typeof window !== "undefined" && hasVisitedExplorer(),
  markExplorerVisited: () => {
    markExplorerVisited()
    set({ explorerVisited: true })
  },
}))
