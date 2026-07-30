import type { NaTreatment, Rule, RuleStatus } from '@/types/domain'
import { WAREHOUSE_QUESTIONS, subsectionOf } from './questions.warehouse'

/**
 * SAMPLE RULE SET — DRAFT WORDING ONLY.
 *
 * A rule states, for one question, which section of the plan is affected and
 * what the plan should say for Yes, for No and for Not Applicable. Deciding that
 * wording is the framework owner's judgement, recorded and approved in the rules
 * workbook (PRD §2.4, §16). Nothing here is approved: every seeded rule is draft
 * or reviewed, and the Rules workbook screen is where they get settled.
 *
 * Reconciliation (item 13) is carried per rule:
 *   fits               — the current template has a section that receives it
 *   needs-confirmation — a section exists but the choice is not confirmed
 *   no-section         — the current template has nowhere to put it; a new
 *                        section is proposed, or none exists at all
 */

/** Where each questionnaire subsection lands, and how settled that choice is. */
const MAPPING: Record<
  string,
  { sectionId: string | null; reconciliation: Rule['reconciliation'] }
> = {
  '1': { sectionId: 't-1.4', reconciliation: 'fits' },
  '2': { sectionId: 't-8.3', reconciliation: 'needs-confirmation' },
  '3': { sectionId: 't-2.1', reconciliation: 'fits' },
  '4': { sectionId: 't-2.13', reconciliation: 'fits' },
  '5': { sectionId: 't-2.12', reconciliation: 'fits' },
  '6': { sectionId: 't-5.1', reconciliation: 'fits' },
  '7': { sectionId: null, reconciliation: 'no-section' },
  '8': { sectionId: 't-1.4', reconciliation: 'needs-confirmation' },
  '9.1': { sectionId: 't-2.3', reconciliation: 'no-section' },
  '9.2': { sectionId: 't-2.2', reconciliation: 'no-section' },
  '9.3': { sectionId: 't-2.4', reconciliation: 'fits' },
  '9.4': { sectionId: 't-2.10', reconciliation: 'no-section' },
  '9.5': { sectionId: 't-2.10', reconciliation: 'no-section' },
  '9.6': { sectionId: 't-2.11', reconciliation: 'no-section' },
  '9.7': { sectionId: 't-2.6', reconciliation: 'fits' },
  '9.8': { sectionId: 't-2.7', reconciliation: 'no-section' },
  '9.9': { sectionId: 't-2.5', reconciliation: 'fits' },
  '9.10': { sectionId: 't-2.9', reconciliation: 'no-section' },
  '9.11': { sectionId: 't-2.8', reconciliation: 'no-section' },
  '10': { sectionId: 't-7.2', reconciliation: 'fits' },
}

/**
 * Yes wording, and the sentence that states the gap when the answer is No.
 * The rest of the No wording is composed identically for every rule, so a No
 * clause has the same shape wherever it appears in the document (R10).
 */
