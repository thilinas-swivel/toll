import { describe, expect, it } from 'vitest'
import type { Assessment, Site, TemplateSection } from '@/types/domain'
import { AssemblyError, assemble, measureCoverage } from './assembly'
import { buildWarehouseRules } from '@/data/rules.seed'
import { WAREHOUSE_QUESTIONS } from '@/data/questions.warehouse'
import { sectionsInForce } from '@/data/template.warehouse'
import { SEED_SITES, portAdelaideAnswers } from '@/data/sites.seed'

const rules = buildWarehouseRules()

function site(over: Partial<Site> = {}): Site {
  const base = SEED_SITES.find((candidate) => candidate.propertyCode === 'SA109')
  if (!base) throw new Error('Seed site SA109 is missing')
  return { ...base, ...over }
}

function assessment(over: Partial<Assessment> = {}): Assessment {
  return {
    id: 'asmt-test',
    siteId: site().id,
    questionnaire: 'Warehouse',
    status: 'accepted',
    acceptedAt: '2026-06-01',
    answers: portAdelaideAnswers(),
    ...over,
  }
}

const input = (over: Partial<Parameters<typeof assemble>[0]> = {}) => ({
  site: site(),
  assessment: assessment(),
  questions: WAREHOUSE_QUESTIONS,
  rules,
  sections: sectionsInForce(false),
  templateVersionId: 'tpl-1.0',
  generatedBy: 'Test',
  ...over,
})

describe('assemble — input guards', () => {
  it('refuses an assessment that has not been accepted', () => {
    expect(() => assemble(input({ assessment: assessment({ status: 'submitted' }) }))).toThrow(
      AssemblyError,
    )
  })

  it('refuses a site that is not a Warehouse', () => {
    expect(() => assemble(input({ site: site({ siteType: 'Office' }) }))).toThrow(
      /Warehouse sites only/,
    )
  })

  it('refuses to assemble with no template', () => {
    expect(() => assemble(input({ sections: [] }))).toThrow(/No baselined template/)
  })
})

describe('assemble — the produced draft', () => {
  it('produces clauses in template order', () => {
    const plan = assemble(input())
    const sections = sectionsInForce(false).map((section) => section.id)
    const order = plan.clauses.map((clause) => sections.indexOf(clause.sectionId))
    const sorted = [...order].sort((a, b) => a - b)
    expect(order).toEqual(sorted)
  })

  it('inserts standard content unchanged', () => {
    const sections = sectionsInForce(false)
    const standard = sections.find((section) => section.kind === 'standard' && section.body)
    const plan = assemble(input())
    const clause = plan.clauses.find(
      (candidate) => candidate.sectionId === standard?.id && candidate.origin === 'standard',
    )
    expect(clause?.text).toBe(standard?.body)
  })

  it('substitutes site details and leaves a placeholder where one is missing', () => {
    const plan = assemble(input({ site: site({ state: '' }) }))
    const detail = plan.clauses.find((clause) => clause.origin === 'site-detail')
    expect(detail?.text).toContain('Port Adelaide Distribution Centre')
    expect(detail?.placeholder).toBe(true)
    expect(detail?.text).toContain('STATE IS MISSING')
  })

  it('reproduces the Appendix D outstanding-item picture', () => {
    const plan = assemble(input())
    const open = plan.outstanding.filter((item) => !item.informational && !item.rolledUpInto)
    // Eight No answers: 8.1 and 8.2 are informational, 3.2 follows from 3.1.
    expect(plan.outstanding).toHaveLength(8)
    expect(plan.outstanding.filter((item) => item.informational)).toHaveLength(2)
    expect(open.map((item) => item.questionRef)).toContain('9.1.7')
    expect(open.map((item) => item.questionRef)).not.toContain('8.1')
  })

  it('rolls 3.2 up into 3.1 rather than reporting two gaps', () => {
    const plan = assemble(input())
    const dependent = plan.outstanding.find((item) => item.questionRef === '3.2')
    expect(dependent?.rolledUpInto).toBe('3.1')
  })

  it('flags a comment that contradicts its answer without changing the clause', () => {
    const plan = assemble(input())
    expect(plan.flaggedForReview.map((flag) => flag.questionRef)).toContain('4.1')
  })

  it('reports assessed controls whose section is not in force rather than dropping them', () => {
    const plan = assemble(input())
    expect(plan.controlsNotReflected.length).toBeGreaterThan(0)
    // Alarms have no section in the current template (item 13).
    expect(plan.controlsNotReflected).toContain('9.1.1')
  })

  it('carries those controls once the proposed sections are adopted', () => {
    const plan = assemble(input({ sections: sectionsInForce(true) }))
    expect(plan.controlsNotReflected).not.toContain('9.1.1')
    expect(plan.clauses.some((clause) => clause.questionRef === '9.1.1')).toBe(true)
  })

  it('opens at version 0.1 in draft', () => {
    const plan = assemble(input())
    expect(plan.status).toBe('draft')
    expect(plan.versions).toHaveLength(1)
    expect(plan.versions[0]?.number).toBe('0.1')
    expect(plan.versions[0]?.controlsInPlace).toBe(57)
  })

  it('never emits an affirmative clause for a question answered No', () => {
    const plan = assemble(input())
    const cameraClause = plan.clauses.find((clause) => clause.questionRef === '9.3.4')
    expect(cameraClause?.text).not.toContain('is retained for at least 30 days.')
  })
})

describe('measureCoverage', () => {
  const sections: TemplateSection[] = [
    { id: 'a', number: '1.1', title: 'A', kind: 'standard', mandatory: true, body: 'x' },
    { id: 'b', number: '1.2', title: 'B', kind: 'site-specific-editable', mandatory: true },
    { id: 'c', number: '1.3', title: 'C', kind: 'unconfirmed', mandatory: false },
  ]

  it('counts a section needing a person as not automatic', () => {
    const coverage = measureCoverage(sections, [
      { id: '1', sectionId: 'a', origin: 'standard', text: 'x' },
      { id: '2', sectionId: 'b', origin: 'editable', text: '', editable: true },
      { id: '3', sectionId: 'c', origin: 'placeholder', text: '[]', placeholder: true },
    ])
    expect(coverage.sectionsTotal).toBe(3)
    expect(coverage.sectionsAutomatic).toBe(1)
    expect(coverage.percent).toBe(33)
  })

  it('reports the measure as provisional while a treatment is unconfirmed', () => {
    const coverage = measureCoverage(sections, [])
    expect(coverage.provisional).toBe(true)
  })
})
