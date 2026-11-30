"use client"

/* eslint-disable @next/next/no-img-element -- tiny static SVG icons */
import { useCallback, useId, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { SUPPORT_EMAIL, type ContactRequest } from "@/lib/contact/forms"

// Form pieces shared by the List a project and Whitelabel demo forms.
// States per Design SPEC "States (both forms)".

export type SubmitStatus = "idle" | "sending" | "error" | "sent"

/** POSTs to /api/contact. Any non-2xx or network failure → "error". */
export function useContactSubmit() {
  const [status, setStatus] = useState<SubmitStatus>("idle")

  const submit = useCallback(async (body: ContactRequest) => {
    setStatus("sending")
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        // A hung request shows the send-error state instead of "Sending..."
        // forever.
        signal: AbortSignal.timeout(15_000),
      })
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean
      } | null
      setStatus(res.ok && data?.ok ? "sent" : "error")
    } catch {
      setStatus("error")
    }
  }, [])

  return { status, submit }
}

export const CARD = "rounded-[6px] border border-[#222] bg-[#121212] p-5"

const CONTROL =
  "w-full rounded-[6px] border bg-[#0a0a0a] px-3 py-[11px] text-sm leading-[1.4] tracking-[-0.14px] text-[#eee] outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0,0,1)] placeholder:text-[#808080] focus-visible:border-[#0086fc] disabled:opacity-100 motion-reduce:transition-none"

function controlBorder(error?: string) {
  return error ? "border-[#cc272e]" : "border-[#222]"
}

/** Label + control + "This field is required." row. */
export function Field({
  label,
  error,
  children,
  htmlFor,
  asGroup = false,
}: {
  label: string
  error?: string
  children: ReactNode
  htmlFor?: string
  /** For radio groups: the label names a group, not one input. */
  asGroup?: boolean
}) {
  const labelCls = "text-xs leading-[18px] text-[#808080]"
  return (
    <div className="flex flex-col gap-1.5">
      {asGroup ? (
        <span id={htmlFor} className={labelCls}>
          {label}
        </span>
      ) : (
        <label htmlFor={htmlFor} className={labelCls}>
          {label}
        </label>
      )}
      {children}
      {error && (
        <FieldError
          id={htmlFor ? `${htmlFor}-error` : undefined}
          message={error}
        />
      )}
    </div>
  )
}

function FieldError({ id, message }: { id?: string; message: string }) {
  // Text stays #eee: #cc272e text on #121212 is under 4.5:1 (Design SPEC).
  return (
    <p
      id={id}
      className="landing-rise flex items-center gap-2 text-xs leading-[18px] text-[#eee]"
    >
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full bg-[#cc272e]"
      />
      {message}
    </p>
  )
}

export function TextInput({
  id,
  value,
  onChange,
  placeholder,
  error,
  maxLength,
  autoComplete,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  error?: string
  maxLength: number
  autoComplete?: string
}) {
  return (
    <input
      id={id}
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      autoComplete={autoComplete ?? "off"}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className={cn(CONTROL, controlBorder(error))}
    />
  )
}

export function TextArea({
  id,
  value,
  onChange,
  placeholder,
  maxLength,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  maxLength: number
}) {
  return (
    <textarea
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      className={cn(CONTROL, controlBorder(), "h-24 resize-none")}
    />
  )
}

export function Select({
  id,
  value,
  onChange,
  placeholder,
  options,
  error,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  options: readonly { value: string; label: string; disabled?: boolean }[]
  error?: string
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          CONTROL,
          controlBorder(error),
          "cursor-pointer appearance-none pr-9",
          value === "" && "text-[#808080]"
        )}
      >
        <option value="" disabled hidden>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.disabled ? `${o.label} (Coming soon)` : o.label}
          </option>
        ))}
      </select>
      <img
        src="/list-a-project/caret-down.svg"
        width={16}
        height={16}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
      />
    </div>
  )
}

/** Two-option segmented control (radio group). Stacks on mobile. */
export function Segment<T extends string>({
  labelledBy,
  value,
  onChange,
  options,
}: {
  labelledBy: string
  value: T
  onChange: (v: T) => void
  options: readonly { value: T; label: string }[]
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="flex gap-1 rounded-[6px] border border-[#222] bg-[#0a0a0a] p-1 max-[850px]:flex-col"
    >
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex flex-1 cursor-pointer items-center justify-center rounded-[4px] px-3 py-[9px] text-sm leading-[1.4] tracking-[-0.14px] transition-colors",
              selected
                ? "bg-[#222] font-medium text-[#eee]"
                : "text-[#808080] hover:text-[#eee]"
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Hidden honeypot input. Real visitors never see or fill it. */
export function Honeypot({
  value,
  onChange,
}: {
  value: string
  onChange: (v: string) => void
}) {
  const id = useId()
  return (
    <div
      aria-hidden="true"
      className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
    >
      {/* Neutral name/label so browser autofill and password managers don't
          fill it for real visitors (that would drop their inquiry). */}
      <label htmlFor={id}>Leave this field empty</label>
      <input
        id={id}
        name="hp-field-x"
        type="text"
        tabIndex={-1}
        autoComplete="new-password"
        data-1p-ignore
        data-lpignore="true"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

function EmailLink() {
  return (
    <a
      href={`mailto:${SUPPORT_EMAIL}`}
      className="text-[#0086fc] hover:underline"
    >
      {SUPPORT_EMAIL}
    </a>
  )
}

/** "Or email support@elysia.land" under the form. */
export function OrEmail() {
  return (
    <p className="text-center text-xs leading-[18px] text-[#808080]">
      Or email <EmailLink />
    </p>
  )
}

/** Send error notice, inserted directly above the submit button. */
export function SendErrorNotice() {
  return (
    <p
      role="alert"
      className="landing-rise rounded-[6px] bg-[#cc272e]/8 px-3 py-2.5 text-sm leading-[1.4] tracking-[-0.14px] text-[#eee]"
    >
      Something went wrong. Please try again, or email <EmailLink />.
    </p>
  )
}

export function SubmitButton({
  label,
  sending,
}: {
  label: string
  sending: boolean
}) {
  return (
    <button
      type="submit"
      disabled={sending}
      className="flex w-full cursor-pointer items-center justify-center rounded-[6px] bg-[#0086fc] px-4 py-2.5 text-sm leading-[1.4] font-medium tracking-[-0.14px] text-white transition-opacity duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:opacity-90 disabled:cursor-default disabled:opacity-50 motion-reduce:transition-none"
    >
      {sending ? "Sending..." : label}
    </button>
  )
}

/** Replaces the form card after a successful send. */
export function SentCard({ showEmail = false }: { showEmail?: boolean }) {
  return (
    <div
      className={cn(
        CARD,
        "landing-rise flex flex-col gap-4 [--landing-duration:200ms] [--landing-rise:8px]"
      )}
      role="status"
    >
      <div className="landing-pop flex size-10 items-center justify-center rounded-[6px] bg-[#09bb92]/14">
        <img
          src="/list-a-project/check-circle.svg"
          width={20}
          height={20}
          alt=""
          aria-hidden="true"
        />
      </div>
      <p className="text-lg leading-none font-medium">
        Thanks. Our team will reach out soon.
      </p>
      {showEmail && <OrEmail />}
    </div>
  )
}
