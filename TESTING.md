# Testing & Verification

This document records how the frontend was verified: automated tests, CI,
static checks, manual browser verification, and security review.

## 1. Automated tests (Vitest)

Unit tests cover the contact-form feature — the interactive, self-contained
part of the app — focusing on validation and security-relevant logic.

```bash
pnpm test        # run once (vitest run)
pnpm test:watch  # watch mode
```

**Result: 26 tests across 3 files, all passing.**

| File | Tests | What it verifies |
|------|-------|------------------|
| `lib/contact/forms.test.ts` | 12 | Zod schema validation: required fields, length caps, whitespace trimming; the disabled **GIWA** chain is rejected (coming soon, not submittable); honeypot `website` field is accepted; the discriminated-union request body rejects unknown form types; `fieldErrors` maps failures to the required message; `CHAIN_OPTIONS` exposes GIWA as a disabled option. |
| `lib/contact/rate-limit.test.ts` | 7 | Per-IP rate limiting allows up to the limit then blocks, resets after the time window elapses, and tracks each IP independently; `clientIp` parses `x-forwarded-for` (first entry, trimmed), falls back to `x-real-ip`, then to `"unknown"`. |
| `lib/contact/email.test.ts` | 7 | `buildContactEmail` addresses support with a tagged subject, renders labeled fields with option-value → label mapping, renders empty optional fields as `-`, includes the KST timestamp and page URL, builds the whitelabel-demo email, and **defends against email header / line injection** by stripping line breaks from the subject and collapsing them in single-line fields. |

## 2. Continuous Integration

`.github/workflows/ci.yml` runs on every push to `main` and on every pull
request:

```
install (frozen lockfile) → lint → test → build
```

- Node 20, pnpm 10
- Requires no secrets — all environment variables have safe fallbacks
- **Status: passing (green).**

## 3. Static checks

| Check | Command | Result |
|-------|---------|--------|
| Production build + type check | `pnpm build` | Compiles successfully; TypeScript passes |
| Linting | `pnpm lint` | **0 errors** (22 warnings — React-hooks best-practice nudges and unused vars) |
| Type strictness | `tsconfig.json` | `strict: true`; `any` used in only 5 places; zero `@ts-ignore` |

## 4. Manual browser verification

Verified by running the app locally (`pnpm dev`, http://localhost:3000) and
driving it with a headless browser.

| Page / behavior | Result |
|-----------------|--------|
| App boots with **no environment variables** | ✅ Sensible fallbacks; wallet/analytics stay inert until configured |
| `/list-a-project` renders | ✅ Hero, animated illustration, and form render; no errors on initial load |
| Header navigation | ✅ Shows **Trade · Explorer · List a project · Whitelabel** |
| Chain dropdown (List a project) | ✅ `Select a chain / Ethereum / GIWA (Coming soon) / Other` — no "XRP Ledger" |
| `/whitelabel` copy | ✅ "Coming soon to GIWA." |
| `/trade` without a backend | ✅ Routes to `/trade/BTC-PERP-EL`, then the health guard shows "We're having trouble connecting" (expected — the trade experience depends on the backend) |

### What runs standalone vs. needs a backend

- **Standalone (`pnpm dev` only):** `/list-a-project`, `/whitelabel`.
- **Backend-dependent:** `/trade`, `/pools`, `/stats`, `/points`, `/staking`,
  `/get-el`, and all wallet/deposit/order flows. A public testnet backend is
  wired by default (`.env.development`), so charts and markets load when it is
  reachable.

## 5. Security verification

The server-side API routes (the real attack surface) and the full repository
were reviewed:

- **No hardcoded secrets** — no API keys, tokens, private keys, or `.env`
  files are committed (only `.env.example` and non-secret public testnet
  defaults in `.env.development`).
- **Dev/QA routes fail closed** — `app/api/trade-bot/*` (account/order/trade
  helpers that mint test balances) are gated behind `SHOW_TEST_UI`
  (`NEXT_PUBLIC_ENABLE_TEST_UI`), returning **404** on any deployment that does
  not explicitly opt in.
- **Secrets stay server-side** — the CoinGecko key and SES credentials are read
  from server-only env vars and never shipped to the browser bundle or echoed
  in responses.
- **Input validation** — the contact API validates with the shared Zod schema;
  the XRPL balance route validates the address against a strict regex before
  use. Fetch targets come from env/constants, not user input (no SSRF).
- **Contact endpoint hardening** — per-IP rate limiting, request-body size cap,
  a hidden honeypot field, and email header-injection defense.

## 6. Run everything locally

```bash
pnpm install
pnpm test     # unit tests
pnpm lint     # eslint
pnpm build    # production build + type check
pnpm dev      # run the app at http://localhost:3000
```
