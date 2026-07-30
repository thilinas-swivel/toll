import type {
  Assessment,
  OutstandingItem,
  Plan,
  Rule,
  Settings,
  Site,
  Stage,
} from '@/types/domain'
import { STAGES, hasCurrentPlan, isCompliant } from '@/lib/lifecycle'
import { compareRefs, pct } from '@/lib/util'
import { questionByRef, subsectionOf } from '@/data/questions.warehouse'
import { templateSectionById } from '@/data/template.warehouse'

/**
 * Reporting derivations (WS11). Kept out of components so the dashboard, the
 * outstanding-items roll-up and the review screens cannot disagree about what
 * "compliant" means (R43, R45, operating rule 7).
 */

export interface EstateSummary {
  total: number
  warehouse: number
  inScope: number
  assessmentCurrent: number
  assessmentCurrentPct: number
  planPublished: number
  planPublishedPct: number
  nonCompliant: number
  byStage: { stage: Stage; label: string; count: number; rag: string }[]
  byDivision: { division: string; total: number; published: number; overdue: number }[]
}

export function summariseEstate(sites: Site[]): EstateSummary {
  const total = sites.length
  const warehouse = sites.filter((site) => site.siteType === 'Warehouse').length
  const assessmentCurrent = sites.filter((site) => isCompliant(site.stage)).length
  const planPublished = sites.filter((site) => hasCurrentPlan(site.stage)).length

  const byStage = STAGES.map((meta) => ({
    stage: meta.id,
    label: meta.label,
    rag: meta.rag,
    count: sites.filter((site) => site.stage === meta.id).length,
  }))

  const divisions = [...new Set(sites.map((site) => site.division))].sort()
  const byDivision = divisions.map((division) => {
    const inDivision = sites.filter((site) => site.division === division)
    return {
      division,
      total: inDivision.length,
      published: inDivision.filter((site) => hasCurrentPlan(site.stage)).length,
      overdue: inDivision.filter((site) => site.stage === 'overdue').length,
    }
  })

  return {
    total,
    warehouse,
    inScope: warehouse,
    assessmentCurrent,
    assessmentCurrentPct: pct(assessmentCurrent, total),
    planPublished,
    planPublishedPct: pct(planPublished, total),
    nonCompliant: sites.filter((site) => site.stage === 'overdue' || site.stage === 'not-issued')
      .length,
    byStage,
    byDivision,
  }
}

// ---------------------------------------------------------------- outstanding

export interface EstateOutstandingRow {
  key: string
  questionRef: string
  questionText: string
  subsection: string
  sectionTitle: string
  sites: { siteId: string; siteName: string; division: string; date?: string; owner?: string }[]
  earliestDate?: string
  withoutDate: number
}

/**
 * R44 — outstanding items brought together across sites and questions, so a
 * combined capital requirement reads as one decision rather than fifty.
 * Informational answers and items rolled up into a parent cause are excluded,
 * because neither is a gap to be funded (items 17 and 18).
 */
export function rollUpOutstanding(plans: Plan[], sites: Site[]): EstateOutstandingRow[] {
  const siteById = new Map(sites.map((site) => [site.id, site]))
  const rows = new Map<string, Omit<EstateOutstandingRow, 'withoutDate' | 'earliestDate'>>()

  for (const plan of plans) {
    const site = siteById.get(plan.siteId)
    if (!site) continue

    for (const item of plan.outstanding) {
      if (item.informational || item.rolledUpInto) continue
      const question = questionByRef(item.questionRef)
      const existing = rows.get(item.questionRef)
      const entry = {
        siteId: site.id,
        siteName: site.name,
        division: site.division,
        date: item.remediationDate,
        owner: item.remediationOwner,
      }

      if (existing) {
        existing.sites.push(entry)
      } else {
        rows.set(item.questionRef, {
          key: item.questionRef,
          questionRef: item.questionRef,
          questionText: item.questionText,
          subsection: subsectionOf(item.questionRef),
          sectionTitle: question?.sectionTitle ?? 'Unknown section',
          sites: [entry],
        })
      }
    }
  }

  return [...rows.values()]
    .map((row) => {
      const dates = row.sites
        .map((entry) => entry.date)
        .filter((date): date is string => Boolean(date))
        .sort()
      return {
        ...row,
        earliestDate: dates[0],
        withoutDate: row.sites.filter((entry) => !entry.date).length,
      }
    })
    .sort((a, b) => b.sites.length - a.sites.length || compareRefs(a.questionRef, b.questionRef))
}

export function openItemCount(plan: Plan): number {
  return plan.outstanding.filter((item) => !item.informational && !item.rolledUpInto).length
}

