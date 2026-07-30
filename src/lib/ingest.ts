import type { Answer, IngestRun, IngestStep, QuestionDef, Response } from '@/types/domain'
import { makeId } from './util'
import { nowIso } from './dates'

/**
 * Reading and checking the answer export (WS2), following PRD §5.4 / Figure 4.
 *
 * The export the assessment tool produces today is a PDF. Its plain text yields
 * the question and all three possible answers but not which one was chosen; the
 * choice is carried by a coloured highlight closely surrounding the selected
 * word. The production component locates those highlights and pairs each to its
 * question by walking the document in order.
 *
 * ING-04 is the control that matters here, and it has no requirement behind it:
 * the extraction validates itself — expected question count, exactly one answer
 * per question, no orphans, no duplicates — and fails closed. A styling change
 * to the PDF must break loudly, because a silent failure would produce a plan
 * asserting controls a site does not have.
 *
 * In this application the six steps run against a supplied fixture rather than a
 * real PDF. The step sequence, the pass/fail semantics and the report are the
 * production ones; only the extraction itself is stubbed.
 */

export const INGEST_STEPS: Omit<IngestStep, 'status' | 'findings'>[] = [
  {
    id: 'check-file',
    label: 'Check the file',
    detail: 'Right template? Right site? Expected question count?',
  },
  {
    id: 'find-questions',
    label: 'Find the questions',
    detail: 'Numbered headings 1.1 … 10.7. Subsection headings skipped.',
  },
  { id: 'find-highlights', label: 'Find the highlights', detail: 'Locate the highlight fill.' },
  {
    id: 'read-answer',
    label: 'Read the answer',
    detail: 'The highlight tightly bounds the chosen word — that is the answer.',
  },
  {
    id: 'pair-to-question',
    label: 'Pair to question',
    detail: 'Walk document order; each highlight binds to the last question.',
  },
  {
    id: 'prove-it',
    label: 'Prove it',
    detail: 'Exactly one answer per question. No orphans. No duplicates.',
  },
]

export interface IngestFixture {
  fileName: string
  fileKind: IngestRun['fileKind']
  siteId?: string
  /** Site type recorded in the file's own header block. */
  declaredType: string
  answers: { ref: string; response: Response | null; comment?: string }[]
  /** Deliberate faults, so the rejection path can be exercised. */
  faults?: {
    unreadableAnswers?: string[]
    duplicateAnswers?: string[]
    missingSiteIdentifier?: boolean
    formatVersionChanged?: boolean
    emptyStateField?: boolean
    multiLineAddress?: boolean
  }
}

export interface IngestResult {
  run: IngestRun
  /** Populated only on an accepted run. A rejected file yields nothing (R49). */
  answers: Answer[] | null
}

