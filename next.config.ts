import type { NextConfig } from "next"

// Baseline security headers applied to every response.
//
// Deliberately NOT setting a Content-Security-Policy here: this is a web3 app
// with an inline chunk-recovery script (see app/layout.tsx), WalletConnect /
// Reown AppKit connectors, and cross-origin WebSocket + RPC traffic. A CSP
// tight enough to matter would need per-request nonces and a full pass against
// every wallet flow — high risk of silently breaking signing. Tracked as a
// follow-up; the headers below harden without that risk.
const SECURITY_HEADERS = [
  // Clickjacking: never allow this signing UI to be framed by another origin.
  { key: "X-Frame-Options", value: "DENY" },
  // Don't let browsers MIME-sniff responses into a different content type.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Send only the origin (no path/query) on cross-origin navigations.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Force HTTPS for 2 years incl. subdomains. Vercel already sets this; being
  // explicit keeps it correct on any other host too.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // Drop access to device APIs the app never uses.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
]

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      // This build targets Giwa testnet only, so the network config resolves
      // directly to the testnet module. Keep in sync with the tsconfig
      // `@network-config` path, which exists only for type resolution.
      "@network-config": "./lib/config/network-config.testnet.ts",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ]
  },
  async redirects() {
    return [
      // SPY market is presented as "US500" everywhere (design 2026-09-08). The
      // server market name stays SPY-PERP-EL, but the canonical URL is the
      // display slug US500-PERP-EL — permanently redirect the old internal-name
      // URL (bookmarks / shared links) so it lands on, and shows, the new slug.
      {
        source: "/trade/SPY-PERP-EL",
        destination: "/trade/US500-PERP-EL",
        permanent: true,
      },
    ]
  },
  async rewrites() {
    return [
      {
        source: "/candle-api/:path*",
        destination: `${process.env.NEXT_PUBLIC_CANDLE_API_URL || "http://localhost:8080"}/:path*`,
      },
      {
        source: "/api/:path*",
        destination: `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"}/api/v1/:path*`,
      },
    ]
  },
}

export default nextConfig
