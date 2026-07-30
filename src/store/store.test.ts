import { beforeEach, describe, expect, it } from 'vitest'
import { useAppStore } from './useAppStore'
import {
  assessmentForSite,
  informationalCount,
  openDecisions,
  openItemCount,
  outstandingForSite,
  planForSite,
  reviewsDue,
  rollUpOutstanding,
  rolledUpCount,
  summariseEstate,
  summariseRules,
  tallyAnswers,
} from './selectors'
import { WAREHOUSE_TEMPLATE } from '@/data/template.warehouse'
import { BRAESIDE_ID, PORT_ADELAIDE_ID } from '@/data/sites.seed'

/**
 * The flow of PRD §4 Stages 3 to 8, driven through the store rather than the
 * interface, plus the reporting derivations.
 *
 * What these assert is the order of the gates: an assessment must be accepted
 * before a plan exists, the completeness check must pass before approval, and
 * approval must precede publication. Each is a rule the PRD states, and each is
 * the sort of thing a change to the interface could quietly bypass.
 */

const store = () => useAppStore.getState()

const OFFICE_SITE = 'site-ns801'
const SUBMITTED_SITE = 'site-ns382'

beforeEach(() => {
  store().resetEstate()
  store().signIn('user-app-1') // the approver, who holds the most capabilities
})

describe('sign-in', () => {
  it('records who signed in', () => {
    expect(store().currentUser?.name).toBe('Geoffrey Ballantyne')
    expect(store().audit[0]?.action).toBe('sign-in')
  })

  it('signs out without clearing the estate', () => {
    const sites = store().sites.length
    store().signOut()
    expect(store().currentUser).toBeNull()
    expect(store().sites).toHaveLength(sites)
  })
})

describe('Stage 3 — accepting the assessment', () => {
  it('accepts a submitted assessment and moves the site on', () => {
    const result = store().acceptAssessment(SUBMITTED_SITE)
    expect(result.ok).toBe(true)
    expect(assessmentForSite(store().assessments, SUBMITTED_SITE)?.status).toBe('accepted')
    expect(store().sites.find((site) => site.id === SUBMITTED_SITE)?.stage).toBe(
      'assessment-accepted',
    )
  })

  it('refuses to accept an assessment that is not submitted', () => {
    const result = store().acceptAssessment(PORT_ADELAIDE_ID)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('submitted')
  })

  it('returns an assessment with the reason recorded', () => {
    const result = store().returnAssessment(
      SUBMITTED_SITE,
      'Question 9.3.1 conflicts with the plan',
    )
    expect(result.ok).toBe(true)
    const assessment = assessmentForSite(store().assessments, SUBMITTED_SITE)
    expect(assessment?.status).toBe('returned')
    expect(assessment?.returnedReason).toContain('9.3.1')
    expect(store().audit[0]?.action).toBe('assessment-returned')
  })
})

describe('Stage 4 — reading the answer export', () => {
  it('stores answers from a clean export', () => {
    const result = store().ingestFixture('fx-port-adelaide')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.outcome).toBe('accepted')
      expect(result.value.questionsResolved).toBe(78)
    }
    expect(store().audit[0]?.action).toBe('file-uploaded')
  })

  it('stores nothing from a rejected export, and says so', () => {
    const before = JSON.stringify(store().assessments)
    const result = store().ingestFixture('fx-styling-drift')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.value.outcome).toBe('rejected')
    expect(JSON.stringify(store().assessments)).toBe(before)
    expect(store().audit[0]?.action).toBe('file-rejected')
  })

  it('keeps remediation dates already captured when a file is re-read', () => {
    const before = assessmentForSite(store().assessments, PORT_ADELAIDE_ID)?.answers.find(
      (answer) => answer.questionRef === '9.1.7',
    )?.remediationDate
    expect(before).toBe('2027-02-28')
    store().ingestFixture('fx-port-adelaide')
    const after = assessmentForSite(store().assessments, PORT_ADELAIDE_ID)?.answers.find(
      (answer) => answer.questionRef === '9.1.7',
    )?.remediationDate
    expect(after).toBe(before)
  })

  it('reports an export that is not available', () => {
    expect(store().ingestFixture('fx-does-not-exist').ok).toBe(false)
  })
})

