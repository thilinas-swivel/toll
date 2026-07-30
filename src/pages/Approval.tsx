import { useNavigate, useParams, Link } from 'react-router-dom'
import { FileCheck2, ShieldCheck } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { assessmentForSite, openItemCount, planForSite } from '@/store/selectors'
import { can } from '@/lib/permissions'
import { formatDate } from '@/lib/dates'
import { PageHeader } from '@/components/shell'
import { Badge, Button, Card, CardHeader, Cite, KeyValue, Notice, Stat } from '@/components/ui'
import { PlanStatusBadge, RiskBadge } from '@/components/domain'
import { CompletenessPanel } from '@/components/CompletenessPanel'
import NotFound from './NotFound'

/**
 * Approval — PRD §4 Stage 7.
 *
 * Approval is a single step rather than a chain. Multi-stage approval was
 * considered and set aside: with several hundred sites to work through, each
 * additional stage multiplies the waiting time, and a single accountable approver
 * supported by a complete record provides the same assurance.
 *
 * The accountability split is stated on this screen because it is what makes the
 * single step defensible — accuracy of the answers rests with the site manager,
 * approval rests with the security team, and the site manager's line manager
 * separately holds ownership accountability for the site having a current plan.
 */

export default function Approval() {
  const { siteId = '' } = useParams()
  const navigate = useNavigate()
  const store = useAppStore()
  const { sites, plans, assessments, currentUser, approvePlan, toast } = store

  const site = sites.find((candidate) => candidate.id === siteId)
  const plan = planForSite(plans, siteId)
  const assessment = assessmentForSite(assessments, siteId)

  if (!site) return <NotFound title="That site does not exist" />
  if (!plan) return <NotFound title="No plan has been produced for this site" />

  if (!can(currentUser, 'approve-plan')) {
    return (
      <NotFound
        title="Only the approval role can approve or publish"
        description="A security team reviewer can review drafts and accept assessments, but approval sits with a nominated authority in Group Security."
      />
    )
  }

  const findings = store.completeness(plan.id)
  const version = plan.versions[0]
  const alreadyApproved = plan.status === 'approved' || plan.status === 'published'

  return (
    <>
      <PageHeader
        eyebrow={`${site.propertyCode} · ${site.division}`}
        title={`Approve the plan for ${site.name}`}
        description="One approval turns a draft into an approved plan. The approver's name, role and the date are recorded permanently against that version."
        meta={
          <>
            <PlanStatusBadge status={plan.status} />
            <Badge tone="neutral" mono>
              v{version?.number ?? '0.1'}
            </Badge>
            <RiskBadge rating={plan.riskRating} />
            <Cite>R30</Cite>
            <Cite>R31</Cite>
          </>
        }
        actions={
          <>
            <Link to={`/sites/${site.id}/plan`}>
              <Button>Open the draft</Button>
            </Link>
            {alreadyApproved ? (
              <Link to={`/sites/${site.id}/publish`}>
                <Button variant="primary">Publish</Button>
              </Link>
            ) : (
              <Button
                variant="primary"
                icon={<FileCheck2 size={14} />}
                disabled={findings.length > 0}
                title={
                  findings.length > 0
                    ? `${findings.length} ${findings.length === 1 ? 'item is' : 'items are'} outstanding. The completeness check has to pass before a plan can be approved.`
                    : undefined
                }
                onClick={() => {
                  const result = approvePlan(plan.id)
                  if (result.ok) {
                    toast('ok', `Version ${version?.number ?? ''} was approved.`)
                    navigate(`/sites/${site.id}/publish`)
                  } else {
                    toast('risk', result.reason)
                  }
                }}
              >
                Approve version {version?.number ?? '0.1'}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex flex-col gap-5">
          <CompletenessPanel findings={findings} />

          <Card>
            <CardHeader
              eyebrow="What is being approved"
              title="The draft as it stands"
              description="Approval covers this version of the plan. Later changes are made in the platform and the plan is republished, never edited in the published copy."
            />
            <div className="mt-4 grid gap-6 sm:grid-cols-4">
              <Stat
                label="Controls in place"
                value={version?.controlsInPlace ?? 0}
                tone="ok"
                note="questions answered Yes"
              />
              <Stat
                label="Open items"
                value={openItemCount(plan)}
                tone={openItemCount(plan) > 0 ? 'warn' : 'ok'}
                note="each with a date"
              />
              <Stat
                label="Automatic"
                value={plan.coverage.percent}
                unit="%"
                tone={plan.coverage.percent >= 80 ? 'ok' : 'warn'}
                note="of template sections"
              />
              <Stat label="Risk band" value={plan.riskRating.band} note={`score ${plan.riskRating.score}`} />
            </div>
          </Card>

          <Card>
            <CardHeader eyebrow="Accountability" title="Who is accountable for what" />
            <div className="mt-4">
              <KeyValue
                items={[
                  {
                    label: 'Accuracy of the answers',
                    value: `${site.siteManagerName}, site manager`,
                  },
                  {
                    label: 'Approval of the plan',
                    value: `${currentUser?.name ?? '—'}, ${currentUser?.jobTitle ?? ''}`,
                  },
                  {
                    label: 'Ownership of the site having a current plan',
                    value: `${site.lineManagerName}, line manager`,
                  },
                  {
                    label: 'Assessment accepted',
                    value: `${formatDate(assessment?.acceptedAt)} by ${assessment?.acceptedBy ?? '—'}`,
                  },
                ]}
              />
            </div>
            <p className="mt-4 border-t border-line pt-3 text-sm text-fg-muted">
              Where the framework owner and the approver are different people, nobody approves work
              they completed themselves. The framework owner writes the rules; the approver approves
              individual plans. <Cite>PRD §6.1</Cite>
            </p>
          </Card>

          {plan.unmappedQuestions.length > 0 ? (
            <Notice
              tone="risk"
              title={`${plan.unmappedQuestions.length} questions still have no rule`}
              cite="R48"
            >
              A rule must be added under change control before this site's plan is approved.
            </Notice>
          ) : null}
        </div>

        <aside className="flex flex-col gap-5">
          <Card className={findings.length === 0 ? 'border-ok-line' : 'border-risk-line'}>
            <CardHeader
              eyebrow="Gate"
              title={findings.length === 0 ? 'Clear to approve' : 'Blocked'}
              description={
                findings.length === 0
                  ? 'Every condition for approval is met.'
                  : `${findings.length} items must be resolved first. Approval cannot proceed.`
              }
            />
          </Card>

          <Card>
            <CardHeader eyebrow="Why one step" title="A single accountable approver" />
            <p className="mt-2 text-sm text-fg-muted">
              With several hundred sites to work through, each additional approval stage multiplies
              the waiting time. A single accountable approver supported by a complete record provides
              the same assurance — which is why the activity trail is treated as evidence rather than
              a log.
            </p>
          </Card>

          {alreadyApproved && version?.approvedBy ? (
            <Card className="border-ok-line bg-ok-soft">
              <div className="flex items-start gap-3">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-ok" />
                <div>
                  <p className="text-sm font-semibold text-fg">Approved</p>
                  <p className="mt-1 text-sm text-fg-muted">
                    {version.approvedBy}
                    {version.approvedByRole ? `, ${version.approvedByRole}` : ''}, on{' '}
                    {formatDate(version.approvedAt)}.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </>
  )
}
