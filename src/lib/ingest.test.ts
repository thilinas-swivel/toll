import { describe, expect, it } from 'vitest'
import { runIngest, type IngestFixture } from './ingest'
import { WAREHOUSE_QUESTIONS } from '@/data/questions.warehouse'
import { INGEST_FIXTURES, fixtureById } from '@/data/fixtures'

/**
 * The behaviour under test is the fail-closed rule of PRD §5.4: if any question
 * does not resolve to exactly one answer, the whole file is rejected with a report
 * identifying each problem, and no plan is produced. The system does not guess, and
 * it does not apply a default in place of a missing answer.
 */

const clean = () => {
  const fixture = fixtureById('fx-port-adelaide')
  if (!fixture) throw new Error('Fixture fx-port-adelaide is missing')
  return fixture as IngestFixture
}

describe('runIngest — a clean Warehouse export', () => {
  it('resolves every question and returns answers', () => {
    const { run, answers } = runIngest(clean(), WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.outcome).toBe('accepted')
    expect(run.questionsExpected).toBe(78)
    expect(run.questionsResolved).toBe(78)
    expect(answers).not.toBeNull()
    expect(answers).toHaveLength(78)
  })

  it('reproduces the Appendix D tally', () => {
    const { run } = runIngest(clean(), WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.tally).toEqual({ Yes: 57, No: 8, NA: 13, unclear: 0 })
  })

  it('passes all six steps', () => {
    const { run } = runIngest(clean(), WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.steps).toHaveLength(6)
    expect(run.steps.every((step) => step.status === 'pass')).toBe(true)
  })
})

describe('runIngest — rejection is total', () => {
  it('rejects an Office export against the Warehouse phase', () => {
    const fixture = fixtureById('fx-office')
    if (!fixture) throw new Error('Fixture missing')
    const { run, answers } = runIngest(fixture, WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.outcome).toBe('rejected')
    expect(answers).toBeNull()
    expect(run.questionsResolved).toBe(0)
    expect(run.steps.find((step) => step.id === 'check-file')?.status).toBe('fail')
  })

  it('rejects an export whose layout has changed rather than guessing', () => {
    const fixture = fixtureById('fx-styling-drift')
    if (!fixture) throw new Error('Fixture missing')
    const { run, answers } = runIngest(fixture, WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.outcome).toBe('rejected')
    expect(answers).toBeNull()
    const step = run.steps.find((candidate) => candidate.id === 'check-file')
    expect(step?.findings.join(' ')).toContain('does not match the format')
  })

  it('rejects the whole file when a single highlight cannot be read', () => {
    const fixture = fixtureById('fx-unreadable')
    if (!fixture) throw new Error('Fixture missing')
    const { run, answers } = runIngest(fixture, WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.outcome).toBe('rejected')
    expect(answers).toBeNull()
    expect(run.steps.find((step) => step.id === 'read-answer')?.status).toBe('fail')
    expect(run.steps.find((step) => step.id === 'prove-it')?.status).toBe('fail')
  })

  it('rejects a file that cannot be attributed to a site', () => {
    const fixture = fixtureById('fx-no-site-id')
    if (!fixture) throw new Error('Fixture missing')
    const { run } = runIngest(fixture, WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.outcome).toBe('rejected')
    expect(run.siteId).toBeUndefined()
  })

  it('rejects a file with the wrong number of questions', () => {
    const fixture = clean()
    const short: IngestFixture = { ...fixture, answers: fixture.answers.slice(0, 40) }
    const { run, answers } = runIngest(short, WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.outcome).toBe('rejected')
    expect(answers).toBeNull()
    expect(run.steps.find((step) => step.id === 'find-questions')?.status).toBe('fail')
  })

  it('rejects a duplicated question', () => {
    const fixture = clean()
    const first = fixture.answers[0]
    if (!first) throw new Error('Fixture has no answers')
    const duplicated: IngestFixture = {
      ...fixture,
      answers: [...fixture.answers.slice(0, 77), first],
    }
    const { run } = runIngest(duplicated, WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.outcome).toBe('rejected')
  })
})

describe('runIngest — an unanswered question is not a rejection', () => {
  it('passes, and reports the gap as reaching the plan unanswered', () => {
    const fixture = fixtureById('fx-erskine-unanswered')
    if (!fixture) throw new Error('Fixture missing')
    const { run, answers } = runIngest(fixture, WAREHOUSE_QUESTIONS, 'Tester')
    expect(run.outcome).toBe('accepted')
    expect(answers).not.toBeNull()
    expect(run.tally.unclear).toBe(1)
    const step = run.steps.find((candidate) => candidate.id === 'pair-to-question')
    expect(step?.findings.join(' ')).toContain('9.3.3')
    expect(step?.findings.join(' ')).toContain('unanswered')
  })

  it('carries the null response through rather than defaulting it', () => {
    const fixture = fixtureById('fx-erskine-unanswered')
    if (!fixture) throw new Error('Fixture missing')
    const { answers } = runIngest(fixture, WAREHOUSE_QUESTIONS, 'Tester')
    const unanswered = answers?.find((answer) => answer.questionRef === '9.3.3')
    expect(unanswered?.response).toBeNull()
  })
})

describe('the fixture set itself', () => {
  it('offers both clean and defective exports, so the rejection path is reachable', () => {
    const defective = INGEST_FIXTURES.filter(
      (fixture) => fixture.faults || fixture.declaredType !== 'Warehouse',
    )
    expect(defective.length).toBeGreaterThanOrEqual(3)
    expect(INGEST_FIXTURES.length - defective.length).toBeGreaterThanOrEqual(2)
  })
})
