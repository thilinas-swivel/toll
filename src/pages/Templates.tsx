import { useMemo } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { summariseRules } from '@/store/selectors'
import { can } from '@/lib/permissions'
import { formatDate } from '@/lib/dates'
import {
  PROPOSED_SECTIONS,
  TEMPLATE_VERSIONS,
  TOP_LEVEL_TITLES,
  WAREHOUSE_TEMPLATE,
  sectionsInForce,
  templateGroups,
} from '@/data/template.warehouse'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Card,
  CardHeader,
  Cite,
  Notice,
  Stat,
  Table,
  Td,
  Th,
  Toggle,
  Tr,
  type Tone,
} from '@/components/ui'
import { OriginBadge, SampleDataNotice } from '@/components/domain'
import type { BlockKind } from '@/types/domain'

/**
 * Templates (EXT-02).
 *
 * Templates are versioned separately from rules and from the risk method, so each
 * can be updated without touching the others (R55). A change to the template
 * causes the affected rules to be checked again, under the change control of
 * PRD §16.
 *
 * The adoption decision for the proposed sections lives here, because it is the
 * framework owner's to make. Item 13 offers two options — add sections for the
 * areas the template does not cover, or accept that those assessed controls are
 * not reflected in the plan — and the product implements both rather than assuming
 * one.
 */

const KIND_TONE: Record<BlockKind, Tone> = {
  standard: 'neutral',
  'site-detail': 'info',
  'answer-driven': 'brand',
  'site-specific-editable': 'warn',
  'risk-rating': 'info',
  unconfirmed: 'risk',
}

const KIND_LABEL: Record<BlockKind, string> = {
  standard: 'Standard content',
  'site-detail': 'Site details',
  'answer-driven': 'Answer-driven',
  'site-specific-editable': 'Site-specific',
  'risk-rating': 'Risk rating',
  unconfirmed: 'Treatment unconfirmed',
}

