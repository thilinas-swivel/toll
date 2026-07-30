import { cn } from '@/lib/util'
import { toneBar, type Tone } from './ui'

/**
 * Hand-built SVG figures. No chart library: the shapes needed here are few, and
 * drawing them directly keeps the palette, the tabular numerals and the light
 * and dark grounds consistent with the rest of the interface.
 */

/** Compliance proportion. The endpoint is emphasised, the track stays faint. */
export function Donut({
  value,
  label,
  sublabel,
  tone = 'ok',
  size = 132,
}: {
  value: number
  label?: string
  sublabel?: string
  tone?: Tone
  size?: number
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const stroke = 10
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const dash = (clamped / 100) * circumference

  const strokeColour =
    tone === 'ok'
      ? 'var(--t-ok)'
      : tone === 'warn'
        ? 'var(--t-warn)'
        : tone === 'risk'
          ? 'var(--t-risk)'
          : 'var(--t-brand)'

  return (
    <figure className="flex items-center gap-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${clamped} per cent`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--t-surface-3)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColour}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-fg text-xl font-semibold"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {clamped}%
        </text>
      </svg>
      {label || sublabel ? (
        <figcaption className="min-w-0">
          {label ? <p className="text-sm font-medium text-fg">{label}</p> : null}
          {sublabel ? <p className="mt-0.5 text-xs text-fg-muted">{sublabel}</p> : null}
        </figcaption>
      ) : null}
    </figure>
  )
}

/** A stacked proportion bar — used for the red / amber / green estate split. */
export function StackedBar({
  segments,
  height = 10,
}: {
  segments: { key: string; value: number; tone: Tone; label: string }[]
  height?: number
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1

  return (
    <div>
      <div
        className="flex w-full overflow-hidden rounded-full bg-surface-3"
        style={{ height }}
        role="img"
        aria-label={segments.map((segment) => `${segment.label}: ${segment.value}`).join(', ')}
      >
        {segments.map((segment) =>
          segment.value > 0 ? (
            <div
              key={segment.key}
              className={toneBar(segment.tone)}
              style={{ width: `${(segment.value / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center gap-1.5 text-xs text-fg-muted">
            <span className={cn('h-2 w-2 rounded-full', toneBar(segment.tone))} />
            {segment.label}
            <span className="font-mono tabular-nums text-fg">{segment.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Ranked horizontal bars. Values are right-aligned and tabular so they scan. */
export function BarList({
  rows,
  tone = 'brand',
  valueSuffix,
  emptyLabel = 'Nothing to show',
}: {
  rows: { key: string; label: string; value: number; note?: string }[]
  tone?: Tone
  valueSuffix?: string
  emptyLabel?: string
}) {
  if (rows.length === 0) {
    return <p className="py-4 text-sm text-fg-subtle">{emptyLabel}</p>
  }
  const max = Math.max(...rows.map((row) => row.value)) || 1

  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate text-sm text-fg">{row.label}</p>
            <p className="shrink-0 font-mono text-sm tabular-nums text-fg">
              {row.value}
              {valueSuffix ? <span className="text-fg-subtle">{valueSuffix}</span> : null}
            </p>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
            <div
              className={cn('h-full rounded-full', toneBar(tone))}
              style={{ width: `${(row.value / max) * 100}%` }}
            />
          </div>
          {row.note ? <p className="mt-0.5 text-xs text-fg-subtle">{row.note}</p> : null}
        </li>
      ))}
    </ul>
  )
}

/**
 * Posture over time (R38): controls in place per version. Small, dense, and it
 * emphasises the latest point because that is the one the reader acts on.
 */
export function PostureLine({
  points,
  height = 56,
}: {
  points: { label: string; value: number }[]
  height?: number
}) {
  if (points.length === 0) return null

  /*
   * One version is not a trend. Drawing it produced a flat line pinned to the
   * bottom of the box with a single dot, which read as a broken chart rather than
   * as "there is nothing to compare yet".
   */
  if (points.length === 1) {
    const only = points[0]
    return (
      <p className="text-sm text-fg-muted">
        <span className="font-mono tabular-nums text-fg">{only?.value ?? 0}</span> controls in place
        at v{only?.label ?? '0.1'}. A second version is needed before movement can be shown.
      </p>
    )
  }

  const width = 220
  const max = Math.max(...points.map((point) => point.value)) || 1
  const min = Math.min(...points.map((point) => point.value))
  const span = Math.max(1, max - min)
  const step = points.length > 1 ? width / (points.length - 1) : 0

  const coords = points.map((point, index) => ({
    x: index * step,
    y: height - ((point.value - min) / span) * (height - 8) - 4,
  }))

  const path = coords
    .map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x.toFixed(1)} ${coord.y.toFixed(1)}`)
    .join(' ')
  const area = `${path} L ${width} ${height} L 0 ${height} Z`
  const last = coords[coords.length - 1]

  return (
    <svg
      width="100%"
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Controls in place across versions"
    >
      <path d={area} fill="var(--t-brand-soft)" />
      <path d={path} fill="none" stroke="var(--t-brand)" strokeWidth={1.5} />
      {last ? <circle cx={last.x} cy={last.y} r={3} fill="var(--t-brand)" /> : null}
    </svg>
  )
}
