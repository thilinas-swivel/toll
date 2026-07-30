import type {
  ReactNode,
  ReactElement,
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/util'

/* ------------------------------------------------------------------ tone */

export type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'risk' | 'info'

const TONE_SOFT: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-fg-muted border-line',
  brand: 'bg-brand-soft text-brand border-brand-line',
  ok: 'bg-ok-soft text-ok border-ok-line',
  warn: 'bg-warn-soft text-warn border-warn-line',
  risk: 'bg-risk-soft text-risk border-risk-line',
  info: 'bg-info-soft text-info border-info-line',
}

const TONE_BAR: Record<Tone, string> = {
  neutral: 'bg-line-strong',
  brand: 'bg-brand',
  ok: 'bg-ok',
  warn: 'bg-warn',
  risk: 'bg-risk',
  info: 'bg-info',
}

export function toneSoft(tone: Tone): string {
  return TONE_SOFT[tone]
}

export function toneBar(tone: Tone): string {
  return TONE_BAR[tone]
}

/* ---------------------------------------------------------------- button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md'
  icon?: ReactNode
}

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-brand-fg border-brand hover:bg-brand-lift hover:border-brand-lift disabled:bg-line-strong disabled:border-line-strong',
  secondary: 'bg-surface text-fg border-line hover:bg-surface-2 hover:border-line-strong',
  ghost: 'bg-transparent text-fg-muted border-transparent hover:bg-surface-2 hover:text-fg',
  danger: 'bg-risk text-white border-risk hover:brightness-110',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        // whitespace-nowrap because the height is fixed: a label that wraps has
        // nowhere to go and spills out of the button.
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm border font-medium whitespace-nowrap transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-70',
        size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-sm',
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ card */

export function Card({
  className,
  children,
  flush,
  id,
}: {
  className?: string
  children: ReactNode
  flush?: boolean
  id?: string
}) {
  return (
    <section
      id={id}
      className={cn(
        'rounded-md border border-line bg-surface shadow-card',
        flush ? '' : 'p-4',
        className,
      )}
    >
      {children}
    </section>
  )
}

