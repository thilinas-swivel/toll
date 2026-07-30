import { RefreshCcw, Check } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { reviewsDue } from '@/store/selectors'
import { visibleSites, can } from '@/lib/permissions'
import { daysUntil, formatDate, relativeDays } from '@/lib/dates'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Cite,
  EmptyState,
  Notice,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from '@/components/ui'
import { SiteLink, StageBadge } from '@/components/domain'

/**
 * The review cycle (WS10) — R40, R41, R42.
 *
 * The default cycle is annual. A review in which nothing has changed is a brief
 * confirmation; where answers change, the plan is produced again as a new version.
 * Previous versions are retained rather than replaced.
 *
 * The reminder channel is not yet decided (item 5), so this screen shows what
 * would be sent and to whom without claiming it has been.
 */

export default function Reviews() {
  const { sites, plans, currentUser, settings, startReview, confirmNoChange, toast } = useAppStore()
  const scoped = visibleSites(currentUser, sites)
  const scopedPlans = plans.filter((plan) => scoped.some((site) => site.id === plan.siteId))
  const rows = reviewsDue(scopedPlans, scoped)

  const overdue = rows.filter((row) => daysUntil(row.dueAt) < 0)
  const dueSoon = rows.filter(
    (row) => daysUntil(row.dueAt) >= 0 && daysUntil(row.dueAt) <= settings.reminderLeadDays,
  )
  const later = rows.filter((row) => daysUntil(row.dueAt) > settings.reminderLeadDays)
  const noPlan = scoped.filter((site) => !plans.some((plan) => plan.siteId === site.id))

  const groups = [
    { key: 'overdue', title: 'Overdue', rows: overdue, tone: 'risk' as const, note: 'Counts the site as non-compliant in reporting.' },
    { key: 'due', title: 'Review due', rows: dueSoon, tone: 'warn' as const, note: 'A reminder is issued automatically.' },
    { key: 'later', title: 'Inside the cycle', rows: later, tone: 'ok' as const, note: 'No action needed yet.' },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Reporting"
        title="Review cycle"
        description="When each site is next due to confirm its assessment, and what happens when it does."
        meta={
          <>
            <Badge tone="neutral" mono>
              {settings.reviewCycleMonths}-month cycle
            </Badge>
            <Badge tone="neutral" mono>
              {settings.reminderLeadDays}-day reminder lead
            </Badge>
            <Cite>R40</Cite>
            <Cite>R42</Cite>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <Card>
          <div className="grid gap-6 sm:grid-cols-4">
            <Stat label="Overdue" value={overdue.length} tone={overdue.length > 0 ? 'risk' : 'ok'} note="past the cycle" />
            <Stat label="Due soon" value={dueSoon.length} tone={dueSoon.length > 0 ? 'warn' : 'ok'} note="inside the reminder window" />
            <Stat label="Inside the cycle" value={later.length} tone="ok" note="nothing to do" />
            <Stat label="No plan yet" value={noPlan.length} note="not in the review cycle at all" />
          </div>
        </Card>

        {settings.reminderChannel === 'undecided' ? (
          <Notice tone="warn" title="No reminder channel has been chosen" cite="item 5">
            Which service delivers review reminders, and to whom they are addressed, is still to be
            settled — Toll email, the assessment platform's own notifications, or another channel.
            The dates below are correct; nothing is being sent.
          </Notice>
        ) : null}

        {groups.map((group) => (
          <Card key={group.key} flush>
            <div className="px-4 py-3">
              <CardHeader
                eyebrow={group.title}
                title={`${group.rows.length} ${group.rows.length === 1 ? 'site' : 'sites'}`}
                description={group.note}
              />
            </div>
            {group.rows.length === 0 ? (
              <EmptyState title={`No sites ${group.title.toLowerCase()}`} />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Site</Th>
                    <Th className="w-48">Stage</Th>
                    <Th className="w-36">Due</Th>
                    <Th className="w-32">That is</Th>
                    <Th align="right" className="w-84">
                      Action
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((row) => (
                    <Tr key={row.site.id} stripe={group.tone}>
                      <Td>
                        <SiteLink siteId={row.site.id}>{row.site.name}</SiteLink>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-subtle">
                          <span className="ref">{row.site.propertyCode}</span>
                          {row.site.division}
                        </p>
                      </Td>
                      <Td>
                        <StageBadge stage={row.site.stage} />
                      </Td>
                      <Td className="font-mono text-xs tabular-nums text-fg">{formatDate(row.dueAt)}</Td>
                      <Td className="text-xs text-fg-muted">{relativeDays(row.dueAt)}</Td>
                      <Td align="right">
                        {can(currentUser, 'start-review') ? (
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button
                              size="sm"
                              icon={<Check size={12} />}
                              onClick={() => {
                                const result = confirmNoChange(row.site.id)
                                toast(
                                  result.ok ? 'ok' : 'risk',
                                  result.ok
                                    ? `${row.site.name} confirmed nothing has changed. The clock was reset.`
                                    : result.reason,
                                )
                              }}
                            >
                              Nothing changed
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              icon={<RefreshCcw size={12} />}
                              onClick={() => {
                                const result = startReview(row.site.id, 'Started from the review screen.')
                                toast(
                                  result.ok ? 'ok' : 'risk',
                                  result.ok
                                    ? `A review was started for ${row.site.name}.`
                                    : result.reason,
                                )
                              }}
                            >
                              Start a review
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-fg-subtle">View only</span>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        ))}

        <Card>
          <CardHeader
            eyebrow="How a review runs"
            title="Two routes, one gate"
            description="A review in which nothing has changed is a brief confirmation and the timer resets. Where something has changed, the assessment is updated and the plan is produced again as a new version — previous versions are retained, so it stays possible to see that a control was absent in one version and present in the next."
          />
          <p className="mt-3 text-xs text-fg-subtle">
            The security team can also start a review at any point outside the normal cycle: after an
            incident, a material change at a site, or a change in what a customer requires such as
            moving from one certification level to another. <Cite>R41</Cite>
          </p>
        </Card>
      </div>
    </>
  )
}
