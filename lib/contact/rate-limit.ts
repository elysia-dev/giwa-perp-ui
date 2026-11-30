// Server-only: a minimal in-memory, per-IP rate limit for the public
// POST /api/contact route.
//
// FIRST LAYER ONLY. Vercel runs this route on serverless instances that each
// hold their own memory and are recycled, so counters are per-instance and
// reset on a cold start — an attacker fanning requests across instances is not
// fully stopped. What it does buy, for free (no Redis / Upstash, no infra), is
// capping naive floods and accidental double-submits from one client. For a
// hard, distributed limit, swap `isRateLimited` for `@upstash/ratelimit` keyed
// by the same IP; the route's call site does not change.

const WINDOW_MS = 10 * 60_000 // 10 minutes
const MAX_IN_WINDOW = 5 // submissions per IP per window
const MAX_BUCKETS = 10_000 // hard cap on tracked IPs (memory bound)

interface Window {
  count: number
  resetAt: number
}

const buckets = new Map<string, Window>()

/** Drop expired windows; if still oversized, clear the oldest entries. */
function prune(now: number): void {
  for (const [ip, w] of buckets) {
    if (now >= w.resetAt) buckets.delete(ip)
  }
  if (buckets.size > MAX_BUCKETS) {
    // Map preserves insertion order; delete from the front until back in bound.
    const overflow = buckets.size - MAX_BUCKETS
    let i = 0
    for (const ip of buckets.keys()) {
      if (i++ >= overflow) break
      buckets.delete(ip)
    }
  }
}

/**
 * Records one hit for `ip` and returns true when it is OVER the limit and the
 * request should be rejected (HTTP 429). A missing/unknown IP collapses to a
 * single shared bucket, which only makes the limit stricter — acceptable here.
 */
export function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const existing = buckets.get(ip)

  if (!existing || now >= existing.resetAt) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    if (buckets.size > MAX_BUCKETS) prune(now)
    return false
  }

  existing.count += 1
  return existing.count > MAX_IN_WINDOW
}

/**
 * Client IP from the proxy headers Vercel sets. `x-forwarded-for` is a
 * comma-separated list; the first entry is the original client. Falls back to
 * `x-real-ip`, then a constant so a header-less request is still limited.
 */
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for")
  if (fwd) return fwd.split(",")[0]!.trim()
  return request.headers.get("x-real-ip")?.trim() || "unknown"
}
