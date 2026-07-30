import type { Answer, QuestionDef, RiskRating } from '@/types/domain'
import { sum } from './util'

/**
 * Risk rating (WS4). Held behind this interface and nowhere else, so the method
 * can be replaced or extended in a later phase without touching the rules or
 * the assembly (R17).
 *
 * PRD dependency: the scoring method used by the current assessment tool is
 * undocumented, and item 15 records that it must be recovered and confirmed
 * with Group Security before implementation (R15). Until then the product uses
 * the agreed fallback below. Every surface that shows a rating names the method
 * that produced it.
 */

export interface RiskMethod {
  id: string
  label: string
  description: string
  rate(answers: Answer[], questions: QuestionDef[]): RiskRating
}

/** Section weights for the fallback. Physical controls dominate. */
export const FALLBACK_WEIGHTS: Record<string, number> = {
  '1': 2,
  '2': 3,
  '3': 5,
  '4': 4,
  '5': 3,
  '6': 4,
  '7': 2,
  '8': 0, // Certification status is informational, not a control.
  '9': 6,
  '10': 2,
}

export const BANDS: { band: RiskRating['band']; min: number; note: string }[] = [
  { band: 'Low', min: 0, note: 'Controls substantially in place.' },
  { band: 'Moderate', min: 15, note: 'Gaps present; remediation dates required.' },
  { band: 'High', min: 35, note: 'Material gaps across weighted control areas.' },
  { band: 'Extreme', min: 60, note: 'Widespread absence of weighted controls.' },
]

export function bandFor(score: number): RiskRating['band'] {
  let result: RiskRating['band'] = 'Low'
  for (const entry of BANDS) {
    if (score >= entry.min) result = entry.band
  }
  return result
}

export const weightedFallback: RiskMethod = {
  id: 'weighted-fallback-v1',
  label: 'Weighted score (interim fallback)',
  description:
    "Sums a per-section weight for every control answered No. Informational questions carry no weight. This is the fallback agreed while the assessment tool's own method is recovered under item 15 — it is not the Toll method, and the first version is not expected to be final.",
  rate(answers, questions) {
    const byRef = new Map(questions.map((question) => [question.ref, question]))
    const perSection = new Map<string, { title: string; score: number }>()

    for (const answer of answers) {
      if (answer.response !== 'No') continue
      const question = byRef.get(answer.questionRef)
      if (!question || question.informational) continue
      const weight = FALLBACK_WEIGHTS[question.section] ?? 1
      const existing = perSection.get(question.section)
      if (existing) existing.score += weight
      else perSection.set(question.section, { title: question.sectionTitle, score: weight })
    }

    const drivers = [...perSection.entries()]
      .map(([section, value]) => ({
        label: `${section}. ${value.title}`,
        contribution: value.score,
      }))
      .sort((a, b) => b.contribution - a.contribution)

    const score = sum(drivers.map((driver) => driver.contribution))

    return { method: weightedFallback.label, score, band: bandFor(score), drivers }
  },
}

export const RISK_METHODS: RiskMethod[] = [weightedFallback]

export function rateSite(
  answers: Answer[],
  questions: QuestionDef[],
  methodId = weightedFallback.id,
): RiskRating {
  const method = RISK_METHODS.find((candidate) => candidate.id === methodId) ?? weightedFallback
  return method.rate(answers, questions)
}
