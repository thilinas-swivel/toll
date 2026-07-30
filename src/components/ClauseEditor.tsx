import { useEffect, useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import type { PlanClause } from '@/types/domain'
import { cn } from '@/lib/util'
import { Button, Textarea } from './ui'
import { OriginBadge } from './domain'

/**
 * One clause of the plan.
 *
 * Standard content is rendered read-only, because R21 requires it to be inserted
 * unchanged and uninfluenced by any answer. Editable regions and placeholders are
 * the only writable surfaces, and a placeholder is drawn so it cannot be
 * overlooked — a hatched ground and bracketed capitals, per PRD §4 Stage 5.
 */

export function ClauseEditor({
  clause,
  readOnly,
  onSave,
}: {
  clause: PlanClause
  readOnly: boolean
  onSave: (text: string) => void
}) {
  const writable = Boolean(clause.editable || clause.placeholder) && !readOnly
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(clause.resolvedText ?? '')

  useEffect(() => {
    setDraft(clause.resolvedText ?? '')
  }, [clause.resolvedText])

  const resolved = Boolean(clause.resolvedText?.trim())

  // Standard content, site details, risk rating: read-only prose.
  if (!clause.editable && !clause.placeholder) {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <OriginBadge origin={clause.origin} />
          {clause.questionRef ? <span className="ref text-fg-subtle">{clause.questionRef}</span> : null}
        </div>
        <p className="prose-plan text-fg">{clause.text}</p>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-md border p-3',
        resolved ? 'border-line bg-surface' : 'border-warn-line placeholder-fill',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <OriginBadge origin={clause.placeholder ? 'placeholder' : 'editable'} withCite />
          {clause.questionRef ? (
            <span className="ref text-fg-subtle">{clause.questionRef}</span>
          ) : null}
        </div>
        {writable && !editing ? (
          <Button size="sm" variant="ghost" icon={<Pencil size={12} />} onClick={() => setEditing(true)}>
            {resolved ? 'Edit' : 'Complete'}
          </Button>
        ) : null}
      </div>

      {clause.placeholder ? (
        <p className="font-mono text-xs leading-relaxed tracking-tight text-warn">{clause.text}</p>
      ) : clause.text ? (
        <p className="prose-plan text-fg-muted italic">{clause.text}</p>
      ) : null}

      {clause.placeholderPrompt ? (
        <p className="text-xs text-fg-subtle">{clause.placeholderPrompt}</p>
      ) : null}

      {editing ? (
        <div className="flex flex-col gap-2">
          <Textarea
            value={draft}
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Describe the site’s current arrangements."
            aria-label="Site-specific content"
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDraft(clause.resolvedText ?? '')
                setEditing(false)
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon={<Check size={12} />}
              disabled={!draft.trim()}
              onClick={() => {
                onSave(draft.trim())
                setEditing(false)
              }}
            >
              Save
            </Button>
          </div>
        </div>
      ) : resolved ? (
        <p className="prose-plan border-l-2 border-ok-line pl-3 text-fg">{clause.resolvedText}</p>
      ) : (
        <p className="text-xs text-fg-subtle">
          {readOnly ? 'Not yet completed by the site.' : 'Nothing recorded yet.'}
        </p>
      )}
    </div>
  )
}
