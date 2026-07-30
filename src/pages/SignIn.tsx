import { ArrowRight, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Role, User } from '@/types/domain'
import { useAppStore } from '@/store/useAppStore'
import { ROLE_LABEL, ROLE_SCOPE } from '@/lib/permissions'
import { cn } from '@/lib/util'

/**
 * Sign-in (PRD §6).
 *
 * In production there is no form here: the user is redirected to Toll's identity
 * service, and their group membership determines their role. This product holds no
 * passwords of its own, which is deliberate — it holds a consolidated account of
 * where the estate's security is weak, so keeping credentials out of it reduces
 * both risk and the surface a security review has to cover. The role entries below
 * stand in for that redirect so each role can be entered and its boundaries seen.
 *
 * The page leads with the translation rather than with a claim. This product's
 * whole difficulty is that its two numbering systems do not agree: a control is
 * 9.3.1 in the Warehouse questionnaire and lands in plan section 2.4, and the same
 * control carries a different number in the Office questionnaire (§3.3). So the
 * figure shows one real assessment resolving through all three branches — Yes
 * asserts the control, No names the gap and carries a date, Not Applicable is left
 * out. It is the argument for the product and, at the same time, the evidence that
 * it never claims more than the site confirmed (operating rule 9).
 */

/** Three rows from the Port Adelaide assessment — one per answer branch. */
const TRANSLATION = [
  {
    question: '9.3.1',
    answer: 'Yes',
    section: '2.4',
    sectionTitle: 'Closed circuit television',
    clause:
      'External camera coverage is in place across all exterior sides, facility entrances, operations yards, and entry and exit points.',
    outcome: 'The control is asserted, because the site confirmed it.',
    rule: 'border-ok bg-ok-soft text-ok',
  },
  {
    question: '3.1',
    answer: 'No',
    section: '2.1',
    sectionTitle: 'Identity and access control',
    clause: 'Identity cards are not issued to all employees at the site.',
    outcome: 'The gap is named, and carries the date the site committed to.',
    rule: 'border-warn bg-warn-soft text-warn',
  },
  {
    question: '4.4',
    answer: 'Not applicable',
    section: '2.13',
    sectionTitle: 'Personnel screening',
    clause: 'The clause is left out of the plan entirely.',
    outcome: 'Nothing is invented to fill the space.',
    rule: 'border-line-strong bg-surface-2 text-fg-muted',
  },
] as const

/** Approver first: it is the role that can walk the whole process end to end. */
const ROLE_ORDER: Role[] = ['approver', 'security-reviewer', 'framework-owner', 'site-manager']

function byDemoOrder(a: User, b: User): number {
  return ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)
}

