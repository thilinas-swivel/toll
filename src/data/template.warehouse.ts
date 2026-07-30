import type { TemplateSection, TemplateVersion } from '@/types/domain'

/**
 * SAMPLE TEMPLATE — NOT THE TOLL WAREHOUSE PLAN TEMPLATE.
 *
 * The received template (dated 14 July 2026, approximately 90 per cent final) is
 * a PRD dependency not present in this repository. This file reproduces the
 * structure R18 specifies — introduction; preventative and physical security
 * arrangements; security response arrangements; security alert levels and
 * escalation plan; incident reporting and investigation; consultation and
 * communication; reviews, audits and inspections; roles and responsibilities;
 * and appendices A to L — with placeholder standard wording, so assembly and the
 * completeness check can be built and tested now.
 *
 * Sections marked `proposed` are those proposed to close item 13, covering
 * assessed controls the current template has nowhere to receive: alarms,
 * perimeter fencing, lighting, signage, windows, high value storage, freight
 * seals and vehicles. Eight were proposed, reducing to six if lighting and
 * signage fold into the perimeter section. Whether they are adopted is the
 * framework owner's decision, so the Templates screen carries the toggle rather
 * than the code assuming an answer.
 */

const APPENDIX_TITLES = [
  'Site plan and layout',
  'Emergency and security contact list',
  'Security response procedures',
  'Armed offender procedure',
  'Bomb threat procedure',
  'Suspicious item procedure',
  'Security alert level definitions',
  'Escalation matrix',
  'Incident report form',
  'Security inspection checklist',
  'Review and approval record',
  'Definitions and abbreviations',
]

function appendices(): TemplateSection[] {
  return APPENDIX_TITLES.map((title, index) => {
    const letter = String.fromCharCode(65 + index)
    return {
      id: `t-app-${letter.toLowerCase()}`,
      number: `Appendix ${letter}`,
      title,
      kind: 'standard' as const,
      mandatory: true,
      appendix: true,
      body: `Standard content — ${title}. Inserted unchanged and identically at every site, and not influenced by any answer (R21).`,
    }
  })
}

