// Server-only: imported from `app/api/contact/route.ts` only.
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2"
import type { ContactEmail } from "./email"

export interface SendResult {
  /** True only when the mail provider accepted the message. */
  delivered: boolean
}

// Sender address. MUST be a verified identity in SES — the elysia.land domain
// (Easy DKIM) or an address on it — or SES rejects the send. Overridable
// per-deploy; defaults to a no-reply on the product domain. The recipient is
// `email.to` (support@elysia.land); sending to it works even while the SES
// account is in sandbox mode, because that address is on a verified identity.
const FROM =
  process.env.CONTACT_FROM_EMAIL || "Elysia Perps <noreply@elysia.land>"

// Credentials come from SES_*-prefixed, SERVER-ONLY vars — NOT the default
// AWS_* provider chain: Vercel's Lambda runtime reserves some AWS_* names, so
// we name our own and pass them explicitly. Region defaults to us-east-1, where
// the domain was verified. Built once at module load; `null` when creds are
// absent. This file is imported only by the API route, which runs on the server.
const accessKeyId = process.env.SES_ACCESS_KEY_ID
const secretAccessKey = process.env.SES_SECRET_ACCESS_KEY
const region = process.env.SES_REGION || "us-east-1"

const client =
  accessKeyId && secretAccessKey
    ? new SESv2Client({ region, credentials: { accessKeyId, secretAccessKey } })
    : null

/**
 * Sends one contact-form email to support@elysia.land via AWS SES (v2).
 *
 * FAIL-CLOSED when unconfigured: with no SES_ACCESS_KEY_ID / SES_SECRET_ACCESS_KEY
 * set, this returns `{ delivered: false }` without calling out, and the route
 * keeps its existing behavior (503 → send-error state on prod; success state
 * only on QA deploys). So this branch can merge before the credentials exist and
 * "turns on" the moment they are added to the deployment's env — no code change.
 *
 * With creds set: resolves `{ delivered: true }` once SES accepts the message,
 * and THROWS on an SES error (the SDK rejects) so the route answers 502 (the
 * visitor sees the send-error state, never a false "Thanks"). The route logs
 * only the error message, without request details.
 */
export async function sendContactEmail(
  email: ContactEmail
): Promise<SendResult> {
  if (!client) return { delivered: false }

  await client.send(
    new SendEmailCommand({
      FromEmailAddress: FROM,
      Destination: { ToAddresses: [email.to] },
      Content: {
        Simple: {
          Subject: { Data: email.subject, Charset: "UTF-8" },
          Body: { Text: { Data: email.text, Charset: "UTF-8" } },
        },
      },
    })
  )
  return { delivered: true }
}
