import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAppStore } from '@/store/useAppStore'
import { can, type Capability } from '@/lib/permissions'
import { AppShell } from '@/components/shell'
import SignIn from '@/pages/SignIn'
import Dashboard from '@/pages/Dashboard'
import Sites from '@/pages/Sites'
import SiteRecord from '@/pages/SiteRecord'
import PlanEditor from '@/pages/PlanEditor'
import Approval from '@/pages/Approval'
import Publish from '@/pages/Publish'
import Intake from '@/pages/Intake'
import ReviewQueue from '@/pages/ReviewQueue'
import OutstandingItems from '@/pages/OutstandingItems'
import Reviews from '@/pages/Reviews'
import RulesWorkbook from '@/pages/RulesWorkbook'
import Templates from '@/pages/Templates'
import RiskMethod from '@/pages/RiskMethod'
import AuditLog from '@/pages/AuditLog'
import SettingsPage from '@/pages/SettingsPage'
import Permissions from '@/pages/Permissions'
import NotFound from '@/pages/NotFound'

/**
 * Routes and the access guard.
 *
 * The guard is in front of the route as well as inside each page. A capability
 * check at one layer only is the shape of bug that leaks a confidential plan
 * while every individual file looks correct (IAM-04, IAM-05).
 */

function Guard({ capability, children }: { capability: Capability; children: ReactNode }) {
  const user = useAppStore((state) => state.currentUser)
  if (!can(user, capability)) {
    return (
      <NotFound
        title="You do not have access to this page"
        description="Access to plan content, approval, publishing and the framework is restricted by role. If you believe this is wrong, your identity-service group membership is what needs changing."
      />
    )
  }
  return <>{children}</>
}

/** A site manager has no estate-wide view, so home is their own site record. */
function Home() {
  const user = useAppStore((state) => state.currentUser)
  if (user && !can(user, 'view-reporting') && user.siteId) {
    return <Navigate to={`/sites/${user.siteId}`} replace />
  }
  return (
    <Guard capability="view-reporting">
      <Dashboard />
    </Guard>
  )
}

export default function App() {
  const currentUser = useAppStore((state) => state.currentUser)

  if (!currentUser) return <SignIn />

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Home />} />

        <Route path="/sites" element={<Sites />} />
        <Route path="/sites/:siteId" element={<SiteRecord />} />
        <Route path="/sites/:siteId/plan" element={<PlanEditor />} />
        <Route
          path="/sites/:siteId/approve"
          element={
            <Guard capability="approve-plan">
              <Approval />
            </Guard>
          }
        />
        <Route
          path="/sites/:siteId/publish"
          element={
            <Guard capability="publish-plan">
              <Publish />
            </Guard>
          }
        />

        <Route
          path="/intake"
          element={
            <Guard capability="upload-export">
              <Intake />
            </Guard>
          }
        />
        <Route
          path="/review-queue"
          element={
            <Guard capability="accept-assessment">
              <ReviewQueue />
            </Guard>
          }
        />
        <Route
          path="/outstanding"
          element={
            <Guard capability="view-reporting">
              <OutstandingItems />
            </Guard>
          }
        />
        <Route
          path="/reviews"
          element={
            <Guard capability="view-reporting">
              <Reviews />
            </Guard>
          }
        />

        <Route
          path="/rules"
          element={
            <Guard capability="view-all-sites">
              <RulesWorkbook />
            </Guard>
          }
        />
        <Route
          path="/templates"
          element={
            <Guard capability="view-all-sites">
              <Templates />
            </Guard>
          }
        />
        <Route
          path="/risk-method"
          element={
            <Guard capability="view-all-sites">
              <RiskMethod />
            </Guard>
          }
        />

        <Route
          path="/audit"
          element={
            <Guard capability="view-audit">
              <AuditLog />
            </Guard>
          }
        />
        <Route path="/permissions" element={<Permissions />} />
        <Route
          path="/settings"
          element={
            <Guard capability="change-settings">
              <SettingsPage />
            </Guard>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppShell>
  )
}
