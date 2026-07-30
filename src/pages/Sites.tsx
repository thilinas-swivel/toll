import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import type { Site } from '@/types/domain'
import { useAppStore } from '@/store/useAppStore'
import { assessmentForSite, planForSite, openItemCount } from '@/store/selectors'
import { visibleSites } from '@/lib/permissions'
import { STAGES, stageMeta } from '@/lib/lifecycle'
import { formatDate, isPast, relativeDays } from '@/lib/dates'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Card,
  EmptyState,
  Input,
  Select,
  SortTh,
  Table,
  Td,
  Th,
  Tr,
  type SortDirection,
} from '@/components/ui'
import { RiskBadge, StageBadge, ragTone } from '@/components/domain'

/**
 * The site register.
 *
 * Per-site isolation is applied to the list, not only to the record: a leak
 * through a list looks locally correct, which is why visibleSites() is the first
 * thing this page does (IAM-04).
 *
 * Two changes carry weight here. Columns sort, because at 310 sites the security
 * team's core question is "which are due and which owe the most", and that is a
 * sort rather than a filter. And every row carries a real link, because a click
 * handler on a <tr> is reachable by mouse only and opening a site is the primary
 * action on this page.
 */

type SortKey = 'name' | 'type' | 'stage' | 'answered' | 'open' | 'risk' | 'review'

const STAGE_ORDER = new Map(STAGES.map((stage, index) => [stage.id, index]))
const BAND_ORDER: Record<string, number> = { Low: 0, Moderate: 1, High: 2, Extreme: 3 }

