import type { Role } from '@/types/domain'
import {
  ROLE_DENIED,
  ROLE_GROUP,
  ROLE_LABEL,
  ROLE_SCOPE,
  capabilitiesFor,
  type Capability,
} from '@/lib/permissions'
import { useAppStore } from '@/store/useAppStore'
import { PageHeader } from '@/components/shell'
import { Badge, Card, CardHeader, Cite, Notice, Table, Td, Th, Tr } from '@/components/ui'

/**
 * Roles and access (PRD §6.1).
 *
 * Two separations are deliberate and shown explicitly, because they are what make
 * the record defensible: the framework owner decides what the plan should say but
 * cannot approve a site's plan, and the approver approves plans but cannot change
 * rules. One person may hold both roles in practice; keeping the permissions
 * distinct means the record shows in which capacity they acted.
 */

const ROLES: Role[] = ['site-manager', 'security-reviewer', 'approver', 'framework-owner']

const CAPABILITY_LABEL: Record<Capability, string> = {
  'view-own-site': 'See their own site',
  'view-all-sites': 'See all sites',
  'complete-assessment': 'Complete the questionnaire',
  'accept-assessment': 'Accept or return an assessment',
  'upload-export': 'Upload an answer export',
  'generate-plan': 'Produce a draft plan',
  'edit-draft': 'Edit the draft plan',
  'submit-draft': 'Submit the draft for approval',
  'approve-plan': 'Approve a plan',
  'publish-plan': 'Publish a plan',
  'edit-rules': 'Change the rules',
  'approve-rules': 'Approve a rule',
  'manage-templates': 'Manage templates',
  'manage-risk-method': 'Manage the risk method',
  'view-reporting': 'View reporting',
  'view-audit': 'View the activity record',
  'correct-site-details': 'Correct site details',
  'start-review': 'Start a review out of cycle',
  'change-settings': 'Change settings',
  export: 'Export',
}

const ORDER: Capability[] = [
  'view-own-site',
  'view-all-sites',
  'complete-assessment',
  'accept-assessment',
  'upload-export',
  'generate-plan',
  'edit-draft',
  'submit-draft',
  'approve-plan',
  'publish-plan',
  'edit-rules',
  'approve-rules',
  'manage-templates',
  'manage-risk-method',
  'start-review',
  'correct-site-details',
  'view-reporting',
  'view-audit',
  'change-settings',
  'export',
]

export default function Permissions() {
  const currentUser = useAppStore((state) => state.currentUser)

  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="Roles and access"
        description="Users sign in with their existing Toll account. This product holds no passwords of its own, and role administration stays with Toll IT rather than becoming a screen here to maintain and police."
        meta={
          <>
            <Cite>PRD §6.1</Cite>
            <Cite>R31</Cite>
            <Cite>R52</Cite>
            {currentUser ? (
              <Badge tone="brand">Acting as {ROLE_LABEL[currentUser.role]}</Badge>
            ) : null}
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <Notice
          tone="warn"
          title="Which identity service, and how groups map to roles, is not yet settled"
          cite="item 8"
        >
          Toll's existing identity service is assumed. The group names below are proposals to be
          agreed with Toll IT. Until they are, nothing here can be provisioned.
        </Notice>

        <div className="grid gap-4 lg:grid-cols-4">
          {ROLES.map((role) => (
            <Card key={role}>
              <CardHeader eyebrow="Role" title={ROLE_LABEL[role]} />
              <dl className="mt-3 flex flex-col gap-2 text-xs">
                <div>
                  <dt className="text-fg-subtle">Sites they can see</dt>
                  <dd className="text-fg">{ROLE_SCOPE[role]}</dd>
                </div>
                <div>
                  <dt className="text-fg-subtle">Not permitted</dt>
                  <dd className="text-fg">{ROLE_DENIED[role]}</dd>
                </div>
                <div>
                  <dt className="text-fg-subtle">Proposed group</dt>
                  <dd className="ref text-fg">{ROLE_GROUP[role]}</dd>
                </div>
              </dl>
            </Card>
          ))}
        </div>

        <Card flush>
          <div className="px-4 py-3">
            <CardHeader
              eyebrow="Permission matrix"
              title="What each role can do"
              description="Enforced at the repository layer as well as in the interface, because a leak through a list looks locally correct."
            />
          </div>
          <Table>
            <thead>
              <tr>
                <Th>Capability</Th>
                {ROLES.map((role) => (
                  <Th key={role} align="center" className="w-40">
                    {ROLE_LABEL[role]}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ORDER.map((capability) => (
                <Tr key={capability}>
                  <Td className="text-sm">{CAPABILITY_LABEL[capability]}</Td>
                  {ROLES.map((role) => {
                    const allowed = capabilitiesFor(role).includes(capability)
                    return (
                      <Td key={role} align="center">
                        {allowed ? (
                          <span className="text-ok" aria-label="Permitted">
                            ●
                          </span>
                        ) : (
                          <span className="text-fg-subtle" aria-label="Not permitted">
                            ·
                          </span>
                        )}
                      </Td>
                    )
                  })}
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              eyebrow="Separation of duties"
              title="Writing the rules is separate from approving plans"
            />
            <p className="mt-3 text-sm text-fg-muted">
              The framework owner decides what the plan should say for each answer. The approver
              approves individual site plans. One person may hold both roles in practice, but keeping
              the permissions distinct means the record shows in which capacity a person acted — and
              where the roles sit with different people, nobody approves work they completed
              themselves.
            </p>
          </Card>
          <Card>
            <CardHeader eyebrow="Per-site isolation" title="A site manager can never see another site's plan" />
            <p className="mt-3 text-sm text-fg-muted">
              This is a confidentiality boundary rather than a convenience. The system holds a
              consolidated account of which sites lack cameras, alarms and identity cards, for sites
              under critical infrastructure and defence-related obligations. Isolation is checked
              where a record is opened and again where a list is built. <Cite>IAM-04</Cite>
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}