export function runIngest(
  fixture: IngestFixture,
  questions: QuestionDef[],
  uploadedBy: string,
): IngestResult {
  const faults = fixture.faults ?? {}
  const expected = questions.length
  const steps: IngestStep[] = INGEST_STEPS.map((step) => ({
    ...step,
    status: 'pending',
    findings: [],
  }))

  const setStep = (id: IngestStep['id'], status: IngestStep['status'], findings: string[] = []) => {
    const step = steps.find((candidate) => candidate.id === id)
    if (!step) return
    step.status = status
    step.findings = findings
  }

  const knownRefs = new Set(questions.map((question) => question.ref))
  let rejected = false

  // 1. Check the file. Note that item 4's empty and multi-line field cases are
  // reported but do not block — item 4 is still to be settled.
  const fileFindings: string[] = []
  const fileBlocking: string[] = []
  if (faults.missingSiteIdentifier) {
    fileBlocking.push(
      'No site identifier in the site information block. The file cannot be attributed to a site.',
    )
  }
  if (faults.formatVersionChanged) {
    fileBlocking.push(
      'The export layout does not match the format this reader was built against. Rejected rather than read on a guess — a styling change must fail loudly.',
    )
  }
  if (fixture.declaredType !== 'Warehouse') {
    fileBlocking.push(
      `The file declares site type "${fixture.declaredType}". Phase 1 reads the Warehouse questionnaire only.`,
    )
  }
  if (faults.emptyStateField) {
    fileFindings.push('The state field in the site information block is empty (item 4, not blocking).')
  }
  if (faults.multiLineAddress) {
    fileFindings.push('The street address runs across two lines and was joined (item 4, not blocking).')
  }
  if (fileBlocking.length > 0) rejected = true
  setStep('check-file', fileBlocking.length > 0 ? 'fail' : 'pass', [
    ...fileBlocking,
    ...fileFindings,
  ])

  // 2. Find the questions.
  const found = fixture.answers.length
  const questionFindings: string[] = []
  if (found !== expected) {
    questionFindings.push(
      `Found ${found} questions; the Warehouse questionnaire has ${expected}. Either this is not the expected questionnaire, or headings were missed.`,
    )
    rejected = true
  }
  const unknown = fixture.answers.filter((answer) => !knownRefs.has(answer.ref)).map((a) => a.ref)
  if (unknown.length > 0) {
    questionFindings.push(`Questions not in the questionnaire definition: ${unknown.join(', ')}.`)
    rejected = true
  }
  if (questionFindings.length === 0) {
    questionFindings.push(`${found} numbered questions located in document order.`)
  }
  setStep('find-questions', unknown.length > 0 || found !== expected ? 'fail' : 'pass', questionFindings)

  // 3. Find the highlights.
  setStep('find-highlights', 'pass', [
    `${fixture.answers.filter((answer) => answer.response !== null).length} highlight regions located.`,
  ])

  // 4. Read the answer.
  const unreadable = faults.unreadableAnswers ?? []
  const readFindings = unreadable.map(
    (ref) =>
      `Question ${ref}: the highlight does not bound exactly one word. The answer cannot be read.`,
  )
  if (unreadable.length > 0) rejected = true
  setStep('read-answer', unreadable.length > 0 ? 'fail' : 'pass', readFindings.length ? readFindings : ['Every highlight bounds a single word.'])

  // 5. Pair to question.
  const nulls = fixture.answers.filter((answer) => answer.response === null).map((a) => a.ref)
  const pairFindings = nulls.map(
    (ref) =>
      `Question ${ref} has no highlight. It reaches the plan as unanswered (R47), not as a default.`,
  )
  setStep('pair-to-question', 'pass', pairFindings.length ? pairFindings : ['Every highlight bound to its question.'])

  // 6. Prove it. Exactly one answer per question, no orphans, no duplicates.
  const duplicates = faults.duplicateAnswers ?? []
  const proveFindings: string[] = []
  if (duplicates.length > 0) {
    proveFindings.push(
      ...duplicates.map(
        (ref) =>
          `Question ${ref} resolved to more than one answer. The system does not choose between them.`,
      ),
    )
    rejected = true
  }
  const seen = new Set<string>()
  for (const answer of fixture.answers) {
    if (seen.has(answer.ref)) {
      proveFindings.push(`Question ${answer.ref} appears twice in the file.`)
      rejected = true
    }
    seen.add(answer.ref)
  }
  const missing = questions.filter((question) => !seen.has(question.ref)).map((q) => q.ref)
  if (missing.length > 0 && missing.length < expected) {
    const head = missing.slice(0, 8).join(', ')
    const tail = missing.length > 8 ? `, and ${missing.length - 8} more` : ''
    proveFindings.push(`No entry at all for: ${head}${tail}.`)
    rejected = true
  }
  if (proveFindings.length === 0) {
    proveFindings.push(`${expected} of ${expected} questions resolved to exactly one answer.`)
  }
  setStep('prove-it', rejected ? 'fail' : 'pass', proveFindings)

  const resolvedAnswers = fixture.answers.filter(
    (answer) => answer.response !== null && !unreadable.includes(answer.ref),
  )

  const tally = {
    Yes: resolvedAnswers.filter((answer) => answer.response === 'Yes').length,
    No: resolvedAnswers.filter((answer) => answer.response === 'No').length,
    NA: resolvedAnswers.filter((answer) => answer.response === 'NA').length,
    unclear: unreadable.length + nulls.length,
  }

  const run: IngestRun = {
    id: makeId('run'),
    fileName: fixture.fileName,
    fileKind: fixture.fileKind,
    uploadedBy,
    uploadedAt: nowIso(),
    siteId: faults.missingSiteIdentifier ? undefined : fixture.siteId,
    outcome: rejected ? 'rejected' : 'accepted',
    questionsExpected: expected,
    questionsResolved: rejected ? 0 : resolvedAnswers.length,
    tally,
    steps,
  }

  if (rejected) return { run, answers: null }

  const answers: Answer[] = fixture.answers.map((answer) => ({
    questionRef: answer.ref,
    response: answer.response,
    comment: answer.comment,
  }))

  return { run, answers }
}
