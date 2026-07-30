import type { Answer, Response, Site, SiteType, Stage, User } from '@/types/domain'
import { WAREHOUSE_QUESTIONS } from './questions.warehouse'

/**
 * SAMPLE ESTATE — SYNTHETIC DATA.
 *
 * Forty sites: thirty-six Warehouse and four Office. The Office sites are here
 * on purpose, so the Warehouse-only generation gate (R03) is visible rather than
 * theoretical. Every person named is invented. The one real detail is the Port
 * Adelaide address, which the PRD itself publishes in Appendix D — reusing it
 * lets the worked example be reproduced exactly.
 *
 * No production Toll data is present, and none should be loaded until the
 * retention and destruction arrangements of item 10 are agreed (R60).
 */

type Row = [
  propertyCode: string,
  name: string,
  street: string,
  city: string,
  state: string,
  businessUnit: string,
  division: string,
  manager: string,
  lineManager: string,
  siteType: SiteType,
  stage: Stage,
]

const ROWS: Row[] = [
  // ---- published, inside the review cycle ------------------------------
  ['SA109', 'Port Adelaide Distribution Centre', '52 Ocean Steamers Road', 'Port Adelaide', 'SA', 'Resources and Industrials', 'Resources and Industrials', 'Dana Kirkbride', 'Marcus Vella', 'Warehouse', 'published'],
  ['VI204', 'Altona North Warehouse', '18 Kyle Road', 'Altona North', 'VIC', 'Global Logistics', 'Global Logistics', 'Peter Nasrallah', 'Ellen Boyce', 'Warehouse', 'published'],
  ['NS311', 'Eastern Creek Freight Hub', '31 Rooty Hill Road South', 'Eastern Creek', 'NSW', 'Global Logistics', 'Global Logistics', 'Aroha Whitiora', 'Ellen Boyce', 'Warehouse', 'published'],
  ['QL118', 'Wacol Contract Logistics', '260 Progress Road', 'Wacol', 'QLD', 'Global Logistics', 'Global Logistics', 'Samir Haddad', 'Ellen Boyce', 'Warehouse', 'published'],
  ['WA402', 'Kewdale Intermodal Store', '5 Kalka Place', 'Kewdale', 'WA', 'Resources and Industrials', 'Resources and Industrials', 'Bridget Aumua', 'Marcus Vella', 'Warehouse', 'published'],
  ['VI219', 'Truganina High Value Facility', '90 Foundation Road', 'Truganina', 'VIC', 'Global Forwarding', 'Global Forwarding', 'Yiannis Petrakis', 'Rachel Dunn', 'Warehouse', 'published'],
  ['NS327', 'Chullora Regional Depot', '12 Waterloo Road', 'Chullora', 'NSW', 'Specialised and Domestic', 'Specialised and Domestic', 'Ngaire Tallis', 'Owen Frankel', 'Warehouse', 'published'],
  ['SA131', 'Gillman Bonded Store', '7 Eastern Parade', 'Gillman', 'SA', 'Global Forwarding', 'Global Forwarding', 'Callum Reidy', 'Rachel Dunn', 'Warehouse', 'published'],

  // ---- published, review approaching -----------------------------------
  ['QL126', 'Hemmant Yard and Store', '44 Queensport Road North', 'Hemmant', 'QLD', 'Resources and Industrials', 'Resources and Industrials', 'Priya Raghunathan', 'Marcus Vella', 'Warehouse', 'review-due'],
  ['VI232', 'Dandenong South Warehouse', '15 Hammond Road', 'Dandenong South', 'VIC', 'Global Logistics', 'Global Logistics', 'Tomas Kaminski', 'Ellen Boyce', 'Warehouse', 'review-due'],
  ['NS340', 'Prestons Cross Dock', '3 Yarrunga Street', 'Prestons', 'NSW', 'Specialised and Domestic', 'Specialised and Domestic', 'Helen Ashworth', 'Owen Frankel', 'Warehouse', 'review-due'],
  ['WA415', 'Bibra Lake Store', '22 Sobek Pass', 'Bibra Lake', 'WA', 'Global Logistics', 'Global Logistics', 'Junior Faletolu', 'Ellen Boyce', 'Warehouse', 'review-due'],

  // ---- overdue ---------------------------------------------------------
  ['TA501', 'Derwent Park Depot', '9 Lampton Avenue', 'Derwent Park', 'TAS', 'Specialised and Domestic', 'Specialised and Domestic', 'Alistair Prynne', 'Owen Frankel', 'Warehouse', 'overdue'],
  ['NT601', 'Berrimah Freight Terminal', '660 Stuart Highway', 'Berrimah', 'NT', 'Resources and Industrials', 'Resources and Industrials', 'Wendy Nakamura', 'Marcus Vella', 'Warehouse', 'overdue'],
  ['NS358', 'Villawood Secure Store', '81 Christina Road', 'Villawood', 'NSW', 'Global Forwarding', 'Global Forwarding', 'Faisal Rahim', 'Rachel Dunn', 'Warehouse', 'overdue'],

  // ---- approved, not yet published -------------------------------------
  ['VI244', 'Laverton North Warehouse', '120 Boundary Road', 'Laverton North', 'VIC', 'Global Logistics', 'Global Logistics', 'Sione Latu', 'Ellen Boyce', 'Warehouse', 'approved'],
  ['QL139', 'Richlands Contract Site', '17 Rowland Street', 'Richlands', 'QLD', 'Global Logistics', 'Global Logistics', 'Marnie Colquhoun', 'Ellen Boyce', 'Warehouse', 'approved'],

  // ---- draft plan being completed --------------------------------------
  ['NS366', 'Erskine Park Distribution Centre', '25 Quarry Road', 'Erskine Park', 'NSW', 'Global Logistics', 'Global Logistics', 'Devon Achterberg', 'Ellen Boyce', 'Warehouse', 'draft-being-completed'],
  ['VI251', 'Somerton Warehouse', '35 Bagot Road', 'Somerton', 'VIC', 'Specialised and Domestic', 'Specialised and Domestic', 'Roisin Gallagher', 'Owen Frankel', 'Warehouse', 'draft-being-completed'],
  ['WA428', 'Forrestfield Store', '61 Milner Road', 'Forrestfield', 'WA', 'Resources and Industrials', 'Resources and Industrials', 'Tane Kereopa', 'Marcus Vella', 'Warehouse', 'draft-being-completed'],
  ['SA146', 'Regency Park Depot', '14 Frost Road', 'Regency Park', 'SA', 'Global Logistics', 'Global Logistics', 'Lorna Beckwith', 'Ellen Boyce', 'Warehouse', 'draft-being-completed'],
  ['QL152', 'Larapinta Freight Store', '8 Christensen Road', 'Larapinta', 'QLD', 'Global Forwarding', 'Global Forwarding', 'Nikhil Sarangi', 'Rachel Dunn', 'Warehouse', 'draft-being-completed'],
  ['NS374', 'Minto Cross Dock', '2 Airds Road', 'Minto', 'NSW', 'Specialised and Domestic', 'Specialised and Domestic', 'Gwen Pomare', 'Owen Frankel', 'Warehouse', 'draft-being-completed'],

  // ---- assessment accepted, plan not yet produced ----------------------
  ['VI263', 'Braeside Warehouse', '5 Cheltenham Road', 'Braeside', 'VIC', 'Global Logistics', 'Global Logistics', 'Hamish Threadgold', 'Ellen Boyce', 'Warehouse', 'assessment-accepted'],
  ['QL164', 'Bohle Regional Store', '19 Enterprise Street', 'Bohle', 'QLD', 'Resources and Industrials', 'Resources and Industrials', 'Amara Okonjo', 'Marcus Vella', 'Warehouse', 'assessment-accepted'],

  // ---- submitted and under review --------------------------------------
  ['NS382', 'Wetherill Park Store', '40 Cowpasture Road', 'Wetherill Park', 'NSW', 'Global Logistics', 'Global Logistics', 'Colin Mbeki', 'Ellen Boyce', 'Warehouse', 'submitted-under-review'],
  ['VI278', 'Epping Distribution Centre', '77 Sabin Way', 'Epping', 'VIC', 'Global Forwarding', 'Global Forwarding', 'Marguerite Fontaine', 'Rachel Dunn', 'Warehouse', 'submitted-under-review'],
  ['WA441', 'Welshpool Depot', '30 Sheffield Road', 'Welshpool', 'WA', 'Specialised and Domestic', 'Specialised and Domestic', 'Ivan Drozdov', 'Owen Frankel', 'Warehouse', 'submitted-under-review'],
  ['SA158', 'Wingfield Yard', '3 Ryans Road', 'Wingfield', 'SA', 'Resources and Industrials', 'Resources and Industrials', 'Trudy Alofa', 'Marcus Vella', 'Warehouse', 'submitted-under-review'],

  // ---- assessment in progress ------------------------------------------
  ['QL177', 'Yatala Warehouse', '11 Christensen Court', 'Yatala', 'QLD', 'Global Logistics', 'Global Logistics', 'Ben Karunaratne', 'Ellen Boyce', 'Warehouse', 'assessment-in-progress'],
  ['NS395', 'Smithfield Secure Store', '6 Bessemer Street', 'Smithfield', 'NSW', 'Global Forwarding', 'Global Forwarding', 'Odette Lemaire', 'Rachel Dunn', 'Warehouse', 'assessment-in-progress'],
  ['VI289', 'Keysborough Store', '52 Chapel Road', 'Keysborough', 'VIC', 'Specialised and Domestic', 'Specialised and Domestic', 'Rangi Hohepa', 'Owen Frankel', 'Warehouse', 'assessment-in-progress'],

  // ---- not issued ------------------------------------------------------
  ['WA454', 'Naval Base Store', '18 Reynolds Road', 'Naval Base', 'WA', 'Resources and Industrials', 'Resources and Industrials', 'Sarah Ipswitch', 'Marcus Vella', 'Warehouse', 'not-issued'],
  ['NT614', 'East Arm Logistics Facility', '40 Berrimah Road', 'East Arm', 'NT', 'Resources and Industrials', 'Resources and Industrials', 'Kwame Boateng', 'Marcus Vella', 'Warehouse', 'not-issued'],
  ['TA512', 'Western Junction Depot', '2 Evandale Road', 'Western Junction', 'TAS', 'Specialised and Domestic', 'Specialised and Domestic', 'Imogen Fairweather', 'Owen Frankel', 'Warehouse', 'not-issued'],
  ['AC701', 'Hume Warehouse', '9 Sheppard Street', 'Hume', 'ACT', 'Global Logistics', 'Global Logistics', 'Bruno Salvatore', 'Ellen Boyce', 'Warehouse', 'not-issued'],

  // ---- Office sites, excluded from Phase 1 generation (R03) ------------
  ['NS801', 'Mascot Commercial Office', '1 Kent Road', 'Mascot', 'NSW', 'Global Forwarding', 'Global Forwarding', 'Leila Farsi', 'Rachel Dunn', 'Office', 'assessment-accepted'],
  ['VI802', 'Docklands Corporate Office', '380 Docklands Drive', 'Docklands', 'VIC', 'Global Logistics', 'Global Logistics', 'Grant Whitmore', 'Ellen Boyce', 'Office', 'assessment-accepted'],
  ['QL803', 'Eagle Farm Office', '210 Lamington Avenue', 'Eagle Farm', 'QLD', 'Specialised and Domestic', 'Specialised and Domestic', 'Adaeze Nwosu', 'Owen Frankel', 'Office', 'assessment-in-progress'],
  ['SA804', 'Adelaide Airport Office', '2 James Schofield Drive', 'Adelaide Airport', 'SA', 'Global Forwarding', 'Global Forwarding', 'Fergus Mainwaring', 'Rachel Dunn', 'Office', 'assessment-in-progress'],
]

