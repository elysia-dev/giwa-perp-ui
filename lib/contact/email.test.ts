import { describe, it, expect } from "vitest"
import { buildContactEmail } from "./email"
import type { ContactRequest } from "./forms"

// 2026-11-27 06:04 UTC == 15:04 KST (UTC+9), fixed for deterministic output.
const NOW = new Date("2026-11-27T06:04:00Z")

const listingReq: ContactRequest = {
  form: "listing",
  values: {
    projectName: "Acme",
    tokenAddress: "0xabc",
    chain: "ethereum",
    pairType: "collateral",
    contact: "me@acme.xyz",
    about: "",
  },
}

describe("buildContactEmail", () => {
  it("addresses support with a tagged subject", () => {
    const m = buildContactEmail(listingReq, "https://x.test", NOW)
    expect(m.to).toBe("support@elysia.land")
    expect(m.subject).toBe("[List a project] Acme")
  })

  it("renders labeled fields and maps option values to labels", () => {
    const m = buildContactEmail(listingReq, "https://x.test", NOW)
    expect(m.text).toContain("Form: List a project")
    expect(m.text).toContain("Project name: Acme")
    expect(m.text).toContain("Chain: Ethereum")
    expect(m.text).toContain("Pair type: Your token as collateral")
  })

  it("renders empty optional fields as '-'", () => {
    const m = buildContactEmail(listingReq, "https://x.test", NOW)
    expect(m.text).toContain("Tell us about your project (optional): -")
  })

  it("includes the KST submit time and page url", () => {
    const m = buildContactEmail(listingReq, "https://x.test", NOW)
    expect(m.text).toContain("Submitted: 2026-11-27 15:04 KST")
    expect(m.text).toContain("Page: https://x.test/list-a-project")
  })

  it("strips line breaks from the subject (header-injection defense)", () => {
    const req: ContactRequest = {
      form: "listing",
      values: { ...listingReq.values, projectName: "Evil\nBcc: victim@x.com" },
    }
    const m = buildContactEmail(req, "https://x.test", NOW)
    expect(m.subject).not.toContain("\n")
    expect(m.subject).toBe("[List a project] Evil Bcc: victim@x.com")
  })

  it("collapses line breaks in single-line fields so no fake label line is injected", () => {
    const req: ContactRequest = {
      form: "listing",
      values: { ...listingReq.values, contact: "a@x.com\r\nInjected: y" },
    }
    const m = buildContactEmail(req, "https://x.test", NOW)
    const contactLine = m.text
      .split("\n")
      .find((l) => l.startsWith("Contact:"))
    expect(contactLine).toBe("Contact: a@x.com Injected: y")
  })

  it("builds the whitelabel-demo email", () => {
    const demo: ContactRequest = {
      form: "demo",
      values: {
        name: "Jane",
        company: "Acme Inc",
        contact: "jane@x.com",
        launch: "",
      },
    }
    const m = buildContactEmail(demo, "https://x.test", NOW)
    expect(m.subject).toBe("[Whitelabel demo] Acme Inc")
    expect(m.text).toContain("Name: Jane")
    expect(m.text).toContain("Page: https://x.test/whitelabel")
  })
})
