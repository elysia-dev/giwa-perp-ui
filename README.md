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

No environment variables are required to boot — sensible defaults are used, and
wallet/analytics features simply stay inert until configured.

### What runs without a backend

Some pages are **self-contained** and render fully with just `pnpm dev`:

| Route | Standalone? | Notes |
|-------|-------------|-------|
| `/list-a-project` | ✅ Yes | Project listing inquiry page + form |
| `/whitelabel` | ✅ Yes | Whitelabel inquiry page + form |
| `/trade`, `/trade/[market]` | ⚠️ No | Needs the trading backend (REST + WebSocket); without it, shows a "servers unavailable" screen |
| `/pools`, `/stats`, `/points`, `/staking`, `/get-el` | ⚠️ No | Backend-dependent data |

Wallet connection, deposits, and order placement require a configured RPC,
wallet project id, and a running backend.

## Environment

Copy the example file and fill in what you need:

```bash
cp .env.example .env.local
```

All variables are documented in [`.env.example`](./.env.example). Highlights:

- `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CANDLE_API_URL` — trading backend endpoints
- `NEXT_PUBLIC_REOWN_PROJECT_ID` — wallet (Reown/WalletConnect) project id
- `NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC_URL` — RPC endpoint (falls back to the public one)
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
