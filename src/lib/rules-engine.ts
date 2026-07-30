import type { Answer, PlanClause, QuestionDef, Rule } from '@/types/domain'
import { makeId } from './util'

/**
 * The rules engine (WS3). Deterministic if–then population only: the same
 * inputs produce the same wording every time, and no generated or
 * probabilistic content is used (R11).
 *
 * INV-01 — the single choke point. Every affirmative statement in a plan is
 * emitted by affirm(), which cannot be reached without a confirming Yes. This
 * is the primary safety control behind operating rule 9 and R46: a plan that
 * overstates a site's security position is worse than no plan.
 */

/** Opaque witness that a Yes was actually recorded. Only mintable below. */
declare const yesBrand: unique symbol
type ConfirmedYes = { readonly [yesBrand]: true; readonly ref: string }

function confirmYes(answer: Answer): ConfirmedYes | null {
  if (answer.response !== 'Yes') return null
  return { ref: answer.questionRef } as unknown as ConfirmedYes
}

/** Close a fragment into a sentence without doubling its full stop. */
function sentence(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`
}

/**
 * The only function permitted to produce a positive control statement.
 *
 * Where a rule carries no {{detail}} slot, the structured Yes detail is added as
 * its own labelled sentence. Concatenating it onto the end of the rule's wording
 * produced run-ons in the plan body — "The site has a designated security
 * representative Recorded at the site." — and this text is read by certification
 * auditors, so it has to be grammatical.
 */
function affirm(
  witness: ConfirmedYes,
  rule: Rule,
  answer: Answer,
  detailLabel?: string,
): string {
  if (witness.ref !== rule.questionRef) {
    throw new Error(`Affirmation witness mismatch: ${witness.ref} vs ${rule.questionRef}`)
  }
  const detail = answer.yesDetail?.trim()
  if (!detail) return sentence(rule.yesText)

  // Rules may carry a {{detail}} slot for item 14's structured Yes detail.
  if (rule.yesText.includes('{{detail}}')) {
    return sentence(rule.yesText.replace('{{detail}}', detail))
  }

  const lead = detailLabel?.trim() ? `${detailLabel.trim()}: ` : ''
  return `${sentence(rule.yesText)} ${sentence(`${lead}${detail}`)}`
}

export interface EvaluationInput {
  rule: Rule
  question: QuestionDef
  answer: Answer | undefined
  /** Refs of parent questions already answered No, for item 17 roll-up. */
  parentsAnsweredNo: Set<string>
}

export interface EvaluationResult {
  clause: PlanClause | null
  /** Set where the answer creates an item for someone to close. */
  outstanding: { informational: boolean; rolledUpInto?: string } | null
  /** Raised where a comment contradicts its answer (item 19, RUL-10). */
  flag: string | null
}

const NEGATING_PHRASES = [
  'no visibility',
  'not sure',
  'unknown',
  'unsure',
  'do not know',
  "don't know",
  'cannot confirm',
  'to be confirmed',
  'awaiting',
  'in progress',
  'will be',
  'planned',
]

/** The answer governs; the comment is only ever flagged for review (item 19). */
export function detectContradiction(answer: Answer): string | null {
  if (answer.response !== 'Yes') return null
  const comment = answer.comment?.toLowerCase()
  if (!comment) return null
  const hit = NEGATING_PHRASES.find((phrase) => comment.includes(phrase))
  if (!hit) return null
  return `Answered Yes, but the comment reads closer to unknown than to yes ("${hit}"). The answer governs; flagged for the security team to review.`
}

export function evaluate(input: EvaluationInput): EvaluationResult {
  const { rule, question, answer, parentsAnsweredNo } = input
  const flag = answer ? detectContradiction(answer) : null
  const sectionId = rule.targetSectionId

  // Item 13: no section in the template can receive this control yet. Nothing
  // is emitted; the reconciliation report carries the gap instead.
  if (!sectionId) {
    return { clause: null, outstanding: null, flag }
  }

  const base = { id: makeId('clause'), sectionId, questionRef: rule.questionRef }

  // R47 — unanswered on an accepted assessment: visible placeholder, listed by
  // the completeness check, approval blocked. Never a default.
  if (!answer || answer.response === null) {
    return {
      clause: {
        ...base,
        origin: 'placeholder',
        placeholder: true,
        placeholderKind: 'question',
        text: `[QUESTION ${rule.questionRef} WAS NOT ANSWERED — A RESPONSE IS REQUIRED]`,
        placeholderPrompt: question.text,
      },
      outstanding: null,
      flag,
    }
  }

  if (answer.response === 'Yes') {
    const witness = confirmYes(answer)
    if (!witness) throw new Error('Unreachable: Yes without a witness')
    return {
      clause: {
        ...base,
        origin: 'answer',
        text: affirm(witness, rule, answer, question.yesDetailLabel),
      },
      outstanding: null,
      flag,
    }
  }

  if (answer.response === 'No') {
    // Item 18 / RUL-08: on an informational question a No is a fact about the
    // site, not a shortcoming, so it never becomes an outstanding item.
    const informational = rule.informational || Boolean(question.informational)
    const parent = question.dependsOn
    const rolledUpInto = parent && parentsAnsweredNo.has(parent) ? parent : undefined

    return {
      clause: {
        ...base,
        origin: 'answer',
        text: rule.noText,
        editable: true,
      },
      outstanding: informational ? { informational: true } : { informational: false, rolledUpInto },
      flag,
    }
  }

  // Not Applicable — treatment is set per question (R14, item 16).
  if (rule.naTreatment === 'omit-clause') {
    return { clause: null, outstanding: null, flag }
  }
  return {
    clause: {
      ...base,
      origin: 'answer',
      text: rule.naText ?? 'This control does not apply to the site.',
    },
    outstanding: null,
    flag,
  }
}

/**
 * Config validation (RUL-03). More code than the evaluator, and it is what
 * stops a half-configured workbook reaching a real site.
 */
export interface RuleSetProblem {
  severity: 'error' | 'warning'
  ruleId?: string
  questionRef?: string
  message: string
}

export function validateRuleSet(
  rules: Rule[],
  questions: QuestionDef[],
  sectionIds: Set<string>,
): RuleSetProblem[] {
  const problems: RuleSetProblem[] = []
  const seen = new Map<string, Rule>()

  for (const rule of rules) {
    const key = `${rule.questionnaire}::${rule.questionRef}`
    if (seen.has(key)) {
      problems.push({
        severity: 'error',
        ruleId: rule.id,
        questionRef: rule.questionRef,
        message: `Duplicate rule for ${rule.questionRef}. Rules are keyed on questionnaire and question together.`,
      })
    }
    seen.set(key, rule)

    if (rule.targetSectionId && !sectionIds.has(rule.targetSectionId)) {
      problems.push({
        severity: 'error',
        ruleId: rule.id,
        questionRef: rule.questionRef,
        message: `Target section ${rule.targetSectionId} does not exist in the baselined template.`,
      })
    }
    if (!rule.yesText.trim()) {
      problems.push({
        severity: 'error',
        ruleId: rule.id,
        questionRef: rule.questionRef,
        message: 'The Yes branch has no wording.',
      })
    }
    if (!rule.noText.trim()) {
      problems.push({
        severity: 'error',
        ruleId: rule.id,
        questionRef: rule.questionRef,
        message: 'The No branch has no wording.',
      })
    }
    if (rule.naTreatment === 'state-not-applicable' && !rule.naText?.trim()) {
      problems.push({
        severity: 'warning',
        ruleId: rule.id,
        questionRef: rule.questionRef,
        message: 'Set to state non-applicability, but no wording is given.',
      })
    }
    if (rule.status !== 'approved') {
      problems.push({
        severity: 'warning',
        ruleId: rule.id,
        questionRef: rule.questionRef,
        message: `Rule is ${rule.status}. Every rule must be approved before the phase can be accepted.`,
      })
    }
  }

  // Coverage against the question set (R08 — all 78 questions).
  for (const question of questions) {
    if (!seen.has(`${question.questionnaire}::${question.ref}`)) {
      problems.push({
        severity: 'error',
        questionRef: question.ref,
        message: `No rule covers ${question.ref}. The plan is produced without it and the question reported (R48).`,
      })
    }
  }

  return problems
}

export function ruleIndex(rules: Rule[]): Map<string, Rule> {
  return new Map(rules.map((rule) => [`${rule.questionnaire}::${rule.questionRef}`, rule]))
}
