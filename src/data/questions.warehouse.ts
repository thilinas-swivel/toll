import type { QuestionDef } from '@/types/domain'

/**
 * SAMPLE DATA — NOT THE TOLL QUESTIONNAIRE.
 *
 * The approved Warehouse Site Security Risk Assessment is a PRD dependency that
 * is not present in this repository. This file is a stand-in of the right shape
 * and the right size (78 questions across 10 sections, numbered 1.1 … 10.7) so
 * the rules, assembly and workflow can be built and tested now. Replace it with
 * the supplied question set before any real site data is loaded. The UI labels
 * it as sample throughout.
 *
 * Question refs cited in the PRD are reproduced faithfully where given:
 *   3.1    identity cards issued           (Appendix D)
 *   3.2    identity cards displayed        (Appendix D — follows from 3.1)
 *   8.1    TAPA certified                  (Appendix D — informational)
 *   8.3    designated security rep         (Appendix D — a Yes needs a name)
 *   9.1.7  alarm transmission on failure   (Appendix D)
 *   9.3.1  external camera coverage        (PRD §4 worked example)
 *   9.3.4  footage retained for 30 days    (Appendix D)
 *   9.11.1 tamper-evident seals in use     (Appendix D — five dependent follow-ups)
 */

interface Draft {
  ref: string
  text: string
  informational?: boolean
  yesDetailLabel?: string
  dependsOn?: string
}