const WORDING: Record<string, { yes: string; gap: string }> = {
  '1.1': {
    yes: 'The site holds a current Security Management Plan.',
    gap: 'The site does not hold a current Security Management Plan.',
  },
  '1.2': {
    yes: 'A security risk assessment has been completed for the site within the last twelve months.',
    gap: 'No security risk assessment has been completed for the site within the last twelve months.',
  },
  '1.3': {
    yes: 'The site is included in business unit security governance reporting.',
    gap: 'The site is not included in business unit security governance reporting.',
  },
  '1.4': {
    yes: 'Security arrangements for the site are documented in the site induction material.',
    gap: 'Security arrangements for the site are not documented in the site induction material.',
  },
  '2.1': {
    yes: 'A member of site management holds accountability for site security.',
    gap: 'No member of site management has been given accountability for site security.',
  },
  '2.2': {
    yes: 'Security responsibilities are included in position descriptions for site supervisors.',
    gap: 'Security responsibilities are not included in position descriptions for site supervisors.',
  },
  '2.3': {
    yes: 'The site holds a current contact list for security escalation outside business hours.',
    gap: 'The site does not hold a current contact list for security escalation outside business hours.',
  },
  '3.1': {
    yes: 'Identity cards are issued to all employees at the site.',
    gap: 'Identity cards are not issued to all employees at the site.',
  },
  '3.2': {
    yes: 'Identity cards are displayed at all times while on site.',
    gap: 'Identity cards are not displayed at all times while on site.',
  },
  '3.3': {
    yes: 'Identity cards show a photograph and the holder’s name as a minimum.',
    gap: 'Identity cards do not show a photograph and the holder’s name as a minimum.',
  },
  '3.4': {
    yes: 'Access to the site is controlled by an electronic access control system.',
    gap: 'Access to the site is not controlled by an electronic access control system.',
  },
  '3.5': {
    yes: 'Access permissions are reviewed at least every six months and removed on departure.',
    gap: 'Access permissions are not reviewed at least every six months, or are not removed on departure.',
  },
  '3.6': {
    yes: 'Access to high value and restricted areas is limited to nominated personnel.',
    gap: 'Access to high value and restricted areas is not limited to nominated personnel.',
  },
  '4.1': {
    yes: 'Pre-employment background screening is completed for all site personnel.',
    gap: 'Pre-employment background screening is not completed for all site personnel.',
  },
  '4.2': {
    yes: 'Background screening is completed for agency and labour hire personnel.',
    gap: 'Background screening is not completed for agency and labour hire personnel.',
  },
  '4.3': {
    yes: 'Screening records are retained and available for audit.',
    gap: 'Screening records are not retained in a form available for audit.',
  },
  '4.4': {
    yes: 'Personnel requiring a security clearance hold a current clearance at the required level.',
    gap: 'Not all personnel requiring a security clearance hold a current clearance at the required level.',
  },
  '5.1': {
    yes: 'All visitors are recorded on arrival and departure.',
    gap: 'Visitors are not recorded on arrival and departure.',
  },
  '5.2': {
    yes: 'Visitors are escorted while in operational areas.',
    gap: 'Visitors are not escorted while in operational areas.',
  },
  '5.3': {
    yes: 'Contractors are inducted into site security arrangements before commencing work.',
    gap: 'Contractors are not inducted into site security arrangements before commencing work.',
  },
  '6.1': {
    yes: 'Security incidents are reported through the group incident reporting system.',
    gap: 'Security incidents are not reported through the group incident reporting system.',
  },
  '6.2': {
    yes: 'The site holds a documented security response procedure.',
    gap: 'The site does not hold a documented security response procedure.',
  },
  '6.3': {
    yes: 'The security response procedure has been exercised within the last twelve months.',
    gap: 'The security response procedure has not been exercised within the last twelve months.',
  },
  '6.4': {
    yes: 'Security incidents are investigated and outcomes recorded.',
    gap: 'Security incidents are not investigated with outcomes recorded.',
  },
  '7.1': {
    yes: 'Site personnel have completed security awareness training.',
    gap: 'Not all site personnel have completed security awareness training.',
  },
  '7.2': {
    yes: 'Security awareness training is refreshed at least every two years.',
    gap: 'Security awareness training is not refreshed at least every two years.',
  },
  '7.3': {
    yes: 'Personnel in high value handling roles have completed additional cargo security training.',
    gap: 'Personnel in high value handling roles have not completed additional cargo security training.',
  },
  '8.1': { yes: 'The site is TAPA certified.', gap: 'The site is not TAPA certified.' },
  '8.2': {
    yes: 'The site holds regulatory security certification.',
    gap: 'The site holds no other regulatory security certification.',
  },
  '8.3': {
    yes: 'The site has a designated security representative.',
    gap: 'The site has no designated security representative.',
  },
  '9.1.1': {
    yes: 'An intruder alarm system is installed at the site.',
    gap: 'No intruder alarm system is installed at the site.',
  },
  '9.1.2': {
    yes: 'The alarm system covers all external doors and openings.',
    gap: 'The alarm system does not cover all external doors and openings.',
  },
  '9.1.3': {
    yes: 'The alarm system is monitored by a graded monitoring centre.',
    gap: 'The alarm system is not monitored by a graded monitoring centre.',
  },
  '9.1.4': {
    yes: 'The alarm system is tested at least every six months.',
    gap: 'The alarm system is not tested at least every six months.',
  },
  '9.1.5': {
    yes: 'Alarm activations are logged and reviewed.',
    gap: 'Alarm activations are not logged and reviewed.',
  },
  '9.1.6': {
    yes: 'Duress alarms are provided at reception and cash handling points.',
    gap: 'Duress alarms are not provided at reception and cash handling points.',
  },
  '9.1.7': {
    yes: 'Alarm signals are transmitted if mains power or communications fail.',
    gap: 'Alarm signals are not transmitted if mains power or communications fail.',
  },
  '9.2.1': {
    yes: 'The site perimeter is defined by a continuous fence or building line.',
    gap: 'The site perimeter is not defined by a continuous fence or building line.',
  },
  '9.2.2': {
    yes: 'The perimeter is inspected for damage at least monthly.',
    gap: 'The perimeter is not inspected for damage at least monthly.',
  },
  '9.2.3': {
    yes: 'Perimeter gates are secured and locked outside operating hours.',
    gap: 'Perimeter gates are not secured and locked outside operating hours.',
  },
  '9.2.4': {
    yes: 'Compensating controls are in place where there is no perimeter fence.',
    gap: 'No compensating controls are in place where there is no perimeter fence.',
  },
  '9.3.1': {
    yes: 'External camera coverage is in place across all exterior sides, facility entrances, operations yards, and entry and exit points.',
    gap: 'External camera coverage is incomplete at the site.',
  },
  '9.3.2': {
    yes: 'Internal camera coverage takes in all goods handling areas.',
    gap: 'Internal camera coverage does not take in all goods handling areas.',
  },
  '9.3.3': {
    yes: 'Cameras are operational and recording at all times.',
    gap: 'Cameras are not operational and recording at all times.',
  },
  '9.3.4': {
    yes: 'Camera footage is retained for at least 30 days.',
    gap: 'Camera footage is not retained for at least 30 days.',
  },
  '9.3.5': {
    yes: 'Access to camera footage is restricted to nominated personnel.',
    gap: 'Access to camera footage is not restricted to nominated personnel.',
  },
  '9.3.6': {
    yes: 'Camera coverage is reviewed after any change to site layout.',
    gap: 'Camera coverage is not reviewed after changes to site layout.',
  },
  '9.4.1': {
    yes: 'External lighting is provided across the perimeter and yard areas.',
    gap: 'External lighting does not cover the perimeter and yard areas.',
  },
  '9.4.2': {
    yes: 'External lighting is inspected and faulty units are replaced promptly.',
    gap: 'External lighting is not inspected, or faulty units are not replaced promptly.',
  },
  '9.5.1': {
    yes: 'Security signage is displayed at all site entrances.',
    gap: 'Security signage is not displayed at all site entrances.',
  },
  '9.5.2': {
    yes: 'Signage states that the site is under camera surveillance.',
    gap: 'Signage does not state that the site is under camera surveillance.',
  },
  '9.6.1': {
    yes: 'All external doors are of solid construction and fitted with secure locks.',
    gap: 'Not all external doors are of solid construction and fitted with secure locks.',
  },
  '9.6.2': {
    yes: 'Accessible windows are fitted with bars, screens or laminate.',
    gap: 'Accessible windows are not fitted with bars, screens or laminate.',
  },
  '9.6.3': {
    yes: 'Roof, wall and floor voids are secured against unauthorised access.',
    gap: 'Roof, wall and floor voids are not secured against unauthorised access.',
  },
  '9.7.1': {
    yes: 'A key register is maintained for all site keys.',
    gap: 'No key register is maintained for site keys.',
  },
  '9.7.2': {
    yes: 'Keys are issued against signature and returned on departure.',
    gap: 'Keys are not issued against signature, or are not returned on departure.',
  },
  '9.7.3': {
    yes: 'Locks and combinations are changed following a loss or a departure.',
    gap: 'Locks and combinations are not changed following a loss or a departure.',
  },
  '9.8.1': {
    yes: 'A segregated high value storage area is provided.',
    gap: 'No segregated high value storage area is provided.',
  },
  '9.8.2': {
    yes: 'The high value storage area is alarmed and separately access controlled.',
    gap: 'The high value storage area is not alarmed and separately access controlled.',
  },
  '9.8.3': {
    yes: 'High value movements are recorded on entry to and exit from the cage.',
    gap: 'High value movements are not recorded on entry to and exit from the cage.',
  },
  '9.9.1': {
    yes: 'A 24-hour guard force is in place at the site.',
    gap: '24-hour guarding is not in place at the site.',
  },
  '9.9.2': {
    yes: 'Guard patrols are recorded and the records reviewed by site management.',
    gap: 'Guard patrols are not recorded, or the records are not reviewed by site management.',
  },
  '9.9.3': {
    yes: 'Guards hold current licences for the jurisdiction.',
    gap: 'Not all guards hold current licences for the jurisdiction.',
  },
  '9.10.1': {
    yes: 'Vehicles entering and leaving the site are recorded.',
    gap: 'Vehicles entering and leaving the site are not recorded.',
  },
  '9.10.2': {
    yes: 'The yard is segregated from public access.',
    gap: 'The yard is not segregated from public access.',
  },
  '9.11.1': {
    yes: 'Tamper-evident seals are used on all outbound loads.',
    gap: 'Tamper-evident seals are not in use at the site.',
  },
  '9.11.2': {
    yes: 'Seal numbers are recorded against the consignment.',
    gap: 'Seal numbers are not recorded against the consignment.',
  },
  '9.11.3': {
    yes: 'A seal register is maintained and reconciled.',
    gap: 'No seal register is maintained and reconciled.',
  },
  '9.11.4': {
    yes: 'Unused seals are held in secure storage.',
    gap: 'Unused seals are not held in secure storage.',
  },
  '9.11.5': {
    yes: 'Seals are checked against the record on arrival.',
    gap: 'Seals are not checked against the record on arrival.',
  },
  '9.11.6': {
    yes: 'Seal discrepancies are reported as a security incident.',
    gap: 'Seal discrepancies are not reported as a security incident.',
  },
  '10.1': {
    yes: 'A documented security inspection is completed at least quarterly.',
    gap: 'A documented security inspection is not completed at least quarterly.',
  },
  '10.2': {
    yes: 'Inspection findings are recorded with a responsible person and a date.',
    gap: 'Inspection findings are not recorded with a responsible person and a date.',
  },
  '10.3': {
    yes: 'The site is subject to an annual internal security audit.',
    gap: 'The site is not subject to an annual internal security audit.',
  },
  '10.4': {
    yes: 'The findings of the last audit have been closed out.',
    gap: 'The findings of the last audit have not been closed out.',
  },
  '10.5': {
    yes: 'Customer security audit findings are tracked to closure.',
    gap: 'Customer security audit findings are not tracked to closure.',
  },
  '10.6': {
    yes: 'The Security Management Plan is reviewed following a material change.',
    gap: 'The Security Management Plan is not reviewed following a material change.',
  },
  '10.7': {
    yes: 'The site’s security performance is reported to the business unit.',
    gap: 'The site’s security performance is not reported to the business unit.',
  },
}