function slug(propertyCode: string): string {
  return `site-${propertyCode.toLowerCase()}`
}

/**
 * One site has a deliberately empty state field, so R50's behaviour is visible:
 * the plan is still produced, with a visible placeholder, the omission flagged,
 * and approval blocked while it remains. This mirrors the empty state field found
 * in a real export (item 4).
 */
const SITE_WITH_MISSING_STATE = 'SA146'

export const SEED_SITES: Site[] = ROWS.map((row) => {
  const [
    propertyCode,
    name,
    street,
    city,
    state,
    businessUnit,
    division,
    manager,
    lineManager,
    siteType,
    stage,
  ] = row

  return {
    id: slug(propertyCode),
    propertyCode,
    name,
    streetAddress: street,
    city,
    state: propertyCode === SITE_WITH_MISSING_STATE ? '' : state,
    country: 'Australia',
    businessUnit,
    division,
    siteManagerName: manager,
    siteManagerEmail: `${manager.toLowerCase().replace(/[^a-z]+/g, '.')}@example-toll.invalid`,
    lineManagerName: lineManager,
    siteType,
    stage,
    corrections: [],
  }
})

export const PORT_ADELAIDE_ID = slug('SA109')
export const ERSKINE_PARK_ID = slug('NS366')
export const BRAESIDE_ID = slug('VI263')

