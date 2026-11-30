import { describe, it, expect } from "vitest"
import {
  CHAIN_OPTIONS,
  REQUIRED_MESSAGE,
  contactRequestSchema,
  demoSchema,
  fieldErrors,
  listingSchema,
} from "./forms"

const validListing = {
  projectName: "Acme",
  tokenAddress: "0x1234",
  chain: "ethereum",
  pairType: "collateral",
  contact: "me@acme.xyz",
  about: "",
}

describe("listingSchema", () => {
  it("accepts a valid listing", () => {
    expect(listingSchema.safeParse(validListing).success).toBe(true)
  })

  it("defaults the optional `about` field to an empty string", () => {
    const parsed = listingSchema.parse({
      projectName: "Acme",
      tokenAddress: "0x1234",
      chain: "ethereum",
      pairType: "collateral",
      contact: "me@acme.xyz",
    })
    expect(parsed.about).toBe("")
  })

  it("rejects a missing required field", () => {
    expect(
      listingSchema.safeParse({ ...validListing, projectName: "" }).success
    ).toBe(false)
  })

  it("rejects the disabled GIWA chain (coming soon, not submittable)", () => {
    expect(
      listingSchema.safeParse({ ...validListing, chain: "giwa" }).success
    ).toBe(false)
  })

  it("rejects a whitespace-only required field", () => {
    expect(
      listingSchema.safeParse({ ...validListing, contact: "   " }).success
    ).toBe(false)
  })

  it("enforces the length cap on required fields", () => {
    expect(
      listingSchema.safeParse({
        ...validListing,
        projectName: "a".repeat(121),
      }).success
    ).toBe(false)
  })
})

describe("demoSchema", () => {
  it("accepts a valid whitelabel-demo request", () => {
    expect(
      demoSchema.safeParse({
        name: "Jane",
        company: "Acme",
        contact: "jane@acme.xyz",
        launch: "",
      }).success
    ).toBe(true)
  })
})

describe("contactRequestSchema", () => {
  it("accepts a listing form body", () => {
    expect(
      contactRequestSchema.safeParse({ form: "listing", values: validListing })
        .success
    ).toBe(true)
  })

  it("accepts the optional honeypot `website` field", () => {
    expect(
      contactRequestSchema.safeParse({
        form: "listing",
        values: validListing,
        website: "bot-filled-this",
      }).success
    ).toBe(true)
  })

  it("rejects an unknown form discriminator", () => {
    expect(
      contactRequestSchema.safeParse({ form: "nope", values: validListing })
        .success
    ).toBe(false)
  })
})

describe("fieldErrors", () => {
  it("maps each failed field to the required message", () => {
    const r = listingSchema.safeParse({
      ...validListing,
      projectName: "",
      contact: "",
    })
    expect(r.success).toBe(false)
    if (!r.success) {
      const errs = fieldErrors(r.error)
      expect(errs.projectName).toBe(REQUIRED_MESSAGE)
      expect(errs.contact).toBe(REQUIRED_MESSAGE)
    }
  })
})

describe("CHAIN_OPTIONS", () => {
  it("offers GIWA as a disabled (coming soon) option", () => {
    const giwa = CHAIN_OPTIONS.find((o) => o.value === "giwa")
    expect(giwa?.label).toBe("GIWA")
    expect(giwa?.disabled).toBe(true)
  })
})
