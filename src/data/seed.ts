import type {
  Assessment,
  AuditEvent,
  IngestRun,
  Plan,
  Rule,
  Settings,
  Site,
  Stage,
  TemplateVersion,
  User,
} from '@/types/domain'
import { assemble } from '@/lib/assembly'
import { addDays, addMonths, nowIso, todayIso } from '@/lib/dates'
import { makeId } from '@/lib/util'
import { WAREHOUSE_QUESTIONS } from './questions.warehouse'
import { buildWarehouseRules } from './rules.seed'
import { CURRENT_TEMPLATE_VERSION, TEMPLATE_VERSIONS, sectionsInForce } from './template.warehouse'
import {
  PORT_ADELAIDE_ID,
  SEED_SITES,
  SEED_USERS,
  generateAnswers,
  portAdelaideAnswers,
} from './sites.seed'

/**
 * Builds the estate the application opens on: forty sites spread across the nine
 * reporting stages of PRD §9.1, with assessments, plans, versions and an audit
 * trail consistent with each site's stage.
 *
 * Everything here is synthetic. Reset from Settings to return to this state.
 */

export interface SeedState {
  users: User[]
  sites: Site[]
  assessments: Assessment[]
  plans: Plan[]
  rules: Rule[]
  templateVersions: TemplateVersion[]
  ingestRuns: IngestRun[]
  audit: AuditEvent[]
  settings: Settings
}

export const DEFAULT_SETTINGS: Settings = {
  reviewCycleMonths: 12,
  reminderLeadDays: 30,
  reminderChannel: 'undecided',
  intranetRoot: 'Group Security intranet / Site Resources',
  hostingRegion: 'Not yet agreed with Toll IT',
  dataRetentionMonths: null,
  auditRetentionMonths: null,
  environment: 'test',
  siteDataSource: 'assessment-export',
  adoptProposedSections: false,
  requireRemediationOwner: false,
  planForSitesNotInUse: false,
}

const ASSESSMENT_STATUS: Record<Stage, Assessment['status']> = {
  'not-issued': 'draft',
  'assessment-in-progress': 'draft',
  'submitted-under-review': 'submitted',
  'assessment-accepted': 'accepted',
  'draft-being-completed': 'accepted',
  approved: 'accepted',
  published: 'accepted',
  'review-due': 'accepted',
  overdue: 'accepted',
}

const HAS_PLAN: Stage[] = ['draft-being-completed', 'approved', 'published', 'review-due', 'overdue']

const REVIEWER = 'Nadia Kouris'
const APPROVER = 'Geoffrey Ballantyne'
const APPROVER_ROLE = 'Head of Group Security'

/** How long ago the assessment was accepted, which drives the review clock. */
function acceptedOffsetMonths(stage: Stage): number {
  switch (stage) {
    case 'published':
      return 4
    case 'review-due':
      return 11
    case 'overdue':
      return 14
    case 'approved':
      return 2
    default:
      return 1
  }
}

function buildAssessment(site: Site): Assessment {
  const status = ASSESSMENT_STATUS[site.stage]
  const months = acceptedOffsetMonths(site.stage)
  const issuedAt = addMonths(todayIso(), -(months + 2))
  const submittedAt = status === 'draft' ? undefined : addMonths(todayIso(), -(months + 1))
  const acceptedAt = status === 'accepted' ? addMonths(todayIso(), -months) : undefined

  const answers =
    site.id === PORT_ADELAIDE_ID
      ? portAdelaideAnswers()
      : generateAnswers(site.id, {
          withholdDates: site.stage === 'draft-being-completed',
          leaveUnanswered: site.stage === 'draft-being-completed' ? '9.3.3' : undefined,
        })

  return {
    id: `asmt-${site.propertyCode.toLowerCase()}`,
    siteId: site.id,
    questionnaire: site.siteType,
    status,
    issuedAt: site.stage === 'not-issued' ? undefined : issuedAt,
    submittedAt,
    acceptedAt,
    acceptedBy: acceptedAt ? REVIEWER : undefined,
    answers: site.stage === 'not-issued' ? [] : answers,
  }
}

/**
 * Fills every editable region and resolves every placeholder, as a site manager
 * would at Stage 6. Applied only to sites at or past approval — otherwise the
 * record would claim an approval the completeness check would have blocked (R29).
 */
function completeDraft(plan: Plan): Plan {
  return {
    ...plan,
    clauses: plan.clauses.map((clause) => {
      if (!clause.editable && !clause.placeholder) return clause
      return {
        ...clause,
        resolvedText: clause.placeholder
          ? 'Completed by the site during refinement.'
          : 'The site’s current arrangements are recorded here by the site manager.',
      }
    }),
  }
}

