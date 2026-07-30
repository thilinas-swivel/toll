# Security Management Plan Automation — Phase 1 (Warehouse)

A site's Site Security Risk Assessment becomes its Security Management Plan. The product reads the
accepted assessment answers, applies one rule per question to produce the plan wording, marks clearly
the parts that need a human answer, and carries the draft through completion, approval, publication and
the twelve-month review cycle.

Built for Toll Group Security. Phase 1 covers the Warehouse questionnaire (78 questions) and the
Warehouse plan template.

## Running it

```bash
npm install
npm run dev
```

Then open the printed URL. There is no backend and no sign-up: the sign-in screen offers one card per
role, and the estate is a synthetic sample of forty sites spread across the nine reporting stages.

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck, then production build |
| `npm run typecheck` | TypeScript only |
| `npm test` | Vitest, single run |
| `npm run coverage` | Vitest with coverage |

## What to know before reading the code

**State lives in the browser.** Everything is held in a Zustand store persisted to `localStorage`, so
the whole flow runs client-side. **Settings → Reset the estate** rebuilds the sample from
`src/data/seed.ts`. Nothing is sent anywhere.

**Sample data is labelled as sample data.** Rule wording, the questionnaire definition and the template
are stand-ins written to exercise the engine, not the framework owner's judgement. Screens showing
stand-in content say so, because a plan that reads as finished when it is not is the failure mode this
product exists to avoid.

**The plan never overstates a site's position.** Operating rule 9: a control is only ever asserted where
the corresponding question was answered Yes. In `src/lib/rules-engine.ts` that is enforced structurally —
every affirmative statement is emitted by `affirm()`, which cannot be reached without a confirming Yes.
Missing, unclear or failed inputs produce a flagged gap, never an assumed positive.

**Open decisions are surfaced, not hidden.** Where the PRD leaves something unsettled, the interface
shows it as unsettled and cites the item rather than quietly picking an answer.

## Layout

```
src/
  components/   shell, design-system primitives, domain badges, charts
  pages/        one screen per route
  lib/          ingest, rules engine, assembly, completeness, risk rating, lifecycle, permissions
  store/        Zustand store and derived selectors
  data/         questionnaire, template, rules and the synthetic estate
  types/        the domain model
```

The layers are deliberately separable: the rules, the risk method and the templates each change on their
own timetable, and each has to be changeable without rebuilding the others.

## Tests

```bash
npm test
```

Covers the rules engine, document assembly, the answer-file reader, the lifecycle state machine, the
completeness gate and the store's flow actions.
