import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, FileText, Play, ShieldAlert, XCircle } from 'lucide-react'
import type { IngestRun } from '@/types/domain'
import { useAppStore } from '@/store/useAppStore'
import { INGEST_FIXTURES } from '@/data/fixtures'
import { formatDateTime } from '@/lib/dates'
import { cn } from '@/lib/util'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Cite,
  EmptyState,
  Modal,
  Notice,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from '@/components/ui'
import { SiteLink } from '@/components/domain'

/**
 * Answer intake (WS2) — PRD §5.3 and §5.4.
 *
 * The approach for this phase is file based, because access to the assessment
 * platform is still to be provided. A component reads the export, checks it, and
 * stores the contents in a clean structured form; the rules then work from that
 * stored copy. Because the stored copy sits between the file and the rules,
 * replacing the file with a direct connection later affects only this component.
 *
 * The safeguard that matters is here: if any question does not resolve to exactly
 * one answer, the whole file is rejected with a report identifying each problem,
 * and no plan is produced. The system does not guess, and it does not apply a
 * default in place of a missing answer.
 */

export default function Intake() {
  const [params] = useSearchParams()
  const preselectedSite = params.get('site')
  const { ingestFixture, ingestRuns, sites, acceptAssessment, generatePlan, assessments, toast } =
    useAppStore()

  const [selected, setSelected] = useState<string>(() => {
    if (!preselectedSite) return INGEST_FIXTURES[0]?.id ?? ''
    const match = INGEST_FIXTURES.find((fixture) => fixture.siteId === preselectedSite)
    return match?.id ?? INGEST_FIXTURES[0]?.id ?? ''
  })
  const [lastRun, setLastRun] = useState<IngestRun | null>(null)
  const [confirming, setConfirming] = useState(false)

  const fixture = INGEST_FIXTURES.find((candidate) => candidate.id === selected)

  /*
   * Reading a file again replaces the stored answers for that site and writes
   * another entry to the record. Repeated clicks used to produce a run and an
   * audit row each time, silently and indistinguishably. Where answers already
   * exist the operator is asked first, and told which site is affected.
   */
  const fixtureSite = fixture?.siteId ? sites.find((site) => site.id === fixture.siteId) : undefined
  const existingAssessment = fixture?.siteId
    ? assessments.find((assessment) => assessment.siteId === fixture.siteId)
    : undefined
  const alreadyRead =
    Boolean(
      fixture?.siteId &&
        ingestRuns.some((entry) => entry.siteId === fixture.siteId && entry.outcome === 'accepted'),
    ) || existingAssessment?.status === 'accepted'

  const attemptRun = () => {
    if (!fixture) return
    if (alreadyRead) {
      setConfirming(true)
      return
    }
    run()
  }

  const run = () => {
    setConfirming(false)
    if (!fixture) return
    const result = ingestFixture(fixture.id)
    if (!result.ok) {
      toast('risk', result.reason)
      return
    }
    setLastRun(result.value)
    toast(
      result.value.outcome === 'accepted' ? 'ok' : 'risk',
      result.value.outcome === 'accepted'
        ? `${result.value.fileName} passed all six checks.`
        : `${result.value.fileName} was rejected. No answers were stored.`,
    )
  }

  const runSite = lastRun?.siteId ? sites.find((site) => site.id === lastRun.siteId) : undefined
  const runAssessment = lastRun?.siteId
    ? assessments.find((assessment) => assessment.siteId === lastRun.siteId)
    : undefined

  return (
    <>
      <PageHeader
        eyebrow="Daily work"
        title="Answer intake"
        description="Read an assessment export, check it, and store the answers in a clean structured form for the rules to work from."
        meta={
          <>
            <Cite>R06</Cite>
            <Cite>R49</Cite>
            <Cite>ING-04</Cite>
            <Badge tone="neutral">Manual upload — the recommendation for this phase</Badge>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader
              eyebrow="Step 1"
              title="Choose an export"
              description="In production a reviewer uploads the PDF the assessment tool produces. These are stand-in exports so the checks, and the rejection path, can be exercised."
            />

            <ul className="mt-4 flex flex-col gap-2">
              {INGEST_FIXTURES.map((candidate) => {
                const isSelected = candidate.id === selected
                const defective = Boolean(candidate.faults) || candidate.declaredType !== 'Warehouse'
                return (
                  <li key={candidate.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(candidate.id)}
                      className={cn(
                        'w-full rounded-md border px-3 py-2.5 text-left transition-colors',
                        isSelected
                          ? 'border-brand bg-brand-soft'
                          : 'border-line bg-surface hover:border-line-strong',
                      )}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <FileText size={14} className="shrink-0 text-fg-subtle" />
                          <span className="ref truncate text-fg">{candidate.label}</span>
                        </span>
                        <Badge tone={defective ? 'risk' : 'ok'}>{defective ? 'Defective' : 'Clean'}</Badge>
                      </span>
                      <span className="mt-1.5 block text-xs text-fg-muted">{candidate.note}</span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <Button
              variant="primary"
              className="mt-4 w-full"
              icon={<Play size={14} />}
              disabled={!fixture}
              onClick={attemptRun}
            >
              Read and check the file
            </Button>

            {alreadyRead ? (
              <p className="mt-2 text-xs text-warn">
                This site already holds answers from an earlier read. Reading again replaces them.
              </p>
            ) : null}
          </Card>

          <Card>
            <CardHeader eyebrow="Why file based" title="Replacing the file later costs nothing" />
            <p className="mt-2 text-sm text-fg-muted">
              A clean stored copy sits between the file being read and the rules being applied.
              Swapping the file for a direct connection to the assessment platform affects only the
              component that reads it — the rules, templates, assembly and workflow are untouched.
              This is why beginning with files does not create work to be redone. <Cite>PRD §5.3</Cite>
            </p>
          </Card>

          <Notice tone="warn" title="A request for Toll IT" cite="item 2">
            The reader works, but it depends on the appearance of the export staying consistent. A
            change to the styling could cause reading to fail with no obvious sign, and a silent
            failure here would produce a plan asserting controls a site does not have. A structured
            export — CSV, Excel or JSON — removes that dependency and is likely a small change.
          </Notice>
        </div>

        <div className="flex flex-col gap-5">
          {lastRun ? (
            <>
              <Card
                className={cn(
                  lastRun.outcome === 'accepted' ? 'border-ok-line bg-ok-soft' : 'border-risk-line bg-risk-soft',
                )}
              >
                <div className="flex items-start gap-3">
                  {lastRun.outcome === 'accepted' ? (
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-ok" />
                  ) : (
                    <XCircle size={18} className="mt-0.5 shrink-0 text-risk" />
                  )}
                  <div className="min-w-0">
                    <h2 className="text-md font-semibold text-fg">
                      {lastRun.outcome === 'accepted'
                        ? `${lastRun.questionsResolved} of ${lastRun.questionsExpected} questions resolved`
                        : 'The whole file was rejected'}
                    </h2>
                    <p className="mt-1 text-sm text-fg-muted">
                      {lastRun.outcome === 'accepted'
                        ? 'Every question resolved to exactly one answer. The answers were stored against the site record.'
                        : 'No answers were stored and no plan was produced. A partial plan that looks finished carries more risk than no plan at all.'}
                    </p>
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="ref text-fg">{lastRun.fileName}</span>
                      <span className="text-fg-subtle">
                        {formatDateTime(lastRun.uploadedAt)} · {lastRun.uploadedBy}
                      </span>
                      {runSite ? <SiteLink siteId={runSite.id}>{runSite.name}</SiteLink> : (
                        <Badge tone="risk">Not attributable to a site</Badge>
                      )}
                    </p>
                  </div>
                </div>

                {lastRun.outcome === 'accepted' ? (
                  <div className="mt-4 grid gap-6 border-t border-ok-line pt-4 sm:grid-cols-4">
                    <Stat label="Yes" value={lastRun.tally.Yes} tone="ok" />
                    <Stat label="No" value={lastRun.tally.No} tone="risk" />
                    <Stat label="Not applicable" value={lastRun.tally.NA} />
                    <Stat
                      label="Unclear"
                      value={lastRun.tally.unclear}
                      tone={lastRun.tally.unclear > 0 ? 'warn' : 'neutral'}
                    />
                  </div>
                ) : null}

                {lastRun.outcome === 'accepted' && runSite ? (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-ok-line pt-4">
                    {runAssessment?.status === 'submitted' ? (
                      <Button
                        variant="primary"
                        onClick={() => {
                          const result = acceptAssessment(runSite.id)
                          toast(
                            result.ok ? 'ok' : 'risk',
                            result.ok ? 'The assessment was accepted.' : result.reason,
                          )
                        }}
                      >
                        Accept the assessment
                      </Button>
                    ) : null}
                    {runAssessment?.status === 'accepted' ? (
                      <Button
                        variant="primary"
                        onClick={() => {
                          const result = generatePlan(runSite.id)
                          toast(
                            result.ok ? 'ok' : 'risk',
                            result.ok ? 'A draft plan was produced.' : result.reason,
                          )
                        }}
                      >
                        Produce the draft plan
                      </Button>
                    ) : null}
                    <Link to={`/sites/${runSite.id}`}>
                      <Button>Open the site record</Button>
                    </Link>
                  </div>
                ) : null}
              </Card>

              <Card flush>
                <div className="px-4 py-3">
                  <CardHeader
                    eyebrow="Validation report"
                    title="Six automated steps"
                    description="Any step failing rejects the whole file. Nothing is ever partially ingested."
                  />
                </div>
                <ol className="flex flex-col">
                  {lastRun.steps.map((step, index) => (
                    <li
                      key={step.id}
                      className="flex gap-3 border-t border-line px-4 py-3 first:border-t-0"
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-2xs tabular-nums',
                          step.status === 'pass' && 'border-ok bg-ok-soft text-ok',
                          step.status === 'fail' && 'border-risk bg-risk-soft text-risk',
                          step.status === 'pending' && 'border-line bg-surface-2 text-fg-subtle',
                        )}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
                          {step.label}
                          <Badge tone={step.status === 'pass' ? 'ok' : step.status === 'fail' ? 'risk' : 'neutral'}>
                            {step.status}
                          </Badge>
                        </p>
                        <p className="mt-0.5 text-xs text-fg-subtle">{step.detail}</p>
                        {step.findings.length > 0 ? (
                          <ul className="mt-1.5 flex flex-col gap-1">
                            {step.findings.map((finding, findingIndex) => (
                              <li
                                key={findingIndex}
                                className={cn(
                                  'text-xs',
                                  step.status === 'fail' ? 'text-risk' : 'text-fg-muted',
                                )}
                              >
                                {finding}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </Card>
            </>
          ) : (
            <Card>
              <EmptyState
                title="No file has been read yet"
                description="Choose an export and read it. The six checks and their findings appear here."
              />
            </Card>
          )}

          <Card flush>
            <div className="px-4 py-3">
              <CardHeader
                eyebrow="Provenance"
                title="Every file read, and by whom"
                description="Manual upload produces a clear record of who supplied which file and when — one of the reasons it is the recommendation for this phase."
              />
            </div>
            {ingestRuns.length === 0 ? (
              <EmptyState title="No uploads recorded" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>File</Th>
                    <Th className="w-44">Site</Th>
                    <Th className="w-24">Outcome</Th>
                    <Th align="right" className="w-24">
                      Resolved
                    </Th>
                    <Th className="w-44">Read</Th>
                  </tr>
                </thead>
                <tbody>
                  {ingestRuns.map((entry) => {
                    const site = entry.siteId ? sites.find((item) => item.id === entry.siteId) : undefined
                    return (
                      <Tr key={entry.id} stripe={entry.outcome === 'accepted' ? 'ok' : 'risk'}>
                        <Td className="ref text-fg">{entry.fileName}</Td>
                        <Td className="text-xs text-fg-muted">
                          {site ? <SiteLink siteId={site.id}>{site.name}</SiteLink> : '—'}
                        </Td>
                        <Td>
                          <Badge tone={entry.outcome === 'accepted' ? 'ok' : 'risk'}>
                            {entry.outcome}
                          </Badge>
                        </Td>
                        <Td align="right" className="font-mono text-xs">
                          {entry.questionsResolved}/{entry.questionsExpected}
                        </Td>
                        <Td className="text-xs text-fg-muted">
                          {formatDateTime(entry.uploadedAt)}
                          <p className="text-fg-subtle">{entry.uploadedBy}</p>
                        </Td>
                      </Tr>
                    )
                  })}
                </tbody>
              </Table>
            )}
          </Card>

          <div className="flex items-start gap-2.5 rounded-md border border-line bg-surface-2 px-3 py-2.5">
            <ShieldAlert size={15} className="mt-0.5 shrink-0 text-fg-subtle" />
            <p className="text-xs text-fg-muted">
              Real site data must not be loaded until the retention and destruction arrangements are
              agreed with Toll IT. The product holds a consolidated account of which sites lack
              cameras, alarms and identity cards — a single list of the estate's weaknesses is
              valuable to anyone who should not have it. <Cite>R60</Cite> <Cite>item 10</Cite>
            </p>
          </div>
        </div>
      </div>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={
          fixtureSite
            ? `Read this file again for ${fixtureSite.name}?`
            : 'Read this file again?'
        }
        description={`${fixtureSite ? `${fixtureSite.propertyCode} · ` : ''}${fixture?.label ?? 'This export'} has already been read for this site.`}
        footer={
          <>
            <Button onClick={() => setConfirming(false)}>Cancel</Button>
            <Button variant="primary" onClick={run}>
              Read it again
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-muted">
          The stored answers for this site will be replaced by whatever the file resolves to. Dates
          and responsible people already recorded against a No are carried forward. A further entry
          is written to the activity record, so both reads remain visible as evidence.
        </p>
      </Modal>
    </>
  )
}
