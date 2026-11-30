"use client"

// List a project — inquiry page for projects that want a market on Elysia Perps.
// Design: Figma RpcMsTNSE4AvBeyjECQSFw 4395:12977 (desktop) / 4400:13127
// (mobile), spec el-design/dev/list-whitelabel-1130/SPEC.md.
// Copy: el-marketing/actions/2026-11-19_perps_list_whitelabel_copy.md, section H.

import { useState, type FormEvent } from "react"
import { cn } from "@/lib/utils"
import { SHOW_MM_OFFER } from "@/lib/landing/flags"
import {
  CHAIN_OPTIONS,
  LISTING_LABELS,
  PAIR_TYPE_OPTIONS,
  fieldErrors,
  listingSchema,
  type FieldErrors,
  type ListingValues,
  type PairType,
} from "@/lib/contact/forms"
import {
  Art,
  Backdrop,
  Container,
  LandingMain,
  PairIcon,
  PrimaryLink,
  SectionTitle,
} from "@/components/landing/primitives"
import { REVEAL, useReveal } from "@/components/landing/reveal"
import { AnimatedArt } from "@/components/landing/animated-art"
import { PARTS } from "./art-parts"
import {
  CARD,
  Field,
  Honeypot,
  OrEmail,
  Segment,
  Select,
  SendErrorNotice,
  SentCard,
  SubmitButton,
  TextArea,
  TextInput,
  useContactSubmit,
} from "@/components/landing/contact-form"

const ART = "/list-a-project"
const FORM_ID = "listing-form"

const COLLATERAL_PAIRS = [
  { pair: "btc", label: "BTC-PERP-[TOKEN]" },
  { pair: "eth", label: "ETH-PERP-[TOKEN]" },
  { pair: "us500", label: "US500-PERP-[TOKEN]" },
  { pair: "gold", label: "GOLD-PERP-[TOKEN]" },
] as const

const STEPS = [
  { art: "step-1", label: "Send us your project details" },
  { art: "step-2", label: "Pick a pair" },
  {
    art: "step-3",
    label:
      "Set your market: leverage, fees and tick size, within protocol limits",
  },
  { art: "step-4", label: "Technical setup, then launch" },
] as const

export default function ListAProjectPage() {
  return (
    <LandingMain>
      <Hero />
      <Container className="flex flex-col gap-[120px] pt-[120px] pb-[120px] max-[850px]:gap-20 max-[850px]:pt-[72px] max-[850px]:pb-20">
        <ChooseYourPair />
        <HowItWorks />
        <Pricing />
        <ListingForm />
      </Container>
      <Closing />
    </LandingMain>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden pt-[112px] pb-10 max-[850px]:pt-14">
      <Backdrop src="/list-a-project/grid-hero.svg" height={964} orbit />
      <Container className="relative flex flex-col items-center text-center">
        <h1 className="text-[40px] leading-none font-medium tracking-[-0.4px] max-[850px]:text-2xl max-[850px]:tracking-[-0.24px]">
          List your token on Elysia Perps.
        </h1>
        <p className="mt-5 text-base leading-none text-[#808080] max-[850px]:leading-[1.4]">
          Pick a pair and set your market. Our team helps with the technical
          setup.
        </p>
        <div className="mt-8">
          <PrimaryLink href={`#${FORM_ID}`}>List a project</PrimaryLink>
        </div>
        <AnimatedArt
          className="mt-[104px] w-full"
          src={`${ART}/hero.base.svg`}
          width={1120}
          height={560}
          mobile={{ src: `${ART}/m/hero.base.svg`, width: 358, height: 220 }}
          parts={PARTS.hero}
          mobileParts={PARTS["m/hero"]}
          trigger="hero"
          waitForBase
          loop="loop-disc"
        />
      </Container>
    </section>
  )
}