export const WAREHOUSE_TEMPLATE: TemplateSection[] = [
  // 1. Introduction
  {
    id: 't-1.1',
    number: '1.1',
    title: 'Purpose and scope',
    kind: 'standard',
    mandatory: true,
    body: 'This Security Management Plan records the security controls in place at the site, the gaps that remain, and the arrangements that apply if a security incident occurs. It is maintained under the Toll Global Security Standard and reviewed on the cycle recorded in Section 7.',
  },
  {
    id: 't-1.2',
    number: '1.2',
    title: 'Site details',
    kind: 'site-detail',
    mandatory: true,
    body: 'This plan applies to {{site.name}} ({{site.propertyCode}}), {{site.address}}, {{site.city}} {{site.state}}. The site operates within the {{site.businessUnit}} business unit. The site manager is {{site.manager}}.',
  },
  {
    id: 't-1.3',
    number: '1.3',
    title: 'Site risk assessment',
    kind: 'risk-rating',
    mandatory: true,
  },
  {
    id: 't-1.4',
    number: '1.4',
    title: 'Governance and accountability',
    kind: 'answer-driven',
    mandatory: true,
    body: 'Accountability for the accuracy of this plan rests with the site manager. Accountability for its approval rests with Toll Group Security.',
  },

  // 2. Preventative and physical security arrangements
  {
    id: 't-2.1',
    number: '2.1',
    title: 'Identity and access control',
    kind: 'answer-driven',
    mandatory: true,
  },
  {
    id: 't-2.2',
    number: '2.2',
    title: 'Perimeter security and fencing',
    kind: 'answer-driven',
    mandatory: false,
    proposed: true,
  },
  {
    id: 't-2.3',
    number: '2.3',
    title: 'Intruder detection and alarms',
    kind: 'answer-driven',
    mandatory: false,
    proposed: true,
  },
  {
    id: 't-2.4',
    number: '2.4',
    title: 'Closed circuit television',
    kind: 'answer-driven',
    mandatory: true,
  },
  {
    id: 't-2.5',
    number: '2.5',
    title: 'Security guard force',
    kind: 'answer-driven',
    mandatory: true,
  },
  {
    id: 't-2.6',
    number: '2.6',
    title: 'Keys, locks and combinations',
    kind: 'answer-driven',
    mandatory: true,
  },
  {
    id: 't-2.7',
    number: '2.7',
    title: 'High value and bonded storage',
    kind: 'answer-driven',
    mandatory: false,
    proposed: true,
  },
  {
    id: 't-2.8',
    number: '2.8',
    title: 'Freight seals and load integrity',
    kind: 'answer-driven',
    mandatory: false,
    proposed: true,
  },
  {
    id: 't-2.9',
    number: '2.9',
    title: 'Vehicle and yard controls',
    kind: 'answer-driven',
    mandatory: false,
    proposed: true,
  },
  {
    id: 't-2.10',
    number: '2.10',
    title: 'Lighting and signage',
    kind: 'answer-driven',
    mandatory: false,
    proposed: true,
  },
  {
    id: 't-2.11',
    number: '2.11',
    title: 'Doors, windows and building fabric',
    kind: 'answer-driven',
    mandatory: false,
    proposed: true,
  },
  {
    id: 't-2.12',
    number: '2.12',
    title: 'Visitors and contractors',
    kind: 'answer-driven',
    mandatory: true,
  },
  {
    id: 't-2.13',
    number: '2.13',
    title: 'Personnel screening',
    kind: 'answer-driven',
    mandatory: true,
  },
  {
    id: 't-2.14',
    number: '2.14',
    title: 'Security of information',
    kind: 'unconfirmed',
    mandatory: false,
  },

  // 3. Security response arrangements
  {
    id: 't-3.1',
    number: '3.1',
    title: 'General response procedure',
    kind: 'standard',
    mandatory: true,
    body: 'Standard content — the group security response procedure, which applies without variation at every site during this phase (operating rule 5).',
  },
  {
    id: 't-3.2',
    number: '3.2',
    title: 'Armed offender procedure',
    kind: 'standard',
    mandatory: true,
    body: 'Standard content — the armed offender procedure. Comply, do not resist, observe, report. Inserted unchanged at every site.',
  },
  {
    id: 't-3.3',
    number: '3.3',
    title: 'Site-specific response arrangements',
    kind: 'site-specific-editable',
    mandatory: true,
    body: 'Describe the arrangements particular to this site: assembly points, after-hours contacts, and any local police or emergency service arrangements.',
  },

  // 4. Security alert levels and escalation plan
  {
    id: 't-4.1',
    number: '4.1',
    title: 'Security alert levels',
    kind: 'standard',
    mandatory: true,
    body: 'Standard content — the group security alert levels and the actions required at each. Not varied site by site.',
  },
  {
    id: 't-4.2',
    number: '4.2',
    title: 'Escalation contacts',
    kind: 'site-specific-editable',
    mandatory: true,
    body: 'Record the escalation contacts for this site in order of precedence.',
  },
  {
    id: 't-4.3',
    number: '4.3',
    title: 'Threat level diagrams',
    kind: 'unconfirmed',
    mandatory: false,
  },

  // 5. Incident reporting and investigation
  {
    id: 't-5.1',
    number: '5.1',
    title: 'Reporting obligations',
    kind: 'answer-driven',
    mandatory: true,
    body: 'Security incidents are reported through the group incident reporting system without delay.',
  },
  {
    id: 't-5.2',
    number: '5.2',
    title: 'Investigation process',
    kind: 'standard',
    mandatory: true,
    body: 'Standard content — the group investigation process: who investigates, how findings are recorded, and how outcomes are closed out.',
  },
  {
    id: 't-5.3',
    number: '5.3',
    title: 'Site incident history',
    kind: 'site-specific-editable',
    mandatory: false,
    body: 'Summarise security incidents at this site over the last twelve months.',
  },

  // 6. Consultation and communication
  {
    id: 't-6.1',
    number: '6.1',
    title: 'Consultation arrangements',
    kind: 'standard',
    mandatory: true,
    body: 'Standard content — how security matters are consulted on with site personnel and health and safety representatives.',
  },
  {
    id: 't-6.2',
    number: '6.2',
    title: 'Site consultation record',
    kind: 'unconfirmed',
    mandatory: false,
  },

  // 7. Reviews, audits and inspections
  {
    id: 't-7.1',
    number: '7.1',
    title: 'Review cycle',
    kind: 'standard',
    mandatory: true,
    body: 'This plan is reviewed on the cycle configured for the estate. A review in which nothing has changed is a brief confirmation; where answers change, the plan is produced again as a new version.',
  },
  {
    id: 't-7.2',
    number: '7.2',
    title: 'Audit and inspection schedule',
    kind: 'answer-driven',
    mandatory: true,
  },
  {
    id: 't-7.3',
    number: '7.3',
    title: 'Review and approval record',
    kind: 'standard',
    mandatory: true,
    body: 'Standard content — the review record table. A row is added as each version is approved (ASM-09).',
  },

  // 8. Roles and responsibilities
  {
    id: 't-8.1',
    number: '8.1',
    title: 'Group Security',
    kind: 'standard',
    mandatory: true,
    body: 'Standard content — the responsibilities of Toll Group Security for this plan and for the framework it sits within.',
  },
  {
    id: 't-8.2',
    number: '8.2',
    title: 'Site accountabilities',
    kind: 'site-detail',
    mandatory: true,
    body: 'The site manager, {{site.manager}}, is accountable for the accuracy of this plan and for the security arrangements at {{site.name}}.',
  },
  {
    id: 't-8.3',
    number: '8.3',
    title: 'Security representative',
    kind: 'answer-driven',
    mandatory: true,
  },

  ...appendices(),
]

