import { useMemo, useState } from 'react'
import type { AuditAction } from '@/types/domain'
import { useAppStore } from '@/store/useAppStore'
import { visibleSites } from '@/lib/permissions'
import { PageHeader } from '@/components/shell'
import { Badge, Card, CardHeader, Cite, Input, Notice, Select, Stat } from '@/components/ui'
import { AuditTable, auditActionLabel } from '@/components/AuditTable'

/**
 * The activity record (WS12) — R58, AUD-02.
 *
 * PRD §6.1: "This record is not for troubleshooting. It is the evidence trail that
 * certification audits and regulatory reporting will ask to see, and it must be
 * legible to an auditor who is not technical."
 *
 * So the presentation is plain sentences, not event payloads, and the record is
 * append-only — nothing here can be edited or removed from the interface.
 */

const ACTIONS: AuditAction[] = [
  'plan-generated',
  'plan-generation-failed',
  'plan-edited',
  'completeness-check',
  'plan-submitted',
  'plan-approved',
  'plan-published',
  'assessment-accepted',
  'assessment-returned',
  'file-uploaded',
  'file-rejected',
  'site-corrected',
  'rule-changed',
  'rule-approved',
  'review-started',
  'review-confirmed',
  'setting-changed',
  'export',
  'sign-in',
]

export default function AuditLog() {
  const { audit, sites, currentUser, settings } = useAppStore()
  const scoped = visibleSites(currentUser, sites)
  const scopedIds = new Set(scoped.map((site) => site.id))

  const [action, setAction] = useState('all')
  const [siteId, setSiteId] = useState('all')
  const [query, setQuery] = useState('')

  const events = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return audit
      .filter((event) => !event.siteId || scopedIds.has(event.siteId))
      .filter((event) => action === 'all' || event.action === action)
      .filter((event) => siteId === 'all' || event.siteId === siteId)
      .filter((event) => {
        if (!needle) return true
        return (
          event.summary.toLowerCase().includes(needle) ||
          event.actorName.toLowerCase().includes(needle) ||
          (event.detail ?? '').toLowerCase().includes(needle)
        )
      })
  }, [audit, action, siteId, query, scopedIds])

  const approvals = audit.filter((event) => event.action === 'plan-approved').length
  const publications = audit.filter((event) => event.action === 'plan-published').length
  const rejections = audit.filter((event) => event.action === 'file-rejected').length

  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="Activity record"
        description="Production, edits, completeness checks, approvals and publications, each recorded with the user and the time, in a form suitable as evidence for certification audits and regulatory reporting."
        meta={
          <>
            <Cite>R58</Cite>
            <Badge tone="neutral" mono>
              {audit.length} events
            </Badge>
            <Badge tone="info">Append only</Badge>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
          <Card>
            <div className="grid gap-6 sm:grid-cols-4">
              <Stat label="Approvals" value={approvals} tone="ok" note="recorded against a version" />
              <Stat label="Publications" value={publications} tone="ok" note="filed by division" />
              <Stat
                label="Files rejected"
                value={rejections}
                tone={rejections > 0 ? 'warn' : 'neutral'}
                note="no answers were stored"
              />
              <Stat label="Total events" value={audit.length} note="since the estate was seeded" />
            </div>
          </Card>
        </div>

        {settings.auditRetentionMonths === null ? (
          <Notice tone="warn" title="No retention period has been agreed for this record" cite="item 11">
            The activity record serves as audit evidence, so how long it is kept needs to align with
            the retention period Toll applies to other security records. Until that is agreed, nothing
            here is being aged out — which is safe, but not a policy.
          </Notice>
        ) : null}

        <Card flush className="overflow-hidden">
          <div className="flex flex-wrap items-end gap-3 border-b border-line bg-surface-2 px-4 py-3">
            <label className="min-w-56 flex-1">
              <span className="eyebrow mb-1 block">Search</span>
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Who, what, or any detail"
              />
            </label>
            <label className="min-w-48">
              <span className="eyebrow mb-1 block">Action</span>
              <Select value={action} onChange={(event) => setAction(event.target.value)}>
                <option value="all">All actions</option>
                {ACTIONS.map((entry) => (
                  <option key={entry} value={entry}>
                    {auditActionLabel(entry)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="min-w-56">
              <span className="eyebrow mb-1 block">Site</span>
              <Select value={siteId} onChange={(event) => setSiteId(event.target.value)}>
                <option value="all">All sites</option>
                {scoped
                  .slice()
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
              </Select>
            </label>
          </div>

          <AuditTable events={events} sites={sites} />
        </Card>

        <Card>
          <CardHeader
            eyebrow="What this is for"
            title="Evidence, not diagnostics"
            description="An auditor should be able to read a single row and understand who did what, to which site, and when — without knowing anything about how the system is built."
          />
          <p className="mt-3 text-xs text-fg-subtle">
            Sign-in, role assignment and privileged actions are also recorded. Note that R58 lists
            production, edits, completeness checks, approvals and publications but not these event
            types, and it is marked <em>Important</em> rather than <em>Essential</em> — a gap worth
            closing, given the record is the evidence trail certification asks for.{' '}
            <Cite>IAM-07</Cite> <Cite>AUD-01</Cite>
          </p>
        </Card>
      </div>
    </>
  )
}
