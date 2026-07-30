import { afterEach, describe, expect, it } from 'vitest'
import {
  STAGES,
  assessmentIsStale,
  derivePublishedStage,
  hasCurrentPlan,
  isCompliant,
  stageMeta,
} from './lifecycle'
import { addDays, addMonths, daysUntil, setClock, todayIso } from './dates'
import { can, canSeeSite, capabilitiesFor, visibleSites } from './permissions'
import { checkCompleteness } from './completeness'
import { bandFor, rateSite } from './risk-rating'
import type { Answer, Plan, QuestionDef, Site, TemplateSection, User } from '@/types/domain'

/** A fixed clock, so the cadence assertions do not drift with the calendar. */
const FIXED = new Date('2026-07-30T09:00:00+10:00')
setClock(() => FIXED)

afterEach(() => {
  setClock(() => FIXED)
})

describe('the nine reporting stages', () => {
  it('covers PRD §9.1 in full', () => {
    expect(STAGES).toHaveLength(9)
  })

  it('assigns red, amber or green to every stage', () => {
    for (const stage of STAGES) {
      expect(['red', 'amber', 'green']).toContain(stage.rag)
    }
  })

  it('counts only approved, published and review-due as compliant', () => {
    expect(isCompliant('published')).toBe(true)
    expect(isCompliant('review-due')).toBe(true)
    expect(isCompliant('approved')).toBe(true)
    expect(isCompliant('overdue')).toBe(false)
    expect(isCompliant('not-issued')).toBe(false)
  })

  it('counts a current plan only once it is published', () => {
    expect(hasCurrentPlan('published')).toBe(true)
    expect(hasCurrentPlan('review-due')).toBe(true)
    expect(hasCurrentPlan('approved')).toBe(false)
  })

  it('throws on an unknown stage rather than guessing', () => {
    // @ts-expect-error deliberately invalid
    expect(() => stageMeta('made-up')).toThrow()
  })
})

describe('derivePublishedStage', () => {
  it('is published while the review is beyond the reminder window', () => {
    expect(derivePublishedStage(addMonths(todayIso(), 6), 30)).toBe('published')
  })

  it('becomes review-due inside the reminder window', () => {
    expect(derivePublishedStage(addDays(todayIso(), 10), 30)).toBe('review-due')
  })

  it('becomes overdue once the date has passed', () => {
    expect(derivePublishedStage(addDays(todayIso(), -1), 30)).toBe('overdue')
  })

  it('stays published when no review date is set', () => {
    expect(derivePublishedStage(undefined, 30)).toBe('published')
  })
})

describe('assessmentIsStale — operating rule 7', () => {
  it('is not stale inside the cycle', () => {
    expect(assessmentIsStale(addMonths(todayIso(), -6), 12)).toBe(false)
  })

  it('is stale past the cycle', () => {
    expect(assessmentIsStale(addMonths(todayIso(), -14), 12)).toBe(true)
  })

  it('treats a missing acceptance date as stale', () => {
    expect(assessmentIsStale(undefined, 12)).toBe(true)
  })

  it('honours a 24-month cycle without a code change', () => {
    expect(assessmentIsStale(addMonths(todayIso(), -18), 24)).toBe(false)
  })
})

describe('date helpers', () => {
  it('does not roll 31 January into March', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
  })

  it('counts days to a future date as positive', () => {
    expect(daysUntil(addDays(todayIso(), 5))).toBe(5)
  })
})

describe('the permission matrix', () => {
  const manager: User = {
    id: 'u1',
    name: 'A',
    jobTitle: 'Site Manager',
    email: 'a@example.invalid',
    role: 'site-manager',
    siteId: 'site-1',
  }
  const owner: User = { ...manager, id: 'u2', role: 'framework-owner', siteId: undefined }
  const approver: User = { ...manager, id: 'u3', role: 'approver', siteId: undefined }

  const sites = [
    { id: 'site-1' } as Site,
    { id: 'site-2' } as Site,
  ]

  it('keeps a site manager to their own site', () => {
    expect(canSeeSite(manager, 'site-1')).toBe(true)
    expect(canSeeSite(manager, 'site-2')).toBe(false)
    expect(visibleSites(manager, sites)).toHaveLength(1)
  })

  it('lets every other role see the estate', () => {
    expect(visibleSites(approver, sites)).toHaveLength(2)
    expect(canSeeSite(approver, 'site-2')).toBe(true)
  })

  it('separates writing rules from approving plans', () => {
    expect(can(owner, 'edit-rules')).toBe(true)
    expect(can(owner, 'approve-plan')).toBe(false)
    expect(can(approver, 'approve-plan')).toBe(true)
    expect(can(approver, 'edit-rules')).toBe(false)
  })

  it('grants nothing to an unauthenticated caller', () => {
    expect(can(null, 'view-all-sites')).toBe(false)
    expect(canSeeSite(null, 'site-1')).toBe(false)
    expect(visibleSites(null, sites)).toHaveLength(0)
  })

  it('gives a site manager no estate-wide capability', () => {
    const capabilities = capabilitiesFor('site-manager')
    expect(capabilities).not.toContain('view-all-sites')
    expect(capabilities).not.toContain('approve-plan')
  })
})