export default function Sites() {
  const { sites, plans, assessments, currentUser } = useAppStore()

  const scoped = visibleSites(currentUser, sites)
  const [query, setQuery] = useState('')
  const [division, setDivision] = useState('all')
  const [stage, setStage] = useState('all')
  const [type, setType] = useState('all')
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [sortDir, setSortDir] = useState<SortDirection>('asc')

  const divisions = useMemo(
    () => [...new Set(scoped.map((site) => site.division))].sort(),
    [scoped],
  )

  const sortOn = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
      return
    }
    setSortKey(key)
    // Counts, risk and dates are most useful worst-first; names read A–Z.
    setSortDir(key === 'name' || key === 'type' ? 'asc' : 'desc')
  }

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()

    const measure = (site: Site): string | number => {
      const plan = planForSite(plans, site.id)
      const assessment = assessmentForSite(assessments, site.id)
      switch (sortKey) {
        case 'type':
          return site.siteType
        case 'stage':
          return STAGE_ORDER.get(site.stage) ?? 0
        case 'answered':
          return assessment?.answers.filter((answer) => answer.response !== null).length ?? -1
        case 'open':
          return plan ? openItemCount(plan) : -1
        case 'risk':
          return plan ? (BAND_ORDER[plan.riskRating.band] ?? 0) * 1000 + plan.riskRating.score : -1
        case 'review':
          // No review date sorts last rather than colliding with the earliest
          // real date.
          return plan?.reviewDueAt ?? '9999-12-31'
        default:
          return site.name.toLowerCase()
      }
    }

    return scoped
      .filter((site) => {
        if (division !== 'all' && site.division !== division) return false
        if (stage !== 'all' && site.stage !== stage) return false
        if (type !== 'all' && site.siteType !== type) return false
        if (!needle) return true
        return (
          site.name.toLowerCase().includes(needle) ||
          site.propertyCode.toLowerCase().includes(needle) ||
          site.city.toLowerCase().includes(needle) ||
          site.siteManagerName.toLowerCase().includes(needle)
        )
      })
      .sort((a, b) => {
        const left = measure(a)
        const right = measure(b)
        const diff =
          typeof left === 'number' && typeof right === 'number'
            ? left - right
            : String(left).localeCompare(String(right))
        if (diff !== 0) return sortDir === 'asc' ? diff : -diff
        return a.name.localeCompare(b.name)
      })
  }, [scoped, plans, assessments, query, division, stage, type, sortKey, sortDir])

  return (
    <>
      <PageHeader
        eyebrow="Sites"
        title="Site register"
        description="Every site in scope, the stage its plan has reached, and what it still owes. Site type is assigned by the security team; the product reads it and produces plans for Warehouse sites only during this phase."
        meta={
          <>
            <Badge tone="neutral" mono>
              {rows.length} of {scoped.length} shown
            </Badge>
            {currentUser?.role === 'site-manager' ? (
              <Badge tone="info">Scoped to your own site</Badge>
            ) : null}
          </>
        }
      />

      <Card flush className="overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b border-line bg-surface-2 px-4 py-3">
          <label className="relative min-w-56 flex-1">
            <span className="field-label mb-1 block">Search</span>
            <Search
              size={14}
              className="pointer-events-none absolute bottom-2.5 left-2 text-fg-muted"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Site, property code, city or manager"
              className="pl-7"
            />
          </label>

          <label className="min-w-44">
            <span className="field-label mb-1 block">Division</span>
            <Select value={division} onChange={(event) => setDivision(event.target.value)}>
              <option value="all">All divisions</option>
              {divisions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </label>

          <label className="min-w-48">
            <span className="field-label mb-1 block">Stage</span>
            <Select value={stage} onChange={(event) => setStage(event.target.value)}>
              <option value="all">All stages</option>
              {STAGES.map((meta) => (
                <option key={meta.id} value={meta.id}>
                  {meta.label}
                </option>
              ))}
            </Select>
          </label>

          <label className="min-w-36">
            <span className="field-label mb-1 block">Site type</span>
            <Select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="all">All types</option>
              <option value="Warehouse">Warehouse</option>
              <option value="Office">Office</option>
            </Select>
          </label>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="No sites match those filters"
            description="Clear a filter or widen the search."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <SortTh
                  label="Site"
                  active={sortKey === 'name'}
                  direction={sortDir}
                  onSort={() => sortOn('name')}
                />
                <SortTh
                  label="Type"
                  className="w-28"
                  active={sortKey === 'type'}
                  direction={sortDir}
                  onSort={() => sortOn('type')}
                />
                <SortTh
                  label="Stage"
                  className="w-52"
                  active={sortKey === 'stage'}
                  direction={sortDir}
                  onSort={() => sortOn('stage')}
                />
                <SortTh
                  label="Answered"
                  align="right"
                  className="w-24"
                  active={sortKey === 'answered'}
                  direction={sortDir}
                  onSort={() => sortOn('answered')}
                />
                <SortTh
                  label="Open"
                  align="right"
                  className="w-20"
                  active={sortKey === 'open'}
                  direction={sortDir}
                  onSort={() => sortOn('open')}
                />
                <SortTh
                  label="Risk"
                  className="w-32"
                  active={sortKey === 'risk'}
                  direction={sortDir}
                  onSort={() => sortOn('risk')}
                />
                <SortTh
                  label="Review due"
                  className="w-40"
                  active={sortKey === 'review'}
                  direction={sortDir}
                  onSort={() => sortOn('review')}
                />
                <Th className="w-16">
                  <span className="sr-only">Open the record</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((site) => {
                const plan = planForSite(plans, site.id)
                const assessment = assessmentForSite(assessments, site.id)
                const answered = assessment?.answers.filter((a) => a.response !== null).length ?? 0
                const meta = stageMeta(site.stage)

                return (
                  <Tr key={site.id} stripe={ragTone(meta.rag)}>
                    <Td>
                      <Link
                        to={`/sites/${site.id}`}
                        className="font-medium text-brand underline-offset-2 hover:underline"
                      >
                        {site.name}
                      </Link>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-muted">
                        <span className="ref">{site.propertyCode}</span>
                        {site.city}
                        {site.state ? `, ${site.state}` : ''} · {site.division}
                      </p>
                    </Td>
                    <Td>
                      <Badge tone={site.siteType === 'Warehouse' ? 'brand' : 'neutral'}>
                        {site.siteType}
                      </Badge>
                    </Td>
                    <Td>
                      <StageBadge stage={site.stage} />
                    </Td>
                    <Td align="right" className="font-mono text-xs text-fg-muted">
                      {assessment?.answers.length ? `${answered}/${assessment.answers.length}` : '—'}
                    </Td>
                    <Td align="right" className="font-mono text-xs">
                      {plan ? (
                        <span className={openItemCount(plan) > 0 ? 'text-warn' : 'text-fg-muted'}>
                          {openItemCount(plan)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </Td>
                    <Td>
                      {plan ? (
                        <RiskBadge rating={plan.riskRating} />
                      ) : (
                        <span className="text-xs text-fg-muted">—</span>
                      )}
                    </Td>
                    <Td>
                      {plan?.reviewDueAt ? (
                        <span
                          className={
                            isPast(plan.reviewDueAt)
                              ? 'text-xs font-medium text-risk'
                              : 'text-xs text-fg-muted'
                          }
                        >
                          {formatDate(plan.reviewDueAt)}
                          <span className="ml-1 text-fg-subtle">
                            ({relativeDays(plan.reviewDueAt)})
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs text-fg-muted">—</span>
                      )}
                    </Td>
                    <Td align="right">
                      <Link
                        to={`/sites/${site.id}`}
                        aria-label={`Open the record for ${site.name}`}
                        className="text-xs font-medium text-brand underline-offset-2 hover:underline"
                      >
                        Open
                      </Link>
                    </Td>
                  </Tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  )
}
