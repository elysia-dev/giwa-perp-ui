import { create } from "zustand"

interface SignInRequestState {
  requestCount: number
  requestSignIn: () => void
}

/**
 * Lets the trade form ask the header to run sign-in. The header owns the login
 * flow and stays mounted, so its "Signing..." state and retry modal keep working
 * even if the mobile order drawer closes while the wallet prompt is open.
 */
export const useSignInRequest = create<SignInRequestState>((set) => ({
  requestCount: 0,
  requestSignIn: () => set((s) => ({ requestCount: s.requestCount + 1 })),
}))
