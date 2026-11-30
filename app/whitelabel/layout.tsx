import type { Metadata } from "next"

// The page is a client component; this pass-through layout carries the
// segment title (same pattern as app/stats/layout.tsx).
export const metadata: Metadata = {
  title: "Whitelabel",
}

export default function WhitelabelLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
