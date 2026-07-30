import { useMemo, useState } from 'react'
import { CheckCheck, X } from 'lucide-react'
import type { NaTreatment, Rule } from '@/types/domain'
import { useAppStore } from '@/store/useAppStore'
import { summariseRules } from '@/store/selectors'
import { validateRuleSet } from '@/lib/rules-engine'
import { can } from '@/lib/permissions'
import { compareRefs } from '@/lib/util'
import { formatDate } from '@/lib/dates'
import {
  QUESTION_SECTIONS,
  WAREHOUSE_QUESTIONS,
  questionByRef,
} from '@/data/questions.warehouse'
import { PRD_RECONCILIATION_FIGURES } from '@/data/rules.seed'
import { WAREHOUSE_TEMPLATE, templateSectionById } from '@/data/template.warehouse'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Cite,
  EmptyState,
  Field,
  Input,
  Notice,
  Select,
  Stat,
  Table,
  Td,
  Textarea,
  Th,
  Toggle,
  Tr,
} from '@/components/ui'
import { QRef, ReconciliationBadge, RuleStatusBadge, SampleDataNotice } from '@/components/domain'

/**
 * The rules workbook (RUL-12).
 *
 * The rules are held as configuration rather than written into the software: the
 * framework owner changes wording here and the next plan produced uses it, with no
 * software release. That matters because the alternative — every wording change
 * waiting on a developer — would reproduce the bottleneck the product exists to
 * remove.
 *
 * Rules are keyed on questionnaire and question together, never on question number
 * alone, because the same control carries a different number in different
 * questionnaires (PRD §3.3).
 */

