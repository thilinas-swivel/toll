/**
 * Domain model for Security Management Plan Automation, Phase 1 (Warehouse).
 *
 * Traceability: field notes cite PRD Appendix A requirement refs (Rnn) and
 * Section 14 open items (item n), so the UI can surface what is not settled
 * rather than silently inventing an answer.
 */

// ---------------------------------------------------------------- identity

export type Role = 'site-manager' | 'security-reviewer' | 'approver' | 'framework-owner'

export interface User {
  id: string
  name: string
  jobTitle: string
  email: string
  /** Group membership drives exactly one application role (PRD §6, item 8). */
  role: Role
  /** Site managers are scoped to a single site (PRD §6.1, IAM-04). */
  siteId?: string
}

// ---------------------------------------------------------------- sites

export type SiteType = 'Warehouse' | 'Office' | 'TAPA A' | 'TAPA B' | 'TAPA C' | 'DISP'

/** The nine stages of PRD §9.1, modelled as a state machine (VER-04). */
export type Stage =
  | 'not-issued'
  | 'assessment-in-progress'
  | 'submitted-under-review'
  | 'assessment-accepted'
  | 'draft-being-completed'
  | 'approved'
  | 'published'
  | 'review-due'
  | 'overdue'

export type Rag = 'red' | 'amber' | 'green'

export interface SiteCorrection {
  id: string
  field: string
  previousValue: string
  newValue: string
  reason: string
  correctedBy: string
  correctedAt: string
}

export interface Site {
  id: string
  /** ProLease property and lease code, e.g. SA109. */
  propertyCode: string
  name: string
  streetAddress: string
  city: string
  state: string
  country: string
  businessUnit: string
  /** Publication on the intranet is organised by division (R34). */
  division: string
  siteManagerName: string
  siteManagerEmail: string
  /** The site manager's line manager holds ownership accountability (R30). */
  lineManagerName: string
  /** Assigned by hand by the security team; read-only to the product (R03). */
  siteType: SiteType
  stage: Stage
  /** Recorded whenever a user corrects a detail the source record has wrong (R02, R57). */
  corrections: SiteCorrection[]
  /** True where the premises are not yet occupied (item 20). */
  notYetInUse?: boolean
}

// ---------------------------------------------------------------- questionnaire

export type Response = 'Yes' | 'No' | 'NA'

export interface QuestionDef {
  /** Composite key part: question number within the questionnaire, e.g. "9.3.1". */
  ref: string
  questionnaire: SiteType
  section: string
  sectionTitle: string
  text: string
  /** Questions whose answer is a fact about the site, not a control gap (item 18). */
  informational?: boolean
  /** A Yes here needs structured detail, e.g. certification level (item 14). */
  yesDetailLabel?: string
  /** Answers that only make sense while the parent is Yes (item 17). */
  dependsOn?: string
}

export interface Answer {
  questionRef: string
  response: Response | null
  comment?: string
  /** Required before approval where the response is No (R04, operating rule 4). */
  remediationDate?: string
  /** Owner of the outstanding item (ING-13 — no requirement backs this yet). */
  remediationOwner?: string
  /** Structured detail captured against a Yes (item 14). */
  yesDetail?: string
  attachmentName?: string
}

export type AssessmentStatus = 'draft' | 'submitted' | 'accepted' | 'returned'

// ---------------------------------------------------------------- ingest

export type IngestStepId =
  | 'check-file'
  | 'find-questions'
  | 'find-highlights'
  | 'read-answer'
  | 'pair-to-question'
  | 'prove-it'

export interface IngestStep {
  id: IngestStepId
  label: string
  detail: string
  status: 'pass' | 'fail' | 'pending'
  findings: string[]
}