describe('checkCompleteness — R29', () => {
  const sections: TemplateSection[] = [
    { id: 's1', number: '1.1', title: 'One', kind: 'standard', mandatory: true, body: 'x' },
  ]
  const questions: QuestionDef[] = [
    {
      ref: '9.1.1',
      questionnaire: 'Warehouse',
      section: '9',
      sectionTitle: 'Physical',
      text: 'Alarm installed?',
    },
  ]

  const plan = (over: Partial<Plan> = {}): Plan =>
    ({
      id: 'plan-1',
      siteId: 'site-1',
      assessmentId: 'a1',
      status: 'in-refinement',
      templateVersionId: 'tpl-1.0',
      clauses: [{ id: 'c1', sectionId: 's1', origin: 'standard', text: 'x' }],
      outstanding: [],
      riskRating: { method: 'test', score: 0, band: 'Low', drivers: [] },
      unmappedQuestions: [],
      controlsNotReflected: [],
      flaggedForReview: [],
      coverage: {
        sectionsTotal: 1,
        sectionsAutomatic: 1,
        sectionsNeedingHuman: 0,
        percent: 100,
        provisional: false,
      },
      generatedAt: todayIso(),
      generatedBy: 'Test',
      versions: [],
      ...over,
    }) as Plan

  const answers: Answer[] = [{ questionRef: '9.1.1', response: 'No' }]

  it('blocks on a No with no date', () => {
    const findings = checkCompleteness({
      plan: plan(),
      sections,
      questions,
      answers,
      requireRemediationOwner: false,
    })
    expect(findings).toHaveLength(1)
    expect(findings[0]?.requirement).toBe('R04')
  })

  it('clears once the date is recorded', () => {
    const findings = checkCompleteness({
      plan: plan(),
      sections,
      questions,
      answers: [{ questionRef: '9.1.1', response: 'No', remediationDate: '2027-03-31' }],
      requireRemediationOwner: false,
    })
    expect(findings).toHaveLength(0)
  })

  it('asks for an owner only when governance requires it', () => {
    const withDate: Answer[] = [
      { questionRef: '9.1.1', response: 'No', remediationDate: '2027-03-31' },
    ]
    expect(
      checkCompleteness({ plan: plan(), sections, questions, answers: withDate, requireRemediationOwner: true }),
    ).toHaveLength(1)
    expect(
      checkCompleteness({ plan: plan(), sections, questions, answers: withDate, requireRemediationOwner: false }),
    ).toHaveLength(0)
  })

  it('blocks on an unresolved placeholder and clears when resolved', () => {
    const withPlaceholder = plan({
      clauses: [
        {
          id: 'c2',
          sectionId: 's1',
          origin: 'placeholder',
          text: '[NOT ANSWERED]',
          placeholder: true,
          questionRef: '9.1.1',
        },
      ],
    })
    expect(
      checkCompleteness({
        plan: withPlaceholder,
        sections,
        questions,
        answers: [],
        requireRemediationOwner: false,
      }).some((finding) => finding.requirement === 'R47'),
    ).toBe(true)

    const resolved = plan({
      clauses: [
        {
          id: 'c2',
          sectionId: 's1',
          origin: 'placeholder',
          text: '[NOT ANSWERED]',
          placeholder: true,
          questionRef: '9.1.1',
          resolvedText: 'Answered during refinement.',
        },
      ],
    })
    expect(
      checkCompleteness({
        plan: resolved,
        sections,
        questions,
        answers: [],
        requireRemediationOwner: false,
      }),
    ).toHaveLength(0)
  })

  it('blocks while a question has no rule', () => {
    const findings = checkCompleteness({
      plan: plan({ unmappedQuestions: ['10.7'] }),
      sections,
      questions,
      answers: [],
      requireRemediationOwner: false,
    })
    expect(findings.some((finding) => finding.requirement === 'R48')).toBe(true)
  })

  it('does not ask for a date on an informational No', () => {
    const findings = checkCompleteness({
      plan: plan(),
      sections,
      questions: [{ ...(questions[0] as QuestionDef), informational: true }],
      answers,
      requireRemediationOwner: false,
    })
    expect(findings).toHaveLength(0)
  })
})

describe('the interim risk method', () => {
  const questions: QuestionDef[] = [
    { ref: '9.1.1', questionnaire: 'Warehouse', section: '9', sectionTitle: 'Physical', text: 'a' },
    { ref: '3.1', questionnaire: 'Warehouse', section: '3', sectionTitle: 'Access', text: 'b' },
    {
      ref: '8.1',
      questionnaire: 'Warehouse',
      section: '8',
      sectionTitle: 'Certification',
      text: 'c',
      informational: true,
    },
  ]

  it('scores nothing when every control is in place', () => {
    const rating = rateSite(
      questions.map((question) => ({ questionRef: question.ref, response: 'Yes' as const })),
      questions,
    )
    expect(rating.score).toBe(0)
    expect(rating.band).toBe('Low')
  })

  it('weights physical controls above access controls', () => {
    const physical = rateSite([{ questionRef: '9.1.1', response: 'No' }], questions)
    const access = rateSite([{ questionRef: '3.1', response: 'No' }], questions)
    expect(physical.score).toBeGreaterThan(access.score)
  })

  it('gives an informational No no weight at all', () => {
    const rating = rateSite([{ questionRef: '8.1', response: 'No' }], questions)
    expect(rating.score).toBe(0)
  })

  it('names the method that produced the rating', () => {
    const rating = rateSite([], questions)
    expect(rating.method).toContain('interim fallback')
  })

  it('bands by score', () => {
    expect(bandFor(0)).toBe('Low')
    expect(bandFor(20)).toBe('Moderate')
    expect(bandFor(40)).toBe('High')
    expect(bandFor(80)).toBe('Extreme')
  })
})
