import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  BookOpenCheck,
  CalendarClock,
  CircleAlert,
  ClipboardCheck,
  FileStack,
  Gauge,
  Inbox,
  KeyRound,
  LayoutTemplate,
  ListChecks,
  LogOut,
  Menu as MenuIcon,
  Moon,
  PencilLine,
  ScrollText,
  Settings2,
  ShieldCheck,
  Sun,
  Upload,
  Warehouse,
  X,
} from 'lucide-react'
import { useAppStore, type Toast } from '@/store/useAppStore'
import { ROLE_LABEL, can, type Capability } from '@/lib/permissions'
import { cn } from '@/lib/util'
import { Badge, Button, toneSoft } from './ui'

/**
 * The application shell.
 *
 * Three things sit permanently in view because they change how a reader should
 * treat what is on screen: the classification of the material, the environment
 * it came from, and the role acting. A published plan is confidential and holds
 * a consolidated account of where the estate's security is weak, so none of the
 * three is safe to leave implicit.
 *
 * The sidebar is persistent from 1024px and off-canvas below it. Stage 6 is done
 * by a site manager across several days between other duties, which is not
 * reliably at a desk, and a fixed 248px rail on a phone left the content column
 * too narrow to use.
 */

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  capability?: Capability
  end?: boolean
}

interface NavGroup {
  key: string
  label: string
  items: NavItem[]
}

const ICON = 15

const GROUPS: NavGroup[] = [
  {
    key: 'estate',
    label: 'Estate',
    items: [
      { to: '/', label: 'Reporting', icon: <Gauge size={ICON} />, capability: 'view-reporting', end: true },
      // Gated: for a site manager this register holds exactly their own site, so
      // it duplicated "My site record" and told them nothing.
      { to: '/sites', label: 'Sites', icon: <Warehouse size={ICON} />, capability: 'view-all-sites' },
      {
        to: '/outstanding',
        label: 'Outstanding items',
        icon: <CircleAlert size={ICON} />,
        capability: 'view-reporting',
      },
      {
        to: '/reviews',
        label: 'Reviews',
        icon: <CalendarClock size={ICON} />,
        capability: 'view-reporting',
      },
    ],
  },
  {
    key: 'work',
    label: 'Daily work',
    items: [
      {
        to: '/review-queue',
        label: 'Assessment review',
        icon: <Inbox size={ICON} />,
        capability: 'accept-assessment',
      },
      {
        to: '/intake',
        label: 'Answer intake',
        icon: <Upload size={ICON} />,
        capability: 'upload-export',
      },
    ],
  },
  {
    key: 'framework',
    label: 'Framework',
    items: [
      {
        to: '/rules',
        label: 'Rules workbook',
        icon: <BookOpenCheck size={ICON} />,
        capability: 'view-all-sites',
      },
      {
        to: '/templates',
        label: 'Templates',
        icon: <LayoutTemplate size={ICON} />,
        capability: 'view-all-sites',
      },
      {
        to: '/risk-method',
        label: 'Risk method',
        icon: <ListChecks size={ICON} />,
        capability: 'view-all-sites',
      },
    ],
  },
  {
    key: 'governance',
    label: 'Governance',
    items: [
      { to: '/audit', label: 'Activity record', icon: <ScrollText size={ICON} />, capability: 'view-audit' },
      { to: '/permissions', label: 'Roles and access', icon: <KeyRound size={ICON} /> },
      { to: '/settings', label: 'Settings', icon: <Settings2 size={ICON} />, capability: 'change-settings' },
    ],
  },
]

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm transition-colors',
    isActive
      ? 'bg-brand-soft font-medium text-brand'
      : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
  )

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const user = useAppStore((state) => state.currentUser)

  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.capability || can(user, item.capability)),
  })).filter((group) => group.items.length > 0)

  const isSiteManager = user?.role === 'site-manager' && Boolean(user.siteId)

  return (
    <>
      <Link to="/" className="flex items-center gap-2.5 px-1" onClick={onNavigate}>
        <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-brand text-brand-fg">
          <ShieldCheck size={17} />
        </span>
        <span className="min-w-0">
          <span className="block text-sm leading-tight font-semibold text-fg">
            Security Management Plan
          </span>
          <span className="block text-2xs tracking-wide text-fg-subtle uppercase">
            Automation · Phase 1
          </span>
        </span>
      </Link>

      {/*
        A site manager's whole job is two things: finish the draft, and close what
        the site still owes. The navigation says so, rather than making them find
        both inside a record.
      */}
      {isSiteManager ? (
        <div className="flex flex-col gap-1">
          <p className="eyebrow px-1">My site</p>
          <NavLink to={`/sites/${user.siteId}`} end className={navLinkClass} onClick={onNavigate}>
            <ClipboardCheck size={ICON} />
            My site record
          </NavLink>
          <NavLink to={`/sites/${user.siteId}/plan`} className={navLinkClass} onClick={onNavigate}>
            <PencilLine size={ICON} />
            My plan
          </NavLink>
          <NavLink
            to={`/sites/${user.siteId}?tab=outstanding`}
            className={navLinkClass}
            onClick={onNavigate}
          >
            <CircleAlert size={ICON} />
            What I still owe
          </NavLink>
        </div>
      ) : null}

      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-1">
          <p className="eyebrow px-1">{group.label}</p>
          {group.items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={navLinkClass}
              onClick={onNavigate}
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </div>
      ))}

      <div className="mt-auto px-1">
        <p className="text-2xs leading-relaxed text-fg-subtle">
          Plans are classified <strong className="text-fg-muted">Confidential</strong> and handled
          under the Toll Group Acceptable Use of Information Systems Policy.
        </p>
      </div>
    </>
  )
}

