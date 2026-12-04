import { AppProvider, useApp } from './context/AppContext'
import { PortalLayout } from './components/layout/PortalLayout'
import { LoginPage } from './pages/LoginPage'
import { PortalHub } from './pages/PortalHub'
import { PosModule } from './pages/PosModule'
import { FinanceModule } from './pages/FinanceModule'
import { HrModule } from './pages/HrModule'
import { SettingsPage } from './pages/SettingsPage'

function AppContent() {
  const { session, activeModule, canAccess } = useApp()

  if (!session) return <LoginPage />

  const mod = canAccess(activeModule) ? activeModule : 'hub'

  return (
    <PortalLayout>
      {mod === 'hub' && <PortalHub />}
      {mod === 'pos' && <PosModule />}
      {mod === 'finance' && <FinanceModule />}
      {mod === 'hr' && <HrModule />}
      {mod === 'settings' && <SettingsPage />}
    </PortalLayout>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  )
}
