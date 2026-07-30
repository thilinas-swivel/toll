import { describe, expect, it } from 'vitest'
import type { Answer, QuestionDef, Rule } from '@/types/domain'
import { detectContradiction, evaluate, validateRuleSet } from './rules-engine'

/**
 * The behaviour under test here is operating rule 9 and R46: the plan never states
 * that a control is in place unless the corresponding question was answered Yes.
 * These assert absence as well as presence, because the failure that matters is a
 * plan quietly overstating a site's security position.
 */

const question = (over: Partial<QuestionDef> = {}): QuestionDef => ({
  ref: '9.3.1',
  questionnaire: 'Warehouse',
  section: '9',
  sectionTitle: 'Physical security controls',
  text: 'Does external camera coverage take in all entrances?',
  ...over,
})

const rule = (over: Partial<Rule> = {}): Rule => ({
  id: 'rule-warehouse-9.3.1',
  questionnaire: 'Warehouse',
  questionRef: '9.3.1',
  targetSectionId: 't-2.4',
  yesText: 'External camera coverage is in place across all entrances.',
  noText: 'External camera coverage is incomplete at the site.',
  naTreatment: 'state-not-applicable',
  naText: 'This control does not apply at this site.',
  informational: false,
  status: 'approved',
  reconciliation: 'fits',
  ...over,
})

const answer = (over: Partial<Answer> = {}): Answer => ({
  questionRef: '9.3.1',
  response: 'Yes',
  ...over,
})

const noParents = new Set<string>()

describe('evaluate — the affirmation choke point', () => {
  it('emits the Yes wording only when the answer is Yes', () => {
    const result = evaluate({
      rule: rule(),
      question: question(),
      answer: answer({ response: 'Yes' }),
      parentsAnsweredNo: noParents,
    })
    expect(result.clause?.text).toBe('External camera coverage is in place across all entrances.')
    expect(result.clause?.origin).toBe('answer')
    expect(result.outstanding).toBeNull()
  })

  it('never emits the Yes wording for No, Not Applicable or unanswered', () => {
    const affirmative = 'External camera coverage is in place across all entrances.'

    for (const response of ['No', 'NA', null] as const) {
      const result = evaluate({
        rule: rule(),
        question: question(),
        answer: response === null ? answer({ response: null }) : answer({ response }),
        parentsAnsweredNo: noParents,
      })
      expect(result.clause?.text ?? '').not.toContain(affirmative)
    }
  })

  it('substitutes structured Yes detail into the {{detail}} slot', () => {
    const result = evaluate({
      rule: rule({ yesText: 'A 24-hour guard force is in place. {{detail}}.' }),
      question: question({ yesDetailLabel: 'Provider' }),
      answer: answer({ yesDetail: 'Wilson Security, seven days' }),
      parentsAnsweredNo: noParents,
    })
    expect(result.clause?.text).toBe('A 24-hour guard force is in place. Wilson Security, seven days.')
  })

  it('appends Yes detail when the rule carries no slot', () => {
    const result = evaluate({
      rule: rule(),
      question: question(),
      answer: answer({ yesDetail: 'Four cameras' }),
      parentsAnsweredNo: noParents,
    })
    expect(result.clause?.text).toContain('Four cameras')
  })
})

