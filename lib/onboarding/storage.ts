// Onboarding persistence — localStorage only (no backend), by design.
//
// Checklist completion is *derived* from server data on every load (deposits,
// trades, withdrawals), so it already follows the wallet across devices. What
// is stored here is only:
//   - "overview seen" — browser-wide, recorded before any wallet connects;
//   - a per-wallet cache of completed checklist items, so an item never
//     un-checks when its evidence scrolls off the first page of history;
//   - a per-wallet "all done" flag, so a finished checklist stays hidden;
//   - "explorer visited" — browser-wide; a click on the header's external
//     Explorer link is the only evidence there is (it leaves the app).
// None of it syncs across devices; on a new device the derived state rebuilds.
//
// Every access is wrapped: Safari private mode / storage-disabled browsers
// throw on `localStorage` access, and onboarding must never break the app.

const PREFIX = "elysia.onboarding.v1"
const OVERVIEW_SEEN_KEY = `${PREFIX}.overviewSeen`
const EXPLORER_VISITED_KEY = `${PREFIX}.explorerVisited`
const completedKey = (owner: string) => `${PREFIX}.completed:${owner}`
const allDoneKey = (owner: string) => `${PREFIX}.allDone:${owner}`

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore — worst case onboarding state rebuilds next visit.
  }
}

export function hasSeenOverview(): boolean {
  try {
    return localStorage.getItem(OVERVIEW_SEEN_KEY) === "1"
  } catch {
    // Unreadable storage → treat as seen so we don't auto-play on every visit.
    return true
  }
}

export function markOverviewSeen(): void {
  write(OVERVIEW_SEEN_KEY, "1")
}

export function loadCompletedItems(owner: string): string[] {
  try {
    const parsed: unknown = JSON.parse(read(completedKey(owner)) ?? "[]")
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : []
  } catch {
    return []
  }
}

export function saveCompletedItems(owner: string, ids: string[]): void {
  write(completedKey(owner), JSON.stringify(ids))
}

export function isChecklistDone(owner: string): boolean {
  return read(allDoneKey(owner)) === "1"
}

export function markChecklistDone(owner: string): void {
  write(allDoneKey(owner), "1")
}

export function hasVisitedExplorer(): boolean {
  return read(EXPLORER_VISITED_KEY) === "1"
}

export function markExplorerVisited(): void {
  write(EXPLORER_VISITED_KEY, "1")
}