export function CardHeader({
  title,
  eyebrow,
  description,
  actions,
  className,
}: {
  title: ReactNode
  eyebrow?: string
  description?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
        <h2 className="text-lg text-fg">{title}</h2>
        {description ? <p className="mt-1 text-sm text-fg-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  )
}

/* ----------------------------------------------------------------- badge */

export function Badge({
  tone = 'neutral',
  children,
  className,
  mono,
}: {
  tone?: Tone
  children: ReactNode
  className?: string
  mono?: boolean
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-2xs font-semibold whitespace-nowrap',
        mono && 'font-mono tabular-nums',
        TONE_SOFT[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** A reference code — question, requirement, version, property. */
export function Ref({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('ref text-fg-muted', className)}>{children}</span>
}

/** A PRD requirement or open-item citation, so claims stay checkable. */
export function Cite({ children }: { children: ReactNode }) {
  return (
    <span className="ref rounded-sm border border-line bg-surface-2 px-1 py-px text-fg-subtle">
      {children}
    </span>
  )
}

/* ----------------------------------------------------------------- table */

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-sm', className)}>{children}</table>
    </div>
  )
}

export function Th({
  children,
  className,
  align = 'left',
}: {
  children?: ReactNode
  className?: string
  align?: 'left' | 'right' | 'center'
}) {
  return (
    <th
      scope="col"
      className={cn(
        'col-header sticky top-0 z-10 border-b border-line bg-surface-2 px-3 py-2',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        align === 'left' && 'text-left',
        className,
      )}
    >
      {children}
    </th>
  )
}

export function Td({
  children,
  className,
  align = 'left',
  colSpan,
}: {
  children?: ReactNode
  className?: string
  align?: 'left' | 'right' | 'center'
  colSpan?: number
}) {
  return (
    <td
      colSpan={colSpan}
      className={cn(
        'border-b border-line px-3 py-2 align-top text-fg',
        align === 'right' && 'text-right tabular-nums',
        align === 'center' && 'text-center',
        className,
      )}
    >
      {children}
    </td>
  )
}

export type SortDirection = 'asc' | 'desc'

/**
 * A sortable column header.
 *
 * The register grows toward the whole estate, and the security team's core
 * operation is "which sites are due, and which owe the most" — which is a sort,
 * not a filter. aria-sort is set so the current order is announced rather than
 * only drawn.
 */
export function SortTh({
  label,
  active,
  direction,
  onSort,
  align = 'left',
  className,
}: {
  label: string
  active: boolean
  direction: SortDirection
  onSort: () => void
  align?: 'left' | 'right' | 'center'
  className?: string
}) {
  return (
    <th
      scope="col"
      aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={cn(
        'sticky top-0 z-10 border-b border-line bg-surface-2 px-3 py-2',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className,
      )}
    >
      <button
        type="button"
        onClick={onSort}
        className="col-header inline-flex items-center gap-1 hover:text-fg"
      >
        {label}
        <span aria-hidden className={active ? 'text-brand' : 'text-fg-subtle'}>
          {active ? (direction === 'asc' ? '↑' : '↓') : '↕'}
        </span>
      </button>
    </th>
  )
}

/** A row with an optional left severity stripe, so state reads at a glance. */
export function Tr({
  children,
  stripe,
  onClick,
  className,
}: {
  children: ReactNode
  stripe?: Tone
  onClick?: () => void
  className?: string
}) {
  return (
    <tr
      onClick={onClick}
      className={cn(
        'group',
        onClick && 'cursor-pointer hover:bg-surface-2',
        stripe && 'border-l-2',
        stripe === 'risk' && 'border-l-risk',
        stripe === 'warn' && 'border-l-warn',
        stripe === 'ok' && 'border-l-ok',
        stripe === 'brand' && 'border-l-brand',
        stripe === 'info' && 'border-l-info',
        stripe === 'neutral' && 'border-l-line-strong',
        className,
      )}
    >
      {children}
    </tr>
  )
}

/* ----------------------------------------------------------------- field */

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="field-label mb-1 block">
      {children}
    </label>
  )
}

const FIELD_BASE =
  'w-full rounded-sm border border-line bg-surface px-2 py-1.5 text-sm text-fg placeholder:text-fg-subtle focus:border-brand focus:outline-none disabled:bg-surface-2 disabled:text-fg-subtle'

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD_BASE, rest.type === 'date' && 'font-mono tabular-nums', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(FIELD_BASE, 'pr-6', className)} {...rest}>
      {children}
    </select>
  )
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  // Taller by default: the framework owner edits multi-sentence plan wording in
  // these, and an 80px box turned that into scrolling inside a scroll.
  return <textarea className={cn(FIELD_BASE, 'min-h-28 leading-relaxed', className)} {...rest} />
}

/**
 * A labelled control.
 *
 * The generated id is applied to the child, not just to the label's htmlFor —
 * without that the label points at nothing and the control has no accessible
 * name at all, which is the state this component was previously in. The hint is
 * wired through aria-describedby so it is announced with the field rather than
 * read as loose text after it.
 */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  const id = useId()
  const hintId = `${id}-hint`

  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id: (children.props as { id?: string }).id ?? id,
        'aria-describedby': hint
          ? [(children.props as { 'aria-describedby'?: string })['aria-describedby'], hintId]
              .filter(Boolean)
              .join(' ')
          : (children.props as { 'aria-describedby'?: string })['aria-describedby'],
      })
    : children

  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      {control}
      {hint ? (
        <p id={hintId} className="mt-1 text-xs text-fg-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/**
 * A switch.
 *
 * The off state carries a 3:1 track and an explicit word, because some of these
 * change behaviour for every plan the engine produces and a user must be able to
 * tell the state at a glance rather than infer it from a pale pill.
 */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description?: ReactNode
  disabled?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="text-sm font-medium text-fg">{label}</p>
        {description ? <p className="mt-0.5 text-xs text-fg-muted">{description}</p> : null}
      </div>
      <span className="flex shrink-0 items-center gap-2">
        <span
          aria-hidden
          className={cn(
            'text-2xs font-semibold tabular-nums',
            checked ? 'text-brand' : 'text-fg-muted',
          )}
        >
          {checked ? 'On' : 'Off'}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={cn(
            'relative h-5 w-9 shrink-0 rounded-full border-2 transition-colors',
            'disabled:cursor-not-allowed disabled:opacity-60',
            checked ? 'border-brand bg-brand' : 'border-line-strong bg-surface-3',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 h-3 w-3 rounded-full shadow-card transition-all',
              checked ? 'left-4.5 bg-brand-fg' : 'left-0.5 bg-line-strong',
            )}
          />
        </button>
      </span>
    </div>
  )
}