describe('evaluate — No, Not Applicable and unanswered', () => {
  it('produces an editable clause and an outstanding item for a No', () => {
    const result = evaluate({
      rule: rule(),
      question: question(),
      answer: answer({ response: 'No' }),
      parentsAnsweredNo: noParents,
    })
    expect(result.clause?.text).toBe('External camera coverage is incomplete at the site.')
    expect(result.clause?.editable).toBe(true)
    expect(result.outstanding).toEqual({ informational: false, rolledUpInto: undefined })
  })

  it('does not create an outstanding item for a No on an informational question', () => {
    const result = evaluate({
      rule: rule({ informational: true }),
      question: question({ informational: true, ref: '8.1' }),
      answer: answer({ response: 'No' }),
      parentsAnsweredNo: noParents,
    })
    expect(result.outstanding).toEqual({ informational: true })
  })

  it('rolls a dependent No up into its parent cause', () => {
    const result = evaluate({
      rule: rule({ questionRef: '9.11.2' }),
      question: question({ ref: '9.11.2', dependsOn: '9.11.1' }),
      answer: answer({ questionRef: '9.11.2', response: 'No' }),
      parentsAnsweredNo: new Set(['9.11.1']),
    })
    expect(result.outstanding?.rolledUpInto).toBe('9.11.1')
  })

  it('omits the clause entirely where Not Applicable is configured to omit', () => {
    const result = evaluate({
      rule: rule({ naTreatment: 'omit-clause' }),
      question: question(),
      answer: answer({ response: 'NA' }),
      parentsAnsweredNo: noParents,
    })
    expect(result.clause).toBeNull()
  })

  it('states non-applicability where that is configured', () => {
    const result = evaluate({
      rule: rule(),
      question: question(),
      answer: answer({ response: 'NA' }),
      parentsAnsweredNo: noParents,
    })
    expect(result.clause?.text).toBe('This control does not apply at this site.')
  })

  it('marks an unanswered question with a visible placeholder, never a default', () => {
    const result = evaluate({
      rule: rule(),
      question: question(),
      answer: undefined,
      parentsAnsweredNo: noParents,
    })
    expect(result.clause?.placeholder).toBe(true)
    expect(result.clause?.text).toContain('WAS NOT ANSWERED')
    expect(result.outstanding).toBeNull()
  })

  it('emits nothing where the rule has no target section', () => {
    const result = evaluate({
      rule: rule({ targetSectionId: null }),
      question: question(),
      answer: answer(),
      parentsAnsweredNo: noParents,
    })
    expect(result.clause).toBeNull()
  })
})

describe('detectContradiction', () => {
  it('flags a Yes whose comment reads closer to unknown', () => {
    const flag = detectContradiction(
      answer({ comment: 'Screening is done by the agency and we have no visibility of it' }),
    )
    expect(flag).toContain('no visibility')
  })

  it('does not flag a plain Yes', () => {
    expect(detectContradiction(answer({ comment: 'Four cameras cover the yard' }))).toBeNull()
  })

  it('only ever flags — the answer still governs', () => {
    const result = evaluate({
      rule: rule(),
      question: question(),
      answer: answer({ comment: 'to be confirmed' }),
      parentsAnsweredNo: noParents,
    })
    expect(result.flag).not.toBeNull()
    expect(result.clause?.text).toBe('External camera coverage is in place across all entrances.')
  })
})

describe('validateRuleSet', () => {
  const sections = new Set(['t-2.4'])

  it('reports a duplicate composite key', () => {
    const problems = validateRuleSet([rule(), rule({ id: 'other' })], [question()], sections)
    expect(problems.some((problem) => problem.message.includes('Duplicate rule'))).toBe(true)
  })

  it('reports a target section that does not exist', () => {
    const problems = validateRuleSet([rule({ targetSectionId: 't-9.9' })], [question()], sections)
    expect(problems.some((problem) => problem.message.includes('does not exist'))).toBe(true)
  })

  it('reports a question no rule covers', () => {
    const problems = validateRuleSet([], [question()], sections)
    expect(problems.some((problem) => problem.message.includes('No rule covers 9.3.1'))).toBe(true)
  })

  it('warns while a rule is not yet approved', () => {
    const problems = validateRuleSet([rule({ status: 'draft' })], [question()], sections)
    expect(problems.some((problem) => problem.message.includes('is draft'))).toBe(true)
  })

  it('passes a complete, approved rule set', () => {
    const problems = validateRuleSet([rule()], [question()], sections)
    expect(problems.filter((problem) => problem.severity === 'error')).toHaveLength(0)
  })
})