export default function SignIn() {
  const { users, signIn } = useAppStore()
  const navigate = useNavigate()

  const enter = (userId: string) => {
    signIn(userId)
    navigate('/', { replace: true })
  }

  const ordered = [...users].sort(byDemoOrder)

  return (
    <div className="min-h-screen bg-ground lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] xl:grid-cols-[minmax(0,1fr)_29rem]">
      {/* ---------------------------------------------------------- the case */}
      <main className="flex flex-col justify-center px-6 py-14 sm:px-10 lg:px-14 lg:py-20 xl:px-20">
        {/* The figure wants the room; the running paragraph keeps its own measure. */}
        <div className="mx-auto w-full max-w-3xl">
          <p className="eyebrow">Toll Group Security · Phase 1 · Warehouse sites</p>

          <h1 className="mt-5 text-3xl leading-[1.06] font-semibold tracking-[-0.025em] text-balance text-fg lg:text-[2.6rem] xl:text-[3rem]">
            Seventy-eight answers become one defensible plan.
          </h1>

          <p className="mt-5 max-w-prose text-md leading-relaxed text-fg-muted">
            A site manager completes the assessment once. The plan is written from those answers — the
            same wording every time, every gap named with a date against it, and nothing asserted that
            the site did not confirm.
          </p>

          {/* -------------------------------------------- the signature figure */}
          <figure className="mt-10">
            <figcaption className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="eyebrow">How one answer becomes one clause</span>
              <span className="text-xs text-fg-subtle">
                Port Adelaide Distribution Centre · <span className="ref">SA109</span>
              </span>
            </figcaption>

            {/*
              One container with divided rows rather than three cards: this is a
              single mechanism running three times, and the arrow in the gutter is
              the whole claim — an answer on the left, what the plan says on the
              right, nothing in between that a person had to write.

              The row stacks below the small breakpoint. At 390px a three-column
              split left the clause about 150px wide, wrapping every few words.
            */}
            <ol className="mt-4 divide-y divide-line overflow-hidden rounded-md border border-line bg-surface shadow-card">
              {TRANSLATION.map((row, index) => (
                <li
                  key={row.question}
                  className="settle grid gap-x-3 gap-y-2 px-4 py-3.5 sm:grid-cols-[6.5rem_1.25rem_minmax(0,1fr)] sm:items-start sm:gap-x-4 sm:px-5"
                  style={{ animationDelay: `${140 + index * 130}ms` }}
                >
                  {/* the answer, as the site recorded it */}
                  <span className="flex items-center gap-2 pt-px sm:flex-col sm:items-start sm:gap-1.5">
                    <span className="ref text-fg">
                      <span className="text-fg-subtle">Q</span>
                      {row.question}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-sm border px-1.5 py-0.5 text-2xs font-semibold',
                        row.rule,
                      )}
                    >
                      {row.answer}
                    </span>
                  </span>

                  {/* Points down while the row is stacked, across once it is not. */}
                  <ArrowRight
                    size={14}
                    aria-hidden
                    className="shrink-0 rotate-90 justify-self-center text-fg-subtle sm:mt-0.5 sm:rotate-0"
                  />

                  {/* what the plan then says */}
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="ref text-fg-muted">
                        <span className="text-fg-subtle">§</span>
                        {row.section}
                      </span>
                      <span className="text-xs font-medium text-fg-muted">{row.sectionTitle}</span>
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-fg">{row.clause}</span>
                    <span className="mt-1 block text-xs text-fg-subtle">{row.outcome}</span>
                  </span>
                </li>
              ))}
            </ol>
          </figure>

          {/* ------------------------------------------------ what it replaces */}
          <div className="mt-10 flex flex-col gap-x-10 gap-y-4 border-t border-line pt-6 sm:flex-row">
            <p className="text-sm leading-relaxed text-fg-muted sm:flex-1">
              <span className="font-semibold text-fg">Half a day of one person's work</span> becomes a
              draft in minutes, and any authorised user can produce one.
            </p>
            <p className="text-sm leading-relaxed text-fg-muted sm:flex-1">
              <span className="font-semibold text-fg">Identical answers give identical wording</span>,
              because the same rules are applied every time.
            </p>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-fg-subtle">
            Supports the Security of Critical Infrastructure Act · TAPA levels A to C · the Defence
            Industry Security Program · regulated air cargo obligations · ISO 31000 and ISO 28000 · HB
            167:2025
          </p>
        </div>
      </main>

      {/*
        The ink panel. Reversed out of the brand colour and bled to the viewport
        edge — the one place in the product that does this, so entering reads as
        crossing into confidential material rather than filling in a form on a page.
      */}
      <aside className="flex flex-col bg-brand px-6 py-12 text-brand-fg sm:px-10 lg:min-h-screen lg:px-9 lg:py-14">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-white/12 ring-1 ring-white/25">
            <ShieldCheck size={19} />
          </span>
          <span className="min-w-0">
            <span className="block text-sm leading-tight font-semibold">
              Security Management Plan
            </span>
            <span className="block text-2xs tracking-[0.09em] text-white/60 uppercase">
              Automation
            </span>
          </span>
        </div>

        <div className="mt-10 lg:mt-14">
          <h2 className="text-lg font-semibold">Enter as</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-white/70">
            Signing in uses your existing Toll account. This product holds no passwords of its own, and
            your role follows from your group membership.
          </p>
        </div>

        <ul className="mt-6 flex flex-col gap-1.5">
          {ordered.map((user, index) => (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => enter(user.id)}
                className={cn(
                  'group flex w-full items-center gap-3 rounded-md px-3 py-3 text-left transition-colors',
                  'ring-1 ring-white/12 hover:bg-white/10 hover:ring-white/30',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
                  index === 0 && 'bg-white/10 ring-white/30',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-semibold">{user.name}</span>
                    {index === 0 ? (
                      <span className="text-2xs font-semibold tracking-wide text-white/60 uppercase">
                        Sees everything
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-white/70">
                    {ROLE_LABEL[user.role]} · {ROLE_SCOPE[user.role].toLowerCase()}
                  </span>
                </span>
                <ArrowRight
                  size={15}
                  className="shrink-0 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:text-white"
                />
              </button>
            </li>
          ))}
        </ul>

        {/* What is behind the door, so the numbers are known before entering. */}
        <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
          {[
            { value: '40', label: 'sites' },
            { value: '9', label: 'reporting stages' },
            { value: '78', label: 'questions' },
          ].map((fact) => (
            <div key={fact.label}>
              <dt className="text-xl font-semibold tabular-nums">{fact.value}</dt>
              <dd className="mt-0.5 text-2xs leading-tight text-white/60">{fact.label}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-white/55">
          A demonstration estate. Every site, answer and name in it is invented.
        </p>

        <div className="mt-auto pt-10">
          <p className="border-t border-white/15 pt-5 text-xs leading-relaxed text-white/60">
            Plans are classified <strong className="font-semibold text-white/85">Confidential</strong>{' '}
            and handled under the Toll Group Acceptable Use of Information Systems Policy and
            Australian Privacy Principles obligations. Access to plan content, approval and publishing
            is restricted by role.
          </p>
        </div>
      </aside>
    </div>
  )
}