export const TEMPLATE_VERSIONS: TemplateVersion[] = [
  {
    id: 'tpl-1.0',
    label: 'Warehouse plan template v1.0',
    receivedAt: '2026-07-14',
    status: 'baselined',
    note: 'As received. Assumed approximately 90 per cent final; remaining changes to be absorbed through the rules under change control (PRD §13.1).',
  },
]

export const CURRENT_TEMPLATE_VERSION = 'tpl-1.0'

/** Sections proposed to close item 13, listed for the adoption decision. */
export const PROPOSED_SECTIONS = WAREHOUSE_TEMPLATE.filter((section) => section.proposed)

export function templateSectionById(id: string): TemplateSection | undefined {
  return WAREHOUSE_TEMPLATE.find((section) => section.id === id)
}

/**
 * Sections in force for assembly. Where the proposed sections are not adopted,
 * the controls they would have carried are not reflected in the plan — the other
 * half of item 13's decision. It is reported rather than hidden.
 */
export function sectionsInForce(adoptProposed: boolean): TemplateSection[] {
  return adoptProposed
    ? WAREHOUSE_TEMPLATE
    : WAREHOUSE_TEMPLATE.filter((section) => !section.proposed)
}

/** Groups for the section navigator: "1", "2", … plus the appendices. */
export function templateGroups(sections: TemplateSection[]): { key: string; items: TemplateSection[] }[] {
  const groups = new Map<string, TemplateSection[]>()
  for (const section of sections) {
    const key = section.appendix ? 'Appendices' : (section.number.split('.')[0] ?? '—')
    const bucket = groups.get(key)
    if (bucket) bucket.push(section)
    else groups.set(key, [section])
  }
  return [...groups.entries()].map(([key, items]) => ({ key, items }))
}

export const TOP_LEVEL_TITLES: Record<string, string> = {
  '1': 'Introduction',
  '2': 'Preventative and physical security arrangements',
  '3': 'Security response arrangements',
  '4': 'Security alert levels and escalation plan',
  '5': 'Incident reporting and investigation',
  '6': 'Consultation and communication',
  '7': 'Reviews, audits and inspections',
  '8': 'Roles and responsibilities',
  Appendices: 'Appendices A to L',
}
