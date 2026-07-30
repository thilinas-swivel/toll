import type { Role, Site, User } from '@/types/domain'

/**
 * The four-role permission matrix of PRD §6.1 (IAM-03).
 *
 * Two separations are deliberate and enforced here:
 *  - the framework owner writes rules but cannot approve a site plan;
 *  - the approver approves plans but cannot change rules.
 *
 * Per-site isolation (IAM-04) is a confidentiality boundary: a site manager can
 * never reach another site's plan. canSeeSite() guards records and
 * visibleSites() guards lists — a leak through a list looks locally correct,
 * which is why both exist.
 */

export type Capability =
  | 'view-own-site'
  | 'view-all-sites'
  | 'complete-assessment'
  | 'accept-assessment'
  | 'upload-export'
  | 'generate-plan'
  | 'edit-draft'
  | 'submit-draft'
  | 'approve-plan'
  | 'publish-plan'
  | 'edit-rules'
  | 'approve-rules'
  | 'manage-templates'
  | 'manage-risk-method'
  | 'view-reporting'
  | 'view-audit'
  | 'correct-site-details'
  | 'start-review'
  | 'change-settings'
  | 'export'

const MATRIX: Record<Role, Capability[]> = {
  'site-manager': ['view-own-site', 'complete-assessment', 'edit-draft', 'submit-draft', 'export'],
  'security-reviewer': [
    'view-all-sites',
    'accept-assessment',
    'upload-export',
    'generate-plan',
    'edit-draft',
    'view-reporting',
    'view-audit',
    'correct-site-details',
    'start-review',
    'export',
  ],
  approver: [
    'view-all-sites',
    'accept-assessment',
    'upload-export',
    'generate-plan',
    'edit-draft',
    'approve-plan',
    'publish-plan',
    'view-reporting',
    'view-audit',
    'correct-site-details',
    'start-review',
    'change-settings',
    'export',
  ],
  'framework-owner': [
    'view-all-sites',
    'edit-rules',
    'approve-rules',
    'manage-templates',
    'manage-risk-method',
    'view-reporting',
    'view-audit',
    'change-settings',
  ],
}

export function can(user: User | null, capability: Capability): boolean {
  if (!user) return false
  return MATRIX[user.role].includes(capability)
}

/** IAM-04. A site manager sees exactly one site; every other role sees all. */
export function canSeeSite(user: User | null, siteId: string): boolean {
  if (!user) return false
  if (can(user, 'view-all-sites')) return true
  return user.siteId === siteId
}

export function visibleSites(user: User | null, sites: Site[]): Site[] {
  if (!user) return []
  if (can(user, 'view-all-sites')) return sites
  return sites.filter((site) => site.id === user.siteId)
}

export const ROLE_LABEL: Record<Role, string> = {
  'site-manager': 'Site manager',
  'security-reviewer': 'Security team reviewer',
  approver: 'Approver',
  'framework-owner': 'Framework owner',
}

export const ROLE_SCOPE: Record<Role, string> = {
  'site-manager': 'Their own site only',
  'security-reviewer': 'All sites',
  approver: 'All sites',
  'framework-owner': 'Rules and templates',
}

/** Group names still to be agreed with Toll IT (item 8). */
export const ROLE_GROUP: Record<Role, string> = {
  'site-manager': 'SG-SMP-SiteManagers',
  'security-reviewer': 'SG-SMP-SecurityReviewers',
  approver: 'SG-SMP-Approvers',
  'framework-owner': 'SG-SMP-FrameworkOwners',
}

export const ROLE_DENIED: Record<Role, string> = {
  'site-manager': 'See other sites, approve, publish, or change rules',
  'security-reviewer': 'Approve or change rules',
  approver: 'Change rules',
  'framework-owner': 'Approve individual site plans',
}

export function capabilitiesFor(role: Role): Capability[] {
  return MATRIX[role]
}
