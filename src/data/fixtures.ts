import type { IngestFixture } from '@/lib/ingest'
import { WAREHOUSE_QUESTIONS } from './questions.warehouse'
import {
  BRAESIDE_ID,
  ERSKINE_PARK_ID,
  PORT_ADELAIDE_ID,
  generateAnswers,
  portAdelaideAnswers,
} from './sites.seed'

/**
 * Answer-export fixtures for the intake screen.
 *
 * Real uploads are not parsed in this application — the PDF reader is a
 * production component (ING-01, ING-02) that this front end calls. What the
 * fixtures exercise is everything around it: the six validation steps, the
 * fail-closed behaviour, and the human-readable rejection report (R49, ING-08).
 *
 * Four of the seven are deliberately defective, and each defect is one the PRD
 * describes: an Office questionnaire submitted against the Warehouse phase, a
 * styling change to the export, an unreadable highlight, and a file that cannot
 * be attributed to a site.
 */

type Fixture = IngestFixture & { id: string; label: string; note: string }

function asEntries(answers: { questionRef: string; response: unknown; comment?: string }[]) {
  return answers.map((answer) => ({
    ref: answer.questionRef,
    response: answer.response as Fixture['answers'][number]['response'],
    comment: answer.comment,
  }))
}

const OFFICE_REFS = WAREHOUSE_QUESTIONS.slice(0, 40).map((question) => question.ref)

export const INGEST_FIXTURES: Fixture[] = [
  {
    id: 'fx-port-adelaide',
    label: 'SSRA_SA109_PortAdelaide.pdf',
    note: 'The Appendix D submission: 78 of 78 resolved — 57 Yes, 8 No, 13 Not Applicable. Passes.',
    fileName: 'SSRA_SA109_PortAdelaide.pdf',
    fileKind: 'pdf',
    siteId: PORT_ADELAIDE_ID,
    declaredType: 'Warehouse',
    answers: asEntries(portAdelaideAnswers()),
  },
  {
    id: 'fx-braeside',
    label: 'SSRA_VI263_Braeside.pdf',
    note: 'A clean Warehouse export for a site whose assessment is accepted but which has no plan yet.',
    fileName: 'SSRA_VI263_Braeside.pdf',
    fileKind: 'pdf',
    siteId: BRAESIDE_ID,
    declaredType: 'Warehouse',
    answers: asEntries(generateAnswers(BRAESIDE_ID)),
  },
  {
    id: 'fx-erskine-unanswered',
    label: 'SSRA_NS366_ErskinePark.pdf',
    note: 'Passes, but question 9.3.3 carries no highlight. It reaches the plan as unanswered — a visible placeholder, never a default (R47).',
    fileName: 'SSRA_NS366_ErskinePark.pdf',
    fileKind: 'pdf',
    siteId: ERSKINE_PARK_ID,
    declaredType: 'Warehouse',
    answers: asEntries(generateAnswers(ERSKINE_PARK_ID, { leaveUnanswered: '9.3.3' })),
  },
  {
    id: 'fx-office',
    label: 'SSRA_NS801_Mascot_Office.pdf',
    note: 'Rejected. An Office export — 40 questions against the Warehouse questionnaire’s 78, and the wrong questionnaire for this phase.',
    fileName: 'SSRA_NS801_Mascot_Office.pdf',
    fileKind: 'pdf',
    declaredType: 'Office',
    answers: OFFICE_REFS.map((ref) => ({ ref, response: 'Yes' as const })),
  },
  {
    id: 'fx-styling-drift',
    label: 'SSRA_QL164_Bohle_v2export.pdf',
    note: 'Rejected. The export layout changed. This is the failure the PRD warns about: read it on a guess and the plan would assert controls the site does not have.',
    fileName: 'SSRA_QL164_Bohle_v2export.pdf',
    fileKind: 'pdf',
    siteId: 'site-ql164',
    declaredType: 'Warehouse',
    answers: asEntries(generateAnswers('site-ql164')),
    faults: { formatVersionChanged: true },
  },
  {
    id: 'fx-unreadable',
    label: 'SSRA_VI251_Somerton_scanned.pdf',
    note: 'Rejected. Two highlights do not bound exactly one word, so those answers cannot be read. The whole file is rejected — there is no partial ingest.',
    fileName: 'SSRA_VI251_Somerton_scanned.pdf',
    fileKind: 'pdf',
    siteId: 'site-vi251',
    declaredType: 'Warehouse',
    answers: asEntries(generateAnswers('site-vi251')),
    faults: { unreadableAnswers: ['9.3.1', '9.7.2'] },
  },
  {
    id: 'fx-no-site-id',
    label: 'SSRA_export_20260728.pdf',
    note: 'Rejected. No site identifier in the site information block, so the file cannot be attributed to a site. Also shows item 4’s empty state field and two-line address.',
    fileName: 'SSRA_export_20260728.pdf',
    fileKind: 'pdf',
    declaredType: 'Warehouse',
    answers: asEntries(generateAnswers('unknown-site')),
    faults: { missingSiteIdentifier: true, emptyStateField: true, multiLineAddress: true },
  },
]

export function fixtureById(id: string): Fixture | undefined {
  return INGEST_FIXTURES.find((fixture) => fixture.id === id)
}
