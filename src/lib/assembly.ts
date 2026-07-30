import type {
  Answer,
  Assessment,
  CoverageResult,
  Plan,
  PlanClause,
  PlanVersion,
  QuestionDef,
  Rule,
  Site,
  TemplateSection,
} from '@/types/domain'
import { evaluate, ruleIndex } from './rules-engine'
import { rateSite } from './risk-rating'
import { compareRefs, makeId, pct } from './util'
import { nowIso } from './dates'

/**
 * Document assembly (WS5). Produces the plan's clause model in template order.
 *
 * Two behaviours are load-bearing:
 *  - ASM-13 / R51: assembly is transactional. This function either returns a
 *    complete draft or throws. It never returns a partial document, and the
 *    caller keeps the previous draft in place on failure.
 *  - R21: standard content is inserted unchanged and is not influenced by any
 *    answer. It is copied verbatim from the baselined template.
 */

export class AssemblyError extends Error {
  constructor(
    message: string,
    readonly reason: string,
  ) {
    super(message)
    this.name = 'AssemblyError'
  }
}

export interface AssemblyInput {
  site: Site
  assessment: Assessment
  questions: QuestionDef[]
  rules: Rule[]
  sections: TemplateSection[]
  templateVersionId: string
  generatedBy: string
  riskMethodId?: string
}

const SITE_FIELDS: { token: string; label: string; read: (site: Site) => string }[] = [
  { token: '{{site.name}}', label: 'Site name', read: (s) => s.name },
  { token: '{{site.address}}', label: 'Street address', read: (s) => s.streetAddress },
  { token: '{{site.city}}', label: 'City', read: (s) => s.city },
  { token: '{{site.state}}', label: 'State', read: (s) => s.state },
  { token: '{{site.businessUnit}}', label: 'Business unit', read: (s) => s.businessUnit },
  { token: '{{site.manager}}', label: 'Site manager', read: (s) => s.siteManagerName },
  { token: '{{site.propertyCode}}', label: 'Property code', read: (s) => s.propertyCode },
]

/** R19 + R50: substitute what exists, leave a visible placeholder where it does not. */
function substituteSiteDetails(body: string, site: Site): { text: string; missing: string[] } {
  const missing: string[] = []
  let text = body
  for (const field of SITE_FIELDS) {
    if (!text.includes(field.token)) continue
    const value = field.read(site)?.trim()
    if (value) {
      text = text.replaceAll(field.token, value)
    } else {
      missing.push(field.label)
      text = text.replaceAll(
        field.token,
        `[${field.label.toUpperCase()} IS MISSING FROM THE SITE RECORD]`,
      )
    }
  }
  return { text, missing }
}

