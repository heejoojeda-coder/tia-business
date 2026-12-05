import { useEffect, useState } from 'react'
import { AppProvider, useApp } from './context/AppContext'
import { PortalLayout } from './components/layout/PortalLayout'
import { LoginPage } from './pages/LoginPage'
import { PortalHub } from './pages/PortalHub'
import { PosModule } from './pages/PosModule'
import { FinanceModule } from './pages/FinanceModule'
import { HrModule } from './pages/HrModule'
import { SettingsPage } from './pages/SettingsPage'
import { ModuleKey } from './types'
import { setBrowserTabBrand } from './utils/tabBrandHelper'

function AppContent() {
  const { session, activeModule, setActiveModule, canAccess } = useApp()
  const [showLogin, setShowLogin] = useState(false)
  const [pendingModule, setPendingModule] = useState<ModuleKey | null>(null)

  // Saat user berhasil login, arahkan ke modul yang sebelumnya diklik (jika punya akses)
  useEffect(() => {
    if (session && showLogin) {
      if (pendingModule && pendingModule !== 'hub' && canAccess(pendingModule)) {
        setActiveModule(pendingModule)
      } else {
        setActiveModule('hub')
      }
      setShowLogin(false)
      setPendingModule(null)
    }
  }, [session, showLogin, pendingModule, canAccess, setActiveModule])

  const viewKey =
    !session && showLogin
      ? 'login'
      : !session
      ? 'hub'
      : canAccess(activeModule)
      ? activeModule
      : 'hub'

  useEffect(() => {
    const titles: Record<string, string> = {
      login: 'TIA BUSINESS HUB — Masuk ke Portal',
      hub: 'TIA BUSINESS HUB',
      pos: 'Kasir — TIA BUSINESS HUB',
      finance: 'Manajemen Keuangan — TIA BUSINESS HUB',
      hr: 'Manajemen HRD — TIA BUSINESS HUB',
      settings: 'Pengaturan — TIA BUSINESS HUB',
    }
    setBrowserTabBrand(titles[viewKey] || 'TIA BUSINESS HUB', '/icon-heejoo-jeda.png')
  }, [viewKey])

  const handleOpenLogin = (targetModule?: ModuleKey) => {
    setPendingModule(targetModule && targetModule !== 'hub' ? targetModule : null)
    setShowLogin(true)
  }

  const handleBackToHub = () => {
    setShowLogin(false)
    setPendingModule(null)
  }

  // Jika belum login dan user mengklik modul atau tombol Masuk -> tampilkan LoginPage
  if (!session && showLogin) {
    return <LoginPage onBackToHub={handleBackToHub} targetModule={pendingModule} />
  }

  // Halaman depan default (sebelum maupun sesudah login) adalah TIA BUSINESS HUB
  if (!session || viewKey === 'hub') {
    return <PortalHub onRequireLogin={handleOpenLogin} />
  }

  return (
    <PortalLayout>
      {viewKey === 'pos' && <PosModule />}
      {viewKey === 'finance' && <FinanceModule />}
      {viewKey === 'hr' && <HrModule />}
      {viewKey === 'settings' && <SettingsPage />}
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