export const DIVISIONS = [...new Set(SEED_SITES.map((site) => site.division))].sort()

// ---------------------------------------------------------------- users

export const SEED_USERS: User[] = [
  {
    id: 'user-sm-1',
    name: 'Dana Kirkbride',
    jobTitle: 'Site Manager — Port Adelaide Distribution Centre',
    email: 'dana.kirkbride@example-toll.invalid',
    role: 'site-manager',
    siteId: PORT_ADELAIDE_ID,
  },
  {
    id: 'user-sm-2',
    name: 'Devon Achterberg',
    jobTitle: 'Site Manager — Erskine Park Distribution Centre',
    email: 'devon.achterberg@example-toll.invalid',
    role: 'site-manager',
    siteId: ERSKINE_PARK_ID,
  },
  {
    id: 'user-rev-1',
    name: 'Nadia Kouris',
    jobTitle: 'Security Advisor, Toll Group Security',
    email: 'nadia.kouris@example-toll.invalid',
    role: 'security-reviewer',
  },
  {
    id: 'user-app-1',
    name: 'Geoffrey Ballantyne',
    jobTitle: 'Head of Group Security',
    email: 'geoffrey.ballantyne@example-toll.invalid',
    role: 'approver',
  },
  {
    id: 'user-fo-1',
    name: 'Ruth Ellingham',
    jobTitle: 'Security Framework Owner, Toll Group Security',
    email: 'ruth.ellingham@example-toll.invalid',
    role: 'framework-owner',
  },
]