function Sidebar() {
  return (
    <nav
      aria-label="Main"
      className="hidden w-62 shrink-0 flex-col gap-5 overflow-y-auto border-r border-line bg-surface px-3 py-4 lg:flex"
    >
      <SidebarContent />
    </nav>
  )
}

function MobileSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <button
        type="button"
        aria-label="Close the menu"
        className="absolute inset-0 h-full w-full bg-black/60"
        onClick={onClose}
      />
      <nav
        aria-label="Main"
        className="relative flex h-full w-72 max-w-[85vw] flex-col gap-5 overflow-y-auto border-r border-line bg-surface px-3 py-4 shadow-float"
      >
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" aria-label="Close the menu" onClick={onClose}>
            <X size={14} />
          </Button>
        </div>
        <SidebarContent onNavigate={onClose} />
      </nav>
    </div>
  )
}

function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { currentUser, users, signIn, signOut, theme, setTheme, settings } = useAppStore()

  const environmentTone =
    settings.environment === 'live' ? 'risk' : settings.environment === 'test' ? 'warn' : 'neutral'

  return (
    <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          aria-label="Open the menu"
          className="lg:hidden"
          onClick={onOpenMenu}
        >
          <MenuIcon size={16} />
        </Button>
        {/*
          Classification stays at every width. The environment badge steps aside on
          a phone, where three badges and the role selector could not share the bar.
        */}
        <Badge tone="risk">Confidential</Badge>
        <span className="hidden sm:inline-flex">
          <Badge tone={environmentTone}>{settings.environment} environment</Badge>
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {/*
          In production a user's role follows from their identity-service group
          membership and cannot be chosen here (PRD §6, item 8). This selector
          exists so the four roles and their boundaries can be demonstrated, and
          it is labelled as such rather than passing for a real control.
        */}
        <label className="flex items-center gap-1.5">
          <span className="eyebrow hidden md:inline">Acting as</span>
          <select
            aria-label="Acting as"
            value={currentUser?.id ?? ''}
            onChange={(event) => signIn(event.target.value)}
            className="h-7 max-w-40 rounded-sm border border-line bg-surface px-1.5 text-xs text-fg focus:border-brand focus:outline-none sm:max-w-none"
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} — {ROLE_LABEL[user.role]}
              </option>
            ))}
          </select>
        </label>

        <Button
          variant="ghost"
          size="sm"
          aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </Button>

        <Button variant="ghost" size="sm" icon={<LogOut size={14} />} onClick={signOut}>
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </header>
  )
}

/** Successes clear themselves; problems stay until they are read and dismissed. */
const AUTO_DISMISS_MS = 5000
const STACK_LIMIT = 3

function ToastRow({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const persistent = toast.tone === 'risk' || toast.tone === 'warn'

  useEffect(() => {
    if (persistent) return
    const timer = setTimeout(onDismiss, AUTO_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [persistent, onDismiss])

  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto flex items-start justify-between gap-3 rounded-md border px-3 py-2 shadow-float',
        toneSoft(toast.tone),
      )}
    >
      <p className="text-sm">{toast.message}</p>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="shrink-0 text-fg-subtle hover:text-fg"
      >
        <X size={13} />
      </button>
    </div>
  )
}

/**
 * Notifications.
 *
 * These used to accumulate for the life of the session: completing fourteen
 * clauses left fourteen permanent panels stacked over the content they were
 * reporting on. Successes now clear themselves, failures persist until read, and
 * the stack is capped so it can never bury the page.
 */
function Toasts() {
  const { toasts, dismissToast } = useAppStore()
  if (toasts.length === 0) return null

  const visible = toasts.slice(-STACK_LIMIT)
  const hidden = toasts.length - visible.length

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-88 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {hidden > 0 ? (
        <p className="pointer-events-auto self-end rounded-sm border border-line bg-surface px-2 py-0.5 text-2xs text-fg-muted shadow-card">
          {hidden} earlier {hidden === 1 ? 'message' : 'messages'}
        </p>
      ) : null}
      {visible.map((toast) => (
        <ToastRow key={toast.id} toast={toast} onDismiss={() => dismissToast(toast.id)} />
      ))}
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const theme = useAppStore((state) => state.theme)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // A route change closes the drawer, so navigating on a phone does not leave it
  // covering the page it just opened.
  useEffect(() => setMenuOpen(false), [location.pathname])

  return (
    <div className="flex h-screen overflow-hidden bg-ground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-sm focus:border focus:border-brand focus:bg-surface focus:px-3 focus:py-1.5 focus:text-sm focus:font-medium focus:text-fg"
      >
        Skip to content
      </a>
      <Sidebar />
      <MobileSidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMenuOpen(true)} />
        <main id="main" className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-350 px-4 py-5 sm:px-5">{children}</div>
        </main>
      </div>
      <Toasts />
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
}) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
        <h1 className="text-2xl text-fg">{title}</h1>
        {description ? <p className="mt-1.5 text-md text-fg-muted">{description}</p> : null}
        {meta ? <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div> : null}
      </div>
      {/*
        No shrink-0: with three actions on a narrow screen the cluster could not
        give way, so it pushed the page sideways instead of wrapping.
      */}
      {actions ? <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

/** Two-column record layout: the work, and the evidence beside it. */
export function RecordLayout({
  children,
  aside,
}: {
  children: ReactNode
  aside: ReactNode
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
      <aside className="flex flex-col gap-5">{aside}</aside>
    </div>
  )
}

export { FileStack }
