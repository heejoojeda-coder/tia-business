import { useEffect } from 'react'
import { AppProvider, useApp } from './context/AppContext'
import { PortalLayout } from './components/layout/PortalLayout'
import { LoginPage } from './pages/LoginPage'
import { PortalHub } from './pages/PortalHub'
import { PosModule } from './pages/PosModule'
import { FinanceModule } from './pages/FinanceModule'
import { HrModule } from './pages/HrModule'
import { SettingsPage } from './pages/SettingsPage'
import { setBrowserTabBrand } from './utils/tabBrandHelper'

function AppContent() {
  const { session, activeModule, canAccess } = useApp()

  const mod = !session ? 'login' : canAccess(activeModule) ? activeModule : 'hub'

  useEffect(() => {
    const titles: Record<string, string> = {
      login: 'HEEJOO JEDA — Masuk ke Portal Hub',
      hub: 'HEEJOO JEDA — Portal Hub Terpadu',
      pos: 'Kasir Penjualan — HEEJOO JEDA',
      finance: 'Manajemen Keuangan — HEEJOO JEDA',
      hr: 'Manajemen HRD — HEEJOO JEDA',
      settings: 'Pengaturan — HEEJOO JEDA',
    }
    setBrowserTabBrand(titles[mod] || 'HEEJOO JEDA — Portal Hub', '/icon-heejoo-jeda.jpg')
  }, [mod])

  if (!session) return <LoginPage />

  // Halaman depan Portal Hub tampil penuh seperti Annisa Portal Hub
  if (mod === 'hub') return <PortalHub />

  return (
    <PortalLayout>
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