export function assemble(input: AssemblyInput): Plan {
  const { site, assessment, questions, rules, sections, templateVersionId, generatedBy } = input

  // Guard the inputs before anything is built (PRD §4 Stage 4). A partial plan
  // that looks finished carries more risk than no plan at all.
  if (assessment.status !== 'accepted') {
    throw new AssemblyError(
      'A plan can only be produced from an assessment that has passed security team review.',
      'Operating rule 2 — the assessment has not been accepted',
    )
  }
  if (site.siteType !== 'Warehouse') {
    throw new AssemblyError(
      `Site type is ${site.siteType}. Phase 1 produces plans for Warehouse sites only.`,
      'R03 — unrecognised site type for this phase',
    )
  }
  if (sections.length === 0) {
    throw new AssemblyError(
      'No baselined template is available to assemble against.',
      'ASM-01 — template missing',
    )
  }

  const index = ruleIndex(rules)
  const answerByRef = new Map(assessment.answers.map((answer) => [answer.questionRef, answer]))
  const parentsAnsweredNo = new Set(
    assessment.answers
      .filter((answer) => answer.response === 'No')
      .map((answer) => answer.questionRef),
  )

  const clausesBySection = new Map<string, PlanClause[]>()
  const outstanding: Plan['outstanding'] = []
  const flaggedForReview: Plan['flaggedForReview'] = []
  const unmappedQuestions: string[] = []
  const missingSiteDetails = new Set<string>()

  const push = (clause: PlanClause) => {
    const bucket = clausesBySection.get(clause.sectionId)
    if (bucket) bucket.push(clause)
    else clausesBySection.set(clause.sectionId, [clause])
  }

  // ---- answer-driven content -------------------------------------------
  for (const question of [...questions].sort((a, b) => compareRefs(a.ref, b.ref))) {
    const rule = index.get(`${question.questionnaire}::${question.ref}`)
    const answer = answerByRef.get(question.ref)

    // R48: no rule for this question. Produce the rest of the plan, report it.
    if (!rule) {
      unmappedQuestions.push(question.ref)
      continue
    }

    const result = evaluate({ rule, question, answer, parentsAnsweredNo })
    if (result.clause) push(result.clause)
    if (result.flag) flaggedForReview.push({ questionRef: question.ref, reason: result.flag })
    if (result.outstanding) {
      outstanding.push({
        questionRef: question.ref,
        questionText: question.text,
        sectionId: rule.targetSectionId,
        remediationDate: answer?.remediationDate,
        remediationOwner: answer?.remediationOwner,
        informational: result.outstanding.informational,
        rolledUpInto: result.outstanding.rolledUpInto,
      })
    }
  }

  // ---- template order --------------------------------------------------
  const clauses: PlanClause[] = []
  const riskRating = rateSite(assessment.answers, questions, input.riskMethodId)

  for (const section of sections) {
    if (section.kind === 'standard' && section.body) {
      clauses.push({
        id: makeId('clause'),
        sectionId: section.id,
        origin: 'standard',
        text: section.body,
      })
    }

    if (section.kind === 'site-detail' && section.body) {
      const { text, missing } = substituteSiteDetails(section.body, site)
      missing.forEach((field) => missingSiteDetails.add(field))
      clauses.push({
        id: makeId('clause'),
        sectionId: section.id,
        origin: 'site-detail',
        text,
        placeholder: missing.length > 0,
        placeholderKind: missing.length > 0 ? 'site-detail' : undefined,
        placeholderPrompt:
          missing.length > 0 ? `missing from the site record: ${missing.join(', ')}` : undefined,
      })
    }

    if (section.kind === 'risk-rating') {
      clauses.push({
        id: makeId('clause'),
        sectionId: section.id,
        origin: 'risk',
        text: `The site's assessed risk rating is ${riskRating.band} (score ${riskRating.score}), derived using the ${riskRating.method}.`,
      })
    }

    if (section.kind === 'site-specific-editable') {
      clauses.push({
        id: makeId('clause'),
        sectionId: section.id,
        origin: 'editable',
        text: section.body ?? '',
        editable: true,
      })
    }

    if (section.kind === 'unconfirmed') {
      clauses.push({
        id: makeId('clause'),
        sectionId: section.id,
        origin: 'placeholder',
        placeholder: true,
        placeholderKind: 'unconfirmed-section',
        text: '[TREATMENT OF THIS SECTION IS BEING SETTLED WITH THE FRAMEWORK OWNER — A RESPONSE IS REQUIRED]',
        // The section number and title are added by whoever reports this, so it
        // is not repeated back inside the sentence that already names it.
        placeholderPrompt: 'it is being settled with the framework owner (item 13)',
      })
    }

    // Answer-driven clauses follow the section's own content.
    const mapped = clausesBySection.get(section.id)
    if (mapped) clauses.push(...mapped)
  }

  // Item 13, second option: a rule points at a section that is not in force, so
  // the control is not reflected in the plan. Report it — never drop it quietly.
  const inForce = new Set(sections.map((section) => section.id))
  const controlsNotReflected: string[] = []
  for (const [sectionId, mapped] of clausesBySection) {
    if (inForce.has(sectionId)) continue
    for (const clause of mapped) {
      if (clause.questionRef) controlsNotReflected.push(clause.questionRef)
    }
  }

  const coverage = measureCoverage(sections, clauses)
  const generatedAt = nowIso()
  const planId = makeId('plan')

  const firstVersion: PlanVersion = {
    id: makeId('ver'),
    planId,
    number: '0.1',
    createdAt: generatedAt,
    createdBy: generatedBy,
    status: 'draft',
    controlsInPlace: countYes(assessment.answers),
    outstandingCount: outstanding.filter((item) => !item.informational && !item.rolledUpInto).length,
    riskRating,
    note: 'Draft generated from the accepted assessment.',
  }

  return {
    id: planId,
    siteId: site.id,
    assessmentId: assessment.id,
    status: 'draft',
    templateVersionId,
    clauses,
    outstanding,
    riskRating,
    unmappedQuestions,
    controlsNotReflected,
    flaggedForReview,
    coverage,
    generatedAt,
    generatedBy,
    versions: [firstVersion],
  }
}

export function countYes(answers: Answer[]): number {
  return answers.filter((answer) => answer.response === 'Yes').length
}

/**
 * Coverage instrumentation for the 80 per cent target (ASM-15, R20).
 *
 * Item 21 records that the target cannot yet be calculated, because several
 * template sections still carry a provisional treatment and what is measured
 * has not been agreed. The measure used here — the proportion of template
 * sections completed with no human input — is reported as provisional wherever
 * it appears.
 */
export function measureCoverage(
  sections: TemplateSection[],
  clauses: PlanClause[],
): CoverageResult {
  const needsHuman = new Set(
    clauses
      .filter((clause) => clause.placeholder || clause.editable)
      .map((clause) => clause.sectionId),
  )
  const sectionsTotal = sections.length
  const sectionsNeedingHuman = sections.filter((section) => needsHuman.has(section.id)).length
  const sectionsAutomatic = sectionsTotal - sectionsNeedingHuman
  const provisional = sections.some((section) => section.kind === 'unconfirmed')

  return {
    sectionsTotal,
    sectionsAutomatic,
    sectionsNeedingHuman,
    percent: pct(sectionsAutomatic, sectionsTotal),
    provisional,
  }
}
