import { Link, useParams } from 'react-router-dom'
import { CalendarClock, CheckCircle2, FileDown, FolderTree, Send } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { planForSite } from '@/store/selectors'
import { can } from '@/lib/permissions'
import { addMonths, formatDate, formatDateTime, relativeDays, todayIso } from '@/lib/dates'
import { PageHeader } from '@/components/shell'
import { Badge, Button, Card, CardHeader, Cite, KeyValue, Notice } from '@/components/ui'
import { PlanStatusBadge } from '@/components/domain'
import NotFound from './NotFound'

/**
 * Publication and the start of the review cycle — PRD §4 Stage 8.
 *
 * On approval the system produces a PDF for distribution and printing, including
 * the response procedures and appendices a site needs to be able to pick up during
 * an incident. The PDF is placed on the Group Security intranet under Site
 * Resources, organised by division rather than one entry per site.
 *
 * The editable version in the platform remains the authoritative copy. Published
 * PDFs are copies taken from it: changes are made in the platform and the plan is
 * republished, never edited in the published copy (R35).
 */

export default function Publish() {
  const { siteId = '' } = useParams()
  const { sites, plans, currentUser, settings, publishPlan, toast } = useAppStore()

  const site = sites.find((candidate) => candidate.id === siteId)
  const plan = planForSite(plans, siteId)

  if (!site) return <NotFound title="That site does not exist" />
  if (!plan) return <NotFound title="No plan has been produced for this site" />

  if (!can(currentUser, 'publish-plan')) {
    return (
      <NotFound
        title="Only the approval role can publish"
        description="Publishing is restricted to users holding the security team approval role."
      />
    )
  }

  const version = plan.versions[0]
  const published = plan.status === 'published'
  const proposedPath = `${settings.intranetRoot} / ${site.division} / ${site.name} — SMP v${version?.number ?? '1.0'}.pdf`
  const projectedReview = plan.reviewDueAt ?? addMonths(todayIso(), settings.reviewCycleMonths)

  return (
    <>
      <PageHeader
        eyebrow={`${site.propertyCode} · ${site.division}`}
        title={published ? `Published — ${site.name}` : `Publish the plan for ${site.name}`}
        description={
          published
            ? 'The PDF is available on the intranet and the editable version in the platform is current.'
            : 'Publishing produces the distribution PDF, files it by division, and starts the review clock.'
        }
        meta={
          <>
            <PlanStatusBadge status={plan.status} />
            <Badge tone="neutral" mono>
              v{version?.number ?? '1.0'}
            </Badge>
            <Cite>R33</Cite>
            <Cite>R34</Cite>
            <Cite>R35</Cite>
          </>
        }
        actions={
          <>
            <Link to={`/sites/${site.id}`}>
              <Button>Site record</Button>
            </Link>
            {published ? (
              <Button icon={<FileDown size={14} />} disabled title="The published PDF is a copy taken from the platform version">
                Published PDF
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={<Send size={14} />}
                onClick={() => {
                  const result = publishPlan(plan.id)
                  toast(
                    result.ok ? 'ok' : 'risk',
                    result.ok
                      ? `Version ${version?.number ?? ''} was published and filed under ${site.division}.`
                      : result.reason,
                  )
                }}
              >
                Publish version {version?.number ?? '1.0'}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex flex-col gap-5">
          {published ? (
            <Card className="border-ok-line bg-ok-soft">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-ok" />
                <div className="min-w-0">
                  <h2 className="text-md font-semibold text-fg">
                    Version {version?.number} is published
                  </h2>
                  <p className="mt-1 text-sm text-fg-muted">
                    Published {formatDateTime(version?.publishedAt)}. The site's status is current and
                    the review clock is running.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader
              eyebrow="What publishing does"
              title="Three things, in order"
              description="Each is a requirement in Appendix A, not a convenience."
            />
            <ol className="mt-4 flex flex-col gap-4">
              {[
                {
                  n: 1,
                  icon: <FileDown size={15} />,
                  title: 'Produce the distribution PDF',
                  body: 'Including the response procedures and appendices a site needs to be able to pick up during an incident.',
                  cite: 'R33',
                },
                {
                  n: 2,
                  icon: <FolderTree size={15} />,
                  title: 'File it on the intranet by division',
                  body: 'Under Site Resources, organised by division rather than one entry per site. Placing it there by hand is acceptable during this phase; an automated route is a later improvement.',
                  cite: 'R34 · item 6',
                },
                {
                  n: 3,
                  icon: <CalendarClock size={15} />,
                  title: 'Start the review clock',
                  body: `The site's status becomes current and a ${settings.reviewCycleMonths}-month timer starts. When it expires the site is prompted to confirm whether anything has changed.`,
                  cite: 'R40 · R42',
                },
              ].map((step) => (
                <li key={step.n} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-fg-muted">
                    {step.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
                      {step.title} <Cite>{step.cite}</Cite>
                    </p>
                    <p className="mt-0.5 text-sm text-fg-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <CardHeader eyebrow="Where it will be filed" title="Intranet location" />
            <p className="mt-3 rounded-sm border border-line bg-surface-2 px-3 py-2 font-mono text-xs break-words text-fg">
              {version?.publishedPath ?? proposedPath}
            </p>
            <p className="mt-2 text-xs text-fg-subtle">
              How the PDF reaches the intranet, and which location is used, is still to be settled.
              Manual placement is acceptable this phase. <Cite>item 6</Cite>
            </p>
          </Card>

          <Notice tone="info" title="The platform copy stays authoritative" cite="R35">
            The version held in the platform remains the original at all times. Published PDFs are
            copies. Changes are made in the platform and the plan is republished — never edited in the
            published copy. Attachments remain downloadable from the site record so reviewers can
            still reach the supporting evidence.
          </Notice>
        </div>

        <aside className="flex flex-col gap-5">
          <Card>
            <CardHeader eyebrow="This version" title={`v${version?.number ?? '1.0'}`} />
            <div className="mt-3">
              <KeyValue
                items={[
                  { label: 'Approved by', value: version?.approvedBy ?? '—' },
                  { label: 'Role', value: version?.approvedByRole ?? '—' },
                  { label: 'Approved', value: formatDate(version?.approvedAt) },
                  { label: 'Published', value: formatDate(version?.publishedAt) },
                  { label: 'Controls in place', value: version?.controlsInPlace ?? 0 },
                  { label: 'Open items', value: version?.outstandingCount ?? 0 },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader eyebrow="Review cycle" title={`${settings.reviewCycleMonths} months`} />
            <div className="mt-3 flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-fg-muted">Next review</span>
                <span className="font-mono tabular-nums text-fg">{formatDate(projectedReview)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-fg-muted">That is</span>
                <span className="text-fg">{relativeDays(projectedReview)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-fg-muted">Reminder lead</span>
                <span className="font-mono tabular-nums text-fg">
                  {settings.reminderLeadDays} days
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-fg-muted">Reminder channel</span>
                <span className="text-fg">
                  {settings.reminderChannel === 'undecided' ? (
                    <span className="text-warn">Undecided</span>
                  ) : (
                    settings.reminderChannel
                  )}
                </span>
              </div>
            </div>
            <p className="mt-3 border-t border-line pt-3 text-xs text-fg-subtle">
              The length of the cycle is a setting, so governance can move between twelve and
              twenty-four months without a change to the software. <Cite>R42</Cite>
            </p>
          </Card>
        </aside>
      </div>
    </>
  )
}