// ---------------------------------------------------------------- answers

/** Structured detail captured against a Yes (item 14). */
const YES_DETAILS: Record<string, string> = {
  '2.1': 'Dana Kirkbride, Site Manager',
  '3.4': 'Gallagher Command Centre',
  '9.9.1': 'Wilson Security, 24 hours, seven days',
}

/** The exact Appendix D profile: 57 Yes, 8 No, 13 Not Applicable. */
const PORT_ADELAIDE_NO = ['3.1', '3.2', '8.1', '8.2', '8.3', '9.1.7', '9.3.4', '9.11.1']

const PORT_ADELAIDE_NA = [
  '4.4',
  '7.3',
  '9.2.4',
  '9.6.2',
  '9.6.3',
  '9.8.1',
  '9.8.2',
  '9.8.3',
  '9.11.2',
  '9.11.3',
  '9.11.4',
  '9.11.5',
  '9.11.6',
]

const PORT_ADELAIDE_COMMENTS: Record<string, string> = {
  '3.1': 'We will be implementing',
  // PRD §10.1: a comment that reads closer to unknown than to yes. The answer
  // governs, and the case is flagged for the security team to review.
  '4.1': 'Screening is done by the agency and we have no visibility of it',
}

/** Dates left blank on purpose, so the completeness gate has something to hold. */
const PORT_ADELAIDE_DATES: Record<string, string> = {
  '3.2': '2027-03-31',
  '9.1.7': '2027-02-28',
  '9.3.4': '2026-11-30',
}

