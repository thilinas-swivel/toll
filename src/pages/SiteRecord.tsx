import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Download,
  FileCheck2,
  FilePlus2,
  PencilLine,
  RefreshCcw,
  Send,
  Upload,
} from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import {
  assessmentForSite,
  informationalCount,
  outstandingForSite,
  planForSite,
  rolledUpCount,
  tallyAnswers,
} from '@/store/selectors'
import { can, canSeeSite } from '@/lib/permissions'
import { PROCESS_STAGES, stageMeta } from '@/lib/lifecycle'
import { formatDate, formatDateTime, isPast, relativeDays } from '@/lib/dates'
import { WAREHOUSE_QUESTIONS, subsectionOf } from '@/data/questions.warehouse'
import { PageHeader, RecordLayout } from '@/components/shell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Cite,
  EmptyState,
  Field,
  Input,
  KeyValue,
  Menu,
  Modal,
  Notice,
  Progress,
  Select,
  Stat,
  TabPanel,
  Table,
  Tabs,
  Td,
  Th,
  Tr,
} from '@/components/ui'
import {
  ProcessRail,
  QRef,
  ResponsePill,
  RiskBadge,
  SampleDataNotice,
  StageBadge,
} from '@/components/domain'
import { CompletenessSummary } from '@/components/CompletenessPanel'
import { AuditTable } from '@/components/AuditTable'
import { PostureLine } from '@/components/charts'
import NotFound from './NotFound'

/**
 * The site record — everything held against one site, with the assessment and the
 * plan readable side by side (R25). The evidence column carries state, the
 * completeness position and the activity trail, so an operator never has to leave
 * the work to find out where it stands.
 *
 * The open tab lives in the URL, so a reviewer can send a colleague a link to a
 * site's outstanding items and Back and refresh keep their place.
 */

const TABS = ['overview', 'assessment', 'outstanding', 'versions', 'activity'] as const
type TabId = (typeof TABS)[number]

function readTab(value: string | null): TabId {
  return TABS.includes(value as TabId) ? (value as TabId) : 'overview'
}