const SECTIONS: { section: string; title: string; questions: Draft[] }[] = [
  {
    section: '1',
    title: 'Site and governance',
    questions: [
      { ref: '1.1', text: 'Does the site hold a current Security Management Plan?' },
      {
        ref: '1.2',
        text: 'Has a security risk assessment been completed for the site within the last twelve months?',
      },
      { ref: '1.3', text: 'Is the site included in business unit security governance reporting?' },
      {
        ref: '1.4',
        text: 'Are security arrangements for the site documented in the site induction material?',
      },
    ],
  },
  {
    section: '2',
    title: 'Security responsibilities',
    questions: [
      {
        ref: '2.1',
        text: 'Has a member of site management been given accountability for site security?',
        yesDetailLabel: 'Name and position of the accountable manager',
      },
      {
        ref: '2.2',
        text: 'Are security responsibilities included in position descriptions for site supervisors?',
      },
      {
        ref: '2.3',
        text: 'Does the site hold a current contact list for security escalation outside business hours?',
      },
    ],
  },
  {
    section: '3',
    title: 'Identity and access control',
    questions: [
      { ref: '3.1', text: 'Are identity cards issued to all employees at the site?' },
      {
        ref: '3.2',
        text: 'Are identity cards displayed at all times while on site?',
        dependsOn: '3.1',
      },
      {
        ref: '3.3',
        text: 'Do identity cards show a photograph and the holder’s name as a minimum?',
        dependsOn: '3.1',
      },
      {
        ref: '3.4',
        text: 'Is access to the site controlled by an electronic access control system?',
        yesDetailLabel: 'Access control system in use',
      },
      {
        ref: '3.5',
        text: 'Are access permissions reviewed at least every six months and removed on departure?',
      },
      {
        ref: '3.6',
        text: 'Is access to high value or restricted areas limited to nominated personnel?',
      },
    ],
  },
  {
    section: '4',
    title: 'Personnel screening',
    questions: [
      {
        ref: '4.1',
        text: 'Is pre-employment background screening completed for all site personnel?',
      },
      { ref: '4.2', text: 'Is background screening completed for agency and labour hire personnel?' },
      { ref: '4.3', text: 'Are screening records retained and available for audit?' },
      {
        ref: '4.4',
        text: 'Do personnel requiring a security clearance hold a current clearance at the required level?',
        yesDetailLabel: 'Clearance levels held',
      },
    ],
  },
  {
    section: '5',
    title: 'Visitors and contractors',
    questions: [
      { ref: '5.1', text: 'Are all visitors recorded on arrival and departure?' },
      { ref: '5.2', text: 'Are visitors escorted while in operational areas?' },
      {
        ref: '5.3',
        text: 'Are contractors inducted into site security arrangements before commencing work?',
      },
    ],
  },
  {
    section: '6',
    title: 'Incident reporting and response',
    questions: [
      {
        ref: '6.1',
        text: 'Are security incidents reported through the group incident reporting system?',
      },
      { ref: '6.2', text: 'Does the site hold a documented security response procedure?' },
      {
        ref: '6.3',
        text: 'Has the security response procedure been exercised in the last twelve months?',
      },
      { ref: '6.4', text: 'Are security incidents investigated and outcomes recorded?' },
    ],
  },
  {
    section: '7',
    title: 'Training and awareness',
    questions: [
      { ref: '7.1', text: 'Have site personnel completed security awareness training?' },
      { ref: '7.2', text: 'Is security awareness training refreshed at least every two years?' },
      {
        ref: '7.3',
        text: 'Have personnel in high value handling roles completed additional cargo security training?',
      },
    ],
  },
  {
    section: '8',
    title: 'Certification and regulatory status',
    questions: [
      {
        ref: '8.1',
        text: 'Is the site TAPA certified?',
        informational: true,
        yesDetailLabel: 'TAPA certification level (A, B or C)',
      },
      {
        ref: '8.2',
        text: 'Does the site hold any other regulatory security certification?',
        informational: true,
        yesDetailLabel: 'Certification held',
      },
      {
        ref: '8.3',
        text: 'Does the site have a designated security representative?',
        yesDetailLabel: 'Name and contact details of the security representative',
      },
    ],
  },
  {
    section: '9',
    title: 'Physical security controls',
    questions: [
      // 9.1 Intruder alarms (7)
      { ref: '9.1.1', text: 'Is an intruder alarm system installed at the site?' },
      { ref: '9.1.2', text: 'Does the alarm system cover all external doors and openings?' },
      { ref: '9.1.3', text: 'Is the alarm system monitored by a graded monitoring centre?' },
      { ref: '9.1.4', text: 'Is the alarm system tested at least every six months?' },
      { ref: '9.1.5', text: 'Are alarm activations logged and reviewed?' },
      { ref: '9.1.6', text: 'Are duress alarms provided at reception and cash handling points?' },
      { ref: '9.1.7', text: 'Are alarm signals transmitted if mains power or communications fail?' },
      // 9.2 Perimeter and fencing (4)
      {
        ref: '9.2.1',
        text: 'Is the site perimeter defined by a continuous fence or building line?',
      },
      { ref: '9.2.2', text: 'Is the perimeter inspected for damage at least monthly?' },
      { ref: '9.2.3', text: 'Are perimeter gates secured and locked outside operating hours?' },
      {
        ref: '9.2.4',
        text: 'Where there is no perimeter fence, are compensating controls in place?',
        yesDetailLabel: 'Description of the compensating controls',
      },
      // 9.3 Closed circuit television (6)
      {
        ref: '9.3.1',
        text: 'Does external camera coverage take in all exterior sides and facility entrances, operations yards, and entry and exit points?',
      },
      { ref: '9.3.2', text: 'Does internal camera coverage take in all goods handling areas?' },
      { ref: '9.3.3', text: 'Are cameras operational and recording at all times?' },
      { ref: '9.3.4', text: 'Is camera footage retained for at least 30 days?' },
      { ref: '9.3.5', text: 'Is access to camera footage restricted to nominated personnel?' },
      { ref: '9.3.6', text: 'Is camera coverage reviewed after any change to site layout?' },
      // 9.4 Lighting (2)
      { ref: '9.4.1', text: 'Is external lighting provided across the perimeter and yard areas?' },
      { ref: '9.4.2', text: 'Is external lighting inspected and are faulty units replaced promptly?' },
      // 9.5 Signage (2)
      { ref: '9.5.1', text: 'Is security signage displayed at all site entrances?' },
      { ref: '9.5.2', text: 'Does signage state that the site is under camera surveillance?' },
      // 9.6 Doors, windows and building fabric (3)
      {
        ref: '9.6.1',
        text: 'Are all external doors of solid construction and fitted with secure locks?',
      },
      { ref: '9.6.2', text: 'Are accessible windows fitted with bars, screens or laminate?' },
      { ref: '9.6.3', text: 'Are roof, wall and floor voids secured against unauthorised access?' },
      // 9.7 Keys, locks and combinations (3)
      { ref: '9.7.1', text: 'Is a key register maintained for all site keys?' },
      { ref: '9.7.2', text: 'Are keys issued against signature and returned on departure?' },
      { ref: '9.7.3', text: 'Are locks and combinations changed following a loss or a departure?' },
      // 9.8 High value and bonded storage (3)
      { ref: '9.8.1', text: 'Is a segregated high value storage area provided?' },
      {
        ref: '9.8.2',
        text: 'Is the high value storage area alarmed and separately access controlled?',
      },
      { ref: '9.8.3', text: 'Are high value movements recorded on entry to and exit from the cage?' },
      // 9.9 Security guard force (3)
      {
        ref: '9.9.1',
        text: 'Is 24-hour guarding in place at the site?',
        yesDetailLabel: 'Guarding provider and hours covered',
      },
      {
        ref: '9.9.2',
        text: 'Are guard patrols recorded and the records reviewed by site management?',
      },
      { ref: '9.9.3', text: 'Do guards hold current licences for the jurisdiction?' },
      // 9.10 Vehicle and yard controls (2)
      { ref: '9.10.1', text: 'Are vehicles entering and leaving the site recorded?' },
      { ref: '9.10.2', text: 'Is the yard segregated from public access?' },
      // 9.11 Freight seals and load integrity (6)
      { ref: '9.11.1', text: 'Are tamper-evident seals used on all outbound loads?' },
      {
        ref: '9.11.2',
        text: 'Are seal numbers recorded against the consignment?',
        dependsOn: '9.11.1',
      },
      { ref: '9.11.3', text: 'Is a seal register maintained and reconciled?', dependsOn: '9.11.1' },
      { ref: '9.11.4', text: 'Are unused seals held in secure storage?', dependsOn: '9.11.1' },
      {
        ref: '9.11.5',
        text: 'Are seals checked against the record on arrival?',
        dependsOn: '9.11.1',
      },
      {
        ref: '9.11.6',
        text: 'Are seal discrepancies reported as a security incident?',
        dependsOn: '9.11.1',
      },
    ],
  },
  {
    section: '10',
    title: 'Reviews, audits and inspections',
    questions: [
      { ref: '10.1', text: 'Is a documented security inspection completed at least quarterly?' },
      {
        ref: '10.2',
        text: 'Are inspection findings recorded with a responsible person and a date?',
      },
      { ref: '10.3', text: 'Is the site subject to an annual internal security audit?' },
      { ref: '10.4', text: 'Have the findings of the last audit been closed out?' },
      { ref: '10.5', text: 'Are customer security audit findings tracked to closure?' },
      { ref: '10.6', text: 'Is the Security Management Plan reviewed following a material change?' },
      { ref: '10.7', text: 'Is the site’s security performance reported to the business unit?' },
    ],
  },
]

export const WAREHOUSE_QUESTIONS: QuestionDef[] = SECTIONS.flatMap((group) =>
  group.questions.map((question) => ({
    ref: question.ref,
    questionnaire: 'Warehouse' as const,
    section: group.section,
    sectionTitle: group.title,
    text: question.text,
    informational: question.informational,
    yesDetailLabel: question.yesDetailLabel,
    dependsOn: question.dependsOn,
  })),
)

export const QUESTION_SECTIONS = SECTIONS.map((group) => ({
  section: group.section,
  title: group.title,
  count: group.questions.length,
}))

/** Guards the sample set against drifting away from the questionnaire's size. */
export const EXPECTED_WAREHOUSE_QUESTION_COUNT = 78

export function questionByRef(ref: string): QuestionDef | undefined {
  return WAREHOUSE_QUESTIONS.find((question) => question.ref === ref)
}

/** Subsection key used for grouping: "9.3.1" becomes "9.3", "10.7" becomes "10". */
export function subsectionOf(ref: string): string {
  const parts = ref.split('.')
  return parts.length > 2 ? `${parts[0]}.${parts[1]}` : `${parts[0]}`
}