describe('Stage 5 — producing the draft', () => {
  it('produces a plan from an accepted assessment', () => {
    const result = store().generatePlan(BRAESIDE_ID)
    expect(result.ok).toBe(true)
    const plan = planForSite(store().plans, BRAESIDE_ID)
    expect(plan).toBeDefined()
    expect(plan?.status).toBe('draft')
    expect(store().sites.find((site) => site.id === BRAESIDE_ID)?.stage).toBe(
      'draft-being-completed',
    )
  })

  it('refuses an Office site during this phase', () => {
    const result = store().generatePlan(OFFICE_SITE)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('Warehouse sites only')
    expect(planForSite(store().plans, OFFICE_SITE)).toBeUndefined()
  })

  it('keeps the previous draft when generation fails', () => {
    store().generatePlan(BRAESIDE_ID)
    const first = planForSite(store().plans, BRAESIDE_ID)?.id
    store().returnAssessment(BRAESIDE_ID, 'Withdrawn for correction')
    const result = store().generatePlan(BRAESIDE_ID)
    expect(result.ok).toBe(false)
    expect(planForSite(store().plans, BRAESIDE_ID)?.id).toBe(first)
  })

  it('holds a plan for a site not yet in use unless governance allows it', () => {
    useAppStore.setState((state) => ({
      sites: state.sites.map((site) =>
        site.id === BRAESIDE_ID ? { ...site, notYetInUse: true } : site,
      ),
    }))
    expect(store().generatePlan(BRAESIDE_ID).ok).toBe(false)
    store().updateSettings({ planForSitesNotInUse: true })
    expect(store().generatePlan(BRAESIDE_ID).ok).toBe(true)
  })
})

/** Walks a freshly produced draft to the point where it would pass the gate. */
function completeTheDraft(siteId: string): string {
  const generated = store().generatePlan(siteId)
  if (!generated.ok) throw new Error(`Could not produce a plan: ${generated.reason}`)
  const planId = generated.value.id

  for (const clause of generated.value.clauses) {
    if (!clause.editable && !clause.placeholder) continue
    store().resolveClause(planId, clause.id, 'Completed by the site during refinement.')
  }

  const assessment = assessmentForSite(store().assessments, siteId)
  for (const answer of assessment?.answers ?? []) {
    if (answer.response !== 'No' || answer.remediationDate) continue
    store().setRemediation(siteId, answer.questionRef, {
      date: '2027-06-30',
      owner: 'Site manager',
    })
  }
  return planId
}

describe('Stage 6 — the completeness gate', () => {
  it('blocks submission and lists what is missing', () => {
    const generated = store().generatePlan(BRAESIDE_ID)
    if (!generated.ok) throw new Error('setup failed')
    expect(store().completeness(generated.value.id).length).toBeGreaterThan(0)

    expect(store().submitDraft(generated.value.id).ok).toBe(false)
    expect(planForSite(store().plans, BRAESIDE_ID)?.status).toBe('draft')
    expect(store().audit[0]?.action).toBe('completeness-check')
  })

  it('lets the draft through once everything is resolved', () => {
    const planId = completeTheDraft(BRAESIDE_ID)
    expect(store().completeness(planId)).toHaveLength(0)
    expect(store().submitDraft(planId).ok).toBe(true)
    expect(planForSite(store().plans, BRAESIDE_ID)?.status).toBe('pending-approval')
  })

  it('records who last worked on the draft', () => {
    const generated = store().generatePlan(BRAESIDE_ID)
    if (!generated.ok) throw new Error('setup failed')
    const clause = generated.value.clauses.find((candidate) => candidate.editable)
    if (!clause) throw new Error('no editable clause')
    store().resolveClause(generated.value.id, clause.id, 'Local arrangements.')
    const plan = planForSite(store().plans, BRAESIDE_ID)
    expect(plan?.lastEditedBy).toBe('Geoffrey Ballantyne')
    expect(plan?.status).toBe('in-refinement')
  })
})

