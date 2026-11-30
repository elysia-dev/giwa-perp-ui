/**
 * Run `callback` once `selector` is in the DOM, then after a short settle
 * delay (so the first highlight measures the final layout). Gives up
 * silently after `timeoutMs` — a page that never renders the element (load
 * error, wrong route) must just not get a tour. Returns a cancel function.
 */
export function whenElementReady(
  selector: string,
  callback: () => void,
  { pollMs = 200, timeoutMs = 15_000, settleMs = 800 } = {}
): () => void {
  let cancelled = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const startedAt = Date.now()

  const check = () => {
    if (cancelled) return
    if (!document.querySelector(selector)) {
      if (Date.now() - startedAt < timeoutMs) timer = setTimeout(check, pollMs)
      return
    }
    timer = setTimeout(() => {
      if (!cancelled) callback()
    }, settleMs)
  }
  check()

  return () => {
    cancelled = true
    clearTimeout(timer)
  }
}
