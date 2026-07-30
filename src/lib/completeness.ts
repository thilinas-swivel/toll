import type {
  Answer,
  CompletenessFinding,
  Plan,
  QuestionDef,
  TemplateSection,
} from '@/types/domain'
import { makeId } from './util'

/**
 * The completeness check (WF-04, R29).
 *
 * PRD §4 Stage 6: "If anything is outstanding, the system lists exactly what is
 * missing and does not allow the submission to proceed. There is no route past
 * this check." The gate is therefore a blocking panel in the UI, never a
 * dismissible warning.
 *
 * WF-05 note: "mandatory section" has no requirement behind it and the concept
 * is undefined in the PRD. The definition used here — a section marked mandatory
 * must carry resolved content — is the product's own, and the UI says so, so it
 * can be corrected rather than inherited silently.
 */

/**
 * A fragment to be pasted mid-sentence, with any full stop of its own removed.
 * Without this the messages read "... under item 13.." — these are shown to the
 * people the plan is being produced for, so the punctuation matters.
 */
function trailing(value: string | undefined): string | undefined {
  const trimmed = value?.trim().replace(/\.+$/, '')
  return trimmed ? trimmed : undefined
}

export interface CompletenessInput {
  plan: Plan
  sections: TemplateSection[]
  questions: QuestionDef[]
  answers: Answer[]
  /** ING-13: owner capture has no requirement; off unless governance asks. */
  requireRemediationOwner: boolean
}

export function checkCompleteness(input: CompletenessInput): CompletenessFinding[] {
  const { plan, sections, questions, answers, requireRemediationOwner } = input
  const findings: CompletenessFinding[] = []
  const sectionById = new Map(sections.map((section) => [section.id, section]))
  const questionByRef = new Map(questions.map((question) => [question.ref, question]))

  // R47 / R50 — every placeholder must be resolved before approval.
  //
  // The three situations are reported separately. Grouping an unagreed template
  // treatment under "missing site details" sent the user to correct a site record
  // that was not the problem.
  for (const clause of plan.clauses) {
    if (!clause.placeholder) continue
    if (clause.resolvedText?.trim()) continue

    const section = sectionById.get(clause.sectionId)
    const where = `Section ${section?.number ?? '—'}${section?.title ? ` ${section.title}` : ''}`
    const kind = clause.placeholderKind ?? (clause.questionRef ? 'question' : 'site-detail')

    if (kind === 'question') {
      findings.push({
        id: makeId('finding'),
        kind: 'placeholder',
        sectionId: clause.sectionId,
        questionRef: clause.questionRef,
        message: `${where} carries an unresolved placeholder because question ${clause.questionRef} was not answered.`,
        requirement: 'R47',
      })
      continue
    }

    if (kind === 'unconfirmed-section') {
      findings.push({
        id: makeId('finding'),
        kind: 'unconfirmed-section',
        sectionId: clause.sectionId,
        message: `${where} has no agreed treatment yet — ${trailing(clause.placeholderPrompt) ?? 'it is being settled with the framework owner'}.`,
        requirement: 'item 13',
      })
      continue
    }

    findings.push({
      id: makeId('finding'),
      kind: 'site-detail',
      sectionId: clause.sectionId,
      message: `${where} is incomplete: ${trailing(clause.placeholderPrompt) ?? 'a detail is missing from the site record'}.`,
      requirement: 'R50',
    })
  }

  // R22 / R27 — editable regions pre-filled with template wording must be
  // completed by a person before the draft can be submitted.
  for (const clause of plan.clauses) {
    if (!clause.editable) continue
    if (clause.resolvedText?.trim()) continue
    const section = sectionById.get(clause.sectionId)
    findings.push({
      id: makeId('finding'),
      kind: 'mandatory-section',
      sectionId: clause.sectionId,
      questionRef: clause.questionRef,
      // Led by the question where there is one, so the reference in the message
      // matches the reference shown beside it rather than naming a section number
      // the reader has to reconcile against it.
      message: clause.questionRef
        ? `Question ${clause.questionRef} needs the site's current arrangements described, in section ${section?.number ?? '—'}.`
        : `Section ${section?.number ?? '—'}${section?.title ? ` ${section.title}` : ''} is still template wording and needs to be made site-specific.`,
      requirement: 'R22',
    })
  }

  // Operating rule 4 / R04 / R29 — every No carries a date before approval.
  for (const answer of answers) {
    if (answer.response !== 'No') continue
    const question = questionByRef.get(answer.questionRef)
    if (question?.informational) continue

    const item = plan.outstanding.find((entry) => entry.questionRef === answer.questionRef)
    if (item?.rolledUpInto) continue

    if (!answer.remediationDate) {
      findings.push({
        id: makeId('finding'),
        kind: 'missing-date',
        questionRef: answer.questionRef,
        message: `Question ${answer.questionRef} was answered No with no date by which the control will be in place.`,
        requirement: 'R04',
      })
    }
    if (requireRemediationOwner && !answer.remediationOwner) {
      findings.push({
        id: makeId('finding'),
        kind: 'missing-owner',
        questionRef: answer.questionRef,
        message: `Question ${answer.questionRef} was answered No with nobody recorded as responsible.`,
        requirement: 'ING-13 — no requirement in Appendix A',
      })
    }
  }

  // R48 — a question with no rule blocks that site's plan until one is added.
  for (const ref of plan.unmappedQuestions) {
    findings.push({
      id: makeId('finding'),
      kind: 'unmapped',
      questionRef: ref,
      message: `Question ${ref} has no rule. A rule must be added under change control before this site's plan is approved.`,
      requirement: 'R48',
    })
  }

  // Mandatory sections with nothing in them at all.
  for (const section of sections) {
    if (!section.mandatory) continue
    const has = plan.clauses.some(
      (clause) =>
        clause.sectionId === section.id && (clause.text.trim() || clause.resolvedText?.trim()),
    )
    if (!has) {
      findings.push({
        id: makeId('finding'),
        kind: 'mandatory-section',
        sectionId: section.id,
        message: `Section ${section.number} ${section.title} is mandatory and has no content.`,
        requirement: 'PRD §4 Stage 6 — concept undefined (WF-05)',
      })
    }
  }

  return findings
}

export function summariseFindings(findings: CompletenessFinding[]): Record<string, number> {
  return findings.reduce<Record<string, number>>((acc, finding) => {
    acc[finding.kind] = (acc[finding.kind] ?? 0) + 1
    return acc
  }, {})
}
