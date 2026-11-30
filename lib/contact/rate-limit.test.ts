import { describe, it, expect, vi, afterEach } from "vitest"
import { clientIp, isRateLimited } from "./rate-limit"

const req = (headers: Record<string, string>) =>
  new Request("http://localhost/api/contact", { headers })

// Unique per call so the module-level bucket map never collides across tests.
let n = 0
const freshIp = () => `ip-${Date.now()}-${n++}`

describe("clientIp", () => {
  it("takes the first entry of x-forwarded-for", () => {
    expect(clientIp(req({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }))).toBe(
      "1.2.3.4"
    )
  })

  it("trims surrounding whitespace", () => {
    expect(clientIp(req({ "x-forwarded-for": "  1.2.3.4  " }))).toBe("1.2.3.4")
  })

  it("falls back to x-real-ip", () => {
    expect(clientIp(req({ "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9")
  })

  it("falls back to 'unknown' with no proxy headers", () => {
    expect(clientIp(req({}))).toBe("unknown")
  })
})

describe("isRateLimited", () => {
  afterEach(() => vi.useRealTimers())

  it("allows up to the limit, then blocks the next request", () => {
    const ip = freshIp()
    for (let i = 0; i < 5; i++) expect(isRateLimited(ip)).toBe(false)
    expect(isRateLimited(ip)).toBe(true) // 6th within the window
  })

  it("resets once the window elapses", () => {
    vi.useFakeTimers()
    const ip = freshIp()
    for (let i = 0; i < 5; i++) expect(isRateLimited(ip)).toBe(false)
    expect(isRateLimited(ip)).toBe(true)
    vi.advanceTimersByTime(10 * 60_000 + 1) // WINDOW_MS + 1
    expect(isRateLimited(ip)).toBe(false)
  })

  it("tracks each IP independently", () => {
    const a = freshIp()
    const b = freshIp()
    for (let i = 0; i < 5; i++) isRateLimited(a)
    expect(isRateLimited(a)).toBe(true)
    expect(isRateLimited(b)).toBe(false)
  })
})