const PORT_ADELAIDE_OWNERS: Record<string, string> = {
  '9.1.7': 'Dana Kirkbride',
  '9.3.4': 'Dana Kirkbride',
}

export function portAdelaideAnswers(): Answer[] {
  const noSet = new Set(PORT_ADELAIDE_NO)
  const naSet = new Set(PORT_ADELAIDE_NA)

  return WAREHOUSE_QUESTIONS.map((question) => {
    const response: Response = noSet.has(question.ref)
      ? 'No'
      : naSet.has(question.ref)
        ? 'NA'
        : 'Yes'

    return {
      questionRef: question.ref,
      response,
      comment: PORT_ADELAIDE_COMMENTS[question.ref],
      remediationDate: response === 'No' ? PORT_ADELAIDE_DATES[question.ref] : undefined,
      remediationOwner: response === 'No' ? PORT_ADELAIDE_OWNERS[question.ref] : undefined,
      yesDetail:
        response === 'Yes' && question.yesDetailLabel
          ? (YES_DETAILS[question.ref] ?? 'Recorded at the site')
          : undefined,
      attachmentName:
        question.ref === '9.3.1'
          ? 'camera-coverage-plan.pdf'
          : question.ref === '9.1.4'
            ? 'alarm-service-certificate.pdf'
            : undefined,
    }
  })
}

/** Deterministic pseudo-random source, so the seeded estate never shifts. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(value: string): number {
  let out = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    out ^= value.charCodeAt(i)
    out = Math.imul(out, 16777619)
  }
  return out >>> 0
}

export interface GeneratedAnswerOptions {
  /** Leave some No answers without a date, so the gate has work to do. */
  withholdDates?: boolean
  /** Leave one question unanswered, exercising R47. */
  leaveUnanswered?: string
}

export function generateAnswers(siteId: string, options: GeneratedAnswerOptions = {}): Answer[] {
  const random = mulberry32(hash(siteId))

  return WAREHOUSE_QUESTIONS.map((question, index) => {
    if (options.leaveUnanswered === question.ref) {
      return { questionRef: question.ref, response: null }
    }

    const roll = random()
    // Informational questions skew to No, since most sites are not certified.
    const response: Response = question.informational
      ? roll < 0.25
        ? 'Yes'
        : 'No'
      : roll < 0.7
        ? 'Yes'
        : roll < 0.86
          ? 'No'
          : 'NA'

    const withhold = Boolean(options.withholdDates) && index % 5 === 0
    const monthsOut = 3 + Math.floor(random() * 15)
    const due = new Date(2026, 6 + monthsOut, 15)
    const dueIso = `${due.getFullYear()}-${`${due.getMonth() + 1}`.padStart(2, '0')}-${`${due.getDate()}`.padStart(2, '0')}`

    return {
      questionRef: question.ref,
      response,
      remediationDate:
        response === 'No' && !question.informational && !withhold ? dueIso : undefined,
      remediationOwner: response === 'No' && !withhold ? 'Site manager' : undefined,
      yesDetail:
        response === 'Yes' && question.yesDetailLabel
          ? (YES_DETAILS[question.ref] ?? 'Recorded at the site')
          : undefined,
    }
  })
}