export interface IngestRun {
  id: string
  fileName: string
  fileKind: 'pdf' | 'csv' | 'json'
  uploadedBy: string
  uploadedAt: string
  siteId?: string
  /** A failed run never yields answers: the whole file is rejected (R49). */
  outcome: 'accepted' | 'rejected' | 'running'
  questionsExpected: number
  questionsResolved: number
  tally: { Yes: number; No: number; NA: number; unclear: number }
  steps: IngestStep[]
}

export interface Assessment {
  id: string
  siteId: string
  questionnaire: SiteType
  status: AssessmentStatus
  issuedAt?: string
  submittedAt?: string
  acceptedAt?: string
  acceptedBy?: string
  returnedReason?: string
  answers: Answer[]
  /** Provenance of the export this record was read from (ING-07). */
  sourceRunId?: string
}

// ---------------------------------------------------------------- rules

export type NaTreatment = 'state-not-applicable' | 'omit-clause'
export type RuleStatus = 'draft' | 'reviewed' | 'approved'

/** One rule per question per questionnaire — never keyed on number alone (§3.3). */
export interface Rule {
  id: string
  questionnaire: SiteType
  questionRef: string
  /** Target section in the plan template, or null while item 13 is unresolved. */
  targetSectionId: string | null
  yesText: string
  noText: string
  naTreatment: NaTreatment
  naText?: string
  informational: boolean
  status: RuleStatus
  approvedBy?: string
  approvedAt?: string
  /** Set where the template has no section able to receive this control (item 13). */
  reconciliation: 'fits' | 'needs-confirmation' | 'no-section'
  notes?: string
}

// ---------------------------------------------------------------- template

export type BlockKind =
  | 'standard'
  | 'site-detail'
  | 'answer-driven'
  | 'site-specific-editable'
  | 'risk-rating'
  | 'unconfirmed'

export interface TemplateSection {
  id: string
  number: string
  title: string
  kind: BlockKind
  /** Standard content is inserted unchanged at every site (R21). */
  body?: string
  mandatory: boolean
  /** Proposed to close item 13; not present in the received template. */
  proposed?: boolean
  appendix?: boolean
}

export interface TemplateVersion {
  id: string
  label: string
  receivedAt: string
  status: 'baselined' | 'superseded'
  note: string
}

// ---------------------------------------------------------------- plan

export type ClauseOrigin =
  | 'standard'
  | 'answer'
  | 'site-detail'
  | 'risk'
  | 'placeholder'
  | 'editable'

export interface PlanClause {
  id: string
  sectionId: string
  origin: ClauseOrigin
  text: string
  /** Which question produced this clause, where one did. */
  questionRef?: string
  /** Editable regions the site manager completes at Stage 6 (R22, R27). */
  editable?: boolean
  /** Visible marker where the product could not complete something (R47, R50). */
  placeholder?: boolean
  /**
   * Why the placeholder is there. Three different situations were previously
   * indistinguishable downstream, so a section whose treatment is unagreed was
   * reported to the user as a missing site detail.
   */
  placeholderKind?: 'question' | 'site-detail' | 'unconfirmed-section'
  placeholderPrompt?: string
  resolvedText?: string
}

export type PlanStatus = 'draft' | 'in-refinement' | 'pending-approval' | 'approved' | 'published'

export interface OutstandingItem {
  questionRef: string
  questionText: string
  sectionId: string | null
  remediationDate?: string
  remediationOwner?: string
  /** A No on an informational question is not a gap (item 18, RUL-08). */
  informational: boolean
  /** Suppressed because a parent No already reports the cause (item 17, RUL-09). */
  rolledUpInto?: string
}

export interface RiskRating {
  /** The existing method is undocumented; this is the agreed fallback (item 15). */
  method: string
  score: number
  band: 'Low' | 'Moderate' | 'High' | 'Extreme'
  drivers: { label: string; contribution: number }[]
}

export interface CoverageResult {
  /** Proportion of template sections completed with no human input (R20, item 21). */
  sectionsTotal: number
  sectionsAutomatic: number
  sectionsNeedingHuman: number
  percent: number
  /** True while item 21's definition of the measure is unagreed. */
  provisional: boolean
}

