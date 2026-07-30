import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { Settings } from '@/types/domain'
import { useAppStore } from '@/store/useAppStore'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Cite,
  Field,
  Input,
  Modal,
  Notice,
  Select,
  Toggle,
} from '@/components/ui'
import NotFound from './NotFound'

/**
 * Settings.
 *
 * Every control on this screen corresponds to something the PRD leaves open in
 * Section 14. Putting them here rather than in code is the point: the length of
 * the review cycle is a setting so governance can move between twelve and
 * twenty-four months without a change to the software (R42), and the same logic
 * applies to the rest.
 *
 * Two of them are gates rather than preferences. The hosting region and the
 * retention arrangements must be agreed with Toll IT before any real site data is
 * loaded, and the screen states that rather than implying the choice is free.
 */

/**
 * A setting that changes what every plan the engine produces contains, held for
 * confirmation rather than applied on the first click. Adopting or dropping the
 * proposed template sections decides whether eight areas of assessed control —
 * alarms, fencing, lighting, signage, windows, high value storage, freight seals
 * and vehicles — are carried into the plan at every site in the estate.
 */
interface PendingChange {
  key: 'adoptProposedSections' | 'requireRemediationOwner'
  next: boolean
  title: string
  body: string
  message: string
}

export default function SettingsPage() {
  const { settings, currentUser, updateSettings, resetEstate, toast } = useAppStore()
  const [resetting, setResetting] = useState(false)
  const [pending, setPending] = useState<PendingChange | null>(null)

  if (!can(currentUser, 'change-settings')) {
    return (
      <NotFound
        title="You do not have access to settings"
        description="Settings are restricted to the approver and the framework owner."
      />
    )
  }

  const set = <K extends keyof Settings>(key: K, value: Settings[K], message: string) => {
    updateSettings({ [key]: value } as Partial<Settings>)
    toast('info', message)
  }

  const retentionAgreed =
    settings.dataRetentionMonths !== null && settings.hostingRegion !== 'Not yet agreed with Toll IT'

  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="Settings"
        description="The decisions that are configuration rather than code. Each corresponds to an open item in Section 14 of the PRD."
        meta={
          <>
            <Badge tone={settings.environment === 'live' ? 'risk' : 'warn'}>
              {settings.environment} environment
            </Badge>
            <Badge tone={retentionAgreed ? 'ok' : 'risk'}>
              {retentionAgreed ? 'Cleared for real data' : 'Not cleared for real data'}
            </Badge>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        {!retentionAgreed ? (
          <Notice
            tone="risk"
            title="This estate is not cleared to hold real site data"
            cite="R60 · items 9 and 10"
          >
            The hosting environment — whose tenancy, which subscription, which Australian region — and
            the arrangements for how long information is kept and how it is destroyed must be agreed
            with Toll IT before any production site data is loaded. This is a gate rather than a
            formality: the product holds a consolidated account of which sites lack cameras, alarms
            and identity cards, for sites under critical infrastructure and defence-related
            obligations.
          </Notice>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader
              eyebrow="Review cadence"
              title="How often a site confirms its assessment"
              actions={<Cite>R40 · R42</Cite>}
            />
            <div className="mt-4 flex flex-col gap-3">
              <Field
                label="Review cycle"
                hint="Governance can move between twelve and twenty-four months without a change to the software."
              >
                <Select
                  value={String(settings.reviewCycleMonths)}
                  onChange={(event) =>
                    set(
                      'reviewCycleMonths',
                      Number(event.target.value) as 12 | 24,
                      `The review cycle is now ${event.target.value} months.`,
                    )
                  }
                >
                  <option value="12">12 months</option>
                  <option value="24">24 months</option>
                </Select>
              </Field>

              <Field label="Reminder lead" hint="How far ahead of the due date a site is prompted.">
                <Input
                  type="number"
                  min={0}
                  max={180}
                  value={settings.reminderLeadDays}
                  onChange={(event) =>
                    set(
                      'reminderLeadDays',
                      Number(event.target.value),
                      `Reminders are now issued ${event.target.value} days ahead.`,
                    )
                  }
                />
              </Field>

              <Field
                label="Reminder channel"
                hint="Which service delivers reminders, and to whom they are addressed, is still to be settled (item 5)."
              >
                <Select
                  value={settings.reminderChannel}
                  onChange={(event) =>
                    set(
                      'reminderChannel',
                      event.target.value as Settings['reminderChannel'],
                      'The reminder channel was changed.',
                    )
                  }
                >
                  <option value="undecided">Undecided — nothing is sent</option>
                  <option value="toll-email">Toll email</option>
                  <option value="assessment-platform">The assessment platform's notifications</option>
                </Select>
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Information sources"
              title="Where site details and answers come from"
              actions={<Cite>items 1, 2 and 3</Cite>}
            />
            <div className="mt-4 flex flex-col gap-3">
              <Field
                label="Site details"
                hint="Both sample exports carried all ten fields the plan needs. If that block is reliably populated across the estate, no direct connection to the property system is required for this phase."
              >
                <Select
                  value={settings.siteDataSource}
                  onChange={(event) =>
                    set(
                      'siteDataSource',
                      event.target.value as Settings['siteDataSource'],
                      'The site data source was changed.',
                    )
                  }
                >
                  <option value="assessment-export">Read from the assessment export</option>
                  <option value="prolease-direct">Query the property system directly</option>
                  <option value="prolease-extract">Scheduled extract from the property system</option>
                  <option value="internal-register">Site register held in this product</option>
                </Select>
              </Field>

              <Field label="Intranet location" hint="Where the published PDF is filed, organised by division (R34, item 6).">
                <Input
                  value={settings.intranetRoot}
                  onChange={(event) => updateSettings({ intranetRoot: event.target.value })}
                />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Hosting and retention"
              title="Gates before real data"
              actions={<Cite>R60 · items 9, 10 and 11</Cite>}
            />
            <div className="mt-4 flex flex-col gap-3">
              <Field label="Environment">
                <Select
                  value={settings.environment}
                  onChange={(event) =>
                    set(
                      'environment',
                      event.target.value as Settings['environment'],
                      `The environment is now ${event.target.value}.`,
                    )
                  }
                >
                  <option value="development">Development — invented data only</option>
                  <option value="test">Test — anonymised data, or an approved subset</option>
                  <option value="live">Live — real site data</option>
                </Select>
              </Field>

              <Field label="Hosting region" hint="An Australian region within a Toll-approved environment.">
                <Input
                  value={settings.hostingRegion}
                  onChange={(event) => updateSettings({ hostingRegion: event.target.value })}
                />
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Data retention (months)" hint="Blank until agreed.">
                  <Input
                    type="number"
                    min={0}
                    value={settings.dataRetentionMonths ?? ''}
                    placeholder="Not agreed"
                    onChange={(event) =>
                      updateSettings({
                        dataRetentionMonths: event.target.value ? Number(event.target.value) : null,
                      })
                    }
                  />
                </Field>
                <Field label="Activity record retention (months)" hint="Align with other security records.">
                  <Input
                    type="number"
                    min={0}
                    value={settings.auditRetentionMonths ?? ''}
                    placeholder="Not agreed"
                    onChange={(event) =>
                      updateSettings({
                        auditRetentionMonths: event.target.value ? Number(event.target.value) : null,
                      })
                    }
                  />
                </Field>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Product rules"
              title="Behaviour still to be agreed"
              actions={<Cite>items 13, 20 · ING-13</Cite>}
            />
            <div className="mt-2 flex flex-col divide-y divide-line">
              <Toggle
                checked={settings.adoptProposedSections}
                onChange={(next) =>
                  setPending({
                    key: 'adoptProposedSections',
                    next,
                    title: next
                      ? 'Adopt the proposed template sections?'
                      : 'Drop the proposed template sections?',
                    body: next
                      ? 'Every plan produced from now on will carry sections for alarms, fencing, lighting, signage, windows, high value storage, freight seals and vehicles. Plans already produced are unaffected until they are produced again.'
                      : 'Assessed controls targeting those sections will no longer be reflected in any plan produced from now on. They are still listed against each site rather than dropped quietly.',
                    message: next
                      ? 'Proposed sections adopted.'
                      : 'Proposed sections not adopted. Some assessed controls will not be reflected in plans.',
                  })
                }
                label="Adopt the proposed template sections"
                description="Item 13. Adopting them carries alarms, fencing, lighting, signage, windows, high value storage, freight seals and vehicles into the plan. Not adopting them means those assessed controls are not reflected."
              />
              <Toggle
                checked={settings.requireRemediationOwner}
                onChange={(next) =>
                  setPending({
                    key: 'requireRemediationOwner',
                    next,
                    title: next
                      ? 'Require an owner against every outstanding item?'
                      : 'Stop requiring an owner?',
                    body: next
                      ? 'Every site with an open item will need a responsible person recorded before its plan can be approved. Drafts already at the gate may become blocked until one is entered.'
                      : 'The completeness check will stop asking for a responsible person. Dates against a No are still required either way.',
                    message: next
                      ? 'An owner is now required against every outstanding item.'
                      : 'An owner is no longer required.',
                  })
                }
                label="Require an owner against every outstanding item"
                description="The PRD's process text expects a responsible person, but no requirement in Appendix A asks for one (ING-13). Off by default rather than assumed."
              />
              <Toggle
                checked={settings.planForSitesNotInUse}
                onChange={(next) =>
                  set(
                    'planForSitesNotInUse',
                    next,
                    next ? 'Plans will be produced for sites not yet in use.' : 'Plans are held for sites not yet in use.',
                  )
                }
                label="Produce a plan for a site not yet in use"
                description="Item 20. One site in a real submission recorded most controls as Not Applicable, commenting that the premises are not yet occupied. Whether a plan is produced at all, or a shorter form used, is to be agreed with Group Security."
              />
            </div>
          </Card>
        </div>

        <Card className="border-risk-line">
          <CardHeader
            eyebrow="Sample estate"
            title="Reset to the seeded state"
            description="Discards every change made in this browser — accepted assessments, generated plans, edits, approvals, publications, rule changes and the activity record — and rebuilds the synthetic estate."
            actions={
              <Button variant="danger" icon={<RotateCcw size={14} />} onClick={() => setResetting(true)}>
                Reset the estate
              </Button>
            }
          />
        </Card>
      </div>

      <Modal
        open={resetting}
        onClose={() => setResetting(false)}
        title="Reset the estate?"
        description="Everything done in this browser is discarded. The synthetic estate is rebuilt from the seed."
        footer={
          <>
            <Button onClick={() => setResetting(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                resetEstate()
                setResetting(false)
                toast('warn', 'The estate was reset to its seeded state.')
              }}
            >
              Reset everything
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-muted">
          This cannot be undone. It affects only this browser — nothing is stored on a server.
        </p>
      </Modal>

      <Modal
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        title={pending?.title ?? ''}
        description="This changes what every plan the engine produces contains, not only this screen."
        footer={
          <>
            <Button onClick={() => setPending(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!pending) return
                set(pending.key, pending.next, pending.message)
                setPending(null)
              }}
            >
              {pending?.next ? 'Turn it on' : 'Turn it off'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-muted">{pending?.body}</p>
      </Modal>
    </>
  )
}