export default function Templates() {
  const { rules, settings, currentUser, updateSettings, toast } = useAppStore()
  const editable = can(currentUser, 'manage-templates')

  const inForce = sectionsInForce(settings.adoptProposedSections)
  const groups = templateGroups(WAREHOUSE_TEMPLATE)
  const summary = summariseRules(
    rules,
    WAREHOUSE_TEMPLATE.map((section) => section.id),
  )

  const targeted = useMemo(() => {
    const map = new Map<string, number>()
    for (const rule of rules) {
      if (!rule.targetSectionId) continue
      map.set(rule.targetSectionId, (map.get(rule.targetSectionId) ?? 0) + 1)
    }
    return map
  }, [rules])

  const unreflected = useMemo(
    () =>
      rules.filter(
        (rule) =>
          rule.targetSectionId && !inForce.some((section) => section.id === rule.targetSectionId),
      ),
    [rules, inForce],
  )

  const counts = {
    total: WAREHOUSE_TEMPLATE.length,
    inForce: inForce.length,
    standard: WAREHOUSE_TEMPLATE.filter((section) => section.kind === 'standard').length,
    unconfirmed: WAREHOUSE_TEMPLATE.filter((section) => section.kind === 'unconfirmed').length,
  }

  return (
    <>
      <PageHeader
        eyebrow="Framework"
        title="Plan templates"
        description="The structure the plan follows, which sections are in force, and where each kind of content comes from. Templates are versioned separately from the rules and the risk method."
        meta={
          <>
            <Cite>R18</Cite>
            <Cite>R55</Cite>
            <Badge tone="neutral" mono>
              {counts.inForce} of {counts.total} sections in force
            </Badge>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <SampleDataNotice what="The template structure is reproduced from R18; the standard wording is placeholder text." />

        <Card>
          <div className="grid gap-6 sm:grid-cols-4">
            <Stat label="Sections" value={counts.total} note="including appendices A to L" />
            <Stat label="In force" value={counts.inForce} tone="ok" note="used when a plan is assembled" />
            <Stat
              label="Proposed"
              value={PROPOSED_SECTIONS.length}
              tone={settings.adoptProposedSections ? 'ok' : 'warn'}
              note={settings.adoptProposedSections ? 'adopted' : 'not adopted'}
            />
            <Stat
              label="Treatment unconfirmed"
              value={counts.unconfirmed}
              tone={counts.unconfirmed > 0 ? 'risk' : 'ok'}
              note="still being settled"
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            eyebrow="Item 13 — the adoption decision"
            title="Proposed sections for controls the template cannot receive"
            description="Eight sections were proposed to cover alarms, perimeter fencing, lighting, signage, windows, high value storage, freight seals and vehicles. They reduce to six if lighting and signage fold into the perimeter section."
          />

          <div className="mt-3 border-t border-line pt-2">
            <Toggle
              checked={settings.adoptProposedSections}
              onChange={
                editable
                  ? (next) => {
                      updateSettings({ adoptProposedSections: next })
                      toast(
                        'info',
                        next
                          ? 'Proposed sections adopted. Plans produced from now on will carry those controls.'
                          : 'Proposed sections not adopted. Controls targeting them will not be reflected in plans.',
                      )
                    }
                  : () => {}
              }
              label="Adopt the proposed sections"
              description="Plans produced after this change carry the controls those sections receive. Existing plans are unaffected until they are produced again."
            />
          </div>

          {!settings.adoptProposedSections && unreflected.length > 0 ? (
            <Notice
              tone="risk"
              title={`${unreflected.length} rules target a section that is not in force`}
              cite="item 13"
            >
              Their controls are assessed but not reflected in any plan. This is the second option
              item 13 offers, and it is reported on every plan rather than being silent.
              <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                {unreflected.slice(0, 20).map((rule) => (
                  <li key={rule.id} className="ref">
                    {rule.questionRef}
                  </li>
                ))}
                {unreflected.length > 20 ? (
                  <li className="text-xs text-fg-subtle">and {unreflected.length - 20} more</li>
                ) : null}
              </ul>
            </Notice>
          ) : null}
        </Card>

        <Card flush>
          <div className="px-4 py-3">
            <CardHeader
              eyebrow="Versions"
              title="Baselined templates"
              description="A change to the template causes the affected rules to be checked again before it is adopted."
              actions={<Cite>PRD §16</Cite>}
            />
          </div>
          <Table>
            <thead>
              <tr>
                <Th className="w-40">Version</Th>
                <Th className="w-32">Received</Th>
                <Th className="w-28">Status</Th>
                <Th>Note</Th>
              </tr>
            </thead>
            <tbody>
              {TEMPLATE_VERSIONS.map((version) => (
                <Tr key={version.id} stripe={version.status === 'baselined' ? 'ok' : 'neutral'}>
                  <Td>
                    <p className="text-sm font-medium text-fg">{version.label}</p>
                    <p className="ref mt-0.5 text-fg-subtle">{version.id}</p>
                  </Td>
                  <Td className="font-mono text-xs tabular-nums text-fg-muted">
                    {formatDate(version.receivedAt)}
                  </Td>
                  <Td>
                    <Badge tone={version.status === 'baselined' ? 'ok' : 'neutral'}>
                      {version.status}
                    </Badge>
                  </Td>
                  <Td className="text-sm text-fg-muted">{version.note}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>

        {groups.map((group) => (
          <Card key={group.key} flush>
            <div className="px-4 py-3">
              <CardHeader
                eyebrow={group.key === 'Appendices' ? 'Appendices' : `Section ${group.key}`}
                title={TOP_LEVEL_TITLES[group.key] ?? group.key}
              />
            </div>
            <Table>
              <thead>
                <tr>
                  <Th className="w-24">Number</Th>
                  <Th>Title</Th>
                  <Th className="w-44">Content source</Th>
                  <Th align="right" className="w-28">
                    Rules
                  </Th>
                  <Th className="w-32">In force</Th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((section) => {
                  const ruleCount = targeted.get(section.id) ?? 0
                  const active = inForce.some((entry) => entry.id === section.id)
                  const orphan = section.kind === 'answer-driven' && ruleCount === 0
                  return (
                    <Tr
                      key={section.id}
                      stripe={
                        !active
                          ? 'neutral'
                          : section.kind === 'unconfirmed'
                            ? 'risk'
                            : orphan
                              ? 'warn'
                              : 'ok'
                      }
                    >
                      <Td className="ref text-fg">{section.number}</Td>
                      <Td>
                        <p className="text-sm text-fg">{section.title}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {section.mandatory ? <Badge tone="neutral">Mandatory</Badge> : null}
                          {section.proposed ? <Badge tone="info">Proposed</Badge> : null}
                          {orphan ? <Badge tone="warn">No question feeds it</Badge> : null}
                        </div>
                      </Td>
                      <Td>
                        <Badge tone={KIND_TONE[section.kind]}>{KIND_LABEL[section.kind]}</Badge>
                        {section.kind === 'standard' ? (
                          <p className="mt-1 text-xs text-fg-subtle">Inserted unchanged (R21)</p>
                        ) : null}
                      </Td>
                      <Td align="right" className="font-mono text-xs">
                        {section.kind === 'answer-driven' ? ruleCount : '—'}
                      </Td>
                      <Td>
                        <Badge tone={active ? 'ok' : 'neutral'}>{active ? 'Yes' : 'No'}</Badge>
                      </Td>
                    </Tr>
                  )
                })}
              </tbody>
            </Table>
          </Card>
        ))}

        <Card>
          <CardHeader
            eyebrow="What the shares mean"
            title="Handling the template well is most of the 80 per cent"
            description="Standard wording and site details together make up well over half the document. The answer-driven content — the part most people picture when they think of the automation — accounts for closer to a fifth of the pages."
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <OriginBadge origin="standard" withCite />
            <OriginBadge origin="site-detail" withCite />
            <OriginBadge origin="answer" withCite />
            <OriginBadge origin="editable" withCite />
            <OriginBadge origin="placeholder" withCite />
          </div>
          <p className="mt-3 text-xs text-fg-subtle">
            {summary.total} rules across {summary.fits + summary.needsConfirmation} sections that
            exist today. The sections still to be confirmed represent more of the remaining risk than
            the rules do. <Cite>PRD §4, Stage 5</Cite>
          </p>
        </Card>
      </div>
    </>
  )
}
