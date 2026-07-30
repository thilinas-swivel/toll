import { ShieldCheck, ArrowRight, Lock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/store/useAppStore'
import { ROLE_DENIED, ROLE_GROUP, ROLE_LABEL, ROLE_SCOPE } from '@/lib/permissions'
import { Badge, Button, Card, Cite } from '@/components/ui'

/**
 * Sign-in (PRD §6).
 *
 * In production there is no form here: the user is redirected to Toll's identity
 * service, and their group membership determines their role. This product holds
 * no passwords of its own, which is deliberate — it holds a consolidated account
 * of where the estate's security is weak, so keeping credentials out of it
 * reduces both risk and the surface a security review has to cover.
 *
 * The cards below stand in for that redirect so each role can be entered and its
 * boundaries seen. Which identity service is used, and how groups map to the four
 * roles, is item 8.
 */

export default function SignIn() {
  const { users, signIn } = useAppStore()
  const navigate = useNavigate()

  const enter = (userId: string) => {
    signIn(userId)
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-screen bg-ground">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:py-20">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-brand text-brand-fg">
              <ShieldCheck size={19} />
            </span>
            <div>
              <p className="text-md leading-tight font-semibold text-fg">
                Security Management Plan Automation
              </p>
              <p className="text-2xs tracking-wider text-fg-subtle uppercase">
                Phase 1 · Warehouse sites
              </p>
            </div>
          </div>

          <h1 className="mt-8 text-3xl text-fg">
            A site’s assessment becomes its Security Management Plan.
          </h1>

          <p className="mt-4 max-w-prose text-md text-fg-muted">
            A site manager completes the assessment questionnaire. This product reads those answers
            and writes the plan from them, completes the majority of the document, marks clearly the
            parts that need a human answer, and passes the draft to a person to finish and approve.
            Once approved, the plan is published and the site is prompted to review it twelve months
            later.
          </p>

          <dl className="mt-8 grid gap-6 sm:grid-cols-3">
            <div>
              <dt className="eyebrow">Questionnaire</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-fg">78</dd>
              <dd className="text-xs text-fg-muted">questions, Warehouse</dd>
            </div>
            <div>
              <dt className="eyebrow">Initial group</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-fg">30–40</dd>
              <dd className="text-xs text-fg-muted">sites already assessed</dd>
            </div>
            <div>
              <dt className="eyebrow">Draft available</dt>
              <dd className="mt-1 text-xl font-semibold text-fg">Minutes</dd>
              <dd className="text-xs text-fg-muted">from an accepted assessment</dd>
            </div>
          </dl>

          <div className="mt-8 flex items-start gap-2.5 rounded-md border border-risk-line bg-risk-soft px-3 py-2.5">
            <Lock size={15} className="mt-0.5 shrink-0 text-risk" />
            <p className="text-sm text-fg-muted">
              <strong className="text-fg">Confidential.</strong> Plans are handled under the Toll
              Group Acceptable Use of Information Systems Policy and Australian Privacy Principles
              obligations. Access to plan content, approval and publishing is restricted by role.{' '}
              <Cite>R52</Cite>
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div>
            <p className="eyebrow">Sign in with your Toll account</p>
            <p className="mt-1 text-sm text-fg-muted">
              This product holds no passwords. Your role follows from your identity-service group
              membership. <Cite>item 8</Cite>
            </p>
          </div>

          {users.map((user) => (
            <Card key={user.id} className="transition-colors hover:border-brand-line">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-fg">{user.name}</p>
                  <p className="text-xs text-fg-muted">{user.jobTitle}</p>
                </div>
                <Badge tone="brand">{ROLE_LABEL[user.role]}</Badge>
              </div>

              <dl className="mt-3 flex flex-col gap-1 text-xs">
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-fg-subtle">Sees</dt>
                  <dd className="text-fg-muted">{ROLE_SCOPE[user.role]}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-fg-subtle">Cannot</dt>
                  <dd className="text-fg-muted">{ROLE_DENIED[user.role]}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-fg-subtle">Group</dt>
                  <dd className="ref text-fg-muted">{ROLE_GROUP[user.role]}</dd>
                </div>
              </dl>

              <Button
                variant="primary"
                className="mt-3 w-full"
                icon={<ArrowRight size={14} />}
                onClick={() => enter(user.id)}
              >
                Continue as {user.name.split(' ')[0]}
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
