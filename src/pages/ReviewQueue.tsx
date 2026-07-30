import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCheck, FilePlus2, Undo2 } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { tallyAnswers } from '@/store/selectors'
import { formatDate } from '@/lib/dates'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Cite,
  EmptyState,
  Field,
  Modal,
  Table,
  Tabs,
  Td,
  Textarea,
  Th,
  Tr,
} from '@/components/ui'
import { ResponsePill, SiteLink, StageBadge } from '@/components/domain'

/**
 * The assessment review gate — PRD §4 Stage 3.
 *
 * Acceptance is what triggers everything that follows: a plan can only be
 * produced from an assessment that has passed review, and nothing is ever
 * produced from a draft or a returned assessment (operating rule 2).
 */

type TabId = 'submitted' | 'accepted'

export default function ReviewQueue() {
  const { sites, assessments, plans, acceptAssessment, returnAssessment, generatePlan, toast } =
    useAppStore()
  const [tab, setTab] = useState<TabId>('submitted')
  const [returning, setReturning] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const rows = assessments
    .map((assessment) => ({
      assessment,
      site: sites.find((site) => site.id === assessment.siteId),
      plan: plans.find((plan) => plan.siteId === assessment.siteId),
    }))
    .filter((row) => Boolean(row.site))

  const submitted = rows.filter((row) => row.assessment.status === 'submitted')
  const accepted = rows.filter(
    (row) => row.assessment.status === 'accepted' && !row.plan,
  )

  const visible = tab === 'submitted' ? submitted : accepted
  const returningSite = returning ? sites.find((site) => site.id === returning) : undefined

  return (
    <>
      <PageHeader
        eyebrow="Daily work"
        title="Assessment review"
        description="Accept or return completed questionnaires. Acceptance is the gate: a plan can only be produced from an assessment that has passed review."
        meta={
          <>
            <Cite>operating rule 2</Cite>
            <Badge tone="warn" mono>
              {submitted.length} awaiting review
            </Badge>
            <Badge tone="info" mono>
              {accepted.length} accepted, no plan yet
            </Badge>
          </>
        }
      />

      <div className="flex flex-col gap-4">
        <Tabs
          active={tab}
          onChange={(next) => setTab(next as TabId)}
          tabs={[
            { id: 'submitted', label: 'Awaiting review', count: submitted.length },
            { id: 'accepted', label: 'Accepted, plan not produced', count: accepted.length },
          ]}
        />

        <Card flush>
          {visible.length === 0 ? (
            <EmptyState
              title={tab === 'submitted' ? 'Nothing awaiting review' : 'Every accepted assessment has a plan'}
              description={
                tab === 'submitted'
                  ? 'Submitted assessments appear here for a reviewer to accept or return.'
                  : 'Accepted assessments with no plan yet appear here so none is left behind.'
              }
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Site</Th>
                  <Th className="w-24">Type</Th>
                  <Th className="w-48">Stage</Th>
                  <Th className="w-52">Answers</Th>
                  <Th className="w-32">Submitted</Th>
                  <Th align="right" className="w-64">
                    Action
                  </Th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ assessment, site }) => {
                  if (!site) return null
                  const tally = tallyAnswers(assessment)
                  const isWarehouse = site.siteType === 'Warehouse'

                  return (
                    <Tr key={assessment.id} stripe={isWarehouse ? 'warn' : 'neutral'}>
                      <Td>
                        <SiteLink siteId={site.id}>{site.name}</SiteLink>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-subtle">
                          <span className="ref">{site.propertyCode}</span>
                          {site.division}
                        </p>
                      </Td>
                      <Td>
                        <Badge tone={isWarehouse ? 'brand' : 'neutral'}>{site.siteType}</Badge>
                      </Td>
                      <Td>
                        <StageBadge stage={site.stage} />
                      </Td>
                      <Td>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="ref text-fg-muted">{tally.total}</span>
                          <ResponsePill response="Yes" />
                          <span className="ref text-fg-muted">{tally.Yes}</span>
                          <ResponsePill response="No" />
                          <span className="ref text-fg-muted">{tally.No}</span>
                          <ResponsePill response="NA" />
                          <span className="ref text-fg-muted">{tally.NA}</span>
                        </div>
                        {tally.unanswered > 0 ? (
                          <p className="mt-1 text-xs text-warn">
                            {tally.unanswered} unanswered — each becomes a visible placeholder
                          </p>
                        ) : null}
                      </Td>
                      <Td className="text-xs text-fg-muted">{formatDate(assessment.submittedAt)}</Td>
                      <Td align="right">
                        <div className="flex justify-end gap-2">
                          {tab === 'submitted' ? (
                            <>
                              <Button
                                size="sm"
                                icon={<Undo2 size={12} />}
                                onClick={() => {
                                  setReturning(site.id)
                                  setReason('')
                                }}
                              >
                                Return
                              </Button>
                              <Button
                                size="sm"
                                variant="primary"
                                icon={<CheckCheck size={12} />}
                                onClick={() => {
                                  const result = acceptAssessment(site.id)
                                  toast(
                                    result.ok ? 'ok' : 'risk',
                                    result.ok
                                      ? `The assessment for ${site.name} was accepted.`
                                      : result.reason,
                                  )
                                }}
                              >
                                Accept
                              </Button>
                            </>
                          ) : (
                            <>
                              <Link to={`/sites/${site.id}`}>
                                <Button size="sm">Open record</Button>
                              </Link>
                              <Button
                                size="sm"
                                variant="primary"
                                icon={<FilePlus2 size={12} />}
                                disabled={!isWarehouse}
                                title={
                                  isWarehouse
                                    ? undefined
                                    : 'Phase 1 produces plans for Warehouse sites only (R03)'
                                }
                                onClick={() => {
                                  const result = generatePlan(site.id)
                                  toast(
                                    result.ok ? 'ok' : 'risk',
                                    result.ok
                                      ? `A draft plan was produced for ${site.name}.`
                                      : `${result.reason}${result.detail ? ` (${result.detail})` : ''}`,
                                  )
                                }}
                              >
                                Produce plan
                              </Button>
                            </>
                          )}
                        </div>
                      </Td>
                    </Tr>
                  )
                })}
              </tbody>
            </Table>
          )}
        </Card>

        <Card>
          <CardHeader
            eyebrow="Note"
            title="Delegated questions are still one record"
            description="Questions may be delegated to colleagues, and that continues to work as it does today. The product treats the accepted assessment as one completed record regardless of who answered each question."
          />
          <p className="mt-2 text-xs text-fg-subtle">
            <Cite>R07</Cite>
          </p>
        </Card>
      </div>

      {/*
        The modal names the site. Every row in this queue carries an identical
        Return button, and this action sends the assessment back to a site manager
        — so a mis-click has to be visible before it is confirmed, not after.
      */}
      <Modal
        open={Boolean(returning)}
        onClose={() => setReturning(null)}
        title={
          returningSite
            ? `Return the assessment for ${returningSite.name}`
            : 'Return the assessment for correction'
        }
        description={`${returningSite ? `${returningSite.propertyCode} · ` : ''}The site manager is asked to correct and resubmit. Nothing is produced from a returned assessment.`}
        footer={
          <>
            <Button onClick={() => setReturning(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={!reason.trim()}
              onClick={() => {
                if (!returning) return
                const result = returnAssessment(returning, reason.trim())
                toast(result.ok ? 'warn' : 'risk', result.ok ? 'The assessment was returned.' : result.reason)
                setReturning(null)
              }}
            >
              Return it
            </Button>
          </>
        }
      >
        <Field label="What needs correcting" hint="Recorded on the activity trail and shown to the site.">
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Question 9.3.1 conflicts with the attached camera coverage plan."
          />
        </Field>
      </Modal>
    </>
  )
}
