import { Link } from 'react-router-dom'
import { ArrowUpRight, TriangleAlert } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { openDecisions, rollUpOutstanding, summariseEstate } from '@/store/selectors'
import { visibleSites } from '@/lib/permissions'
import { PageHeader } from '@/components/shell'
import { BarList, Donut, StackedBar } from '@/components/charts'
import { Badge, Card, CardHeader, Cite, Stat, Table, Td, Th, Tr } from '@/components/ui'
import { RagDot, SiteLink, StageBadge } from '@/components/domain'
import { pct } from '@/lib/util'

/**
 * Estate reporting (WS11).
 *
 * The reporting answers the two questions PRD §9.2 sets: where the estate stands,
 * and what remains outstanding across it. The second is the one that changes
 * decisions — if fifty sites report inadequate camera coverage, that is one
 * purchasing decision rather than fifty.
 */

export default function Dashboard() {
  const { sites, plans, currentUser, settings } = useAppStore()
  const scoped = visibleSites(currentUser, sites)
  const summary = summariseEstate(scoped)
  const outstanding = rollUpOutstanding(
    plans.filter((plan) => scoped.some((site) => site.id === plan.siteId)),
    scoped,
  )
  const decisions = openDecisions(settings)

  const rag = {
    green: summary.byStage.filter((row) => row.rag === 'green').reduce((n, row) => n + row.count, 0),
    amber: summary.byStage.filter((row) => row.rag === 'amber').reduce((n, row) => n + row.count, 0),
    red: summary.byStage.filter((row) => row.rag === 'red').reduce((n, row) => n + row.count, 0),
  }

  const topGaps = outstanding.slice(0, 8).map((row) => ({
    key: row.key,
    label: `${row.questionRef} — ${row.questionText}`,
    value: row.sites.length,
    note:
      row.withoutDate > 0
        ? `${row.withoutDate} of ${row.sites.length} carry no date`
        : row.earliestDate
          ? `Earliest commitment ${row.earliestDate}`
          : undefined,
  }))

  const overdueSites = scoped.filter((site) => site.stage === 'overdue')

  return (
    <>
      <PageHeader
        eyebrow="Reporting"
        title="Where the estate stands"
        description="Assessment currency and published-plan currency across the sites in scope, and the outstanding items those assessments have produced."
        meta={
          <>
            <Badge tone="neutral" mono>
              {summary.total} sites
            </Badge>
            <Badge tone="neutral" mono>
              {summary.warehouse} Warehouse
            </Badge>
            <Cite>R43</Cite>
            <Cite>R44</Cite>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label="Assessment current"
                value={summary.assessmentCurrentPct}
                unit="%"
                note={`${summary.assessmentCurrent} of ${summary.total} within the ${settings.reviewCycleMonths}-month cycle`}
                tone={summary.assessmentCurrentPct >= 80 ? 'ok' : 'warn'}
              />
              <Stat
                label="Plan published"
                value={summary.planPublishedPct}
                unit="%"
                note={`${summary.planPublished} sites hold a current published plan`}
                tone={summary.planPublishedPct >= 80 ? 'ok' : 'warn'}
              />
              <Stat
                label="Non-compliant"
                value={summary.nonCompliant}
                note="Overdue, or never issued an assessment"
                tone={summary.nonCompliant > 0 ? 'risk' : 'ok'}
              />
              <Stat
                label="Open items"
                value={outstanding.reduce((total, row) => total + row.sites.length, 0)}
                note={`across ${outstanding.length} distinct controls`}
                tone="warn"
              />
            </div>

            <div className="mt-6 border-t border-line pt-4">
              <p className="eyebrow mb-2">Estate by reporting colour</p>
              <StackedBar
                segments={[
                  { key: 'green', value: rag.green, tone: 'ok', label: 'Green' },
                  { key: 'amber', value: rag.amber, tone: 'warn', label: 'Amber' },
                  { key: 'red', value: rag.red, tone: 'risk', label: 'Red' },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Outstanding items"
              title="The same gap, across the estate"
              description="Ranked by how many sites report it. This is the view that turns fifty site problems into one purchasing decision."
              actions={
                <Link
                  to="/outstanding"
                  className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
                >
                  Full roll-up <ArrowUpRight size={13} />
                </Link>
              }
            />
            <div className="mt-4">
              <BarList
                rows={topGaps}
                tone="warn"
                valueSuffix=" sites"
                emptyLabel="No outstanding items across the sites you can see."
              />
            </div>
          </Card>

          <Card flush>
            <div className="px-4 py-3">
              <CardHeader
                eyebrow="By division"
                title="Publication is organised by division"
                description="The published PDF is filed under Site Resources by division rather than one entry per site."
              />
            </div>
            <Table>
              <thead>
                <tr>
                  <Th>Division</Th>
                  <Th align="right">Sites</Th>
                  <Th align="right">Published</Th>
                  <Th align="right">Overdue</Th>
                  <Th className="w-40">Published share</Th>
                </tr>
              </thead>
              <tbody>
                {summary.byDivision.map((row) => (
                  <Tr key={row.division} stripe={row.overdue > 0 ? 'risk' : 'neutral'}>
                    <Td className="font-medium">{row.division}</Td>
                    <Td align="right">{row.total}</Td>
                    <Td align="right">{row.published}</Td>
                    <Td align="right" className={row.overdue > 0 ? 'text-risk' : undefined}>
                      {row.overdue}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                          <div
                            className="h-full rounded-full bg-ok"
                            style={{ width: `${pct(row.published, row.total)}%` }}
                          />
                        </div>
                        <span className="w-9 text-right font-mono text-xs tabular-nums text-fg-muted">
                          {pct(row.published, row.total)}%
                        </span>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader eyebrow="Compliance" title="Assessment currency" />
            <div className="mt-4 flex justify-center">
              <Donut
                value={summary.assessmentCurrentPct}
                tone={summary.assessmentCurrentPct >= 80 ? 'ok' : 'warn'}
                label="Within the cycle"
                sublabel={`An assessment older than ${settings.reviewCycleMonths} months counts the site as non-compliant (operating rule 7).`}
              />
            </div>
          </Card>

          <Card flush>
            <div className="px-4 py-3">
              <CardHeader eyebrow="Lifecycle" title="Sites at each stage" description="The nine stages of PRD §9.1." />
            </div>
            <ul className="flex flex-col">
              {summary.byStage.map((row) => (
                <li
                  key={row.stage}
                  className="flex items-center justify-between gap-3 border-t border-line px-4 py-2 first:border-t-0"
                >
                  <span className="flex min-w-0 items-center gap-2 text-sm text-fg">
                    <RagDot rag={row.rag as 'red' | 'amber' | 'green'} />
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span className="font-mono text-sm tabular-nums text-fg">{row.count}</span>
                </li>
              ))}
            </ul>
          </Card>

          {overdueSites.length > 0 ? (
            <Card className="border-risk-line">
              <CardHeader
                eyebrow="Needs attention"
                title={`${overdueSites.length} sites overdue`}
                description="Not reviewed within the cycle, or a review was abandoned."
              />
              <ul className="mt-3 flex flex-col gap-2">
                {overdueSites.map((site) => (
                  <li key={site.id} className="flex items-center justify-between gap-3">
                    <SiteLink siteId={site.id} className="truncate text-sm">
                      {site.name}
                    </SiteLink>
                    <StageBadge stage={site.stage} withDot={false} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card>
            <CardHeader
              eyebrow="Still to be settled"
              title="Decisions the build is carrying"
              description="Section 14 of the PRD. Each is a live assumption, shown here rather than buried."
            />
            <ul className="mt-3 flex flex-col divide-y divide-line">
              {decisions.map((decision) => (
                <li key={decision.item} className="flex items-start gap-2 py-2 first:pt-0">
                  <TriangleAlert size={13} className="mt-0.5 shrink-0 text-warn" />
                  <div className="min-w-0">
                    <p className="text-sm text-fg">
                      {decision.label} <Cite>{decision.item}</Cite>
                    </p>
                    <p className="text-xs text-fg-muted">{decision.state}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}