/** Composed identically for every No clause, so the shape is consistent (R10). */
function composeNo(ref: string, gap: string): string {
  return `${gap} The site's current arrangements are described below. The date by which this control will be in place is recorded against outstanding item ${ref}.`
}

/** Questions where the framework owner has settled the wording in the workbook. */
const REVIEWED_REFS = new Set([
  '3.1',
  '3.2',
  '3.3',
  '8.1',
  '8.2',
  '8.3',
  '9.1.7',
  '9.3.1',
  '9.3.4',
  '9.9.1',
  '9.11.1',
])

/** Not Applicable treatment, set per question (R14, item 16). */
const OMIT_CLAUSE_REFS = new Set([
  '4.4',
  '9.2.4',
  '9.8.1',
  '9.8.2',
  '9.8.3',
  '9.11.2',
  '9.11.3',
  '9.11.4',
  '9.11.5',
  '9.11.6',
])

export function buildWarehouseRules(): Rule[] {
  return WAREHOUSE_QUESTIONS.map((question) => {
    const wording = WORDING[question.ref]
    const mapping = MAPPING[subsectionOf(question.ref)] ?? {
      sectionId: null,
      reconciliation: 'no-section' as const,
    }
    const naTreatment: NaTreatment = OMIT_CLAUSE_REFS.has(question.ref)
      ? 'omit-clause'
      : 'state-not-applicable'
    const status: RuleStatus = REVIEWED_REFS.has(question.ref) ? 'reviewed' : 'draft'

    const yesText = wording
      ? question.yesDetailLabel
        ? `${wording.yes.replace(/\.$/, '')} {{detail}}.`
        : wording.yes
      : `[YES WORDING FOR ${question.ref} HAS NOT BEEN DRAFTED]`

    const notes =
      mapping.reconciliation === 'no-section'
        ? mapping.sectionId
          ? 'The current template has no section for this control. A new section is proposed under item 13; content lands only if the proposal is adopted.'
          : 'The current template has no section for this control and none has been proposed. Raise with the framework owner.'
        : mapping.reconciliation === 'needs-confirmation'
          ? 'A section exists but the choice is not confirmed with the framework owner.'
          : undefined

    return {
      id: `rule-warehouse-${question.ref}`,
      questionnaire: question.questionnaire,
      questionRef: question.ref,
      targetSectionId: mapping.sectionId,
      yesText,
      noText: wording
        ? composeNo(question.ref, wording.gap)
        : `[NO WORDING FOR ${question.ref} HAS NOT BEEN DRAFTED]`,
      naTreatment,
      naText:
        naTreatment === 'state-not-applicable'
          ? 'This control does not apply at this site.'
          : undefined,
      informational: Boolean(question.informational),
      status,
      reconciliation: mapping.reconciliation,
      notes,
    }
  })
}

/**
 * PRD item 13 states the reconciliation found "37 have a section that already
 * fits, 14 need the choice confirmed, and 40 concern controls the template does
 * not currently cover". Those figures sum to 91 against a 78-question
 * questionnaire, so either one of them counts controls rather than questions or
 * the categories overlap. The Rules workbook screen shows the figures this rule
 * set actually produces alongside the PRD's, and flags the difference rather
 * than quietly adopting either.
 */
export const PRD_RECONCILIATION_FIGURES = {
  fits: 37,
  needsConfirmation: 14,
  noSection: 40,
  statedTotal: 91,
  questionnaireSize: 78,
}