export interface PlanVersion {
  id: string
  planId: string
  /** Numbering convention is item 22; displayed as recorded. */
  number: string
  createdAt: string
  createdBy: string
  status: PlanStatus
  approvedBy?: string
  approvedByRole?: string
  approvedAt?: string
  publishedAt?: string
  publishedPath?: string
  /** Controls answered Yes, so posture over time is visible (R38). */
  controlsInPlace: number
  outstandingCount: number
  riskRating: RiskRating
  note: string
}

export interface Plan {
  id: string
  siteId: string
  assessmentId: string
  status: PlanStatus
  templateVersionId: string
  clauses: PlanClause[]
  outstanding: OutstandingItem[]
  riskRating: RiskRating
  /** Questions with no rule — reported, plan still produced (R48). */
  unmappedQuestions: string[]
  /**
   * Assessed controls whose target section is not in force, so the plan does not
   * reflect them. This is the visible half of item 13's second option — accept
   * that those controls are not in the plan — and is never silent.
   */
  controlsNotReflected: string[]
  /** Comments that contradict their answer, flagged for review (item 19). */
  flaggedForReview: { questionRef: string; reason: string }[]
  coverage: CoverageResult
  generatedAt: string
  generatedBy: string
  lastEditedAt?: string
  lastEditedBy?: string
  versions: PlanVersion[]
  reviewDueAt?: string
}

export interface CompletenessFinding {
  id: string
  kind:
    | 'placeholder'
    | 'missing-date'
    | 'missing-owner'
    | 'mandatory-section'
    | 'site-detail'
    | 'unconfirmed-section'
    | 'unmapped'
  sectionId?: string
  questionRef?: string
  message: string
  /** The requirement that makes this blocking. */
  requirement: string
}

// ---------------------------------------------------------------- audit

export type AuditAction =
  | 'sign-in'
  | 'file-uploaded'
  | 'file-rejected'
  | 'assessment-accepted'
  | 'assessment-returned'
  | 'plan-generated'
  | 'plan-generation-failed'
  | 'plan-edited'
  | 'completeness-check'
  | 'plan-submitted'
  | 'plan-approved'
  | 'plan-published'
  | 'site-corrected'
  | 'rule-changed'
  | 'rule-approved'
  | 'review-started'
  | 'review-confirmed'
  | 'setting-changed'
  | 'export'

export interface AuditEvent {
  id: string
  /**
   * Monotonic position in the record. Two events can share a timestamp to the
   * second, and an auditor looking at identical rows needs to be able to tell
   * one from the other and see that none is missing.
   */
  seq: number
  at: string
  actorName: string
  actorRole: Role
  action: AuditAction
  /** Written for an auditor who is not technical (AUD-02). */
  summary: string
  siteId?: string
  detail?: string
}

// ---------------------------------------------------------------- settings

export interface Settings {
  /** 12 or 24 months, without a software change (R42). */
  reviewCycleMonths: 12 | 24
  reminderLeadDays: number
  /** Channel is undecided (item 5). */
  reminderChannel: 'toll-email' | 'assessment-platform' | 'undecided'
  /** Where the published PDF is filed (R34, item 6). */
  intranetRoot: string
  /** Undecided until agreed with Toll IT (items 9, 10, 11). */
  hostingRegion: string
  dataRetentionMonths: number | null
  auditRetentionMonths: number | null
  environment: 'development' | 'test' | 'live'
  /** Where site details come from (item 1). */
  siteDataSource:
    | 'assessment-export'
    | 'prolease-direct'
    | 'prolease-extract'
    | 'internal-register'
  /** Item 13: adopt the proposed new template sections, or do not. */
  adoptProposedSections: boolean
  /** ING-13: require an owner against every outstanding item. */
  requireRemediationOwner: boolean
  /** Item 20: produce a plan for a site not yet in use, or hold it. */
  planForSitesNotInUse: boolean
}
