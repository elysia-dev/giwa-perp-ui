import {
  CHAIN_OPTIONS,
  DEMO_LABELS,
  LISTING_LABELS,
  PAIR_TYPE_OPTIONS,
  SUPPORT_EMAIL,
  type ContactRequest,
} from "./forms"

export interface ContactEmail {
  to: string
  subject: string
  /** Plain-text body. */
  text: string
}

const FORM_META = {
  listing: {
    name: "List a project",
    subjectTag: "[List a project]",
    path: "/list-a-project",
  },
  demo: {
    name: "Whitelabel demo",
    subjectTag: "[Whitelabel demo]",
    path: "/whitelabel",
  },
} as const

/** "2026-11-27 15:04 KST" */
function formatKst(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")} KST`
}

// Every kind of line break, so user input can't start a new line that reads
// like another `Label: value` (or header) line.
const LINE_BREAKS = /[\r\n\u0085\u2028\u2029]+/g

/** Single-line field: line breaks collapse to spaces. */
const line = (label: string, value: string) =>
  `${label}: ${value.replace(LINE_BREAKS, " ").trim() || "-"}`

/** Multi-line field: continuation lines are indented under the label. */
const block = (label: string, value: string) => {
  const text = value.trim()
  if (!text) return `${label}: -`
  return `${label}: ${text.split(LINE_BREAKS).join("\n  ")}`
}

/**
 * Builds the email sent to support@elysia.land for one form submission,
 * in the format of Marketing copy H ("Email to support@elysia.land"):
 * subject `[Form] {name}`, first body line `Form: …`, then every field as
 * `Label: value` (empty optional fields as `-`), then `Submitted` (KST) and
 * `Page`.
 *
 * `origin` is the site URL chosen on the server (NEXT_PUBLIC_SITE_URL, else
 * the request origin); the client can't set it.
 */
export function buildContactEmail(
  req: ContactRequest,
  origin: string,
  now: Date = new Date()
): ContactEmail {
  const meta = FORM_META[req.form]
  const fields: string[] = []
  let subjectName: string

  if (req.form === "listing") {
    const v = req.values
    const chain =
      CHAIN_OPTIONS.find((o) => o.value === v.chain)?.label ?? v.chain
    const pairType =
      PAIR_TYPE_OPTIONS.find((o) => o.value === v.pairType)?.label ?? v.pairType
    fields.push(
      line(LISTING_LABELS.projectName, v.projectName),
      line(LISTING_LABELS.tokenAddress, v.tokenAddress),
      line(LISTING_LABELS.chain, chain),
      line(LISTING_LABELS.pairType, pairType),
      line(LISTING_LABELS.contact, v.contact),
      block(LISTING_LABELS.about, v.about)
    )
    subjectName = v.projectName
  } else {
    const v = req.values
    fields.push(
      line(DEMO_LABELS.name, v.name),
      line(DEMO_LABELS.company, v.company),
      line(DEMO_LABELS.contact, v.contact),
      block(DEMO_LABELS.launch, v.launch)
    )
    subjectName = v.company
  }

  // Strip line breaks so user input can't inject extra header lines.
  const subject = `${meta.subjectTag} ${subjectName}`
    .replace(LINE_BREAKS, " ")
    .trim()

  const text = [
    `Form: ${meta.name}`,
    "",
    ...fields,
    "",
    `Submitted: ${formatKst(now)}`,
    `Page: ${origin}${meta.path}`,
  ].join("\n")

  return { to: SUPPORT_EMAIL, subject, text }
}
