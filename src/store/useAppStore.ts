import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Assessment,
  AuditAction,
  AuditEvent,
  CompletenessFinding,
  IngestRun,
  Plan,
  Rule,
  Settings,
  Site,
  Stage,
  User,
} from '@/types/domain'
import { AssemblyError, assemble, countYes } from '@/lib/assembly'
import { checkCompleteness } from '@/lib/completeness'
import { runIngest } from '@/lib/ingest'
import { addMonths, nowIso, todayIso } from '@/lib/dates'
import { derivePublishedStage } from '@/lib/lifecycle'
import { makeId } from '@/lib/util'
import { WAREHOUSE_QUESTIONS } from '@/data/questions.warehouse'
import { CURRENT_TEMPLATE_VERSION, sectionsInForce } from '@/data/template.warehouse'
import { fixtureById } from '@/data/fixtures'
import { buildSeedState } from '@/data/seed'

/**
 * Application state and the flow actions of PRD §4 Stages 3 to 8.
 *
 * Every state change that matters to an auditor writes an audit event, because
 * R58's trail is evidence for certification and regulatory reporting, not a
 * troubleshooting log. Actions return a result object rather than throwing, so a
 * screen can show a legible reason instead of a stack trace.
 */

export type ActionResult<T = undefined> =
  | { ok: true; value: T }
  | { ok: false; reason: string; detail?: string }

export interface Toast {
  id: string
  tone: 'ok' | 'warn' | 'risk' | 'info'
  message: string
}

interface Data {
  users: User[]
  sites: Site[]
  assessments: Assessment[]
  plans: Plan[]
  rules: Rule[]
  ingestRuns: IngestRun[]
  audit: AuditEvent[]
  settings: Settings
}

interface AppState extends Data {
  currentUser: User | null
  theme: 'light' | 'dark'
  toasts: Toast[]

  signIn: (userId: string) => void
  signOut: () => void
  setTheme: (theme: 'light' | 'dark') => void
  toast: (tone: Toast['tone'], message: string) => void
  dismissToast: (id: string) => void

  acceptAssessment: (siteId: string) => ActionResult
  returnAssessment: (siteId: string, reason: string) => ActionResult
  ingestFixture: (fixtureId: string) => ActionResult<IngestRun>
  generatePlan: (siteId: string) => ActionResult<Plan>
  resolveClause: (planId: string, clauseId: string, text: string) => void
  setRemediation: (
    siteId: string,
    questionRef: string,
    patch: { date?: string; owner?: string },
  ) => void
  completeness: (planId: string) => CompletenessFinding[]
  submitDraft: (planId: string) => ActionResult<CompletenessFinding[]>
  approvePlan: (planId: string) => ActionResult
  publishPlan: (planId: string) => ActionResult
  startReview: (siteId: string, reason: string) => ActionResult
  confirmNoChange: (siteId: string) => ActionResult
  correctSiteDetail: (
    siteId: string,
    field: 'name' | 'streetAddress' | 'city' | 'state' | 'businessUnit' | 'siteManagerName',
    value: string,
    reason: string,
  ) => ActionResult
  updateRule: (ruleId: string, patch: Partial<Rule>) => void
  approveRule: (ruleId: string) => ActionResult
  updateSettings: (patch: Partial<Settings>) => void
  recordExport: (siteId: string, what: 'assessment' | 'plan') => void
  resetEstate: () => void
}

const seed = buildSeedState()

