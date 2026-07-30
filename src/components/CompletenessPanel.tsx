import { CheckCircle2, ClipboardList, Lock } from 'lucide-react'
import type { CompletenessFinding } from '@/types/domain'
import { groupBy } from '@/lib/util'
import { Badge, Card, CardHeader, Cite, Progress, Table, Td, Tr } from './ui'
import { QRef } from './domain'

/**
 * The completeness gate (R29).
 *
 * PRD §4 Stage 6: "the system lists exactly what is missing and does not allow
 * the submission to proceed. There is no route past this check." So before
 * approval this is a blocking panel that enumerates every finding, never a
 * dismissible warning — the form of the control matches the rule.
 *
 * After approval the same findings are still true but they are no longer a
 * submission gate: the plan is approved or published, and what remains is carried
 * into the next review. Presenting them as a block on an already-published plan
 * told the reader they could not proceed with something they had already done.
 */

const KIND_LABEL: Record<CompletenessFinding['kind'], string> = {
  placeholder: 'Unresolved placeholders',
  'site-detail': 'Incomplete site details',
  'unconfirmed-section': 'Sections with no agreed treatment',
  'missing-date': 'No date recorded against a No answer',
  'missing-owner': 'Nobody recorded as responsible',
  'mandatory-section': 'Sections still to be made site-specific',
  unmapped: 'Questions with no rule',
}

const KIND_ORDER: CompletenessFinding['kind'][] = [
  'unmapped',
  'placeholder',
  'unconfirmed-section',
  'site-detail',
  'missing-date',
  'missing-owner',
  'mandatory-section',
]

export type CompletenessMode = 'gate' | 'carried'

function FindingRows({
  items,
  onJumpToSection,
}: {
  items: CompletenessFinding[]
  onJumpToSection?: (sectionId: string) => void
}) {
  return (
    <Table>
      <tbody>
        {items.map((finding) => {
          const jump = finding.sectionId && onJumpToSection
          return (
            <Tr key={finding.id} stripe="risk">
              <Td className="w-24">
                {finding.questionRef ? (
                  <QRef value={finding.questionRef} />
                ) : (
                  <span className="text-xs text-fg-subtle">—</span>
                )}
              </Td>
              <Td>{finding.message}</Td>
              <Td align="right" className="w-40">
                <span className="inline-flex items-center gap-2">
                  {jump ? (
                    <button
                      type="button"
                      onClick={() => onJumpToSection(finding.sectionId as string)}
                      className="text-xs font-medium text-brand underline-offset-2 hover:underline"
                    >
                      Go to section
                    </button>
                  ) : null}
                  <Cite>{finding.requirement}</Cite>
                </span>
              </Td>
            </Tr>
          )
        })}
      </tbody>
    </Table>
  )
}

export function CompletenessPanel({
  findings,
  onJumpToSection,
  mode = 'gate',
  resolved = 0,
}: {
  findings: CompletenessFinding[]
  onJumpToSection?: (sectionId: string) => void
  mode?: CompletenessMode
  /** How many editable regions are already done, for the progress framing. */
  resolved?: number
}) {
  if (findings.length === 0) {
    return (
      <Card className="border-ok-line bg-ok-soft">
        <div className="flex items-start gap-3">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-ok" />
          <div>
            <h2 className="text-md font-semibold text-fg">The completeness check has passed</h2>
            <p className="mt-1 text-sm text-fg-muted">
              Every placeholder is resolved, every No answer carries a date, and every mandatory
              section has content. The draft can be submitted for approval.
            </p>
          </div>
        </div>
      </Card>
    )
  }

  const grouped = groupBy(findings, (finding) => finding.kind)
  const total = resolved + findings.length
  const carried = mode === 'carried'

  return (
    <Card
      flush
      className={carried ? 'overflow-hidden border-warn-line' : 'overflow-hidden border-risk-line'}
    >
      <div
        className={
          carried
            ? 'border-b border-warn-line bg-warn-soft px-4 py-3'
            : 'border-b border-risk-line bg-risk-soft px-4 py-3'
        }
      >
        <div className="flex items-start gap-3">
          {carried ? (
            <ClipboardList size={18} className="mt-0.5 shrink-0 text-warn" />
          ) : (
            <Lock size={18} className="mt-0.5 shrink-0 text-risk" />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-md font-semibold text-fg">
              {carried
                ? `${findings.length} ${findings.length === 1 ? 'item is' : 'items are'} carried into the next review`
                : `Submission is blocked — ${findings.length} ${findings.length === 1 ? 'item is' : 'items are'} outstanding`}
            </h2>
            <p className="mt-1 text-sm text-fg-muted">
              {carried ? (
                <>
                  This plan is already past approval, so these are not a submission gate. They stay
                  recorded against the site and are picked up when the plan is next produced.
                </>
              ) : (
                <>
                  Each item below must be resolved before this draft can be submitted for approval.
                  There is no route past this check. <Cite>R29</Cite>
                </>
              )}
            </p>

            {/*
              A multi-day task opens on how far it has come, not only on what is
              left. Same gate, same enumeration — different first impression.
            */}
            {!carried && total > 0 ? (
              <div className="mt-3 max-w-sm">
                <p className="mb-1 text-xs font-medium text-fg-muted">
                  {resolved} of {total} complete
                </p>
                <Progress
                  value={(resolved / total) * 100}
                  tone={resolved === total ? 'ok' : 'warn'}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-col">
        {KIND_ORDER.filter((kind) => grouped[kind]?.length).map((kind) => {
          const items = grouped[kind] ?? []
          return (
            <div key={kind}>
              <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-2 px-4 py-2">
                <h3 className="text-sm font-semibold text-fg">{KIND_LABEL[kind]}</h3>
                <Badge tone={carried ? 'warn' : 'risk'} mono>
                  {items.length}
                </Badge>
              </div>
              <FindingRows items={items} onJumpToSection={onJumpToSection} />
            </div>
          )
        })}
      </div>
    </Card>
  )
}

/** Compact summary for the site record's evidence column. */
export function CompletenessSummary({
  findings,
  mode = 'gate',
}: {
  findings: CompletenessFinding[]
  mode?: CompletenessMode
}) {
  const passed = findings.length === 0
  const carried = mode === 'carried'

  return (
    <Card>
      <CardHeader
        eyebrow="Completeness check"
        title={passed ? 'Passing' : `${findings.length} outstanding`}
        description={
          passed
            ? 'The draft meets every condition for submission.'
            : carried
              ? 'Carried into the next review. This plan is already past approval.'
              : 'Approval is blocked while these remain.'
        }
      />
      {!passed ? (
        <ul className="mt-3 flex flex-col gap-1.5">
          {KIND_ORDER.map((kind) => {
            const count = findings.filter((finding) => finding.kind === kind).length
            if (count === 0) return null
            return (
              <li key={kind} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-fg-muted">{KIND_LABEL[kind]}</span>
                <span className="font-mono tabular-nums text-fg">{count}</span>
              </li>
            )
          })}
        </ul>
      ) : null}
    </Card>
  )
}
