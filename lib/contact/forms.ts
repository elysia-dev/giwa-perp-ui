import { z } from "zod"

// Shared between the two inquiry forms (client validation) and
// `app/api/contact/route.ts` (server validation + email body). Field labels
// here are the on-page labels and also the `Label: value` lines in the email
// (Marketing copy H, "Email to support@elysia.land").

export const SUPPORT_EMAIL = "support@elysia.land"

export const REQUIRED_MESSAGE = "This field is required."

const required = (max: number) =>
  z.string().trim().min(1, REQUIRED_MESSAGE).max(max)
const optional = (max: number) => z.string().trim().max(max).default("")

export const CHAIN_OPTIONS = [
  { value: "ethereum", label: "Ethereum" },
  { value: "giwa", label: "GIWA", disabled: true },
  { value: "other", label: "Other" },
] as const

export const PAIR_TYPE_OPTIONS = [
  { value: "collateral", label: "Your token as collateral" },
  { value: "market", label: "Your token as the market" },
] as const

export type PairType = (typeof PAIR_TYPE_OPTIONS)[number]["value"]

export const listingSchema = z.object({
  projectName: required(120),
  tokenAddress: required(200),
  // GIWA is shown but disabled ("Coming soon"), so it is not accepted.
  chain: z.enum(["ethereum", "other"], { message: REQUIRED_MESSAGE }),
  pairType: z.enum(["collateral", "market"]),
  contact: required(200),
  about: optional(2000),
})

export const demoSchema = z.object({
  name: required(120),
  company: required(200),
  contact: required(200),
  launch: optional(2000),
})

export type ListingValues = z.infer<typeof listingSchema>
export type DemoValues = z.infer<typeof demoSchema>

export const LISTING_LABELS: Record<keyof ListingValues, string> = {
  projectName: "Project name",
  tokenAddress: "Token contract address",
  chain: "Chain",
  pairType: "Pair type",
  contact: "Contact",
  about: "Tell us about your project (optional)",
}

export const DEMO_LABELS: Record<keyof DemoValues, string> = {
  name: "Name",
  company: "Project or company",
  contact: "Contact",
  launch: "What do you want to launch? (optional)",
}

/** Request body for POST /api/contact. `website` is a honeypot field. */
export const contactRequestSchema = z.discriminatedUnion("form", [
  z.object({
    form: z.literal("listing"),
    values: listingSchema,
    website: z.string().optional(),
  }),
  z.object({
    form: z.literal("demo"),
    values: demoSchema,
    website: z.string().optional(),
  }),
])

export type ContactRequest = z.infer<typeof contactRequestSchema>

export type FieldErrors<T> = Partial<Record<keyof T, string>>

/** First error message per field, for inline field errors. */
export function fieldErrors<T>(error: z.ZodError<T>): FieldErrors<T> {
  const out: FieldErrors<T> = {}
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof T | undefined
    if (key !== undefined && out[key] === undefined) {
      // Any failure on a field shown to the user reads as "required":
      // the only other checks are length caps the inputs already enforce.
      out[key] = REQUIRED_MESSAGE
    }
  }
  return out
}