export default function RulesWorkbook() {
  const { rules, currentUser, updateRule, approveRule, toast } = useAppStore()
  const editable = can(currentUser, 'edit-rules')

  const [section, setSection] = useState('all')
  const [status, setStatus] = useState('all')
  const [reconciliation, setReconciliation] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const sectionIds = useMemo(() => WAREHOUSE_TEMPLATE.map((entry) => entry.id), [])
  const summary = summariseRules(rules, sectionIds)
  const problems = useMemo(
    () => validateRuleSet(rules, WAREHOUSE_QUESTIONS, new Set(sectionIds)),
    [rules, sectionIds],
  )
  const errors = problems.filter((problem) => problem.severity === 'error')

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rules
      .filter((rule) => {
        const question = questionByRef(rule.questionRef)
        if (section !== 'all' && question?.section !== section) return false
        if (status !== 'all' && rule.status !== status) return false
        if (reconciliation !== 'all' && rule.reconciliation !== reconciliation) return false
        if (!needle) return true
        return (
          rule.questionRef.includes(needle) ||
          rule.yesText.toLowerCase().includes(needle) ||
          (question?.text ?? '').toLowerCase().includes(needle)
        )
      })
      .sort((a, b) => compareRefs(a.questionRef, b.questionRef))
  }, [rules, section, status, reconciliation, query])

  const selected = rules.find((rule) => rule.id === selectedId) ?? null

  return (
    <>
      <PageHeader
        eyebrow="Framework"
        title="Rules workbook"
        description="One rule for each question: which section of the plan it affects, and what the plan should say for Yes, for No and for Not Applicable. Change wording here and the next plan produced uses it — no software release."
        meta={
          <>
            <Cite>R08</Cite>
            <Cite>R13</Cite>
            <Badge tone="neutral" mono>
              {rules.length} rules
            </Badge>
            <Badge tone={summary.approved === rules.length ? 'ok' : 'warn'} mono>
              {summary.approved} approved
            </Badge>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <SampleDataNotice what="Rule wording here is draft, written to exercise the engine — not the framework owner's judgement." />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader
              eyebrow="Rule status"
              title="Every rule must be approved"
              description="The phase cannot be accepted until every rule for the Warehouse questionnaire is approved and has passed testing."
              actions={<Cite>PRD §15.2</Cite>}
            />
            <div className="mt-4 grid gap-6 sm:grid-cols-3">
              <Stat label="Approved" value={summary.approved} tone="ok" />
              <Stat label="Reviewed" value={summary.reviewed} tone="info" />
              <Stat label="Draft" value={summary.draft} tone="warn" />
            </div>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Reconciliation"
              title="Where each question's content belongs"
              description="A question-by-question reconciliation of the questionnaire against the template."
              actions={<Cite>item 13</Cite>}
            />
            <div className="mt-4 grid gap-6 sm:grid-cols-3">
              <Stat label="Section fits" value={summary.fits} tone="ok" />
              <Stat label="Unconfirmed" value={summary.needsConfirmation} tone="warn" />
              <Stat label="No section" value={summary.noSection} tone="risk" />
            </div>
          </Card>
        </div>

        {/*
          The PRD's own figures do not reconcile. Reporting both, rather than
          quietly adopting either, is the honest thing to put in front of the
          framework owner.
        */}
        <Notice
          tone="warn"
          title="The PRD's reconciliation figures do not sum to the questionnaire"
          cite="item 13"
        >
          Item 13 states {PRD_RECONCILIATION_FIGURES.fits} questions have a section that already
          fits, {PRD_RECONCILIATION_FIGURES.needsConfirmation} need the choice confirmed, and{' '}
          {PRD_RECONCILIATION_FIGURES.noSection} concern controls the template does not cover. Those
          total {PRD_RECONCILIATION_FIGURES.statedTotal} against a{' '}
          {PRD_RECONCILIATION_FIGURES.questionnaireSize}-question questionnaire, so either one figure
          counts controls rather than questions or the categories overlap. This rule set produces{' '}
          {summary.fits} / {summary.needsConfirmation} / {summary.noSection}. The difference needs
          settling before rule design is signed off.
        </Notice>

        {summary.sectionsWithNoQuestion.length > 0 ? (
          <Notice
            tone="info"
            title={`${summary.sectionsWithNoQuestion.length} answer-driven template sections have no question feeding them`}
            cite="item 13"
          >
            <ul className="mt-1 flex flex-wrap gap-2">
              {summary.sectionsWithNoQuestion.map((id) => {
                const entry = templateSectionById(id)
                return (
                  <li key={id} className="text-xs">
                    <span className="ref">{entry?.number}</span> {entry?.title}
                  </li>
                )
              })}
            </ul>
          </Notice>
        ) : null}

        {errors.length > 0 ? (
          <Card flush className="overflow-hidden border-risk-line">
            <div className="border-b border-risk-line bg-risk-soft px-4 py-3">
              <CardHeader
                eyebrow="Configuration validation"
                title={`${errors.length} errors would stop a plan being produced correctly`}
                description="Duplicate keys, sections that do not exist, missing branches, and questions no rule covers."
                actions={<Cite>RUL-03</Cite>}
              />
            </div>
            <ul className="flex flex-col">
              {errors.slice(0, 12).map((problem, index) => (
                <li
                  key={`${problem.questionRef}-${index}`}
                  className="flex gap-3 border-t border-line px-4 py-2 text-sm first:border-t-0"
                >
                  <span className="ref w-16 shrink-0 text-fg-muted">{problem.questionRef ?? '—'}</span>
                  <span className="text-fg">{problem.message}</span>
                </li>
              ))}
            </ul>
            {errors.length > 12 ? (
              <p className="border-t border-line px-4 py-2 text-xs text-fg-subtle">
                And {errors.length - 12} more.
              </p>
            ) : null}
          </Card>
        ) : null}

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Card flush className="overflow-hidden">
            <div className="flex flex-wrap items-end gap-3 border-b border-line bg-surface-2 px-4 py-3">
              <label className="min-w-44 flex-1">
                <span className="field-label mb-1 block">Search</span>
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Ref, question or wording"
                />
              </label>
              <label className="min-w-44">
                <span className="field-label mb-1 block">Section</span>
                <Select value={section} onChange={(event) => setSection(event.target.value)}>
                  <option value="all">All sections</option>
                  {QUESTION_SECTIONS.map((entry) => (
                    <option key={entry.section} value={entry.section}>
                      {entry.section}. {entry.title}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="min-w-32">
                <span className="field-label mb-1 block">Status</span>
                <Select value={status} onChange={(event) => setStatus(event.target.value)}>
                  <option value="all">Any</option>
                  <option value="draft">Draft</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="approved">Approved</option>
                </Select>
              </label>
              <label className="min-w-40">
                <span className="field-label mb-1 block">Reconciliation</span>
                <Select
                  value={reconciliation}
                  onChange={(event) => setReconciliation(event.target.value)}
                >
                  <option value="all">Any</option>
                  <option value="fits">Section fits</option>
                  <option value="needs-confirmation">Unconfirmed</option>
                  <option value="no-section">No section</option>
                </Select>
              </label>
            </div>

            {rows.length === 0 ? (
              <EmptyState title="No rules match those filters" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th className="w-24">Question</Th>
                    <Th>Question and Yes wording</Th>
                    <Th className="w-40">Target section</Th>
                    <Th className="w-24">If N/A</Th>
                    <Th className="w-24">Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((rule) => {
                    const question = questionByRef(rule.questionRef)
                    const target = rule.targetSectionId
                      ? templateSectionById(rule.targetSectionId)
                      : undefined
                    return (
                      <Tr
                        key={rule.id}
                        stripe={
                          rule.reconciliation === 'no-section'
                            ? 'risk'
                            : rule.reconciliation === 'needs-confirmation'
                              ? 'warn'
                              : 'ok'
                        }
                        onClick={() => setSelectedId(rule.id)}
                        className={rule.id === selectedId ? 'bg-brand-soft' : undefined}
                      >
                        <Td>
                          {/*
                            The reference is the way in from the keyboard: the row
                            click alone was reachable by mouse only.
                          */}
                          <button
                            type="button"
                            aria-label={`Open the rule for question ${rule.questionRef}`}
                            onClick={(event) => {
                              event.stopPropagation()
                              setSelectedId(rule.id)
                            }}
                            className="underline-offset-2 hover:underline"
                          >
                            <QRef value={rule.questionRef} />
                          </button>
                          {rule.informational ? (
                            <Badge tone="info" className="mt-1">
                              Info
                            </Badge>
                          ) : null}
                        </Td>
                        <Td>
                          <p className="text-sm text-fg">{question?.text ?? 'Unknown question'}</p>
                          <p className="mt-1 text-xs text-fg-muted">{rule.yesText}</p>
                        </Td>
                        <Td>
                          {target ? (
                            <span className="text-xs">
                              <span className="ref text-fg-subtle">{target.number}</span>{' '}
                              <span className="text-fg-muted">{target.title}</span>
                              {target.proposed ? (
                                <Badge tone="info" className="mt-1">
                                  Proposed
                                </Badge>
                              ) : null}
                            </span>
                          ) : (
                            <Badge tone="risk">None</Badge>
                          )}
                          <div className="mt-1">
                            <ReconciliationBadge value={rule.reconciliation} />
                          </div>
                        </Td>
                        {/*
                          A two-state chip. Spelling the treatment out in full
                          wrapped to two lines on all 78 rows and said the same
                          thing every time.
                        */}
                        <Td>
                          <Badge tone="neutral">
                            {rule.naTreatment === 'omit-clause' ? 'Omit' : 'State'}
                          </Badge>
                        </Td>
                        <Td>
                          <RuleStatusBadge status={rule.status} />
                        </Td>
                      </Tr>
                    )
                  })}
                </tbody>
              </Table>
            )}
          </Card>

          <aside>
            {selected ? (
              <RuleEditor
                key={selected.id}
                rule={selected}
                editable={editable}
                onClose={() => setSelectedId(null)}
                onSave={(patch) => {
                  updateRule(selected.id, patch)
                  toast('ok', `The rule for ${selected.questionRef} was updated. It takes effect on the next plan produced.`)
                }}
                onApprove={() => {
                  const result = approveRule(selected.id)
                  toast(
                    result.ok ? 'ok' : 'risk',
                    result.ok ? `Rule ${selected.questionRef} approved.` : result.reason,
                  )
                }}
              />
            ) : (
              <Card>
                <EmptyState
                  title="Select a rule"
                  description="Open any rule to see its wording for each answer, where it lands in the plan, and how Not Applicable is treated."
                />
              </Card>
            )}
          </aside>
        </div>
      </div>
    </>
  )
}

function RuleEditor({
  rule,
  editable,
  onClose,
  onSave,
  onApprove,
}: {
  rule: Rule
  editable: boolean
  onClose: () => void
  onSave: (patch: Partial<Rule>) => void
  onApprove: () => void
}) {
  const question = questionByRef(rule.questionRef)
  const [yesText, setYesText] = useState(rule.yesText)
  const [noText, setNoText] = useState(rule.noText)
  const [naTreatment, setNaTreatment] = useState<NaTreatment>(rule.naTreatment)
  const [naText, setNaText] = useState(rule.naText ?? '')
  const [targetSectionId, setTargetSectionId] = useState(rule.targetSectionId ?? '')
  const [informational, setInformational] = useState(rule.informational)

  const dirty =
    yesText !== rule.yesText ||
    noText !== rule.noText ||
    naTreatment !== rule.naTreatment ||
    (naText || undefined) !== rule.naText ||
    (targetSectionId || null) !== rule.targetSectionId ||
    informational !== rule.informational

  return (
    // Scrolls within itself, so Save and Approve stay reachable on a laptop
    // rather than sitting below the fold of a sticky card taller than the window.
    <Card className="sticky top-18 max-h-[calc(100vh-6rem)] overflow-y-auto">
      <CardHeader
        eyebrow={`Rule · ${rule.questionnaire}`}
        title={<QRef value={rule.questionRef} className="text-lg" />}
        description={question?.text}
        actions={
          <Button variant="ghost" size="sm" aria-label="Close" onClick={onClose}>
            <X size={14} />
          </Button>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <RuleStatusBadge status={rule.status} />
        <ReconciliationBadge value={rule.reconciliation} />
        {rule.approvedBy ? (
          <span className="text-xs text-fg-subtle">
            Approved by {rule.approvedBy}, {formatDate(rule.approvedAt)}
          </span>
        ) : null}
      </div>

      {rule.notes ? (
        <p className="mt-3 rounded-sm border border-warn-line bg-warn-soft px-2 py-1.5 text-xs text-fg-muted">
          {rule.notes}
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-3">
        <Field
          label="Target section"
          hint="Where this question's content lands in the plan. Rules resolve the connection rather than the questionnaire being changed to suit the template."
        >
          <Select
            value={targetSectionId}
            disabled={!editable}
            onChange={(event) => setTargetSectionId(event.target.value)}
          >
            <option value="">No section — content is not carried into the plan</option>
            {WAREHOUSE_TEMPLATE.filter((entry) => !entry.appendix).map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.number} {entry.title}
                {entry.proposed ? ' (proposed)' : ''}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="If the answer is Yes" hint="Use {{detail}} where structured Yes detail should appear.">
          <Textarea value={yesText} disabled={!editable} onChange={(event) => setYesText(event.target.value)} />
        </Field>

        <Field
          label="If the answer is No"
          hint="Defined wording, editable space for the site to describe its arrangements, and the recorded date (R10)."
        >
          <Textarea value={noText} disabled={!editable} onChange={(event) => setNoText(event.target.value)} />
        </Field>

        <Field label="If the answer is Not Applicable" hint="Set per question (R14, item 16).">
          <Select
            value={naTreatment}
            disabled={!editable}
            onChange={(event) => setNaTreatment(event.target.value as NaTreatment)}
          >
            <option value="state-not-applicable">State that the control does not apply</option>
            <option value="omit-clause">Omit the clause entirely</option>
          </Select>
        </Field>

        {naTreatment === 'state-not-applicable' ? (
          <Field label="Not Applicable wording">
            <Input value={naText} disabled={!editable} onChange={(event) => setNaText(event.target.value)} />
          </Field>
        ) : null}

        <div className="border-t border-line pt-1">
          <Toggle
            checked={informational}
            onChange={editable ? setInformational : () => {}}
            label="Informational question"
            description="A No here is a fact about the site, not a security shortcoming, so it never becomes an outstanding item (item 18)."
          />
        </div>
      </div>

      {editable ? (
        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button
            variant="primary"
            disabled={!dirty}
            onClick={() =>
              onSave({
                yesText,
                noText,
                naTreatment,
                naText: naTreatment === 'state-not-applicable' ? naText : undefined,
                targetSectionId: targetSectionId || null,
                informational,
              })
            }
          >
            Save changes
          </Button>
          <Button
            icon={<CheckCheck size={12} />}
            disabled={rule.status === 'approved' || dirty}
            title={dirty ? 'Save the changes before approving' : undefined}
            onClick={onApprove}
          >
            Approve this rule
          </Button>
        </div>
      ) : (
        <p className="mt-4 border-t border-line pt-3 text-xs text-fg-subtle">
          Only the framework owner can change or approve rules. The approver approves individual site
          plans. <Cite>PRD §6.1</Cite>
        </p>
      )}
    </Card>
  )
}
