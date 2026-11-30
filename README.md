# Elysia Perps — Frontend

Web frontend for **Elysia Perps**, a perpetual DEX interface built for the
**Giwa** network. It covers the trading experience (markets, order entry,
positions, deposits/withdrawals) and the project-facing landing flows
(**List a project**, **Whitelabel**).

> ELYSIA builds RWA perpetual DEX modules. It does not operate any exchange or
> act as a counterparty to trades.

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React** + **TypeScript**
- **wagmi** + **Reown AppKit** for wallet connection (EVM testnets)
- **TanStack Query** for server state, **Zustand** for local stores
- **Tailwind CSS v4** + **Radix UI** primitives
- **Zod** for shared client/server validation
- **AWS SES** (`@aws-sdk/client-sesv2`) for the contact-form API route

## Getting started

Prerequisites: **Node 20+** and **pnpm**.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

The repo ships committed public testnet defaults (`.env.development`), so
`pnpm dev` runs against the live Giwa testnet out of the box — the trade
experience (chart, order book, market data) renders immediately and the wallet
connects. Connect a wallet to deposit and place orders. No setup required.

The `/list-a-project` and `/whitelabel` pages are fully self-contained and
render even when the backend is unavailable.

## Environment

`.env.development` (committed) holds non-secret public testnet defaults, so no
setup is needed to run. To override a value or add server-only secrets, create a
`.env.local` (git-ignored); every variable is documented in
[`.env.example`](./.env.example). Highlights:

- `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CANDLE_API_URL` — trading backend endpoints
- `NEXT_PUBLIC_REOWN_PROJECT_ID` — wallet (Reown/WalletConnect) project id
- `SES_ACCESS_KEY_ID`, `SES_SECRET_ACCESS_KEY` — **server-only** secrets for the
  contact form; when unset the form fails closed (no mail is sent)

> Never prefix a secret with `NEXT_PUBLIC_` — that ships it to the browser.

## Networks (testnet)

Runs against testnets. Active collateral is **USDC** and **EL** on **Giwa
Sepolia**; Sepolia is used as the login-anchor chain.

## Scripts

```bash
pnpm dev      # start the dev server
pnpm build    # production build (also type-checks)
pnpm start    # serve the production build
pnpm lint     # eslint
```

## Project structure

```
app/            # App Router routes (pages + API routes under app/api)
components/     # UI components
lib/            # config, hooks, contracts, analytics, utilities
public/         # static assets
```
