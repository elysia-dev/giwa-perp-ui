"use client"

/* eslint-disable @next/next/no-img-element -- static SVG art from Figma */

// Whitelabel — demo request page for teams that want their own perp DEX.
// Design: Figma RpcMsTNSE4AvBeyjECQSFw 4395:13377 (desktop) / 4400:13896
// (mobile), spec el-design/dev/list-whitelabel-1130/SPEC.md.
// Copy: el-marketing/actions/2026-11-19_perps_list_whitelabel_copy.md,
// sections C + F (no change in H), with the Wallet sign-in line updated
// 2026-11-27 (login is EIP-191 personal_sign, not EIP-712).

import { useState, type FormEvent } from "react"
import { cn } from "@/lib/utils"
import { SHOW_MM_OFFER } from "@/lib/landing/flags"
import {
  DEMO_LABELS,
  demoSchema,
  fieldErrors,
  type DemoValues,
  type FieldErrors,
} from "@/lib/contact/forms"
import {
  Art,
  Backdrop,
  Container,
  LandingMain,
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
  SendErrorNotice,
  SentCard,
  SubmitButton,
  TextArea,
  TextInput,
  useContactSubmit,
} from "@/components/landing/contact-form"

const ART = "/whitelabel"
const FORM_ID = "demo-form"

const FEATURES = [
  {
    art: "f-book",
    title: "Order book engine",
    body: "CLOB matching, with margin and liquidation built in",
  },
  {
    art: "f-margin",
    title: "Your token as margin",
    body: "Quanto markets let a market run on the token your community already holds",
  },
  {
    art: "f-pulse",
    title: "Mark & oracle pricing",
    body: "The same price engine as Elysia Perps",
  },
  {
    art: "f-vault",
    title: "On-chain custody",
    body: "Funds held in a custody smart contract",
  },
  {
    art: "f-sign",
    title: "Wallet sign-in",
    body: "Sign a message with your wallet, no sign-up or password",
  },
  {
    art: "f-liquidity",
    title: "Liquidity support",
    body: "An MM bot option for your order book",
    mm: true,
  },
].filter((f) => SHOW_MM_OFFER || !f.mm)

export default function WhitelabelPage() {
  return (
    <LandingMain>
      <Hero />
      <Container className="flex flex-col gap-[120px] pt-[120px] pb-[120px] max-[850px]:gap-20 max-[850px]:pt-[72px] max-[850px]:pb-20">
        <WhatYouGet />
        <MakeItYours />
        <LiveReference />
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
          Launch your own perp DEX.
        </h1>
        <p className="mt-5 text-base leading-none text-[#808080]">
          The same engine that runs Elysia Perps, under your brand.
        </p>
        <div className="mt-8">
          <PrimaryLink href={`#${FORM_ID}`}>Request a demo</PrimaryLink>
        </div>
        <AnimatedArt
          className="mt-6 w-full"
          src={`${ART}/hero.svg`}
          width={1120}
          height={560}
          mobile={{ src: `${ART}/m/hero.svg`, width: 358, height: 220 }}
          parts={PARTS.hero}
          mobileParts={PARTS["m/hero"]}
          trigger="hero"
          loop="loop"
        />
      </Container>
    </section>
  )
}

/** Feature art with moving parts (Design SPEC-B); the rest stays static. */
function featureParts(art: string) {
  return art in PARTS ? PARTS[art as keyof typeof PARTS] : undefined
}

