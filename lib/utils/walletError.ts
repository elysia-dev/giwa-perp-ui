// EIP-1193 standard "user rejected request" code. Wallets (MetaMask, etc.)
// return 4001 when the user explicitly declines a signature or transaction —
// the reliable signal that a failure was the user's own choice, not a technical
// error. Preferred over message-string matching, which varies by wallet/locale.
export const USER_REJECTED_CODE = 4001

/**
 * True when an error is a user-initiated rejection (EIP-1193 code 4001).
 *
 * viem tags wallet rejections as `UserRejectedRequestError` and exposes
 * `.walk()` to search the error's cause chain for the underlying provider error,
 * so we check the name, walk for code 4001, then fall back to a direct/nested
 * `code`, and finally to a message match for providers that don't surface the
 * code cleanly.
 */
export function isUserRejectedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false
  const e = err as {
    code?: number
    name?: string
    message?: string
    cause?: { code?: number }
    walk?: (fn: (e: unknown) => boolean) => unknown
  }

  if (e.name === "UserRejectedRequestError") return true

  if (typeof e.walk === "function") {
    const hit = e.walk(
      (x) => (x as { code?: number } | null)?.code === USER_REJECTED_CODE
    )
    if (hit) return true
  }

  if (e.code === USER_REJECTED_CODE || e.cause?.code === USER_REJECTED_CODE)
    return true

  const msg = String(e.message ?? "").toLowerCase()
  return (
    msg.includes("user rejected") ||
    msg.includes("user denied") ||
    msg.includes("rejected the request")
  )
}
