import { useMemo } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { BANDS, FALLBACK_WEIGHTS, RISK_METHODS, weightedFallback } from '@/lib/risk-rating'
import { QUESTION_SECTIONS } from '@/data/questions.warehouse'
import { PageHeader } from '@/components/shell'
import {
  Badge,
  Card,
  CardHeader,
  Cite,
  Notice,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from '@/components/ui'
import { RiskBadge, SiteLink } from '@/components/domain'
import { BarList } from '@/components/charts'

/**
 * The risk rating method (WS4).
 *
 * The rating component is held apart from the rules and the assembly, so the
 * method can be replaced or extended in a later phase without affecting either
 * (R17). The first version is not expected to be final.
 *
 * The dependency this screen exists to make visible: the scoring method used by
 * the current assessment tool is undocumented. R15 requires it to be obtained,
 * documented and confirmed with Group Security before implementation, and item 15
 * records it as the principal item on the critical path. Until then this interim
 * weighted score is in use, and every plan that carries a rating names the method
 * that produced it.
 */

export default function RiskMethod() {
  const { plans, sites } = useAppStore()

  const distribution = useMemo(() => {
    const map = new Map<string, number>()
    for (const plan of plans) {
      map.set(plan.riskRating.band, (map.get(plan.riskRating.band) ?? 0) + 1)
    }
    return BANDS.map((band) => ({
      key: band.band,
      label: band.band,
      value: map.get(band.band) ?? 0,
      note: band.note,
    }))
  }, [plans])

  const highest = useMemo(
    () =>
      [...plans]
        .sort((a, b) => b.riskRating.score - a.riskRating.score)
        .slice(0, 8)
        .map((plan) => ({ plan, site: sites.find((site) => site.id === plan.siteId) }))
        .filter((row): row is { plan: (typeof plans)[number]; site: NonNullable<typeof row.site> } =>
          Boolean(row.site),
        ),
    [plans, sites],
  )

  return (
    <>
      <PageHeader
        eyebrow="Framework"
        title="Site risk rating"
        description="How a site's rating is produced, and what it is placed into. The rating goes into the risk assessment section of the plan."
        meta={
          <>
            <Cite>R15</Cite>
            <Cite>R16</Cite>
            <Cite>R17</Cite>
            <Badge tone="warn">Interim method</Badge>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <Notice
          tone="risk"
          title="The scoring method used by the current assessment tool is undocumented"
          cite="item 15 · R15"
        >
          It must be obtained, documented and confirmed with Group Security before it is implemented.
          Until then the product uses the interim weighted score below, and every surface that shows a
          rating names the method that produced it. If the existing method cannot be recovered, the
          fallback stands as the agreed approach for this phase — with the component kept separate so
          it can be replaced later without disturbing the rules or the assembly.
        </Notice>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader eyebrow="In use" title={weightedFallback.label} />
            <p className="mt-2 text-sm text-fg-muted">{weightedFallback.description}</p>
            <div className="mt-4 border-t border-line pt-3">
              <p className="eyebrow mb-2">Available methods</p>
              <ul className="flex flex-col gap-2">
                {RISK_METHODS.map((method) => (
                  <li key={method.id} className="flex items-center justify-between gap-3">
                    <span className="ref text-fg">{method.id}</span>
                    <Badge tone={method.id === weightedFallback.id ? 'ok' : 'neutral'}>
                      {method.id === weightedFallback.id ? 'In use' : 'Available'}
                    </Badge>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-fg-subtle">
                The Toll method will appear here once recovered. Swapping methods is a configuration
                change, not a rebuild — which is the point of keeping the component isolated.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader eyebrow="Across the estate" title="Rating distribution" description="Plans produced so far." />
            <div className="mt-4">
              <BarList rows={distribution} tone="warn" valueSuffix=" sites" />
            </div>
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card flush>
            <div className="px-4 py-3">
              <CardHeader
                eyebrow="Weights"
                title="Per-section weight for every control answered No"
                description="Physical controls dominate. Informational questions carry no weight, because a No there is a fact about the site rather than a shortcoming."
              />
            </div>
            <Table>
              <thead>
                <tr>
                  <Th className="w-16">Section</Th>
                  <Th>Questionnaire area</Th>
                  <Th align="right" className="w-24">
                    Questions
                  </Th>
                  <Th align="right" className="w-24">
                    Weight
                  </Th>
                </tr>
              </thead>
              <tbody>
                {QUESTION_SECTIONS.map((entry) => {
                  const weight = FALLBACK_WEIGHTS[entry.section] ?? 1
                  return (
                    <Tr key={entry.section} stripe={weight === 0 ? 'neutral' : weight >= 5 ? 'risk' : 'warn'}>
                      <Td className="ref text-fg">{entry.section}</Td>
                      <Td className="text-sm">
                        {entry.title}
                        {weight === 0 ? (
                          <Badge tone="info" className="ml-2">
                            Informational
                          </Badge>
                        ) : null}
                      </Td>
                      <Td align="right" className="font-mono text-xs">
                        {entry.count}
                      </Td>
                      <Td align="right" className="font-mono text-sm font-semibold">
                        {weight}
                      </Td>
                    </Tr>
                  )
                })}
              </tbody>
            </Table>
          </Card>

          <div className="flex flex-col gap-5">
            <Card flush>
              <div className="px-4 py-3">
                <CardHeader eyebrow="Bands" title="Score to band" />
              </div>
              <Table>
                <thead>
                  <tr>
                    <Th className="w-28">Band</Th>
                    <Th align="right" className="w-24">
                      From
                    </Th>
                    <Th>Meaning</Th>
                  </tr>
                </thead>
                <tbody>
                  {BANDS.map((band) => (
                    <Tr key={band.band}>
                      <Td>
                        <RiskBadge
                          rating={{ band: band.band, score: band.min, method: '', drivers: [] }}
                          showScore={false}
                        />
                      </Td>
                      <Td align="right" className="font-mono text-sm">
                        {band.min}
                      </Td>
                      <Td className="text-sm text-fg-muted">{band.note}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>

            <Card>
              <CardHeader eyebrow="Isolation" title="Why the component sits alone" />
              <p className="mt-2 text-sm text-fg-muted">
                The rating logic is held separately from the rules and the assembly so the method can
                be revised or replaced without disturbing the rest of the product. Templates, rules and
                the risk method are versioned independently and can each be updated on their own
                timetable. <Cite>R17</Cite> <Cite>R55</Cite>
              </p>
            </Card>
          </div>
        </div>

        <Card flush>
          <div className="px-4 py-3">
            <CardHeader
              eyebrow="Highest rated"
              title="Sites carrying the most weighted gaps"
              description="Useful as a sense check on the interim method: if the ranking does not match the security team's judgement, that is a finding about the method, not the sites."
            />
          </div>
          <Table>
            <thead>
              <tr>
                <Th>Site</Th>
                <Th className="w-28">Band</Th>
                <Th align="right" className="w-24">
                  Score
                </Th>
                <Th>Largest contributors</Th>
              </tr>
            </thead>
            <tbody>
              {highest.map(({ plan, site }) => (
                <Tr key={plan.id} stripe={plan.riskRating.band === 'Low' ? 'ok' : 'warn'}>
                  <Td>
                    <SiteLink siteId={site.id}>{site.name}</SiteLink>
                    <p className="ref mt-0.5 text-fg-subtle">{site.propertyCode}</p>
                  </Td>
                  <Td>
                    <RiskBadge rating={plan.riskRating} showScore={false} />
                  </Td>
                  <Td align="right" className="font-mono text-sm font-semibold">
                    {plan.riskRating.score}
                  </Td>
                  <Td className="text-xs text-fg-muted">
                    {plan.riskRating.drivers
                      .slice(0, 3)
                      .map((driver) => `${driver.label} (${driver.contribution})`)
                      .join(' · ') || '—'}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>

        <Card>
          <CardHeader eyebrow="Sanity check" title="What a rating is not" />
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <Stat label="Deterministic" value="Yes" note="same answers, same score, every time" tone="ok" />
            <Stat label="Generated content" value="None" note="no probabilistic scoring" tone="ok" />
            <Stat label="Final" value="No" note="the first version is not expected to be" tone="warn" />
          </div>
        </Card>
      </div>
    </>
  )
}