describe('Stages 7 and 8 — approval and publication', () => {
  it('refuses approval while the gate is unmet', () => {
    const generated = store().generatePlan(BRAESIDE_ID)
    if (!generated.ok) throw new Error('setup failed')
    expect(store().approvePlan(generated.value.id).ok).toBe(false)
    expect(planForSite(store().plans, BRAESIDE_ID)?.status).toBe('draft')
  })

  it('records the approver, their role and the date', () => {
    const planId = completeTheDraft(BRAESIDE_ID)
    store().submitDraft(planId)
    expect(store().approvePlan(planId).ok).toBe(true)

    const plan = planForSite(store().plans, BRAESIDE_ID)
    const version = plan?.versions[0]
    expect(plan?.status).toBe('approved')
    expect(version?.number).toBe('1.0')
    expect(version?.approvedBy).toBe('Geoffrey Ballantyne')
    expect(version?.approvedByRole).toBe('Head of Group Security')
    expect(version?.approvedAt).toBeTruthy()
  })

  it('refuses to publish a plan that is not approved', () => {
    const generated = store().generatePlan(BRAESIDE_ID)
    if (!generated.ok) throw new Error('setup failed')
    const result = store().publishPlan(generated.value.id)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('approved')
  })

  it('publishes, files by division and starts the review clock', () => {
    const planId = completeTheDraft(BRAESIDE_ID)
    store().submitDraft(planId)
    store().approvePlan(planId)
    expect(store().publishPlan(planId).ok).toBe(true)

    const plan = planForSite(store().plans, BRAESIDE_ID)
    const site = store().sites.find((candidate) => candidate.id === BRAESIDE_ID)
    expect(plan?.status).toBe('published')
    expect(plan?.reviewDueAt).toBeTruthy()
    expect(plan?.versions[0]?.publishedPath).toContain(site?.division ?? '—')
    expect(['published', 'review-due', 'overdue']).toContain(site?.stage)
  })
})

describe('the review cycle', () => {
  it('resets the clock when nothing has changed', () => {
    const before = planForSite(store().plans, PORT_ADELAIDE_ID)?.reviewDueAt
    expect(store().confirmNoChange(PORT_ADELAIDE_ID).ok).toBe(true)
    expect(planForSite(store().plans, PORT_ADELAIDE_ID)?.reviewDueAt).not.toBe(before)
    expect(store().audit[0]?.action).toBe('review-confirmed')
  })

  it('sends the site back to the questionnaire on an out-of-cycle review', () => {
    expect(store().startReview(PORT_ADELAIDE_ID, 'Incident at the site').ok).toBe(true)
    expect(assessmentForSite(store().assessments, PORT_ADELAIDE_ID)?.status).toBe('draft')
    expect(store().sites.find((site) => site.id === PORT_ADELAIDE_ID)?.stage).toBe(
      'assessment-in-progress',
    )
  })
})

describe('site record corrections', () => {
  it('records the previous value, the new value and the reason', () => {
    const result = store().correctSiteDetail(
      'site-sa146',
      'state',
      'SA',
      'Property record shows the previous tenancy',
    )
    expect(result.ok).toBe(true)
    const site = store().sites.find((candidate) => candidate.id === 'site-sa146')
    expect(site?.state).toBe('SA')
    expect(site?.corrections[0]?.previousValue).toBe('')
    expect(site?.corrections[0]?.correctedBy).toBe('Geoffrey Ballantyne')
  })

  it('rejects a correction that changes nothing', () => {
    expect(
      store().correctSiteDetail(PORT_ADELAIDE_ID, 'city', 'Port Adelaide', 'no change').ok,
    ).toBe(false)
  })
})

describe('the rules workbook', () => {
  it('returns a changed rule to draft, so nothing is approved by accident', () => {
    store().approveRule('rule-warehouse-3.1')
    store().updateRule('rule-warehouse-3.1', { yesText: 'Cards are issued to every employee.' })
    const rule = store().rules.find((candidate) => candidate.id === 'rule-warehouse-3.1')
    expect(rule?.status).toBe('draft')
    expect(rule?.yesText).toContain('every employee')
  })

  it('records who approved a rule', () => {
    expect(store().approveRule('rule-warehouse-9.3.1').ok).toBe(true)
    const rule = store().rules.find((candidate) => candidate.id === 'rule-warehouse-9.3.1')
    expect(rule?.status).toBe('approved')
    expect(rule?.approvedBy).toBe('Geoffrey Ballantyne')
  })
})