export function informationalCount(plan: Plan): number {
  return plan.outstanding.filter((item) => item.informational).length
}

export function rolledUpCount(plan: Plan): number {
  return plan.outstanding.filter((item) => Boolean(item.rolledUpInto)).length
}

// ---------------------------------------------------------------- rules

export interface ReconciliationSummary {
  fits: number
  needsConfirmation: number
  noSection: number
  total: number
  approved: number
  reviewed: number
  draft: number
  /** Template sections that no rule targets — four, per item 13. */
  sectionsWithNoQuestion: string[]
}

export function summariseRules(rules: Rule[], sectionIds: string[]): ReconciliationSummary {
  const targeted = new Set(
    rules.map((rule) => rule.targetSectionId).filter((id): id is string => Boolean(id)),
  )

  return {
    fits: rules.filter((rule) => rule.reconciliation === 'fits').length,
    needsConfirmation: rules.filter((rule) => rule.reconciliation === 'needs-confirmation').length,
    noSection: rules.filter((rule) => rule.reconciliation === 'no-section').length,
    total: rules.length,
    approved: rules.filter((rule) => rule.status === 'approved').length,
    reviewed: rules.filter((rule) => rule.status === 'reviewed').length,
    draft: rules.filter((rule) => rule.status === 'draft').length,
    sectionsWithNoQuestion: sectionIds.filter((id) => {
      if (targeted.has(id)) return false
      const section = templateSectionById(id)
      // Standard content and appendices are not expected to be answer-fed.
      return section?.kind === 'answer-driven'
    }),
  }
}

// ---------------------------------------------------------------- answers

export interface AnswerTally {
  Yes: number
  No: number
  NA: number
  unanswered: number
  total: number
}

export function tallyAnswers(assessment: Assessment | undefined): AnswerTally {
  const answers = assessment?.answers ?? []
  return {
    Yes: answers.filter((answer) => answer.response === 'Yes').length,
    No: answers.filter((answer) => answer.response === 'No').length,
    NA: answers.filter((answer) => answer.response === 'NA').length,
    unanswered: answers.filter((answer) => answer.response === null).length,
    total: answers.length,
  }
}

// ---------------------------------------------------------------- reviews

export interface ReviewRow {
  site: Site
  plan: Plan
  dueAt: string
}

export function reviewsDue(plans: Plan[], sites: Site[]): ReviewRow[] {
  const siteById = new Map(sites.map((site) => [site.id, site]))
  return plans
    .filter((plan) => Boolean(plan.reviewDueAt))
    .map((plan) => ({ plan, site: siteById.get(plan.siteId), dueAt: plan.reviewDueAt as string }))
    .filter((row): row is ReviewRow => Boolean(row.site))
    .sort((a, b) => (a.dueAt < b.dueAt ? -1 : 1))
}

// ---------------------------------------------------------------- helpers

export function planForSite(plans: Plan[], siteId: string): Plan | undefined {
  return plans.find((plan) => plan.siteId === siteId)
}

export function assessmentForSite(
  assessments: Assessment[],
  siteId: string,
): Assessment | undefined {
  return assessments.find((assessment) => assessment.siteId === siteId)
}

export function outstandingForSite(plan: Plan | undefined): OutstandingItem[] {
  if (!plan) return []
  return [...plan.outstanding]
    .filter((item) => !item.informational && !item.rolledUpInto)
    .sort((a, b) => compareRefs(a.questionRef, b.questionRef))
}

/** Unresolved decisions the estate is still carrying, shown on the dashboard. */
export function openDecisions(settings: Settings): { item: string; label: string; state: string }[] {
  return [
    {
      item: 'Item 1',
      label: 'Where site details come from',
      state:
        settings.siteDataSource === 'assessment-export'
          ? 'Reading the assessment export'
          : settings.siteDataSource,
    },
    {
      item: 'Item 13',
      label: 'Where each question’s content belongs',
      state: settings.adoptProposedSections
        ? 'Proposed sections adopted'
        : 'Proposed sections not adopted — some controls are not reflected',
    },
    {
      item: 'Item 15',
      label: 'The risk scoring method',
      state: 'Interim weighted fallback in use',
    },
    {
      item: 'Item 5',
      label: 'Which service delivers review reminders',
      state: settings.reminderChannel === 'undecided' ? 'Undecided' : settings.reminderChannel,
    },
    {
      item: 'Items 9 and 10',
      label: 'Hosting region, retention and destruction',
      state: settings.dataRetentionMonths ? `${settings.dataRetentionMonths} months` : 'Not agreed',
    },
    {
      item: 'Item 21',
      label: 'What the 80 per cent target measures',
      state: 'Provisional measure in use',
    },
  ]
}