const initialData: Data = {
  users: seed.users,
  sites: seed.sites,
  assessments: seed.assessments,
  plans: seed.plans,
  rules: seed.rules,
  ingestRuns: seed.ingestRuns,
  audit: seed.audit,
  settings: seed.settings,
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => {
      /** Append-only audit write (AUD-01). Never edited, never removed. */
      const log = (
        action: AuditAction,
        summary: string,
        extra?: { siteId?: string; detail?: string },
      ) => {
        const actor = get().currentUser
        const existing = get().audit
        const event: AuditEvent = {
          id: makeId('audit'),
          // Monotonic, so two events recorded in the same second stay
          // distinguishable and a gap in the record would be visible.
          seq: existing.reduce((highest, entry) => Math.max(highest, entry.seq ?? 0), 0) + 1,
          at: nowIso(),
          actorName: actor?.name ?? 'System',
          actorRole: actor?.role ?? 'security-reviewer',
          action,
          summary,
          siteId: extra?.siteId,
          detail: extra?.detail,
        }
        set((state) => ({ audit: [event, ...state.audit] }))
      }

      const setStage = (siteId: string, stage: Stage) => {
        set((state) => ({
          sites: state.sites.map((site) => (site.id === siteId ? { ...site, stage } : site)),
        }))
      }

      const findSite = (siteId: string) => get().sites.find((site) => site.id === siteId)
      const findAssessment = (siteId: string) =>
        get().assessments.find((assessment) => assessment.siteId === siteId)
      const findPlan = (planId: string) => get().plans.find((plan) => plan.id === planId)

      const patchPlan = (planId: string, patch: Partial<Plan>) => {
        set((state) => ({
          plans: state.plans.map((plan) => (plan.id === planId ? { ...plan, ...patch } : plan)),
        }))
      }

      return {
        ...initialData,
        currentUser: null,
        theme: 'light',
        toasts: [],

        signIn: (userId) => {
          const user = get().users.find((candidate) => candidate.id === userId)
          if (!user) return
          set({ currentUser: user })
          log('sign-in', `${user.name} signed in as ${user.jobTitle}.`)
        },

        signOut: () => set({ currentUser: null }),

        setTheme: (theme) => set({ theme }),

        toast: (tone, message) =>
          set((state) => ({ toasts: [...state.toasts, { id: makeId('toast'), tone, message }] })),

        dismissToast: (id) =>
          set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),

        // ---- Stage 3: the security team accepts the assessment ----------
        acceptAssessment: (siteId) => {
          const site = findSite(siteId)
          const assessment = findAssessment(siteId)
          if (!site || !assessment) return { ok: false, reason: 'Site or assessment not found.' }
          if (assessment.status !== 'submitted') {
            return {
              ok: false,
              reason: 'Only a submitted assessment can be accepted.',
              detail: `This assessment is ${assessment.status}.`,
            }
          }
          const at = todayIso()
          set((state) => ({
            assessments: state.assessments.map((candidate) =>
              candidate.id === assessment.id
                ? {
                    ...candidate,
                    status: 'accepted',
                    acceptedAt: at,
                    acceptedBy: state.currentUser?.name,
                    returnedReason: undefined,
                  }
                : candidate,
            ),
          }))
          setStage(siteId, 'assessment-accepted')
          log(
            'assessment-accepted',
            `The assessment for ${site.name} was accepted and is now eligible for a plan to be produced.`,
            { siteId },
          )
          return { ok: true, value: undefined }
        },

        returnAssessment: (siteId, reason) => {
          const site = findSite(siteId)
          const assessment = findAssessment(siteId)
          if (!site || !assessment) return { ok: false, reason: 'Site or assessment not found.' }
          set((state) => ({
            assessments: state.assessments.map((candidate) =>
              candidate.id === assessment.id
                ? { ...candidate, status: 'returned', returnedReason: reason }
                : candidate,
            ),
          }))
          setStage(siteId, 'assessment-in-progress')
          log('assessment-returned', `The assessment for ${site.name} was returned for correction.`, {
            siteId,
            detail: reason,
          })
          return { ok: true, value: undefined }
        },

        // ---- Stage 4: read and check the answer export -----------------
        ingestFixture: (fixtureId) => {
          const fixture = fixtureById(fixtureId)
          if (!fixture) return { ok: false, reason: 'That export is not available.' }
          const actor = get().currentUser?.name ?? 'Unknown'
          const { run, answers } = runIngest(fixture, WAREHOUSE_QUESTIONS, actor)

          set((state) => ({ ingestRuns: [run, ...state.ingestRuns] }))

          if (!answers || run.outcome === 'rejected') {
            log('file-rejected', `${run.fileName} was rejected. No plan was produced.`, {
              siteId: run.siteId,
              detail: run.steps
                .filter((step) => step.status === 'fail')
                .flatMap((step) => step.findings)
                .join(' '),
            })
            return { ok: true, value: run }
          }

          const assessment = run.siteId ? findAssessment(run.siteId) : undefined
          if (assessment) {
            set((state) => ({
              assessments: state.assessments.map((candidate) =>
                candidate.id === assessment.id
                  ? {
                      ...candidate,
                      // Carry forward remediation detail already captured, so an
                      // upload does not silently discard dates and owners.
                      answers: answers.map((answer) => {
                        const existing = candidate.answers.find(
                          (entry) => entry.questionRef === answer.questionRef,
                        )
                        return {
                          ...answer,
                          remediationDate: existing?.remediationDate,
                          remediationOwner: existing?.remediationOwner,
                          yesDetail: existing?.yesDetail,
                          attachmentName: existing?.attachmentName,
                        }
                      }),
                      sourceRunId: run.id,
                    }
                  : candidate,
              ),
            }))
          }

          log(
            'file-uploaded',
            `${run.fileName} was read and checked. ${run.questionsResolved} of ${run.questionsExpected} questions resolved to exactly one answer.`,
            { siteId: run.siteId },
          )
          return { ok: true, value: run }
        },

        // ---- Stage 5: assemble the draft --------------------------------
        generatePlan: (siteId) => {
          const site = findSite(siteId)
          const assessment = findAssessment(siteId)
          if (!site || !assessment) return { ok: false, reason: 'Site or assessment not found.' }

          const { rules, settings } = get()
          const sections = sectionsInForce(settings.adoptProposedSections)

          if (site.notYetInUse && !settings.planForSitesNotInUse) {
            return {
              ok: false,
              reason: 'This site is not yet in use, and the estate is set to hold plans for such sites.',
              detail: 'Item 20 — whether a plan is produced for a site not yet in use is still to be agreed with Group Security.',
            }
          }

          try {
            const plan = assemble({
              site,
              assessment,
              questions: WAREHOUSE_QUESTIONS,
              rules,
              sections,
              templateVersionId: CURRENT_TEMPLATE_VERSION,
              generatedBy: get().currentUser?.name ?? 'Unknown',
            })

            // R51: the previous draft is only replaced once assembly succeeds.
            set((state) => ({
              plans: [...state.plans.filter((existing) => existing.siteId !== siteId), plan],
            }))
            setStage(siteId, 'draft-being-completed')
            log(
              'plan-generated',
              `A draft Security Management Plan was produced for ${site.name}.`,
              {
                siteId,
                detail: `${plan.coverage.percent} per cent of template sections completed without human input. ${plan.unmappedQuestions.length} questions had no rule. ${plan.controlsNotReflected.length} assessed controls are not reflected because their section is not in force.`,
              },
            )
            return { ok: true, value: plan }
          } catch (error) {
            const reason =
              error instanceof AssemblyError ? error.message : 'Assembly failed unexpectedly.'
            const detail = error instanceof AssemblyError ? error.reason : String(error)
            log('plan-generation-failed', `Plan generation failed for ${site.name}.`, {
              siteId,
              detail,
            })
            return { ok: false, reason, detail }
          }
        },

        // ---- Stage 6: the site completes the draft ----------------------
        resolveClause: (planId, clauseId, text) => {
          const plan = findPlan(planId)
          if (!plan) return
          const actor = get().currentUser?.name ?? 'Unknown'
          patchPlan(planId, {
            clauses: plan.clauses.map((clause) =>
              clause.id === clauseId ? { ...clause, resolvedText: text } : clause,
            ),
            status: plan.status === 'draft' ? 'in-refinement' : plan.status,
            lastEditedAt: nowIso(),
            lastEditedBy: actor,
          })
        },

        setRemediation: (siteId, questionRef, patch) => {
          const assessment = findAssessment(siteId)
          if (!assessment) return
          set((state) => ({
            assessments: state.assessments.map((candidate) =>
              candidate.id !== assessment.id
                ? candidate
                : {
                    ...candidate,
                    answers: candidate.answers.map((answer) =>
                      answer.questionRef !== questionRef
                        ? answer
                        : {
                            ...answer,
                            remediationDate: patch.date ?? answer.remediationDate,
                            remediationOwner: patch.owner ?? answer.remediationOwner,
                          },
                    ),
                  },
            ),
            plans: state.plans.map((plan) =>
              plan.siteId !== siteId
                ? plan
                : {
                    ...plan,
                    outstanding: plan.outstanding.map((item) =>
                      item.questionRef !== questionRef
                        ? item
                        : {
                            ...item,
                            remediationDate: patch.date ?? item.remediationDate,
                            remediationOwner: patch.owner ?? item.remediationOwner,
                          },
                    ),
                  },
            ),
          }))
        },

        completeness: (planId) => {
          const plan = findPlan(planId)
          if (!plan) return []
          const { settings } = get()
          const assessment = get().assessments.find(
            (candidate) => candidate.id === plan.assessmentId,
          )
          return checkCompleteness({
            plan,
            sections: sectionsInForce(settings.adoptProposedSections),
            questions: WAREHOUSE_QUESTIONS,
            answers: assessment?.answers ?? [],
            requireRemediationOwner: settings.requireRemediationOwner,
          })
        },

        submitDraft: (planId) => {
          const plan = findPlan(planId)
          if (!plan) return { ok: false, reason: 'Plan not found.' }
          const findings = get().completeness(planId)

          log(
            'completeness-check',
            findings.length === 0
              ? 'The completeness check passed.'
              : `The completeness check found ${findings.length} outstanding items and blocked submission.`,
            { siteId: plan.siteId },
          )

          // R29 — there is no route past this check.
          if (findings.length > 0) {
            return {
              ok: false,
              reason: `${findings.length} items are outstanding. Submission cannot proceed until each is resolved.`,
            }
          }

          patchPlan(planId, { status: 'pending-approval' })
          log('plan-submitted', 'The completed draft was submitted for approval.', {
            siteId: plan.siteId,
          })
          return { ok: true, value: findings }
        },

        // ---- Stage 7: approval ------------------------------------------
        approvePlan: (planId) => {
          const plan = findPlan(planId)
          const user = get().currentUser
          if (!plan) return { ok: false, reason: 'Plan not found.' }
          if (!user) return { ok: false, reason: 'Not signed in.' }

          const findings = get().completeness(planId)
          if (findings.length > 0) {
            return {
              ok: false,
              reason: 'The completeness check has not passed, so the plan cannot be approved.',
              detail: `${findings.length} items are outstanding.`,
            }
          }

          const site = findSite(plan.siteId)
          const at = nowIso()
          const first = plan.versions[0]
          const nextNumber = plan.versions.length === 1 && first?.number === '0.1' ? '1.0' : `${plan.versions.length + 1}.0`

          patchPlan(planId, {
            status: 'approved',
            versions: [
              {
                ...(first ?? {
                  id: makeId('ver'),
                  planId,
                  number: nextNumber,
                  createdAt: at,
                  createdBy: user.name,
                  status: 'approved' as const,
                  controlsInPlace: 0,
                  outstandingCount: 0,
                  riskRating: plan.riskRating,
                  note: '',
                }),
                number: nextNumber,
                status: 'approved',
                approvedBy: user.name,
                approvedByRole: user.jobTitle,
                approvedAt: at,
                note: 'Approved by a single accountable approver (R30).',
              },
              ...plan.versions.slice(1),
            ],
          })
          setStage(plan.siteId, 'approved')
          log(
            'plan-approved',
            `${user.name}, ${user.jobTitle}, approved version ${nextNumber} of the plan for ${site?.name ?? 'the site'}.`,
            { siteId: plan.siteId },
          )
          return { ok: true, value: undefined }
        },

        // ---- Stage 8: publish and start the review clock ----------------
        publishPlan: (planId) => {
          const plan = findPlan(planId)
          const user = get().currentUser
          const site = plan ? findSite(plan.siteId) : undefined
          if (!plan || !site || !user) return { ok: false, reason: 'Plan, site or user not found.' }
          if (plan.status !== 'approved') {
            return {
              ok: false,
              reason: 'Only an approved plan can be published.',
              detail: `This plan is ${plan.status}.`,
            }
          }

          const { settings } = get()
          const assessment = get().assessments.find(
            (candidate) => candidate.id === plan.assessmentId,
          )
          const at = nowIso()
          const first = plan.versions[0]
          const version = first?.number ?? '1.0'
          const publishedPath = `${settings.intranetRoot} / ${site.division} / ${site.name} — SMP v${version}.pdf`
          const reviewDueAt = addMonths(
            assessment?.acceptedAt ?? todayIso(),
            settings.reviewCycleMonths,
          )

          patchPlan(planId, {
            status: 'published',
            reviewDueAt,
            versions: plan.versions.map((entry, index) =>
              index === 0
                ? { ...entry, status: 'published', publishedAt: at, publishedPath }
                : entry,
            ),
          })
          setStage(plan.siteId, derivePublishedStage(reviewDueAt, settings.reminderLeadDays))
          log('plan-published', `Version ${version} was published as a PDF and filed by division.`, {
            siteId: plan.siteId,
            detail: publishedPath,
          })
          return { ok: true, value: undefined }
        },

        // ---- the review cycle -------------------------------------------
        startReview: (siteId, reason) => {
          const site = findSite(siteId)
          const assessment = findAssessment(siteId)
          if (!site || !assessment) return { ok: false, reason: 'Site or assessment not found.' }
          set((state) => ({
            assessments: state.assessments.map((candidate) =>
              candidate.id === assessment.id
                ? { ...candidate, status: 'draft', acceptedAt: undefined, acceptedBy: undefined }
                : candidate,
            ),
          }))
          setStage(siteId, 'assessment-in-progress')
          log('review-started', `A review was started for ${site.name} outside the normal cycle.`, {
            siteId,
            detail: reason,
          })
          return { ok: true, value: undefined }
        },

        confirmNoChange: (siteId) => {
          const site = findSite(siteId)
          const assessment = findAssessment(siteId)
          const plan = get().plans.find((candidate) => candidate.siteId === siteId)
          if (!site || !assessment || !plan) return { ok: false, reason: 'Nothing to confirm.' }

          const { settings } = get()
          const at = todayIso()
          const reviewDueAt = addMonths(at, settings.reviewCycleMonths)

          set((state) => ({
            assessments: state.assessments.map((candidate) =>
              candidate.id === assessment.id ? { ...candidate, acceptedAt: at } : candidate,
            ),
          }))
          patchPlan(plan.id, { reviewDueAt })
          setStage(siteId, derivePublishedStage(reviewDueAt, settings.reminderLeadDays))
          log(
            'review-confirmed',
            `${site.name} confirmed that nothing has changed. The review clock was reset.`,
            { siteId, detail: `Next review due ${reviewDueAt}.` },
          )
          return { ok: true, value: undefined }
        },

        // ---- site record corrections (R02, R57) --------------------------
        correctSiteDetail: (siteId, field, value, reason) => {
          const site = findSite(siteId)
          if (!site) return { ok: false, reason: 'Site not found.' }
          const previous = String(site[field] ?? '')
          if (previous === value) return { ok: false, reason: 'That value is unchanged.' }

          set((state) => ({
            sites: state.sites.map((candidate) =>
              candidate.id !== siteId
                ? candidate
                : {
                    ...candidate,
                    [field]: value,
                    corrections: [
                      {
                        id: makeId('corr'),
                        field,
                        previousValue: previous,
                        newValue: value,
                        reason,
                        correctedBy: state.currentUser?.name ?? 'Unknown',
                        correctedAt: nowIso(),
                      },
                      ...candidate.corrections,
                    ],
                  },
            ),
          }))
          log('site-corrected', `A site detail was corrected for ${site.name}.`, {
            siteId,
            detail: `${field}: "${previous || '(empty)'}" became "${value}". Reason: ${reason}`,
          })
          return { ok: true, value: undefined }
        },

        // ---- rules workbook ---------------------------------------------
        updateRule: (ruleId, patch) => {
          const rule = get().rules.find((candidate) => candidate.id === ruleId)
          if (!rule) return
          set((state) => ({
            rules: state.rules.map((candidate) =>
              candidate.id === ruleId
                ? { ...candidate, ...patch, status: patch.status ?? 'draft' }
                : candidate,
            ),
          }))
          log('rule-changed', `The rule for question ${rule.questionRef} was changed.`, {
            detail: 'Changes take effect on the next plan produced. No software release is required.',
          })
        },

        approveRule: (ruleId) => {
          const rule = get().rules.find((candidate) => candidate.id === ruleId)
          const user = get().currentUser
          if (!rule || !user) return { ok: false, reason: 'Rule or user not found.' }
          set((state) => ({
            rules: state.rules.map((candidate) =>
              candidate.id === ruleId
                ? { ...candidate, status: 'approved', approvedBy: user.name, approvedAt: nowIso() }
                : candidate,
            ),
          }))
          log('rule-approved', `${user.name} approved the rule for question ${rule.questionRef}.`)
          return { ok: true, value: undefined }
        },

        updateSettings: (patch) => {
          const before = get().settings
          set({ settings: { ...before, ...patch } })
          const changed = Object.keys(patch).join(', ')
          log('setting-changed', `Settings changed: ${changed}.`)
        },

        recordExport: (siteId, what) => {
          const site = findSite(siteId)
          log('export', `The ${what} for ${site?.name ?? 'a site'} was exported.`, { siteId })
        },

        resetEstate: () => {
          const fresh = buildSeedState()
          set({
            users: fresh.users,
            sites: fresh.sites,
            assessments: fresh.assessments,
            plans: fresh.plans,
            rules: fresh.rules,
            ingestRuns: fresh.ingestRuns,
            audit: fresh.audit,
            settings: fresh.settings,
            toasts: [],
          })
        },
      }
    },
    {
      name: 'smp-web-state',
      /*
       * Bumped because audit events now carry a sequence number. Anything stored
       * under an older version is rebuilt from the seed rather than migrated: this
       * is a synthetic estate held in one browser, and a half-shaped activity
       * record is worse than a fresh one.
       */
      version: 2,
      migrate: () => {
        const fresh = buildSeedState()
        return {
          users: fresh.users,
          sites: fresh.sites,
          assessments: fresh.assessments,
          plans: fresh.plans,
          rules: fresh.rules,
          ingestRuns: fresh.ingestRuns,
          audit: fresh.audit,
          settings: fresh.settings,
          currentUser: null,
          theme: 'light' as const,
        }
      },
      partialize: (state) => ({
        users: state.users,
        sites: state.sites,
        assessments: state.assessments,
        plans: state.plans,
        rules: state.rules,
        ingestRuns: state.ingestRuns,
        audit: state.audit,
        settings: state.settings,
        currentUser: state.currentUser,
        theme: state.theme,
      }),
    },
  ),
)

export { countYes }
