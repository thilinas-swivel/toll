import { Fragment, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { rollUpOutstanding } from '@/store/selectors'
import { visibleSites } from '@/lib/permissions'
import { formatDate } from '@/lib/dates'
import { QUESTION_SECTIONS } from '@/data/questions.warehouse'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Card,
  CardHeader,
  Cite,
  EmptyState,
  Notice,
  Select,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from '@/components/ui'
import { QRef, SiteLink } from '@/components/domain'
import { BarList } from '@/components/charts'

/**
 * The outstanding-items roll-up (R44, RPT-03).
 *
 * PRD §9.2: every No answer is brought together with the date by which it is to be
 * addressed, so the security team sees the total picture rather than a series of
 * unconnected site problems. If fifty sites report inadequate camera coverage,
 * that is one purchasing decision rather than fifty.
 *
 * This phase provides visibility only. Raising purchase orders or work orders
 * automatically is a later improvement, and the screen says so rather than
 * implying a capability that is out of scope.
 */

export default function OutstandingItems() {
  const { sites, plans, currentUser } = useAppStore()
  const scoped = visibleSites(currentUser, sites)
  const scopedPlans = plans.filter((plan) => scoped.some((site) => site.id === plan.siteId))

  const [section, setSection] = useState('all')
  const [division, setDivision] = useState('all')
  const [expanded, setExpanded] = useState<string | null>(null)

  const divisions = useMemo(() => [...new Set(scoped.map((site) => site.division))].sort(), [scoped])

  const rows = useMemo(() => {
    const all = rollUpOutstanding(scopedPlans, scoped)
    return all
      .map((row) => ({
        ...row,
        sites: division === 'all' ? row.sites : row.sites.filter((entry) => entry.division === division),
      }))
      .filter((row) => row.sites.length > 0)
      .filter((row) => section === 'all' || row.subsection.split('.')[0] === section)
  }, [scopedPlans, scoped, division, section])

  const totalItems = rows.reduce((total, row) => total + row.sites.length, 0)
  const withoutDate = rows.reduce((total, row) => total + row.withoutDate, 0)

  /** Grouped by the year the site has committed to, so funding lines up. */
  const byYear = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of rows) {
      for (const entry of row.sites) {
        const key = entry.date ? entry.date.slice(0, 4) : 'No date'
        map.set(key, (map.get(key) ?? 0) + 1)
      }
    }
    return [...map.entries()]
      .sort((a, b) => (a[0] === 'No date' ? 1 : b[0] === 'No date' ? -1 : a[0].localeCompare(b[0])))
      .map(([year, count]) => ({ key: year, label: year, value: count }))
  }, [rows])

  return (
    <>
      <PageHeader
        eyebrow="Reporting"
        title="Outstanding items across the estate"
        description="Every gap a site has reported, brought together by control rather than by site, with the dates those sites have committed to."
        meta={
          <>
            <Cite>R44</Cite>
            <Badge tone="warn" mono>
              {totalItems} items
            </Badge>
            <Badge tone="neutral" mono>
              {rows.length} distinct controls
            </Badge>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <Notice tone="info" title="This phase provides visibility only" cite="R44">
          Raising purchase orders or work orders automatically from these items is a later
          improvement. What this screen supports is the decision: seeing that a number of sites need
          the same control in the same year is one capital requirement, not many.
        </Notice>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card>
            <div className="grid gap-6 sm:grid-cols-4">
              <Stat label="Open items" value={totalItems} tone="warn" note="across all sites in view" />
              <Stat label="Distinct controls" value={rows.length} note="the funding lines" />
              <Stat
                label="Without a date"
                value={withoutDate}
                tone={withoutDate > 0 ? 'risk' : 'ok'}
                note="approval is blocked while any remain"
              />
              <Stat
                label="Sites reporting"
                value={new Set(rows.flatMap((row) => row.sites.map((entry) => entry.siteId))).size}
                note="at least one gap"
              />
            </div>
          </Card>

          <Card>
            <CardHeader eyebrow="Commitment year" title="When sites say it will be closed" />
            <div className="mt-4">
              <BarList rows={byYear} tone="warn" valueSuffix=" items" />
            </div>
          </Card>
        </div>

        <Card flush className="overflow-hidden">
          <div className="flex flex-wrap items-end gap-3 border-b border-line bg-surface-2 px-4 py-3">
            <div className="mr-auto">
              <p className="eyebrow">Ranked by how many sites report it</p>
              <p className="mt-0.5 text-sm text-fg-muted">
                Open a row to see the sites and their committed dates.
              </p>
            </div>
            <label className="min-w-48">
              <span className="field-label mb-1 block">Questionnaire section</span>
              <Select value={section} onChange={(event) => setSection(event.target.value)}>
                <option value="all">All sections</option>
                {QUESTION_SECTIONS.map((entry) => (
                  <option key={entry.section} value={entry.section}>
                    {entry.section}. {entry.title}
                  </option>
                ))}
              </Select>
            </label>
            <label className="min-w-44">
              <span className="field-label mb-1 block">Division</span>
              <Select value={division} onChange={(event) => setDivision(event.target.value)}>
                <option value="all">All divisions</option>
                {divisions.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </Select>
            </label>
          </div>

          {rows.length === 0 ? (
            <EmptyState
              title="No outstanding items"
              description="Either no gaps have been reported, or the filters exclude them all."
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th className="w-10">
                    <span className="sr-only">Show the sites</span>
                  </Th>
                  <Th className="w-24">Question</Th>
                  <Th>Control</Th>
                  <Th align="right" className="w-24">
                    Sites
                  </Th>
                  <Th align="right" className="w-28">
                    No date
                  </Th>
                  <Th className="w-32">Earliest</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const open = expanded === row.key
                  return (
                    <Fragment key={row.key}>
                      <Tr
                        stripe={row.withoutDate > 0 ? 'risk' : 'warn'}
                        onClick={() => setExpanded(open ? null : row.key)}
                      >
                        <Td>
                          {/*
                            A real button, so the sites behind a row can be reached
                            from the keyboard. The row stays clickable for the
                            mouse; the button stops the event so the two do not
                            toggle each other back.
                          */}
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-label={`${open ? 'Hide' : 'Show'} the sites reporting question ${row.questionRef}`}
                            onClick={(event) => {
                              event.stopPropagation()
                              setExpanded(open ? null : row.key)
                            }}
                            className="text-fg-muted hover:text-fg"
                          >
                            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </button>
                        </Td>
                        <Td>
                          <QRef value={row.questionRef} />
                        </Td>
                        <Td>
                          <p className="text-sm text-fg">{row.questionText}</p>
                          <p className="mt-0.5 text-xs text-fg-muted">{row.sectionTitle}</p>
                        </Td>
                        <Td align="right" className="font-mono text-sm font-semibold">
                          {row.sites.length}
                        </Td>
                        <Td align="right" className="font-mono text-sm">
                          {row.withoutDate > 0 ? (
                            <span className="text-risk">{row.withoutDate}</span>
                          ) : (
                            <span className="text-fg-subtle">0</span>
                          )}
                        </Td>
                        <Td className="font-mono text-xs tabular-nums text-fg-muted">
                          {row.earliestDate ? formatDate(row.earliestDate) : '—'}
                        </Td>
                      </Tr>
                      {open ? (
                        <tr>
                          <Td />
                          <Td colSpan={5} className="bg-surface-2">
                            <ul className="flex flex-col gap-1.5 py-1">
                              {row.sites
                                .slice()
                                .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
                                .map((entry) => (
                                  <li
                                    key={entry.siteId}
                                    className="flex flex-wrap items-baseline justify-between gap-3 text-sm"
                                  >
                                    <span className="min-w-0">
                                      <SiteLink siteId={entry.siteId}>{entry.siteName}</SiteLink>
                                      <span className="ml-2 text-xs text-fg-subtle">
                                        {entry.division}
                                      </span>
                                    </span>
                                    <span className="flex items-center gap-3 text-xs">
                                      <span className="text-fg-muted">{entry.owner ?? 'No owner'}</span>
                                      {entry.date ? (
                                        <span className="font-mono tabular-nums text-fg">
                                          {formatDate(entry.date)}
                                        </span>
                                      ) : (
                                        <Badge tone="risk">No date</Badge>
                                      )}
                                    </span>
                                  </li>
                                ))}
                            </ul>
                          </Td>
                        </tr>
                      ) : null}
                    </Fragment>
                  )
                })}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </>
  )
}
