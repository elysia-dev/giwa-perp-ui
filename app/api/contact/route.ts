import { NextResponse } from "next/server"
import { SHOW_TEST_UI } from "@/lib/constants/network"
import { contactRequestSchema } from "@/lib/contact/forms"
import { buildContactEmail } from "@/lib/contact/email"
import { sendContactEmail } from "@/lib/contact/send"
import { clientIp, isRateLimited } from "@/lib/contact/rate-limit"

// POST /api/contact — the List a project and Whitelabel demo inquiry forms.
//
// Flow: rate-limit (per IP) → validate (same zod schema as the form) → build
// the support@elysia.land email (lib/contact/email.ts) → send via AWS SES
// (lib/contact/send.ts).
//
// Mail sending is connected through AWS SES, but stays FAIL-CLOSED until the
// deployment sets the SES credentials (SES_ACCESS_KEY_ID / SES_SECRET_ACCESS_KEY):
// without them, send returns `delivered: false` and this route answers 503, so
// the visitor sees the
// send-error state ("…or email support@elysia.land") instead of a success
// message for an inquiry nobody receives. Only QA deployments that opt in with
// NEXT_PUBLIC_ENABLE_TEST_UI=true (SHOW_TEST_UI, lib/constants/network.ts)
// get a 200 with `delivered: false`, so the success state can be reviewed.
// We can't key this off VERCEL_ENV: every environment here, prod included,
// ships as a Vercel Preview (see SHOW_TEST_UI).
//
// This route is public. It is rate-limited per IP (lib/contact/rate-limit.ts —
// a first-layer in-memory cap, see its note), inputs are length-capped by the
// schema, and a hidden honeypot field drops naive bots.

const MAX_BODY_BYTES = 16_000

const fail = (error: string, status: number) =>
  NextResponse.json({ ok: false, error }, { status })

export async function POST(request: Request) {
  if (isRateLimited(clientIp(request))) return fail("rate_limited", 429)

  const declared = Number(request.headers.get("content-length") ?? 0)
  if (declared > MAX_BODY_BYTES) return fail("too_large", 413)

  const raw = await request.text()
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return fail("too_large", 413)
  }

  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return fail("invalid_json", 400)
  }

  const parsed = contactRequestSchema.safeParse(json)
  if (!parsed.success) return fail("invalid", 400)

  // Honeypot filled → a bot. Answer like a success so it doesn't retry.
  if (parsed.data.website) {
    console.info("[contact] honeypot submission dropped")
    return NextResponse.json({ ok: true, delivered: false })
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    new URL(request.url).origin
  const email = buildContactEmail(parsed.data, siteUrl)

  try {
    const { delivered } = await sendContactEmail(email)
    if (delivered) return NextResponse.json({ ok: true, delivered: true })
  } catch (err) {
    // Message only: provider errors can carry request headers / keys.
    console.error(
      "[contact] send failed:",
      err instanceof Error ? err.message : "unknown error"
    )
    return fail("send_failed", 502)
  }

  // Not delivered: mail sending isn't connected yet.
  if (!SHOW_TEST_UI) {
    console.error("[contact] mail sending is not connected; inquiry not sent")
    return fail("not_connected", 503)
  }
  console.info("[contact] QA deployment: not sent (mail not connected)")
  return NextResponse.json({ ok: true, delivered: false })
}