function buildPlan(
  site: Site,
  assessment: Assessment,
  rules: Rule[],
  settings: Settings,
): Plan | null {
  if (!HAS_PLAN.includes(site.stage)) return null
  if (site.siteType !== 'Warehouse') return null

  const sections = sectionsInForce(settings.adoptProposedSections)

  let plan: Plan
  try {
    plan = assemble({
      site,
      assessment,
      questions: WAREHOUSE_QUESTIONS,
      rules,
      sections,
      templateVersionId: CURRENT_TEMPLATE_VERSION,
      generatedBy: REVIEWER,
    })
  } catch {
    return null
  }

  const generatedAt = addMonths(todayIso(), -acceptedOffsetMonths(site.stage))
  plan = { ...plan, generatedAt }

  if (site.stage === 'draft-being-completed') {
    return {
      ...plan,
      status: 'in-refinement',
      lastEditedAt: addDays(todayIso(), -6),
      lastEditedBy: site.siteManagerName,
      versions: plan.versions.map((version) => ({ ...version, createdAt: generatedAt })),
    }
  }

  const complete = completeDraft(plan)
  const approvedAt = addDays(generatedAt, 9)
  const publishedAt = addDays(approvedAt, 2)
  const reviewDueAt = addMonths(assessment.acceptedAt ?? generatedAt, settings.reviewCycleMonths)
  const isPublished = site.stage !== 'approved'
  const first = complete.versions[0]
  if (!first) return complete

  return {
    ...complete,
    status: isPublished ? 'published' : 'approved',
    lastEditedAt: addDays(generatedAt, 7),
    lastEditedBy: site.siteManagerName,
    reviewDueAt,
    versions: [
      {
        ...first,
        number: '1.0',
        createdAt: generatedAt,
        status: isPublished ? 'published' : 'approved',
        approvedBy: APPROVER,
        approvedByRole: APPROVER_ROLE,
        approvedAt,
        publishedAt: isPublished ? publishedAt : undefined,
        publishedPath: isPublished
          ? `${DEFAULT_SETTINGS.intranetRoot} / ${site.division} / ${site.name} — SMP v1.0.pdf`
          : undefined,
        note: isPublished
          ? 'Approved and published. The editable version in the platform remains the original.'
          : 'Approved. Awaiting publication.',
      },
    ],
  }
}

function buildAudit(sites: Site[], plans: Plan[]): AuditEvent[] {
  const events: AuditEvent[] = []
  const add = (event: Omit<AuditEvent, 'id' | 'seq'>) => {
    events.push({ ...event, id: makeId('audit'), seq: events.length + 1 })
  }

  for (const plan of plans) {
    const site = sites.find((candidate) => candidate.id === plan.siteId)
    if (!site) continue

    const openItems = plan.outstanding.filter(
      (item) => !item.informational && !item.rolledUpInto,
    ).length

    add({
      at: plan.generatedAt,
      actorName: REVIEWER,
      actorRole: 'security-reviewer',
      action: 'plan-generated',
      siteId: site.id,
      summary: `A draft Security Management Plan was produced for ${site.name} from the accepted assessment.`,
      detail: `${plan.coverage.percent} per cent of template sections were completed without human input. ${openItems} outstanding items were recorded.`,
    })

    const version = plan.versions[0]
    if (version?.approvedAt) {
      add({
        at: version.approvedAt,
        actorName: APPROVER,
        actorRole: 'approver',
        action: 'plan-approved',
        siteId: site.id,
        summary: `${APPROVER}, ${APPROVER_ROLE}, approved version ${version.number} of the plan for ${site.name}.`,
      })
    }
    if (version?.publishedAt) {
      add({
        at: version.publishedAt,
        actorName: APPROVER,
        actorRole: 'approver',
        action: 'plan-published',
        siteId: site.id,
        summary: `Version ${version.number} was published as a PDF and filed under ${site.division}.`,
        detail: version.publishedPath,
      })
    }
  }

  for (const site of sites) {
    if (site.stage !== 'assessment-accepted') continue
    add({
      at: addMonths(todayIso(), -1),
      actorName: REVIEWER,
      actorRole: 'security-reviewer',
      action: 'assessment-accepted',
      siteId: site.id,
      summary: `The assessment for ${site.name} was accepted and is eligible for a plan to be produced.`,
    })
  }

  add({
    at: nowIso(),
    actorName: 'System',
    actorRole: 'framework-owner',
    action: 'setting-changed',
    summary:
      'The estate was seeded with synthetic data for build and test. No production site data is present.',
    detail:
      'Real site data must not be loaded until the retention and destruction arrangements of item 10 are agreed with Toll IT (R60).',
  })

  return events.sort((a, b) => (a.at < b.at ? 1 : -1))
}

export function buildSeedState(): SeedState {
  const settings = DEFAULT_SETTINGS
  const rules = buildWarehouseRules()
  const sites = SEED_SITES.map((site) => ({ ...site, corrections: [] }))
  const assessments = sites.map(buildAssessment)

  const plans: Plan[] = []
  for (const site of sites) {
    const assessment = assessments.find((candidate) => candidate.siteId === site.id)
    if (!assessment) continue
    const plan = buildPlan(site, assessment, rules, settings)
    if (plan) plans.push(plan)
  }

  return {
    users: SEED_USERS,
    sites,
    assessments,
    plans,
    rules,
    templateVersions: TEMPLATE_VERSIONS,
    ingestRuns: [],
    audit: buildAudit(sites, plans),
    settings,
  }
}
