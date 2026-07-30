import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Download, FileCheck2, Send } from 'lucide-react'
import type { Plan, TemplateSection } from '@/types/domain'
import { useAppStore } from '@/store/useAppStore'
import { assessmentForSite, planForSite } from '@/store/selectors'
import { can, canSeeSite } from '@/lib/permissions'
import { formatDate, formatDateTime } from '@/lib/dates'
import { cn } from '@/lib/util'
import { WAREHOUSE_QUESTIONS } from '@/data/questions.warehouse'
import { TOP_LEVEL_TITLES, sectionsInForce, templateGroups } from '@/data/template.warehouse'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Cite,
  Input,
  Notice,
  Progress,
  Select,
  Table,
  Td,
  Th,
  Tr,
} from '@/components/ui'
import {
  OriginBadge,
  PlanStatusBadge,
  QRef,
  RiskBadge,
  SampleDataNotice,
  SectionRef,
} from '@/components/domain'
import { ClauseEditor } from '@/components/ClauseEditor'
import { CompletenessPanel } from '@/components/CompletenessPanel'
import NotFound from './NotFound'

/**
 * The draft plan, in the platform beside the assessment (R25, WF-01/02/03).
 *
 * At this point the draft is roughly 80 per cent complete. The remaining fifth is
 * intentional — the local knowledge and judgement no rule can supply. Work saves
 * as it goes, because a site manager will typically do this across several days
 * between other duties rather than in one sitting (R28).
 *
 * Layout note. The document is the subject of this page, so it is not squeezed to
 * make room for two rails: the third column appears only from 1500px and the
 * second from 1280px. Below 1500px the section list becomes a jump control rather
 * than disappearing. Choosing a section scrolls to it — it does not hide every
 * other section, which is what a click on something that looks like an anchor
 * used to do.
 */

/**
 * Download of the draft. The production build emits OOXML from the assembly
 * service (ASM-10); this stand-in writes Word-openable HTML so the flow is
 * complete end to end and the section order can be checked. The button says so.
 */