export default function SiteRecord() {
  const { siteId = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const store = useAppStore()
  const {
    sites,
    plans,
    assessments,
    audit,
    currentUser,
    settings,
    generatePlan,
    correctSiteDetail,
    startReview,
    confirmNoChange,
    recordExport,
    toast,
  } = store

  const tab = readTab(params.get('tab'))
  const setTab = (next: string) => {
    const updated = new URLSearchParams(params)
    if (next === 'overview') updated.delete('tab')
    else updated.set('tab', next)
    setParams(updated, { replace: true })
  }

  const [correcting, setCorrecting] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [answerFilter, setAnswerFilter] = useState('all')

  const site = sites.find((candidate) => candidate.id === siteId)
  const plan = site ? planForSite(plans, site.id) : undefined
  const assessment = site ? assessmentForSite(assessments, site.id) : undefined

  // Derived before the access guards, so no hook is called conditionally.
  const answers = useMemo(() => {
    const byRef = new Map(WAREHOUSE_QUESTIONS.map((question) => [question.ref, question]))
    return (assessment?.answers ?? [])
      .map((answer) => ({ answer, question: byRef.get(answer.questionRef) }))
      .filter((row) => {
        if (answerFilter === 'all') return true
        if (answerFilter === 'unanswered') return row.answer.response === null
        if (answerFilter === 'flagged')
          return plan?.flaggedForReview.some((flag) => flag.questionRef === row.answer.questionRef)
        return row.answer.response === answerFilter
      })
  }, [assessment, answerFilter, plan])

  if (!site) {
    return (
      <NotFound
        title="That site does not exist"
        description="Check the address, or open the site register."
      />
    )
  }

  // IAM-04 — the confidentiality boundary, checked on the record as well as the list.
  if (!canSeeSite(currentUser, site.id)) {
    return (
      <NotFound
        title="You do not have access to this site"
        description="A site manager can see their own site only. This is a confidentiality boundary, not a display preference."
      />
    )
  }

  const tally = tallyAnswers(assessment)
  const findings = plan ? store.completeness(plan.id) : []
  const outstanding = outstandingForSite(plan)
  const siteAudit = audit.filter((event) => event.siteId === site.id)
  const meta = stageMeta(site.stage)
  const pastApproval = plan?.status === 'approved' || plan?.status === 'published'

  const canGenerate =
    can(currentUser, 'generate-plan') &&
    assessment?.status === 'accepted' &&
    site.siteType === 'Warehouse'

  const onGenerate = () => {
    const result = generatePlan(site.id)
    if (result.ok) {
      toast('ok', `A draft plan was produced for ${site.name}.`)
      navigate(`/sites/${site.id}/plan`)
    } else {
      toast('risk', result.reason)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={`${site.division} · ${site.propertyCode}`}
        title={site.name}
        description={`${site.streetAddress}, ${site.city}${site.state ? ` ${site.state}` : ''} · ${site.businessUnit}`}
        meta={
          <>
            <StageBadge stage={site.stage} />
            <Badge tone={site.siteType === 'Warehouse' ? 'brand' : 'neutral'}>{site.siteType}</Badge>
            {plan ? <RiskBadge rating={plan.riskRating} /> : null}
            {plan?.reviewDueAt ? (
              <Badge tone={isPast(plan.reviewDueAt) ? 'risk' : 'neutral'} mono>
                Review {relativeDays(plan.reviewDueAt)}
              </Badge>
            ) : null}
          </>
        }
        actions={
          <>
            {/*
              R32 — one export control with a choice of what to export. A menu
              rather than a select: arrow-keying through a select fires its change
              handler per option, which here meant exporting a confidential plan by
              accident.
            */}
            <Menu
              label="Export"
              icon={<Download size={14} />}
              items={[
                {
                  key: 'assessment',
                  label: 'Assessment answers',
                  onSelect: () => {
                    recordExport(site.id, 'assessment')
                    toast('info', `The assessment for ${site.name} was exported.`)
                  },
                },
                {
                  key: 'plan',
                  label: 'Plan',
                  disabled: !plan,
                  onSelect: () => {
                    recordExport(site.id, 'plan')
                    toast('info', `The plan for ${site.name} was exported.`)
                  },
                },
              ]}
            />

            {can(currentUser, 'upload-export') ? (
              <Link to={`/intake?site=${site.id}`}>
                <Button icon={<Upload size={14} />}>Upload answers</Button>
              </Link>
            ) : null}

            {plan ? (
              <Link to={`/sites/${site.id}/plan`}>
                <Button variant="primary" icon={<PencilLine size={14} />}>
                  Open the plan
                </Button>
              </Link>
            ) : canGenerate ? (
              <Button variant="primary" icon={<FilePlus2 size={14} />} onClick={onGenerate}>
                Produce the draft plan
              </Button>
            ) : null}
          </>
        }
      />

      <RecordLayout
        aside={
          <>
            <Card>
              <CardHeader eyebrow="Where it stands" title={meta.label} description={meta.meaning} />
              <p className="mt-2 text-xs text-fg-subtle">{meta.timing}</p>
              <div className="mt-4 border-t border-line pt-4">
                <ProcessRail current={meta.processStage} stages={PROCESS_STAGES} />
              </div>
            </Card>

            {plan ? (
              <CompletenessSummary findings={findings} mode={pastApproval ? 'carried' : 'gate'} />
            ) : null}

            {plan ? (
              <Card>
                <CardHeader
                  eyebrow="Coverage"
                  title={`${plan.coverage.percent}% automatic`}
                  description={`${plan.coverage.sectionsAutomatic} of ${plan.coverage.sectionsTotal} template sections completed with no human input.`}
                />
                <div className="mt-3">
                  <Progress
                    value={plan.coverage.percent}
                    tone={plan.coverage.percent >= 80 ? 'ok' : 'warn'}
                  />
                </div>
                {plan.coverage.provisional ? (
                  <p className="mt-2 text-xs text-warn">
                    Provisional. Several template sections still carry an unconfirmed treatment, and
                    what the target measures is not yet agreed. <Cite>item 21</Cite>
                  </p>
                ) : null}
              </Card>
            ) : null}

            {plan && plan.versions.length > 0 ? (
              <Card>
                <CardHeader eyebrow="Posture over time" title="Controls in place" />
                <div className="mt-3">
                  <PostureLine
                    points={[...plan.versions]
                      .reverse()
                      .map((version) => ({ label: version.number, value: version.controlsInPlace }))}
                  />
                </div>
                <p className="mt-2 text-xs text-fg-subtle">
                  Versions are retained rather than replaced, so a control absent in one version and
                  present in the next can be seen. <Cite>R38</Cite>
                </p>
              </Card>
            ) : null}

            <Card>
              <CardHeader eyebrow="Review cycle" title="Cadence and out-of-cycle reviews" />
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-fg-muted">Cycle</span>
                  <span className="font-mono tabular-nums text-fg">
                    {settings.reviewCycleMonths} months
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-fg-muted">Next review</span>
                  <span className="font-mono tabular-nums text-fg">
                    {formatDate(plan?.reviewDueAt)}
                  </span>
                </div>
              </div>
              {can(currentUser, 'start-review') ? (
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    icon={<RefreshCcw size={12} />}
                    onClick={() => setReviewing(true)}
                  >
                    Start a review
                  </Button>
                  {plan?.reviewDueAt ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        const result = confirmNoChange(site.id)
                        toast(
                          result.ok ? 'ok' : 'risk',
                          result.ok
                            ? 'Nothing changed. The review clock was reset.'
                            : result.reason,
                        )
                      }}
                    >
                      Nothing has changed
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </Card>
          </>
        }
      >
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'assessment', label: 'Assessment', count: tally.total || undefined },
            { id: 'outstanding', label: 'Outstanding', count: outstanding.length || undefined },
            { id: 'versions', label: 'Versions', count: plan?.versions.length },
            { id: 'activity', label: 'Activity', count: siteAudit.length || undefined },
          ]}
        />

        <TabPanel id="overview" active={tab}>
          <div className="flex flex-col gap-5">
            {site.siteType !== 'Warehouse' ? (
              <Notice tone="warn" title="Phase 1 produces plans for Warehouse sites only" cite="R03">
                This site is classified {site.siteType}. Site type is assigned by hand by the security
                team; the product reads the assigned type and will not produce a plan for it during
                this phase.
              </Notice>
            ) : null}

            {plan && plan.controlsNotReflected.length > 0 ? (
              <Notice
                tone="risk"
                title={`${plan.controlsNotReflected.length} assessed controls are not reflected in this plan`}
                cite="item 13"
              >
                Their rules target template sections that are not in force. Adopt the proposed
                sections on the Templates screen, or accept that these controls are not carried into
                the plan. They are listed rather than dropped quietly:{' '}
                <span className="ref">{plan.controlsNotReflected.slice(0, 12).join(', ')}</span>
                {plan.controlsNotReflected.length > 12
                  ? `, and ${plan.controlsNotReflected.length - 12} more.`
                  : '.'}
              </Notice>
            ) : null}

            {plan && plan.unmappedQuestions.length > 0 ? (
              <Notice
                tone="warn"
                title={`${plan.unmappedQuestions.length} questions have no rule`}
                cite="R48"
              >
                The rest of the plan was produced. A rule must be added under change control before
                this site's plan is approved:{' '}
                <span className="ref">{plan.unmappedQuestions.join(', ')}</span>
              </Notice>
            ) : null}

            {plan && plan.flaggedForReview.length > 0 ? (
              <Notice
                tone="info"
                title={`${plan.flaggedForReview.length} answers carry a comment that reads against the answer`}
                cite="item 19"
              >
                The answer governs and the plan follows it. These are flagged for the security team to
                review rather than reinterpreted.
                <ul className="mt-2 flex flex-col gap-1">
                  {plan.flaggedForReview.map((flag) => (
                    <li key={flag.questionRef} className="text-xs">
                      <QRef value={flag.questionRef} /> — {flag.reason}
                    </li>
                  ))}
                </ul>
              </Notice>
            ) : null}

            <Card>
              <CardHeader
                eyebrow="Site details"
                title="Held against the site record"
                description="These originate in the property system and reach the product through the assessment export. Known inaccuracies can be corrected here without preventing a plan being produced."
                actions={
                  can(currentUser, 'correct-site-details') ? (
                    <Button
                      size="sm"
                      icon={<PencilLine size={12} />}
                      onClick={() => setCorrecting(true)}
                    >
                      Correct a detail
                    </Button>
                  ) : null
                }
              />
              <div className="mt-4">
                <KeyValue
                  items={[
                    {
                      label: 'Property and lease code',
                      value: <span className="ref">{site.propertyCode}</span>,
                    },
                    { label: 'Site name', value: site.name },
                    {
                      label: 'Street address',
                      value: site.streetAddress || <span className="text-warn">Missing</span>,
                    },
                    { label: 'City', value: site.city },
                    {
                      label: 'State',
                      value: site.state || (
                        <span className="text-warn">
                          Missing — the plan carries a placeholder (R50)
                        </span>
                      ),
                    },
                    { label: 'Country', value: site.country },
                    { label: 'Business unit', value: site.businessUnit },
                    { label: 'Division', value: site.division },
                    { label: 'Site manager', value: site.siteManagerName },
                    { label: 'Line manager (ownership)', value: site.lineManagerName },
                  ]}
                />
              </div>

              {site.corrections.length > 0 ? (
                <div className="mt-5 border-t border-line pt-4">
                  <p className="eyebrow mb-2">Corrections recorded</p>
                  <ul className="flex flex-col gap-2">
                    {site.corrections.map((correction) => (
                      <li key={correction.id} className="text-xs text-fg-muted">
                        <span className="ref text-fg">{correction.field}</span>{' '}
                        “{correction.previousValue || '(empty)'}” became “{correction.newValue}” —{' '}
                        {correction.reason}. {correction.correctedBy},{' '}
                        {formatDateTime(correction.correctedAt)}.
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Card>

            <Card>
              <CardHeader eyebrow="Assessment" title="What the site reported" />
              <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Yes" value={tally.Yes} tone="ok" note="controls in place" />
                <Stat label="No" value={tally.No} tone="risk" note="gaps reported" />
                <Stat label="Not applicable" value={tally.NA} note="per-question treatment" />
                <Stat
                  label="Unanswered"
                  value={tally.unanswered}
                  tone={tally.unanswered > 0 ? 'warn' : 'neutral'}
                  note="placeholder, never a default"
                />
              </div>
              <div className="mt-4 border-t border-line pt-3 text-xs text-fg-subtle">
                Status: <span className="text-fg">{assessment?.status ?? 'not issued'}</span>
                {assessment?.acceptedAt ? (
                  <>
                    {' '}· accepted {formatDate(assessment.acceptedAt)} by {assessment.acceptedBy}
                  </>
                ) : null}
                {assessment?.returnedReason ? (
                  <>
                    {' '}· returned: <span className="text-warn">{assessment.returnedReason}</span>
                  </>
                ) : null}
              </div>
            </Card>
          </div>
        </TabPanel>

        <TabPanel id="assessment" active={tab}>
          <Card flush className="overflow-hidden">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line bg-surface-2 px-4 py-3">
              <div>
                <p className="eyebrow">Answers</p>
                <p className="mt-0.5 text-sm text-fg-muted">
                  {tally.total} questions. Attachments stay reachable as evidence and are not
                  inserted into the plan. <Cite>R05</Cite>
                </p>
              </div>
              <label className="min-w-44">
                <span className="field-label mb-1 block">Filter answers</span>
                <Select
                  value={answerFilter}
                  onChange={(event) => setAnswerFilter(event.target.value)}
                  className="h-8"
                >
                  <option value="all">All answers</option>
                  <option value="Yes">Yes only</option>
                  <option value="No">No only</option>
                  <option value="NA">Not applicable</option>
                  <option value="unanswered">Unanswered</option>
                  <option value="flagged">Flagged for review</option>
                </Select>
              </label>
            </div>

            <SampleDataNotice
              what="The questionnaire definition is a stand-in of the right size and shape."
              className="mx-4 mt-3"
            />

            {answers.length === 0 ? (
              <EmptyState
                title="No answers to show"
                description="Either none match the filter, or the questionnaire has not been issued."
              />
            ) : (
              <Table className="mt-3">
                <thead>
                  <tr>
                    <Th className="w-24">Question</Th>
                    <Th>Text</Th>
                    <Th className="w-24">Answer</Th>
                    <Th className="w-32">By when</Th>
                    <Th className="w-36">Responsible</Th>
                  </tr>
                </thead>
                <tbody>
                  {answers.map(({ answer, question }) => (
                    <Tr
                      key={answer.questionRef}
                      stripe={
                        answer.response === null
                          ? 'warn'
                          : answer.response === 'No'
                            ? question?.informational
                              ? 'neutral'
                              : 'risk'
                            : undefined
                      }
                    >
                      <Td>
                        <QRef value={answer.questionRef} />
                        <p className="mt-0.5 text-2xs text-fg-subtle">
                          {subsectionOf(answer.questionRef)}
                        </p>
                      </Td>
                      <Td>
                        <p className="text-sm text-fg">{question?.text ?? 'Unknown question'}</p>
                        {question?.informational ? (
                          <Badge tone="info" className="mt-1">
                            Informational — a No is a fact, not a gap
                          </Badge>
                        ) : null}
                        {answer.comment ? (
                          <p className="mt-1 text-xs text-fg-muted italic">“{answer.comment}”</p>
                        ) : null}
                        {answer.yesDetail ? (
                          <p className="mt-1 text-xs text-fg-muted">
                            {question?.yesDetailLabel}:{' '}
                            <span className="text-fg">{answer.yesDetail}</span>
                          </p>
                        ) : null}
                        {answer.attachmentName ? (
                          <p className="mt-1 flex items-center gap-1 text-xs text-brand">
                            <Download size={11} /> {answer.attachmentName}
                          </p>
                        ) : null}
                      </Td>
                      <Td>
                        <ResponsePill response={answer.response} />
                      </Td>
                      <Td className="font-mono text-xs tabular-nums">
                        {answer.response === 'No' && !question?.informational ? (
                          answer.remediationDate ? (
                            formatDate(answer.remediationDate)
                          ) : (
                            <span className="text-risk">Required</span>
                          )
                        ) : (
                          <span className="text-fg-subtle">—</span>
                        )}
                      </Td>
                      <Td className="text-xs text-fg-muted">
                        {answer.remediationOwner ??
                          (answer.response === 'No' && !question?.informational ? '—' : '')}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </TabPanel>

        <TabPanel id="outstanding" active={tab}>
          <Card flush>
            <div className="px-4 py-3">
              <CardHeader
                eyebrow="Outstanding items"
                title={`${outstanding.length} to close`}
                description={
                  plan
                    ? `${informationalCount(plan)} informational answers and ${rolledUpCount(plan)} dependent answers are excluded, because neither is a gap to be funded.`
                    : 'No plan has been produced for this site yet.'
                }
              />
            </div>
            {outstanding.length === 0 ? (
              <EmptyState
                title="Nothing outstanding"
                description="Either the site reported no gaps, or no plan has been produced yet."
              />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th className="w-24">Question</Th>
                    <Th>What is absent</Th>
                    <Th className="w-36">By when</Th>
                    <Th className="w-36">Responsible</Th>
                  </tr>
                </thead>
                <tbody>
                  {outstanding.map((item) => (
                    <Tr key={item.questionRef} stripe={item.remediationDate ? 'warn' : 'risk'}>
                      <Td>
                        <QRef value={item.questionRef} />
                      </Td>
                      <Td className="text-sm">{item.questionText}</Td>
                      <Td className="font-mono text-xs tabular-nums">
                        {item.remediationDate ? (
                          formatDate(item.remediationDate)
                        ) : (
                          <span className="text-risk">Required before approval</span>
                        )}
                      </Td>
                      <Td className="text-xs text-fg-muted">{item.remediationOwner ?? '—'}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </TabPanel>

        <TabPanel id="versions" active={tab}>
          <Card flush>
            <div className="px-4 py-3">
              <CardHeader
                eyebrow="Versions"
                title="Every version is retained"
                description="Versions are added, never overwritten. The editable version in the platform is always the authoritative copy; published PDFs are copies taken from it."
              />
            </div>
            {!plan || plan.versions.length === 0 ? (
              <EmptyState
                title="No versions yet"
                description="A version is created when the draft is produced."
              />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th className="w-20">Version</Th>
                    <Th className="w-36">Produced</Th>
                    <Th className="w-28">Status</Th>
                    <Th align="right" className="w-28">
                      Controls
                    </Th>
                    <Th align="right" className="w-24">
                      Open
                    </Th>
                    <Th>Approval and publication</Th>
                  </tr>
                </thead>
                <tbody>
                  {plan.versions.map((version) => (
                    <Tr key={version.id} stripe={version.publishedAt ? 'ok' : 'neutral'}>
                      <Td className="ref text-fg">v{version.number}</Td>
                      <Td className="text-xs text-fg-muted">{formatDate(version.createdAt)}</Td>
                      <Td>
                        <Badge
                          tone={version.publishedAt ? 'ok' : version.approvedAt ? 'info' : 'neutral'}
                        >
                          {version.publishedAt
                            ? 'Published'
                            : version.approvedAt
                              ? 'Approved'
                              : 'Draft'}
                        </Badge>
                      </Td>
                      <Td align="right" className="font-mono text-xs">
                        {version.controlsInPlace}
                      </Td>
                      <Td align="right" className="font-mono text-xs">
                        {version.outstandingCount}
                      </Td>
                      <Td className="text-xs text-fg-muted">
                        {version.approvedBy ? (
                          <>
                            Approved by {version.approvedBy}
                            {version.approvedByRole ? `, ${version.approvedByRole}` : ''} on{' '}
                            {formatDate(version.approvedAt)}.
                          </>
                        ) : (
                          'Not yet approved.'
                        )}
                        {version.publishedPath ? (
                          <p className="mt-1 break-words text-fg-subtle">{version.publishedPath}</p>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </TabPanel>

        <TabPanel id="activity" active={tab}>
          <Card flush>
            <div className="px-4 py-3">
              <CardHeader
                eyebrow="Activity record"
                title="The evidence trail for this site"
                description="Production, edits, completeness checks, approvals and publications, with the user and the time."
              />
            </div>
            <AuditTable events={siteAudit} sites={sites} showSite={false} />
          </Card>
        </TabPanel>
      </RecordLayout>

      {/*
        Approval and publication happen on their own screens. The record points at
        them rather than offering a one-click approve: PRD §4 Stage 7 makes this a
        single accountable act, and what makes one step defensible is the
        accountability record the approval screen puts in front of the approver.
      */}
      {plan && plan.status === 'pending-approval' && can(currentUser, 'approve-plan') ? (
        <div className="sticky bottom-4 mt-5 flex justify-end">
          <Card className="flex flex-wrap items-center gap-3 shadow-float">
            <p className="text-sm text-fg">This draft is complete and awaiting approval.</p>
            <Link to={`/sites/${site.id}/approve`}>
              <Button variant="primary" icon={<FileCheck2 size={14} />}>
                Review for approval
              </Button>
            </Link>
          </Card>
        </div>
      ) : null}

      {plan && plan.status === 'approved' && can(currentUser, 'publish-plan') ? (
        <div className="sticky bottom-4 mt-5 flex justify-end">
          <Card className="flex flex-wrap items-center gap-3 shadow-float">
            <p className="text-sm text-fg">Approved. Publish to start the review clock.</p>
            <Link to={`/sites/${site.id}/publish`}>
              <Button variant="primary" icon={<Send size={14} />}>
                Publish
              </Button>
            </Link>
          </Card>
        </div>
      ) : null}

      <CorrectionModal
        open={correcting}
        siteName={site.name}
        propertyCode={site.propertyCode}
        onClose={() => setCorrecting(false)}
        onSubmit={(field, value, reason) => {
          const result = correctSiteDetail(site.id, field, value, reason)
          toast(
            result.ok ? 'ok' : 'risk',
            result.ok ? 'The correction was recorded.' : result.reason,
          )
          if (result.ok) setCorrecting(false)
        }}
      />

      <Modal
        open={reviewing}
        onClose={() => setReviewing(false)}
        title={`Start a review for ${site.name}`}
        description={`${site.propertyCode} · outside the normal cycle, following a material change at the site, lessons from an incident, or a new customer requirement such as a change of certification level.`}
        footer={
          <>
            <Button onClick={() => setReviewing(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const result = startReview(site.id, 'Started from the site record.')
                toast(result.ok ? 'ok' : 'risk', result.ok ? 'A review was started.' : result.reason)
                setReviewing(false)
              }}
            >
              Start the review
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-muted">
          The assessment returns to the site for completion and follows the same route as an annual
          review. The existing published plan stays in place until a new version is approved.{' '}
          <Cite>R41</Cite>
        </p>
      </Modal>
    </>
  )
}

const CORRECTABLE = [
  { field: 'name', label: 'Site name' },
  { field: 'streetAddress', label: 'Street address' },
  { field: 'city', label: 'City' },
  { field: 'state', label: 'State' },
  { field: 'businessUnit', label: 'Business unit' },
  { field: 'siteManagerName', label: 'Site manager' },
] as const

function CorrectionModal({
  open,
  siteName,
  propertyCode,
  onClose,
  onSubmit,
}: {
  open: boolean
  siteName: string
  propertyCode: string
  onClose: () => void
  onSubmit: (field: (typeof CORRECTABLE)[number]['field'], value: string, reason: string) => void
}) {
  const [field, setField] = useState<(typeof CORRECTABLE)[number]['field']>('state')
  const [value, setValue] = useState('')
  const [reason, setReason] = useState('')

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Correct a detail for ${siteName}`}
      description={`${propertyCode} · the property records are known to contain occasional errors. Correction is a normal part of the product rather than a workaround, and every correction is recorded.`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!value.trim() || !reason.trim()}
            onClick={() => onSubmit(field, value.trim(), reason.trim())}
          >
            Record the correction
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Detail">
          <Select value={field} onChange={(event) => setField(event.target.value as typeof field)}>
            {CORRECTABLE.map((item) => (
              <option key={item.field} value={item.field}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Correct value">
          <Input value={value} onChange={(event) => setValue(event.target.value)} />
        </Field>
        <Field
          label="Reason"
          hint="Recorded against the correction so the change is defensible at audit."
        >
          <Input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Property record shows the previous tenancy"
          />
        </Field>
      </div>
    </Modal>
  )
}