describe('settings and the activity record', () => {
  it('logs a settings change', () => {
    store().updateSettings({ reviewCycleMonths: 24 })
    expect(store().settings.reviewCycleMonths).toBe(24)
    expect(store().audit[0]?.action).toBe('setting-changed')
  })

  it('logs an export', () => {
    store().recordExport(PORT_ADELAIDE_ID, 'plan')
    expect(store().audit[0]?.action).toBe('export')
  })

  it('never rewrites history — the record only grows', () => {
    const before = store().audit.length
    store().recordExport(PORT_ADELAIDE_ID, 'assessment')
    store().updateSettings({ reminderLeadDays: 45 })
    expect(store().audit.length).toBe(before + 2)
  })
})

describe('reporting derivations', () => {
  it('summarises the estate consistently with the stage colours', () => {
    const summary = summariseEstate(store().sites)
    expect(summary.total).toBe(store().sites.length)
    expect(summary.byStage.reduce((n, row) => n + row.count, 0)).toBe(summary.total)
    expect(summary.assessmentCurrentPct).toBeGreaterThanOrEqual(0)
    expect(summary.assessmentCurrentPct).toBeLessThanOrEqual(100)
    expect(summary.byDivision.reduce((n, row) => n + row.total, 0)).toBe(summary.total)
  })

  it('rolls outstanding items up by control, excluding informational answers', () => {
    const rows = rollUpOutstanding(store().plans, store().sites)
    expect(rows.length).toBeGreaterThan(0)
    for (let i = 1; i < rows.length; i += 1) {
      const previous = rows[i - 1]
      const current = rows[i]
      if (!previous || !current) continue
      expect(previous.sites.length).toBeGreaterThanOrEqual(current.sites.length)
    }
    // 8.1 is informational, so it is never a funding line.
    expect(rows.map((row) => row.questionRef)).not.toContain('8.1')
  })

  it('counts a plan’s open, informational and rolled-up items separately', () => {
    const plan = planForSite(store().plans, PORT_ADELAIDE_ID)
    if (!plan) throw new Error('Port Adelaide has no plan')
    expect(openItemCount(plan) + informationalCount(plan) + rolledUpCount(plan)).toBe(
      plan.outstanding.length,
    )
    expect(informationalCount(plan)).toBe(2)
    expect(outstandingForSite(plan).every((item) => !item.informational)).toBe(true)
  })

  it('summarises the rule set against the template', () => {
    const summary = summariseRules(
      store().rules,
      WAREHOUSE_TEMPLATE.map((section) => section.id),
    )
    expect(summary.total).toBe(78)
    expect(summary.fits + summary.needsConfirmation + summary.noSection).toBe(78)
    expect(summary.approved + summary.reviewed + summary.draft).toBe(78)
  })

  it('tallies answers, including unanswered', () => {
    const tally = tallyAnswers(assessmentForSite(store().assessments, PORT_ADELAIDE_ID))
    expect(tally.total).toBe(78)
    expect(tally.Yes).toBe(57)
    expect(tally.No).toBe(8)
    expect(tally.NA).toBe(13)
    expect(tally.unanswered).toBe(0)
  })

  it('returns an empty tally for a site with no assessment', () => {
    expect(tallyAnswers(undefined).total).toBe(0)
  })

  it('orders reviews by the date they fall due', () => {
    const rows = reviewsDue(store().plans, store().sites)
    expect(rows.length).toBeGreaterThan(0)
    for (let i = 1; i < rows.length; i += 1) {
      const previous = rows[i - 1]
      const current = rows[i]
      if (!previous || !current) continue
      expect(previous.dueAt <= current.dueAt).toBe(true)
    }
  })

  it('surfaces the decisions still outstanding', () => {
    const items = openDecisions(store().settings).map((decision) => decision.item)
    expect(items).toContain('Item 13')
    expect(items).toContain('Item 15')
  })
})

describe('resetEstate', () => {
  it('discards work and rebuilds the seeded estate', () => {
    store().generatePlan(BRAESIDE_ID)
    expect(planForSite(store().plans, BRAESIDE_ID)).toBeDefined()
    store().resetEstate()
    expect(planForSite(store().plans, BRAESIDE_ID)).toBeUndefined()
  })
})
