import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type {
  ClauseOrigin,
  PlanStatus,
  Rag,
  Response,
  RiskRating,
  Rule,
  Stage,
} from '@/types/domain'
import { stageMeta } from '@/lib/lifecycle'
import { cn } from '@/lib/util'
import { Badge, Cite, type Tone } from './ui'

const RAG_TONE: Record<Rag, Tone> = { red: 'risk', amber: 'warn', green: 'ok' }

export function ragTone(rag: Rag): Tone {
  return RAG_TONE[rag]
}

/** The colour a site shows in reporting, per PRD §9.1. */
export function StageBadge({ stage, withDot = true }: { stage: Stage; withDot?: boolean }) {
  const meta = stageMeta(stage)
  return (
    <Badge tone={RAG_TONE[meta.rag]}>
      {withDot ? <RagDot rag={meta.rag} /> : null}
      {meta.label}
    </Badge>
  )
}

export function RagDot({ rag }: { rag: Rag }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block h-1.5 w-1.5 shrink-0 rounded-full',
        rag === 'red' && 'bg-risk',
        rag === 'amber' && 'bg-warn',
        rag === 'green' && 'bg-ok',
      )}
    />
  )
}

const RESPONSE_TONE: Record<'Yes' | 'No' | 'NA' | 'unanswered', Tone> = {
  Yes: 'ok',
  No: 'risk',
  NA: 'neutral',
  unanswered: 'warn',
}

export function ResponsePill({ response }: { response: Response | null }) {
  const key = response ?? 'unanswered'
  const label = response === 'NA' ? 'N/A' : (response ?? 'Unanswered')
  return (
    <Badge tone={RESPONSE_TONE[key]} className="min-w-11 justify-center">
      {label}
    </Badge>
  )
}

const BAND_TONE: Record<RiskRating['band'], Tone> = {
  Low: 'ok',
  Moderate: 'warn',
  High: 'risk',
  Extreme: 'risk',
}

/**
 * The top band gets a solid fill rather than the soft one.
 *
 * High and Extreme previously shared a tone, so the most severe rating in the
 * estate was distinguishable only by reading the word — which is the thing a
 * reporting colour is supposed to save the reader from doing.
 */
export function RiskBadge({ rating, showScore = true }: { rating: RiskRating; showScore?: boolean }) {
  if (rating.band === 'Extreme') {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-risk bg-risk px-1.5 py-0.5 font-mono text-2xs font-semibold tabular-nums whitespace-nowrap text-white">
        Extreme
        {showScore ? ` · ${rating.score}` : null}
      </span>
    )
  }
  return (
    <Badge tone={BAND_TONE[rating.band]} mono>
      {rating.band}
      {showScore ? ` · ${rating.score}` : null}
    </Badge>
  )
}

const PLAN_STATUS: Record<PlanStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft produced', tone: 'warn' },
  'in-refinement': { label: 'Being completed', tone: 'warn' },
  'pending-approval': { label: 'Awaiting approval', tone: 'info' },
  approved: { label: 'Approved', tone: 'ok' },
  published: { label: 'Published', tone: 'ok' },
}

/** Plan status in the same human register as the nine lifecycle stages. */
export function PlanStatusBadge({ status }: { status: PlanStatus }) {
  const meta = PLAN_STATUS[status]
  return <Badge tone={meta.tone}>{meta.label}</Badge>
}

export function planStatusLabel(status: PlanStatus): string {
  return PLAN_STATUS[status].label
}

const RULE_STATUS_TONE: Record<Rule['status'], Tone> = {
  draft: 'neutral',
  reviewed: 'info',
  approved: 'ok',
}

export function RuleStatusBadge({ status }: { status: Rule['status'] }) {
  return <Badge tone={RULE_STATUS_TONE[status]}>{status}</Badge>
}

const RECONCILIATION: Record<Rule['reconciliation'], { tone: Tone; label: string }> = {
  fits: { tone: 'ok', label: 'Section fits' },
  'needs-confirmation': { tone: 'warn', label: 'Choice unconfirmed' },
  'no-section': { tone: 'risk', label: 'No section' },
}

export function ReconciliationBadge({ value }: { value: Rule['reconciliation'] }) {
  const meta = RECONCILIATION[value]
  return <Badge tone={meta.tone}>{meta.label}</Badge>
}

