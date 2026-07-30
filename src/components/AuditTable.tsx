import type { AuditAction, AuditEvent, Site } from '@/types/domain'
import { ROLE_LABEL } from '@/lib/permissions'
import { formatDateTime } from '@/lib/dates'
import { Badge, EmptyState, Table, Td, Th, Tr, type Tone } from './ui'

/**
 * The activity record (R58, AUD-02).
 *
 * This is not a troubleshooting log. It is the evidence trail certification
 * audits and regulatory reporting ask to see, so every row reads as a sentence a
 * non-technical auditor can follow: who did what, to which site, and when.
 */

const ACTION_LABEL: Record<AuditAction, string> = {
  'sign-in': 'Signed in',
  'file-uploaded': 'Answer file read',
  'file-rejected': 'Answer file rejected',
  'assessment-accepted': 'Assessment accepted',
  'assessment-returned': 'Assessment returned',
  'plan-generated': 'Plan produced',
  'plan-generation-failed': 'Plan production failed',
  'plan-edited': 'Plan edited',
  'completeness-check': 'Completeness check',
  'plan-submitted': 'Plan submitted',
  'plan-approved': 'Plan approved',
  'plan-published': 'Plan published',
  'site-corrected': 'Site detail corrected',
  'rule-changed': 'Rule changed',
  'rule-approved': 'Rule approved',
  'review-started': 'Review started',
  'review-confirmed': 'Review confirmed',
  'setting-changed': 'Setting changed',
  export: 'Exported',
}

const ACTION_TONE: Record<AuditAction, Tone> = {
  'sign-in': 'neutral',
  'file-uploaded': 'info',
  'file-rejected': 'risk',
  'assessment-accepted': 'ok',
  'assessment-returned': 'warn',
  'plan-generated': 'brand',
  'plan-generation-failed': 'risk',
  'plan-edited': 'neutral',
  'completeness-check': 'info',
  'plan-submitted': 'info',
  'plan-approved': 'ok',
  'plan-published': 'ok',
  'site-corrected': 'warn',
  'rule-changed': 'warn',
  'rule-approved': 'ok',
  'review-started': 'info',
  'review-confirmed': 'ok',
  'setting-changed': 'neutral',
  export: 'neutral',
}

export function auditActionLabel(action: AuditAction): string {
  return ACTION_LABEL[action]
}

export function AuditTable({
  events,
  sites,
  showSite = true,
}: {
  events: AuditEvent[]
  sites: Site[]
  showSite?: boolean
}) {
  if (events.length === 0) {
    return (
      <EmptyState
        title="Nothing recorded yet"
        description="Production, edits, completeness checks, approvals and publications appear here with the user and the time."
      />
    )
  }

  const siteById = new Map(sites.map((site) => [site.id, site]))

  return (
    <Table>
      <thead>
        <tr>
          <Th align="right" className="w-14">
            #
          </Th>
          <Th className="w-40">When</Th>
          <Th className="w-44">Who</Th>
          <Th className="w-40">Action</Th>
          {showSite ? <Th className="w-52">Site</Th> : null}
          <Th>What happened</Th>
        </tr>
      </thead>
      <tbody>
        {events.map((event) => {
          const site = event.siteId ? siteById.get(event.siteId) : undefined
          return (
            <Tr key={event.id} stripe={ACTION_TONE[event.action]}>
              <Td align="right" className="font-mono text-xs tabular-nums text-fg-muted">
                {event.seq}
              </Td>
              <Td className="font-mono text-xs whitespace-nowrap tabular-nums text-fg-muted">
                {formatDateTime(event.at)}
              </Td>
              <Td>
                <p className="text-sm text-fg">{event.actorName}</p>
                <p className="text-xs text-fg-subtle">{ROLE_LABEL[event.actorRole]}</p>
              </Td>
              <Td>
                <Badge tone={ACTION_TONE[event.action]}>{ACTION_LABEL[event.action]}</Badge>
              </Td>
              {showSite ? (
                <Td className="text-sm text-fg-muted">
                  {site ? (
                    <>
                      {site.name}
                      <span className="ref ml-1.5 text-fg-subtle">{site.propertyCode}</span>
                    </>
                  ) : (
                    '—'
                  )}
                </Td>
              ) : null}
              <Td>
                <p className="text-sm text-fg">{event.summary}</p>
                {event.detail ? (
                  <p className="mt-0.5 text-xs break-words text-fg-subtle">{event.detail}</p>
                ) : null}
              </Td>
            </Tr>
          )
        })}
      </tbody>
    </Table>
  )
}