function downloadDraft(plan: Plan, sections: TemplateSection[], siteName: string): void {
  const bySection = new Map<string, typeof plan.clauses>()
  for (const clause of plan.clauses) {
    const bucket = bySection.get(clause.sectionId)
    if (bucket) bucket.push(clause)
    else bySection.set(clause.sectionId, [clause])
  }

  const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  const body = sections
    .map((section) => {
      const clauses = bySection.get(section.id) ?? []
      if (clauses.length === 0) return ''
      const paragraphs = clauses
        .map((clause) => {
          const text = clause.resolvedText?.trim() || clause.text
          const style = clause.placeholder && !clause.resolvedText ? ' style="color:#a24a08"' : ''
          return `<p${style}>${escape(text)}</p>`
        })
        .join('\n')
      return `<h2>${escape(section.number)} ${escape(section.title)}</h2>\n${paragraphs}`
    })
    .filter(Boolean)
    .join('\n')

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(siteName)} — Security Management Plan</title></head><body style="font-family:Calibri,Arial,sans-serif;line-height:1.5"><h1>Security Management Plan — ${escape(siteName)}</h1><p><em>CONFIDENTIAL. Version ${escape(plan.versions[0]?.number ?? '0.1')}. Produced ${escape(plan.generatedAt)}.</em></p>${body}</body></html>`

  const blob = new Blob([html], { type: 'application/msword' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${siteName.replace(/[^\w-]+/g, '-')}-SMP-draft.doc`
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function PlanEditor() {
  const { siteId = '' } = useParams()
  const navigate = useNavigate()
  const store = useAppStore()
  const {
    sites,
    plans,
    assessments,
    currentUser,
    settings,
    resolveClause,
    setRemediation,
    submitDraft,
    toast,
  } = store

  const site = sites.find((candidate) => candidate.id === siteId)
  const plan = planForSite(plans, siteId)
  const assessment = assessmentForSite(assessments, siteId)

  const [current, setCurrent] = useState<string | null>(null)

  // Derived before the guards below, so no hook is ever called conditionally.
  const clausesBySection = useMemo(() => {
    const map = new Map<string, NonNullable<typeof plan>['clauses']>()
    for (const clause of plan?.clauses ?? []) {
      const bucket = map.get(clause.sectionId)
      if (bucket) bucket.push(clause)
      else map.set(clause.sectionId, [clause])
    }
    return map
  }, [plan])

  const questionByRef = useMemo(
    () => new Map(WAREHOUSE_QUESTIONS.map((question) => [question.ref, question])),
    [],
  )

  if (!site) return <NotFound title="That site does not exist" />
  if (!canSeeSite(currentUser, site.id)) {
    return (
      <NotFound
        title="You do not have access to this site"
        description="A site manager can see their own site only."
      />
    )
  }
  if (!plan) {
    return (
      <NotFound
        title="No plan has been produced for this site yet"
        description="A plan can only be produced from an assessment that has passed security team review."
      />
    )
  }

  const sections = sectionsInForce(settings.adoptProposedSections)
  const groups = templateGroups(sections)
  const findings = store.completeness(plan.id)
  const pastApproval = plan.status === 'approved' || plan.status === 'published'
  const readOnly = !can(currentUser, 'edit-draft') || plan.status === 'published'

  /** Regions a person has already completed, for the progress framing. */
  const resolvedRegions = plan.clauses.filter(
    (clause) => (clause.placeholder || clause.editable) && clause.resolvedText?.trim(),
  ).length

  /** No answers with no date recorded — the most common thing holding the gate. */
  const missingDates = (assessment?.answers ?? []).filter((answer) => {
    if (answer.response !== 'No') return false
    if (questionByRef.get(answer.questionRef)?.informational) return false
    const item = plan.outstanding.find((entry) => entry.questionRef === answer.questionRef)
    if (item?.rolledUpInto) return false
    return !answer.remediationDate
  })

  /** Scroll to a section rather than hiding every other one. */
  const goToSection = (sectionId: string) => {
    setCurrent(sectionId)
    document.getElementById(sectionId)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  const sectionState = (section: TemplateSection) => {
    const clauses = clausesBySection.get(section.id) ?? []
    const open = clauses.filter(
      (clause) => (clause.placeholder || clause.editable) && !clause.resolvedText?.trim(),
    ).length
    return { count: clauses.length, open }
  }

  const blockedReason =
    findings.length > 0
      ? `${findings.length} ${findings.length === 1 ? 'item is' : 'items are'} outstanding. The completeness check has to pass first.`
      : undefined

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            {site.propertyCode} · {site.division}
          </>
        }
        title={`${site.name} — Security Management Plan`}
        description="The draft is shown beside the site's assessment so the two can be read together. Standard content is inserted unchanged; only the marked regions are yours to complete."
        meta={
          <>
            <PlanStatusBadge status={plan.status} />
            <Badge tone="neutral" mono>
              v{plan.versions[0]?.number ?? '0.1'}
            </Badge>
            <RiskBadge rating={plan.riskRating} />
            {plan.lastEditedAt ? (
              <span className="text-xs text-fg-subtle">
                Last worked on {formatDateTime(plan.lastEditedAt)} by {plan.lastEditedBy}
              </span>
            ) : null}
          </>
        }
        actions={
          <>
            <Button
              icon={<Download size={14} />}
              onClick={() => downloadDraft(plan, sections, site.name)}
              title="Word-openable stand-in. The production build emits OOXML from the assembly service (ASM-10)."
            >
              Download draft
            </Button>
            <Link to={`/sites/${site.id}`}>
              <Button>Site record</Button>
            </Link>
            {/*
              One approval surface. From here the approver goes to the approval
              screen, which carries the accountability record that makes a single
              approval step defensible (PRD §4 Stage 7), rather than approving from
              a button that shows none of it.
            */}
            {plan.status === 'pending-approval' && can(currentUser, 'approve-plan') ? (
              <Link to={`/sites/${site.id}/approve`}>
                <Button variant="primary" icon={<FileCheck2 size={14} />}>
                  Review for approval
                </Button>
              </Link>
            ) : plan.status === 'in-refinement' || plan.status === 'draft' ? (
              <Button
                variant="primary"
                icon={<Send size={14} />}
                disabled={readOnly || findings.length > 0}
                title={blockedReason}
                onClick={() => {
                  const result = submitDraft(plan.id)
                  toast(
                    result.ok ? 'ok' : 'risk',
                    result.ok
                      ? 'The completeness check passed. The draft was submitted for approval.'
                      : result.reason,
                  )
                }}
              >
                Submit for approval
              </Button>
            ) : plan.status === 'approved' && can(currentUser, 'publish-plan') ? (
              <Link to={`/sites/${site.id}/publish`}>
                <Button variant="primary" icon={<Send size={14} />}>
                  Publish
                </Button>
              </Link>
            ) : null}
          </>
        }
      />

      <div className="plan-grid">
        {/* ---- section navigator, from 1500px ---- */}
        <nav aria-label="Plan sections" className="hidden 3xl:block">
          <div className="sticky top-18 flex max-h-[calc(100vh-6rem)] flex-col gap-3 overflow-y-auto pr-1">
            {groups.map((group) => (
              <div key={group.key}>
                <p className="eyebrow mb-1 px-2">
                  {group.key === 'Appendices' ? '' : `${group.key}. `}
                  {TOP_LEVEL_TITLES[group.key] ?? group.key}
                </p>
                <ul className="flex flex-col">
                  {group.items.map((section) => {
                    const state = sectionState(section)
                    return (
                      <li key={section.id}>
                        <button
                          type="button"
                          onClick={() => goToSection(section.id)}
                          aria-current={current === section.id ? 'true' : undefined}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1 text-left text-xs',
                            current === section.id
                              ? 'bg-brand-soft font-medium text-brand'
                              : 'text-fg-muted hover:bg-surface-2',
                          )}
                        >
                          <span className="truncate">
                            <span className="ref mr-1 text-fg-subtle">{section.number}</span>
                            {section.title}
                          </span>
                          {state.open > 0 ? (
                            <span className="shrink-0 rounded-sm bg-warn-soft px-1 font-mono text-2xs text-warn">
                              {state.open}
                            </span>
                          ) : (
                            <span aria-hidden className="shrink-0 font-mono text-2xs text-ok">
                              ✓
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        {/* ---- the document ---- */}
        <div className="flex min-w-0 flex-col gap-5">
          {/*
            Below the three-column breakpoint the section list becomes a jump
            control instead of vanishing, so a 40-section document stays navigable
            on a laptop.
          */}
          <div className="3xl:hidden">
            <Card>
              <label className="flex flex-wrap items-center gap-2">
                <span className="field-label">Jump to a section</span>
                <Select
                  value={current ?? ''}
                  onChange={(event) => {
                    if (event.target.value) goToSection(event.target.value)
                  }}
                  className="max-w-sm flex-1"
                >
                  <option value="">Choose a section…</option>
                  {sections.map((section) => {
                    const state = sectionState(section)
                    return (
                      <option key={section.id} value={section.id}>
                        {section.number} {section.title}
                        {state.open > 0 ? ` — ${state.open} to complete` : ''}
                      </option>
                    )
                  })}
                </Select>
              </label>
            </Card>
          </div>

          {findings.length > 0 ? (
            <CompletenessPanel
              findings={findings}
              onJumpToSection={goToSection}
              mode={pastApproval ? 'carried' : 'gate'}
              resolved={resolvedRegions}
            />
          ) : null}

          <SampleDataNotice what="The template and rule wording are stand-ins." />

          {missingDates.length > 0 && !readOnly ? (
            <Card flush className="overflow-hidden border-warn-line">
              <div className="border-b border-warn-line bg-warn-soft px-4 py-3">
                <CardHeader
                  eyebrow="Before approval"
                  title={`${missingDates.length} No answers need a date`}
                  description="Every No must carry a date by which the control will be in place before the plan can be approved."
                  actions={<Cite>R04</Cite>}
                />
              </div>
              <Table>
                <thead>
                  <tr>
                    <Th className="w-24">Question</Th>
                    <Th>What is absent</Th>
                    <Th className="w-40">By when</Th>
                    <Th className="w-44">Responsible</Th>
                  </tr>
                </thead>
                <tbody>
                  {missingDates.map((answer) => (
                    <Tr key={answer.questionRef} stripe="warn">
                      <Td>
                        <QRef value={answer.questionRef} />
                      </Td>
                      <Td className="text-sm">
                        {questionByRef.get(answer.questionRef)?.text ?? 'Unknown question'}
                      </Td>
                      <Td>
                        <Input
                          type="date"
                          aria-label={`Date for question ${answer.questionRef}`}
                          onChange={(event) =>
                            setRemediation(site.id, answer.questionRef, { date: event.target.value })
                          }
                        />
                      </Td>
                      <Td>
                        <Input
                          aria-label={`Responsible person for question ${answer.questionRef}`}
                          placeholder="Name"
                          defaultValue={answer.remediationOwner ?? ''}
                          onBlur={(event) =>
                            setRemediation(site.id, answer.questionRef, { owner: event.target.value })
                          }
                        />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}

          {sections.map((section) => {
            const clauses = clausesBySection.get(section.id) ?? []
            if (clauses.length === 0) return null

            return (
              <Card key={section.id} id={section.id} className="scroll-mt-20">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <SectionRef number={section.number} title={section.title} />
                  <div className="flex items-center gap-1.5">
                    {section.proposed ? <Badge tone="info">Proposed section</Badge> : null}
                    {section.mandatory ? <Badge tone="neutral">Mandatory</Badge> : null}
                    {section.kind === 'standard' ? <OriginBadge origin="standard" /> : null}
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-4">
                  {clauses.map((clause) => (
                    <ClauseEditor
                      key={clause.id}
                      clause={clause}
                      readOnly={readOnly}
                      onSave={(text) => {
                        resolveClause(plan.id, clause.id, text)
                        toast('ok', `Saved. Section ${section.number} was updated.`)
                      }}
                    />
                  ))}
                </div>
              </Card>
            )
          })}
        </div>

        {/* ---- evidence column ---- */}
        <aside className="flex flex-col gap-5 xl:sticky xl:top-18 xl:self-start">
          <Card>
            <CardHeader
              eyebrow="Coverage"
              title={`${plan.coverage.percent}% automatic`}
              description={`${plan.coverage.sectionsNeedingHuman} of ${plan.coverage.sectionsTotal} sections need a person.`}
            />
            <div className="mt-3">
              <Progress
                value={plan.coverage.percent}
                tone={plan.coverage.percent >= 80 ? 'ok' : 'warn'}
              />
            </div>
            {plan.coverage.provisional ? (
              <p className="mt-2 text-xs text-warn">
                Provisional measure. <Cite>item 21</Cite>
              </p>
            ) : null}
          </Card>

          <Card>
            <CardHeader eyebrow="What is in the document" title="Clauses by source" />
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {(
                [
                  ['standard', 'Standard content'],
                  ['site-detail', 'Site details'],
                  ['answer', 'Answer-driven'],
                  ['risk', 'Risk rating'],
                  ['editable', 'Site-specific'],
                  ['placeholder', 'Placeholders'],
                ] as const
              ).map(([origin, label]) => {
                const count = plan.clauses.filter((clause) =>
                  origin === 'placeholder'
                    ? clause.placeholder
                    : origin === 'editable'
                      ? clause.editable && !clause.placeholder
                      : clause.origin === origin && !clause.placeholder && !clause.editable,
                ).length
                return (
                  <li key={origin} className="flex items-baseline justify-between gap-3">
                    <span className="text-fg-muted">{label}</span>
                    <span className="font-mono tabular-nums text-fg">{count}</span>
                  </li>
                )
              })}
            </ul>
            {/*
              These are clause counts, not a share of the document: one standard
              clause can run to a page while an answer-driven one is a sentence.
              Saying so is the point — the note used to claim a proportion the
              numbers directly above it did not support.
            */}
            <p className="mt-3 border-t border-line pt-3 text-xs text-fg-subtle">
              Counts of clauses, not pages. By length, standard wording and site details are well
              over half the document and the answer-driven content is closer to a fifth.{' '}
              <Cite>PRD §5, Stage 5</Cite>
            </p>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Risk rating"
              title={`${plan.riskRating.band} · ${plan.riskRating.score}`}
            />
            <p className="mt-2 text-xs text-fg-muted">{plan.riskRating.method}</p>
            {plan.riskRating.drivers.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                {plan.riskRating.drivers.slice(0, 5).map((driver) => (
                  <li key={driver.label} className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-fg-muted">{driver.label}</span>
                    <span className="font-mono tabular-nums text-fg">{driver.contribution}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-3 text-xs text-warn">
              Interim method while the assessment tool's own scoring is recovered.{' '}
              <Cite>item 15</Cite>
            </p>
          </Card>

          <Card>
            <CardHeader eyebrow="Provenance" title="Where this draft came from" />
            <dl className="mt-3 flex flex-col gap-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-fg-subtle">Produced</dt>
                <dd className="text-fg">{formatDate(plan.generatedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-fg-subtle">Produced by</dt>
                <dd className="text-fg">{plan.generatedBy}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-fg-subtle">Template</dt>
                <dd className="ref text-fg">{plan.templateVersionId}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-fg-subtle">Assessment accepted</dt>
                <dd className="text-fg">{formatDate(assessment?.acceptedAt)}</dd>
              </div>
            </dl>
          </Card>

          {plan.status === 'pending-approval' && can(currentUser, 'approve-plan') ? (
            <Notice tone="info" title="Awaiting approval" cite="R30">
              Approval is a single step by an accountable approver rather than a chain, and it is
              recorded permanently against this version.
              <Button
                variant="primary"
                className="mt-3 w-full"
                onClick={() => navigate(`/sites/${site.id}/approve`)}
              >
                Review for approval
              </Button>
            </Notice>
          ) : null}
        </aside>
      </div>
    </>
  )
}