const ORIGIN: Record<ClauseOrigin, { tone: Tone; label: string; cite: string }> = {
  standard: { tone: 'neutral', label: 'Standard content', cite: 'R21' },
  answer: { tone: 'brand', label: 'Answer-driven', cite: 'R08' },
  'site-detail': { tone: 'info', label: 'Site details', cite: 'R19' },
  risk: { tone: 'info', label: 'Risk rating', cite: 'R16' },
  placeholder: { tone: 'warn', label: 'Placeholder', cite: 'R47' },
  editable: { tone: 'warn', label: 'Site-specific', cite: 'R22' },
}

export function OriginBadge({ origin, withCite }: { origin: ClauseOrigin; withCite?: boolean }) {
  const meta = ORIGIN[origin]
  return (
    <span className="inline-flex items-center gap-1">
      <Badge tone={meta.tone}>{meta.label}</Badge>
      {withCite ? <Cite>{meta.cite}</Cite> : null}
    </span>
  )
}

/**
 * The eight process stages of PRD §4. Numbering is used here because the process
 * genuinely is an ordered sequence across four parties — the number carries
 * information the reader needs, rather than decorating the list.
 */
export function ProcessRail({
  current,
  stages,
}: {
  current: number
  stages: readonly { n: number; title: string; party: string; existing: boolean }[]
}) {
  return (
    <ol className="flex flex-col gap-0">
      {stages.map((stage, index) => {
        const done = stage.n < current
        const active = stage.n === current
        return (
          <li key={stage.n} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-2xs tabular-nums',
                  active && 'border-brand bg-brand text-brand-fg',
                  done && 'border-ok bg-ok-soft text-ok',
                  !active && !done && 'border-line bg-surface-2 text-fg-subtle',
                )}
              >
                {stage.n}
              </span>
              {index < stages.length - 1 ? (
                <span
                  className={cn('w-px flex-1', done ? 'bg-ok-line' : 'bg-line')}
                  style={{ minHeight: 18 }}
                />
              ) : null}
            </div>
            <div className="pb-3">
              <p
                className={cn(
                  'text-sm',
                  active ? 'font-semibold text-fg' : done ? 'text-fg' : 'text-fg-subtle',
                )}
              >
                {stage.title}
              </p>
              <p className="text-xs text-fg-subtle">
                {stage.party}
                {stage.existing ? ' · exists in the current tool' : ''}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** Shown wherever the interface presents stand-in content as if it were real. */
export function SampleDataNotice({ what, className }: { what: string; className?: string }) {
  return (
    <p
      className={cn(
        'flex flex-wrap items-center gap-1.5 rounded-sm border border-warn-line bg-warn-soft px-2 py-1 text-xs text-warn',
        className,
      )}
    >
      <span className="font-semibold">Sample data.</span>
      <span className="text-fg-muted">
        {what} Replace with the approved content before any real site data is loaded.
      </span>
    </p>
  )
}

export function SiteLink({
  siteId,
  children,
  className,
}: {
  siteId: string
  children: ReactNode
  className?: string
}) {
  return (
    <Link
      to={`/sites/${siteId}`}
      className={cn('font-medium text-brand underline-offset-2 hover:underline', className)}
    >
      {children}
    </Link>
  )
}

/**
 * Two numbering systems run through this product and they do not agree: a
 * question is 9.3.1 in the Warehouse questionnaire and the same control may sit
 * in template section 2.4. PRD §3.3 warns that question numbers differ between
 * questionnaires and that a rule must never be keyed on the number alone. So the
 * two are marked differently wherever they appear — Q for a question, § for a
 * place in the plan — rather than both rendering as bare mono digits.
 */
export function QRef({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn('ref whitespace-nowrap text-fg', className)}>
      <span className="text-fg-subtle">Q</span>
      {value}
    </span>
  )
}

export function SecRef({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn('ref whitespace-nowrap text-fg-muted', className)}>
      <span className="text-fg-subtle">§</span>
      {value}
    </span>
  )
}

/** Section reference with its number, so plan positions stay citable. */
export function SectionRef({ number, title }: { number: string; title: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <SecRef value={number} />
      <span className="text-sm font-medium text-fg">{title}</span>
    </span>
  )
}
