import type { Rag, Stage } from '@/types/domain'
import { daysUntil, monthsSince } from './dates'

/**
 * PRD §9.1 — the nine stages in full, with the colour each shows in reporting
 * and the rule that governs its timing. Modelled as a state machine (VER-04)
 * rather than loose status flags.
 *
 * PRD Figure 8 shows a simplified sequence; item 24 records that the two views
 * are not yet reconciled. This module is the nine-stage set, which §9.1 calls
 * "the complete set", and the UI labels it as such.
 */

export interface StageMeta {
  id: Stage
  label: string
  rag: Rag
  meaning: string
  timing: string
  /** Which of the eight process stages of PRD §4 the site is sitting in. */
  processStage: number
}

export const STAGES: StageMeta[] = [
  {
    id: 'not-issued',
    label: 'Not issued',
    rag: 'red',
    meaning: 'The site has not yet been issued an assessment.',
    timing: 'Until it is issued',
    processStage: 1,
  },
  {
    id: 'assessment-in-progress',
    label: 'Assessment in progress',
    rag: 'amber',
    meaning: 'Issued and being completed, including any delegated questions.',
    timing: 'From issue until submission',
    processStage: 2,
  },
  {
    id: 'submitted-under-review',
    label: 'Submitted and under review',
    rag: 'amber',
    meaning: 'Submitted and awaiting or undergoing review. May be returned for correction.',
    timing: "According to the security team's review turnaround",
    processStage: 3,
  },
  {
    id: 'assessment-accepted',
    label: 'Assessment accepted',
    rag: 'amber',
    meaning: 'Accepted by the security team and eligible for a plan to be produced.',
    timing: 'A plan follows automatically or on request',
    processStage: 4,
  },
  {
    id: 'draft-being-completed',
    label: 'Draft plan being completed',
    rag: 'amber',
    meaning: 'A draft exists and the site is completing the site-specific parts.',
    timing: 'The date last worked on is shown',
    processStage: 6,
  },
  {
    id: 'approved',
    label: 'Approved',
    rag: 'green',
    meaning: 'Complete and approved by the security team.',
    timing: 'Publication is expected promptly',
    processStage: 7,
  },
  {
    id: 'published',
    label: 'Published',
    rag: 'green',
    meaning: 'The PDF is available on the intranet and the editable version is current.',
    timing: 'Remains green while the assessment is inside the review cycle',
    processStage: 8,
  },
  {
    id: 'review-due',
    label: 'Review due',
    rag: 'amber',
    meaning: 'Published, but the review point is approaching.',
    timing: 'A reminder is issued automatically',
    processStage: 8,
  },
  {
    id: 'overdue',
    label: 'Overdue',
    rag: 'red',
    meaning: 'Not reviewed within the cycle, or a review was abandoned.',
    timing: 'The site counts as non-compliant in reporting',
    processStage: 8,
  },
]

const BY_ID = new Map(STAGES.map((stage) => [stage.id, stage]))

export function stageMeta(stage: Stage): StageMeta {
  const meta = BY_ID.get(stage)
  if (!meta) throw new Error(`Unknown stage: ${stage}`)
  return meta
}

export function stageRag(stage: Stage): Rag {
  return stageMeta(stage).rag
}

/** Operating rule 7: an assessment older than the cycle counts as non-compliant. */
export function isCompliant(stage: Stage): boolean {
  return stage === 'approved' || stage === 'published' || stage === 'review-due'
}

export function hasCurrentPlan(stage: Stage): boolean {
  return stage === 'published' || stage === 'review-due'
}

/** The eight process stages of PRD §4, for the record-page progress rail. */
export const PROCESS_STAGES = [
  { n: 1, title: 'Questionnaire issued', party: 'Security team', existing: true },
  { n: 2, title: 'Site manager answers', party: 'Site manager', existing: true },
  { n: 3, title: 'Assessment accepted', party: 'Security team', existing: true },
  { n: 4, title: 'Answers read and mapped', party: 'Generation engine', existing: false },
  { n: 5, title: 'Draft assembled', party: 'Generation engine', existing: false },
  { n: 6, title: 'Site completes the draft', party: 'Site manager', existing: false },
  { n: 7, title: 'Plan approved', party: 'Approver', existing: false },
  { n: 8, title: 'Published, review clock starts', party: 'Platform', existing: false },
] as const

/**
 * Derive the reporting stage of a published site from its review date, so the
 * scheduler and the dashboard cannot disagree (VER-13).
 */
export function derivePublishedStage(
  reviewDueAt: string | undefined,
  reminderLeadDays: number,
): Stage {
  if (!reviewDueAt) return 'published'
  const remaining = daysUntil(reviewDueAt)
  if (remaining < 0) return 'overdue'
  if (remaining <= reminderLeadDays) return 'review-due'
  return 'published'
}

/** Reporting counts an assessment stale once it passes the configured cycle. */
export function assessmentIsStale(acceptedAt: string | undefined, cycleMonths: number): boolean {
  const age = monthsSince(acceptedAt)
  if (age === null) return true
  return age > cycleMonths
}
