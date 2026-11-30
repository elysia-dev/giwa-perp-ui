// Small presentational atoms shared across the Points page sections.

export function ProgressBar({
  percent,
  color,
}: {
  percent: number
  color: string
}) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  )
}

export function Pill({
  className,
  children,
}: {
  className: string
  children: string
}) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      {children}
    </span>
  )
}