/* ------------------------------------------------------------------ bits */

export function Stat({
  label,
  value,
  unit,
  note,
  tone = 'neutral',
}: {
  label: string
  value: ReactNode
  unit?: string
  note?: ReactNode
  tone?: Tone
}) {
  return (
    <div className="min-w-0">
      <p className="eyebrow">{label}</p>
      <p className="mt-1 flex items-baseline gap-1">
        <span
          className={cn(
            'text-2xl font-semibold tabular-nums',
            tone === 'risk' && 'text-risk',
            tone === 'warn' && 'text-warn',
            tone === 'ok' && 'text-ok',
            tone === 'brand' && 'text-brand',
            tone === 'neutral' && 'text-fg',
            tone === 'info' && 'text-info',
          )}
        >
          {value}
        </span>
        {unit ? <span className="text-sm text-fg-subtle">{unit}</span> : null}
      </p>
      {note ? <p className="mt-0.5 text-xs text-fg-muted">{note}</p> : null}
    </div>
  )
}

export function Progress({ value, tone = 'brand' }: { value: number; tone?: Tone }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full border border-line bg-surface-3"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cn('h-full rounded-full', TONE_BAR[tone])} style={{ width: `${clamped}%` }} />
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <p className="text-md font-medium text-fg">{title}</p>
      {description ? <p className="max-w-md text-sm text-fg-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

export function KeyValue({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="eyebrow">{item.label}</dt>
          <dd className="mt-0.5 text-sm break-words text-fg">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/* ------------------------------------------------------------------ tabs */

interface TabsContextValue {
  active: string
  setActive: (id: string) => void
}

const TabsContext = createContext<TabsContextValue | null>(null)

/** Stable ids so a tab and its panel can point at each other. */
export function tabPanelId(tabId: string): string {
  return `panel-${tabId}`
}

export function tabId(id: string): string {
  return `tab-${id}`
}

/**
 * The tab pattern in full: a roving tabindex, arrow-key movement, and each tab
 * pointing at the panel it controls. Without aria-controls and a matching
 * tabpanel a screen-reader user activates a tab and is told nothing about what
 * changed.
 */
export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[]
  active: string
  onChange: (id: string) => void
}) {
  const move = (from: number, delta: number) => {
    const next = (from + delta + tabs.length) % tabs.length
    const target = tabs[next]
    if (target) onChange(target.id)
  }

  return (
    <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {tabs.map((tab, index) => {
        const selected = tab.id === active
        return (
          <button
            key={tab.id}
            id={tabId(tab.id)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={tabPanelId(tab.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') {
                event.preventDefault()
                move(index, 1)
              }
              if (event.key === 'ArrowLeft') {
                event.preventDefault()
                move(index, -1)
              }
              if (event.key === 'Home') {
                event.preventDefault()
                move(0, 0)
              }
              if (event.key === 'End') {
                event.preventDefault()
                move(tabs.length - 1, 0)
              }
            }}
            className={cn(
              '-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              selected
                ? 'border-brand text-fg'
                : 'border-transparent text-fg-muted hover:border-line-strong hover:text-fg',
            )}
          >
            {tab.label}
            {tab.count !== undefined ? (
              <span className="ref rounded-sm bg-surface-2 px-1 text-fg-muted">{tab.count}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

/** The region a tab controls. Rendered only while its tab is the active one. */
export function TabPanel({
  id,
  active,
  children,
  className,
}: {
  id: string
  active: string
  children: ReactNode
  className?: string
}) {
  if (id !== active) return null
  return (
    <div
      role="tabpanel"
      id={tabPanelId(id)}
      aria-labelledby={tabId(id)}
      tabIndex={-1}
      className={className}
    >
      {children}
    </div>
  )
}

export function useTabs(initial: string) {
  const [active, setActive] = useState(initial)
  return { active, setActive }
}

export function TabsProvider({
  value,
  children,
}: {
  value: TabsContextValue
  children: ReactNode
}) {
  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>
}

export function useTabsContext(): TabsContextValue {
  const context = useContext(TabsContext)
  if (!context) throw new Error('useTabsContext must be used inside TabsProvider')
  return context
}

/* ----------------------------------------------------------------- modal */

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * A modal dialog.
 *
 * Focus moves in on open, is trapped while open, and returns to whatever opened
 * the dialog on close; the page behind is scroll-locked. Several of these confirm
 * actions that send work back to a site or change a published record, so the
 * dialog has to actually hold the keyboard rather than merely look modal.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  width?: 'sm' | 'md' | 'lg'
}) {
  const panel = useRef<HTMLDivElement>(null)
  const restoreTo = useRef<HTMLElement | null>(null)
  const headingId = useId()

  useEffect(() => {
    if (!open) return

    restoreTo.current = document.activeElement as HTMLElement | null

    const focusables = () =>
      Array.from(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])

    // Prefer the first field over the close button, so typing can start at once.
    const first = focusables().find((node) => node.tagName !== 'BUTTON') ?? focusables()[0]
    ;(first ?? panel.current)?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return

      const nodes = focusables()
      if (nodes.length === 0) return
      const firstNode = nodes[0]
      const lastNode = nodes[nodes.length - 1]
      const activeInside = panel.current?.contains(document.activeElement)

      if (!activeInside) {
        event.preventDefault()
        firstNode?.focus()
        return
      }
      if (!event.shiftKey && document.activeElement === lastNode) {
        event.preventDefault()
        firstNode?.focus()
      }
      if (event.shiftKey && document.activeElement === firstNode) {
        event.preventDefault()
        lastNode?.focus()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey, true)

    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = previousOverflow
      restoreTo.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        className={cn(
          'w-full rounded-lg border border-line bg-surface shadow-float',
          width === 'sm' && 'max-w-sm',
          width === 'md' && 'max-w-lg',
          width === 'lg' && 'max-w-3xl',
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 id={headingId} className="text-md font-semibold text-fg">
              {title}
            </h2>
            {description ? <p className="mt-0.5 text-sm text-fg-muted">{description}</p> : null}
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            <X size={14} />
          </Button>
        </header>
        {children ? <div className="px-4 py-4">{children}</div> : null}
        {footer ? (
          <footer className="flex justify-end gap-2 border-t border-line bg-surface-2 px-4 py-3">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  )
}

/**
 * A button that opens a short list of actions.
 *
 * Replaces the pattern of using a <select> to fire an action: arrow-keying
 * through a select fires change on each option, which on the site record meant a
 * keyboard user exporting a confidential plan by accident.
 */
export function Menu({
  label,
  items,
  icon,
  align = 'right',
}: {
  label: string
  items: { key: string; label: string; onSelect: () => void; disabled?: boolean }[]
  icon?: ReactNode
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrap} className="relative">
      <Button icon={icon} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        {label}
      </Button>
      {open ? (
        <div
          role="menu"
          className={cn(
            'absolute z-40 mt-1 min-w-52 rounded-md border border-line bg-surface py-1 shadow-float',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
              className="block w-full px-3 py-1.5 text-left text-sm text-fg hover:bg-surface-2 disabled:cursor-not-allowed disabled:text-fg-subtle"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/* ---------------------------------------------------------------- notice */

export function Notice({
  tone = 'info',
  title,
  children,
  cite,
}: {
  tone?: Tone
  title: string
  children?: ReactNode
  cite?: string
}) {
  return (
    <div className={cn('rounded-md border px-3 py-2.5', TONE_SOFT[tone])}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold">{title}</p>
        {cite ? <Cite>{cite}</Cite> : null}
      </div>
      {children ? <div className="mt-1 text-sm text-fg-muted">{children}</div> : null}
    </div>
  )
}