function WhatYouGet() {
  const ref = useReveal<HTMLElement>()
  return (
    <section ref={ref} className="flex flex-col gap-7">
      <SectionTitle>What you get</SectionTitle>
      {/* 3 columns; with the MM card hidden, row 2 keeps 2 cards left-aligned
          and the 3rd slot empty (Design SPEC "HOLD items"). */}
      <ul className="grid grid-cols-3 gap-x-4 gap-y-10 max-[850px]:grid-cols-1 max-[850px]:gap-y-8">
        {FEATURES.map((f) => {
          const parts = featureParts(f.art)
          return (
            <li key={f.art} {...REVEAL} className="flex flex-col gap-5">
              <div className="flex h-[200px] items-center justify-center overflow-hidden rounded-[6px] border border-[#222] bg-[#121212]">
                {parts ? (
                  // Desktop only: mobile keeps the full m/ art with no parts.
                  <AnimatedArt
                    src={`${ART}/${f.art}.base.svg`}
                    width={363}
                    height={200}
                    mobile={{
                      src: `${ART}/m/${f.art}.svg`,
                      width: 358,
                      height: 200,
                    }}
                    parts={parts}
                    trigger="reveal"
                    loop="loop"
                  />
                ) : (
                  <Art
                    src={`${ART}/${f.art}.svg`}
                    width={363}
                    height={200}
                    mobile={{
                      src: `${ART}/m/${f.art}.svg`,
                      width: 358,
                      height: 200,
                    }}
                  />
                )}
              </div>
              <div className="flex flex-col gap-2">
                <h3 className="text-lg leading-none font-medium tracking-[-0.18px]">
                  {f.title}
                </h3>
                <p className="text-sm leading-[1.4] tracking-[-0.14px] text-[#808080]">
                  {f.body}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
      <p
        {...REVEAL}
        className="rounded-[6px] bg-[#0086fc]/8 px-3 py-2.5 text-sm leading-[1.4] tracking-[-0.14px]"
      >
        Available through a guided setup with our team. Request a demo to start.
      </p>
    </section>
  )
}

/**
 * A still example of one market's settings window (Design SPEC
 * "whitelabel-make-it-yours", option 1). The values mirror the live
 * BTC-PERP-EL market (Marketing 11-27). `height` keeps each row at its
 * old height on desktop, so the engine-params leader lines still land.
 */
const CONFIG_ROWS = [
  {
    label: "Collateral token",
    coin: "token",
    value: "[TOKEN]",
    height: "min-[1101px]:h-[53px]",
  },
  {
    label: "Traded asset",
    coin: "btc",
    value: "BTC",
    height: "min-[1101px]:h-[53px]",
  },
  {
    label: "Fees",
    value: "Taker 0.05% · Maker 0.02%",
    height: "min-[1101px]:h-[57px]",
  },
  { label: "Leverage", value: "Up to 5x", height: "min-[1101px]:h-[57px]" },
  { label: "Tick size", value: "0.1", height: "min-[1101px]:h-[67px]" },
  { label: "Margin", value: "Isolated", height: "min-[1101px]:h-[64px]" },
] as const satisfies readonly {
  label: string
  coin?: string
  value: string
  height: string
}[]

function MakeItYours() {
  const ref = useReveal<HTMLElement>()
  return (
    <section ref={ref} className="flex flex-col gap-8">
      <div
        {...REVEAL}
        className="mx-auto flex max-w-[740px] flex-col gap-4 text-center"
      >
        <SectionTitle reveal={false}>Make it yours</SectionTitle>
        <p className="text-base leading-[1.4] text-[#808080]">
          Set each market your way: collateral token, traded asset, fees,
          leverage, tick size and margin.
        </p>
      </div>
      {/* Top-aligned: the art starts 40px down (the window header) so its
          leader lines meet the rows. */}
      <div className="flex items-start">
        <div
          {...REVEAL}
          className="w-[380px] shrink-0 pt-10 max-[1100px]:hidden"
        >
          <Art src={`${ART}/engine-params.svg`} width={380} height={361} />
        </div>
        <div
          {...REVEAL}
          className="min-w-0 flex-1 overflow-hidden rounded-[6px] border border-[#222] bg-[#121212]"
        >
          <div className="flex h-10 items-center justify-between gap-3 border-b border-[#1a1a1a] px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="flex shrink-0 gap-1.5 max-[850px]:hidden"
              >
                <span className="size-2 rounded-full bg-[#222]" />
                <span className="size-2 rounded-full bg-[#222]" />
                <span className="size-2 rounded-full bg-[#222]" />
              </span>
              <p className="truncate font-mono text-xs leading-[18px] text-[#808080]">
                BTC-PERP-[TOKEN]
                <span className="max-[850px]:hidden"> · Market settings</span>
              </p>
            </div>
            <span className="shrink-0 rounded-[4px] bg-[#222] px-1.5 py-0.5 text-xs leading-[18px] text-[#808080]">
              Example
            </span>
          </div>
          <dl className="px-5 py-1">
            {CONFIG_ROWS.map((row) => (
              <div
                key={row.label}
                className={`flex items-center justify-between gap-4 border-b border-[#1a1a1a] py-4 last:border-b-0 ${row.height}`}
              >
                <dt className="text-sm leading-[1.4] tracking-[-0.14px]">
                  {row.label}
                </dt>
                <dd className="flex min-w-0 items-center gap-2 font-mono text-sm leading-[1.4] whitespace-nowrap text-[#eee]">
                  {"coin" in row && (
                    <img
                      src={`/list-a-project/coins/${row.coin}.svg`}
                      width={20}
                      height={20}
                      alt=""
                    />
                  )}
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

function LiveReference() {
  const ref = useReveal<HTMLElement>()
  return (
    <section ref={ref} className="flex flex-col gap-7">
      <SectionTitle>Live reference</SectionTitle>
      <ul className="grid grid-cols-2 gap-4 max-[850px]:grid-cols-1 max-[850px]:gap-8">
        <li {...REVEAL} className="flex flex-col gap-4">
          <div className="flex h-[200px] items-center justify-center overflow-hidden rounded-[6px] border border-[#222] bg-[#121212]">
            {/* Only a desktop export exists; on mobile it's centre-cropped. */}
            <img
              src={`${ART}/live.svg`}
              width={552}
              height={200}
              alt=""
              aria-hidden="true"
              className="max-w-none"
            />
          </div>
          <span className="self-start rounded-[4px] bg-[#222] px-2 py-1 text-xs leading-[18px] text-[#09bb92]">
            Live in beta
          </span>
          <p className="text-base leading-[1.4]">
            Elysia Perps is live in beta at app.elysia.finance.
          </p>
        </li>
        <li {...REVEAL} className="flex flex-col gap-4">
          <div className="flex h-[200px] items-center justify-center overflow-hidden rounded-[6px] border border-[#222] bg-[#121212]">
            <Art
              src={`${ART}/coming.svg`}
              width={552}
              height={200}
              mobile={{ src: `${ART}/m/coming.svg`, width: 358, height: 200 }}
            />
          </div>
          <span className="self-start rounded-[4px] bg-[#222] px-2 py-1 text-xs leading-[18px] text-[#808080]">
            Coming soon
          </span>
          <p className="text-base leading-[1.4]">Coming soon to GIWA.</p>
        </li>
      </ul>
    </section>
  )
}

const EMPTY: DemoValues = { name: "", company: "", contact: "", launch: "" }

function DemoForm() {
  const [values, setValues] = useState<DemoValues>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<DemoValues>>({})
  const [honeypot, setHoneypot] = useState("")
  const { status, submit } = useContactSubmit()
  const sending = status === "sending"

  const set = (key: keyof DemoValues, v: string) => {
    setValues((prev) => ({ ...prev, [key]: v }))
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (sending) return
    const parsed = demoSchema.safeParse(values)
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    setErrors({})
    void submit({ form: "demo", values: parsed.data, website: honeypot })
  }

  if (status === "sent") return <SentCard showEmail />

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-busy={sending}
      aria-label="Request a demo"
      className={cn(CARD, "relative flex flex-col gap-5")}
    >
      <Field label={DEMO_LABELS.name} htmlFor="wl-name" error={errors.name}>
        <TextInput
          id="wl-name"
          value={values.name}
          onChange={(v) => set("name", v)}
          error={errors.name}
          maxLength={120}
          autoComplete="name"
        />
      </Field>
      <Field
        label={DEMO_LABELS.company}
        htmlFor="wl-company"
        error={errors.company}
      >
        <TextInput
          id="wl-company"
          value={values.company}
          onChange={(v) => set("company", v)}
          error={errors.company}
          maxLength={200}
          autoComplete="organization"
        />
      </Field>
      <Field
        label={DEMO_LABELS.contact}
        htmlFor="wl-contact"
        error={errors.contact}
      >
        <TextInput
          id="wl-contact"
          value={values.contact}
          onChange={(v) => set("contact", v)}
          placeholder="@telegram or name@email.com"
          error={errors.contact}
          maxLength={200}
        />
      </Field>
      <Field label={DEMO_LABELS.launch} htmlFor="wl-launch">
        <TextArea
          id="wl-launch"
          value={values.launch}
          onChange={(v) => set("launch", v)}
          maxLength={2000}
        />
      </Field>
      <Honeypot value={honeypot} onChange={setHoneypot} />
      {status === "error" && <SendErrorNotice />}
      <SubmitButton label="Request a demo" sending={sending} />
      <OrEmail />
    </form>
  )
}

function Closing() {
  const ref = useReveal<HTMLElement>()
  return (
    <section
      ref={ref}
      id={FORM_ID}
      className="relative scroll-mt-6 overflow-hidden pt-[140px] pb-[140px] max-[850px]:pt-[88px] max-[850px]:pb-[88px]"
    >
      <Backdrop src="/whitelabel/grid-closing.svg" height={804} />
      <Container className="relative flex items-start gap-4 max-[850px]:flex-col max-[850px]:gap-8">
        <div {...REVEAL} className="flex min-w-0 flex-1 flex-col gap-4 pt-2">
          <p className="text-[40px] leading-none font-medium tracking-[-0.4px] max-[850px]:text-2xl max-[850px]:tracking-[-0.24px]">
            Your token. Your markets.{" "}
            <span className="text-[#808080]">Your brand.</span>
          </p>
          <Art
            src={`${ART}/closing.svg`}
            width={552}
            height={320}
            mobile={{ src: `${ART}/m/closing.svg`, width: 358, height: 240 }}
            className="[&_img]:mx-0"
          />
        </div>
        <div
          {...REVEAL}
          className="w-[552px] min-w-0 shrink max-[850px]:w-full"
        >
          <DemoForm />
        </div>
      </Container>
    </section>
  )
}