function ChooseYourPair() {
  const ref = useReveal<HTMLElement>()
  return (
    <section ref={ref} className="flex flex-col gap-5">
      <SectionTitle>Choose your pair</SectionTitle>
      <div
        {...REVEAL}
        className="flex overflow-hidden rounded-[6px] border border-[#222] max-[1100px]:flex-col"
      >
        <div className="flex w-[480px] shrink-0 flex-col border-r border-[#222] max-[1100px]:w-full max-[1100px]:border-r-0">
          <div className="relative flex flex-col gap-3 border-b border-[#222] bg-[#121212] p-7">
            <span
              aria-hidden="true"
              className="absolute top-0 left-0 h-full w-0.5 bg-[#0086fc]"
            />
            <h3 className="text-lg leading-none font-medium tracking-[-0.18px]">
              Your token as collateral
            </h3>
            <ul className="flex flex-wrap gap-x-4 gap-y-2">
              {COLLATERAL_PAIRS.map((p) => (
                <li
                  key={p.pair}
                  className="flex min-w-[160px] items-center gap-2.5"
                >
                  <PairIcon pair={p.pair} />
                  <span className="font-mono text-xs leading-[18px]">
                    {p.label}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-sm leading-[1.4] tracking-[-0.14px] text-[#808080]">
              Once your market launches, your holders can trade BTC, ETH, US500
              and Gold without selling your token.
            </p>
          </div>
          <div className="flex flex-col gap-3 p-7">
            <h3 className="text-lg leading-none font-medium tracking-[-0.18px] text-[#808080]">
              Your token as the market
            </h3>
            <div className="flex items-center gap-2.5 opacity-50">
              <PairIcon pair="token-el" />
              <span className="font-mono text-xs leading-[18px]">
                [TOKEN]-PERP-EL
              </span>
            </div>
            <p className="text-sm leading-[1.4] tracking-[-0.14px] text-[#808080]">
              Once your market launches, traders can go long or short on your
              token.
            </p>
          </div>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-center max-[1100px]:border-t max-[1100px]:border-[#222]">
          <Art
            className="w-full"
            src={`${ART}/pair-collateral.svg`}
            width={638}
            height={280}
            mobile={{
              src: `${ART}/m/pair-collateral.svg`,
              width: 356,
              height: 220,
            }}
          />
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  const ref = useReveal<HTMLElement>(100)
  return (
    <section ref={ref} className="flex flex-col gap-6">
      <SectionTitle>How it works</SectionTitle>
      <ol className="grid grid-cols-4 gap-4 max-[850px]:grid-cols-1 max-[850px]:gap-8">
        {STEPS.map((s, i) => (
          <li key={s.art} {...REVEAL} className="flex flex-col gap-4">
            <div className="flex h-[180px] items-center justify-center overflow-hidden rounded-[6px] border border-[#222] bg-[#121212]">
              <AnimatedArt
                src={`${ART}/${s.art}.base.svg`}
                width={268}
                height={180}
                mobile={{
                  src: `${ART}/m/${s.art}.base.svg`,
                  width: 358,
                  height: 180,
                }}
                parts={PARTS[s.art]}
                mobileParts={PARTS[`m/${s.art}`]}
                trigger="reveal"
                loop="loop"
              />
            </div>
            <p className="flex gap-2 text-sm leading-[1.4] tracking-[-0.14px]">
              <span className="font-mono text-xs leading-5 text-[#0086fc]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{s.label}</span>
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Pricing() {
  const ref = useReveal<HTMLElement>()
  return (
    <section ref={ref} className="flex flex-col gap-5">
      <SectionTitle>Pricing</SectionTitle>
      <div
        {...REVEAL}
        className="flex overflow-hidden rounded-[6px] border border-[#222] max-[1100px]:flex-col"
      >
        <div className="flex w-[552px] shrink-0 items-center justify-between border-r border-[#222] bg-[#121212] p-8 max-[1100px]:w-full max-[1100px]:flex-col max-[1100px]:items-start max-[1100px]:border-r-0 max-[1100px]:border-b">
          <div className="flex flex-col gap-2.5">
            <p className="text-xs leading-[18px] text-[#808080]">Listing fee</p>
            <p className="font-mono text-[40px] leading-none">$2,000</p>
            <p className="text-sm leading-[1.4] tracking-[-0.14px] text-[#808080]">
              per pair
            </p>
          </div>
          <Art
            src={`${ART}/pricing.svg`}
            width={200}
            height={150}
            className="max-[1100px]:mx-0"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          {SHOW_MM_OFFER && (
            <div className="flex flex-col gap-2.5 border-b border-[#1a1a1a] px-8 py-7">
              <div className="flex items-center gap-2">
                <span className="rounded-[4px] bg-[#222] px-1.5 py-0.5 text-xs leading-[18px] text-[#808080]">
                  Optional
                </span>
                <span className="text-sm leading-[1.4] font-medium tracking-[-0.14px]">
                  Liquidity support (MM bot)
                </span>
              </div>
              <p className="flex items-baseline gap-2">
                <span className="font-mono text-lg leading-none">$500</span>
                <span className="text-sm leading-[1.4] tracking-[-0.14px] text-[#808080]">
                  /month, first 3 months free
                </span>
              </p>
            </div>
          )}
          <div className="flex flex-col gap-2.5 px-8 py-7">
            <p className="text-sm leading-[1.4] font-medium tracking-[-0.14px]">
              Fee share
            </p>
            <p className="flex items-baseline gap-2">
              <span className="font-mono text-lg leading-none">50%</span>
              <span className="text-sm leading-[1.4] tracking-[-0.14px] text-[#808080]">
                of your market&apos;s trading fees go to your project
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

const EMPTY: ListingValues = {
  projectName: "",
  tokenAddress: "",
  // "" until picked; the schema rejects it with "This field is required."
  chain: "" as ListingValues["chain"],
  pairType: "collateral",
  contact: "",
  about: "",
}

function ListingForm() {
  const ref = useReveal<HTMLElement>()
  const [values, setValues] = useState<ListingValues>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<ListingValues>>({})
  const [honeypot, setHoneypot] = useState("")
  const { status, submit } = useContactSubmit()
  const sending = status === "sending"

  const set = <K extends keyof ListingValues>(key: K, v: ListingValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: v }))
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (sending) return
    const parsed = listingSchema.safeParse(values)
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    setErrors({})
    void submit({ form: "listing", values: parsed.data, website: honeypot })
  }

  return (
    // Desktop: the title and the 740px form card sit centred. Mobile keeps
    // them full width and left-aligned.
    <section
      ref={ref}
      id={FORM_ID}
      className="flex scroll-mt-6 flex-col gap-5 min-[851px]:items-center"
    >
      <SectionTitle>Tell us about your listing</SectionTitle>
      <div {...REVEAL} className="flex">
        <div className="w-[740px] min-w-0 shrink max-[850px]:w-full">
          {status === "sent" ? (
            <SentCard />
          ) : (
            <form
              noValidate
              onSubmit={onSubmit}
              aria-busy={sending}
              className={cn(CARD, "relative flex flex-col gap-5")}
            >
              <Field
                label={LISTING_LABELS.projectName}
                htmlFor="lp-name"
                error={errors.projectName}
              >
                <TextInput
                  id="lp-name"
                  value={values.projectName}
                  onChange={(v) => set("projectName", v)}
                  placeholder="e.g. Your Project"
                  error={errors.projectName}
                  maxLength={120}
                  autoComplete="organization"
                />
              </Field>
              <Field
                label={LISTING_LABELS.tokenAddress}
                htmlFor="lp-token"
                error={errors.tokenAddress}
              >
                <TextInput
                  id="lp-token"
                  value={values.tokenAddress}
                  onChange={(v) => set("tokenAddress", v)}
                  placeholder="Token contract address"
                  error={errors.tokenAddress}
                  maxLength={200}
                />
              </Field>
              <Field
                label={LISTING_LABELS.chain}
                htmlFor="lp-chain"
                error={errors.chain}
              >
                <Select
                  id="lp-chain"
                  value={values.chain}
                  onChange={(v) => set("chain", v as ListingValues["chain"])}
                  placeholder="Select a chain"
                  options={CHAIN_OPTIONS}
                  error={errors.chain}
                />
              </Field>
              <Field label={LISTING_LABELS.pairType} htmlFor="lp-pair" asGroup>
                <Segment<PairType>
                  labelledBy="lp-pair"
                  value={values.pairType}
                  onChange={(v) => set("pairType", v)}
                  options={PAIR_TYPE_OPTIONS}
                />
              </Field>
              <Field
                label={LISTING_LABELS.contact}
                htmlFor="lp-contact"
                error={errors.contact}
              >
                <TextInput
                  id="lp-contact"
                  value={values.contact}
                  onChange={(v) => set("contact", v)}
                  placeholder="@telegram or name@email.com"
                  error={errors.contact}
                  maxLength={200}
                />
              </Field>
              <Field label={LISTING_LABELS.about} htmlFor="lp-about">
                <TextArea
                  id="lp-about"
                  value={values.about}
                  onChange={(v) => set("about", v)}
                  placeholder="Token, community size, timeline"
                  maxLength={2000}
                />
              </Field>
              <Honeypot value={honeypot} onChange={setHoneypot} />
              {status === "error" && <SendErrorNotice />}
              <SubmitButton label="Submit" sending={sending} />
              <OrEmail />
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

function Closing() {
  const ref = useReveal<HTMLElement>()
  return (
    <section
      ref={ref}
      className="relative overflow-hidden pt-[140px] pb-[140px] max-[850px]:pt-[88px] max-[850px]:pb-[88px]"
    >
      <Backdrop src="/list-a-project/grid-closing.svg" height={432} />
      <Container className="relative flex flex-col items-center text-center">
        <p
          {...REVEAL}
          className="text-[40px] leading-none font-medium tracking-[-0.4px] max-[850px]:text-2xl max-[850px]:tracking-[-0.24px]"
        >
          Pick a pair. Plan your market.{" "}
          <span className="text-[#808080]">Bring your community.</span>
        </p>
        <div {...REVEAL} className="mt-8 max-[850px]:mt-8">
          <PrimaryLink href={`#${FORM_ID}`}>List a project</PrimaryLink>
        </div>
        <Art
          className="mt-8 w-full"
          reveal
          src={`${ART}/closing.svg`}
          width={1120}
          height={200}
          mobile={{ src: `${ART}/m/closing.svg`, width: 358, height: 110 }}
        />
      </Container>
    </section>
  )
}
