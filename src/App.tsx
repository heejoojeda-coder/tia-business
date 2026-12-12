import { useCallback, useEffect, useRef, useState } from 'react'
import { AppProvider, useApp } from './context/AppContext'
import { PortalLayout } from './components/layout/PortalLayout'
import { MobileShellLayout } from './components/mobile/MobileShellLayout'
import { MobilePosDashboard } from './components/mobile/MobilePosDashboard'
import { MobileFinanceDashboard } from './components/mobile/MobileFinanceDashboard'
import { MobileHrDashboard } from './components/mobile/MobileHrDashboard'
import { LoginPage } from './pages/LoginPage'
import { PortalHub } from './pages/PortalHub'
import { PosModule } from './pages/PosModule'
import { FinanceModule } from './pages/FinanceModule'
import { HrModule } from './pages/HrModule'
import { SettingsPage } from './pages/SettingsPage'
import { AppToastStack } from './components/AppToastStack'
import { useMobileAppMode } from './hooks/useMobileAppMode'
import { ModuleKey } from './types'
import { setBrowserTabBrand } from './utils/tabBrandHelper'

interface NavHistoryEntry {
  view: 'hub' | 'login' | 'module'
  module: ModuleKey
  subPage: string
  targetModule?: ModuleKey | null
}

function getDefaultSubPage(mod: ModuleKey): string {
  switch (mod) {
    case 'pos':
      return 'dashboard'
    case 'finance':
      return 'dashboard'
    case 'hr':
      return 'dashboard'
    case 'settings':
      return 'general'
    default:
      return ''
  }
}

function entryToHash(e: NavHistoryEntry): string {
  if (e.view === 'login') return e.targetModule ? `#/login/${e.targetModule}` : '#/login'
  if (e.view === 'module' && e.module !== 'hub') {
    return `#/${e.module}/${e.subPage || getDefaultSubPage(e.module)}`
  }
  return '#/hub'
}

function AppContent() {
  const { session, activeModule, setActiveModule, canAccess, myTodayAttendance, needsClockInForPos } =
    useApp()
  const { isMobileApp } = useMobileAppMode()

  const [navState, setNavState] = useState<NavHistoryEntry>({
    view: 'hub',
    module: 'hub',
    subPage: '',
    targetModule: null,
  })
  const [deniedModule, setDeniedModule] = useState<ModuleKey | null>(null)
  const [clockInGateForPos, setClockInGateForPos] = useState(false)
  const historyDepthRef = useRef(0)

  const pushNav = useCallback(
    (next: NavHistoryEntry, replace = false) => {
      setNavState(next)
      setActiveModule(next.view === 'module' ? next.module : 'hub')
      const hash = entryToHash(next)
      try {
        if (replace) {
          window.history.replaceState(next, '', hash)
        } else {
          window.history.pushState(next, '', hash)
          historyDepthRef.current += 1
        }
      } catch {
        // ignore sandboxed history errors
      }
    },
    [setActiveModule]
  )

  // Inisialisasi state history awal
  useEffect(() => {
    const initial: NavHistoryEntry = {
      view: 'hub',
      module: 'hub',
      subPage: '',
      targetModule: null,
    }
    try {
      window.history.replaceState(initial, '', '#/hub')
    } catch {
      // ignore
    }
  }, [])

  // Listener tombol Back / Forward browser agar selalu kembali ke halaman sebelumnya
  useEffect(() => {
    const handlePopState = (ev: PopStateEvent) => {
      const state = ev.state as NavHistoryEntry | null
      if (state && state.view) {
        if (historyDepthRef.current > 0) historyDepthRef.current -= 1
        // Cegah bypass kunci Clock-In/Clock-Out POS lewat tombol Back/Forward browser
        if (state.view === 'module' && state.module === 'pos' && needsClockInForPos) {
          setClockInGateForPos(true)
          const hubEntry: NavHistoryEntry = {
            view: 'hub',
            module: 'hub',
            subPage: '',
            targetModule: null,
          }
          setNavState(hubEntry)
          setActiveModule('hub')
          try {
            window.history.replaceState(hubEntry, '', '#/hub')
          } catch {
            // ignore
          }
          return
        }
        setNavState(state)
        setActiveModule(state.view === 'module' ? state.module : 'hub')
      } else {
        setNavState({ view: 'hub', module: 'hub', subPage: '', targetModule: null })
        setActiveModule('hub')
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [setActiveModule, needsClockInForPos])

  // Saat user berhasil login dari LoginPage, arahkan ke modul yang diklik (atau tampilkan pop-up jika role tidak sesuai)
  useEffect(() => {
    if (session && navState.view === 'login') {
      const target = navState.targetModule
      if (target && target !== 'hub') {
        if (canAccess(target)) {
          if (target === 'pos' && needsClockInForPos) {
            setClockInGateForPos(true)
            pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null }, true)
            return
          }
          pushNav(
            {
              view: 'module',
              module: target,
              subPage: getDefaultSubPage(target),
              targetModule: null,
            },
            true
          )
        } else {
          setDeniedModule(target)
          pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null }, true)
        }
      } else {
        pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null }, true)
      }
    }
  }, [session, navState.view, navState.targetModule, canAccess, needsClockInForPos, pushNav])

  // Jika user logout saat berada di dalam modul -> kembali ke Portal Hub
  useEffect(() => {
    if (!session && navState.view === 'module') {
      pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null }, true)
    }
  }, [session, navState.view, pushNav])

  const canOpenView = (mod: ModuleKey) => mod === 'settings' || canAccess(mod)

  // Jika user mengubah role di Mode Demo dan role baru tidak punya akses ke modul aktif -> kembali ke hub + pop-up
  useEffect(() => {
    if (session && navState.view === 'module' && !canOpenView(navState.module)) {
      setDeniedModule(navState.module)
      pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null }, true)
    } else if (
      session &&
      navState.view === 'module' &&
      navState.module === 'pos' &&
      needsClockInForPos &&
      !myTodayAttendance?.checkOut
    ) {
      setClockInGateForPos(true)
      pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null }, true)
    }
  }, [
    session,
    navState.view,
    navState.module,
    canAccess,
    needsClockInForPos,
    myTodayAttendance?.checkOut,
    pushNav,
  ])

  const effectiveView =
    !session && navState.view === 'login'
      ? 'login'
      : session && navState.view === 'module' && canOpenView(navState.module)
      ? navState.module
      : 'hub'

  // Pastikan activeModule di AppContext selalu sinkron dengan effectiveView (mencegah layar putih saat switchDemoRole / loginGoogle)
  useEffect(() => {
    const syncedModule: ModuleKey = effectiveView === 'login' ? 'hub' : effectiveView
    if (activeModule !== syncedModule) {
      setActiveModule(syncedModule)
    }
  }, [effectiveView, activeModule, setActiveModule])

  useEffect(() => {
    // Saat di halaman login, biarkan LoginPage mengatur judul tab spesifik modul
    if (effectiveView === 'login') return
    const titles: Record<string, string> = {
      hub: 'TIA BUSINESS HUB',
      pos: 'Kasir | TIA BUSINESS HUB',
      finance: 'Manajemen Keuangan | TIA BUSINESS HUB',
      hr: 'Manajemen HRD | TIA BUSINESS HUB',
      settings: 'Pengaturan | TIA BUSINESS HUB',
    }
    setBrowserTabBrand(titles[effectiveView] || 'TIA BUSINESS HUB', '/icon-heejoo-jeda.png')
  }, [effectiveView])

  const handleOpenLogin = (targetModule?: ModuleKey) => {
    pushNav({
      view: 'login',
      module: 'hub',
      subPage: '',
      targetModule: targetModule && targetModule !== 'hub' ? targetModule : null,
    })
  }

  const handleOpenModule = (mod: ModuleKey, subPage?: string) => {
    if (mod === 'hub') {
      pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null })
      return
    }
    if (!canOpenView(mod)) {
      setDeniedModule(mod)
      return
    }
    if (mod === 'pos' && needsClockInForPos) {
      setClockInGateForPos(true)
      return
    }
    pushNav({
      view: 'module',
      module: mod,
      subPage: subPage || getDefaultSubPage(mod),
      targetModule: null,
    })
  }

  const handleSelectSubPage = (subKey: string) => {
    if (navState.subPage === subKey) return
    pushNav({
      view: 'module',
      module: activeModule,
      subPage: subKey,
      targetModule: null,
    })
  }

  const handleBack = () => {
    if (historyDepthRef.current > 0) {
      window.history.back()
    } else {
      pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null })
    }
  }

  const handleBackToHub = () => {
    pushNav({ view: 'hub', module: 'hub', subPage: '', targetModule: null })
  }

  if (!session && navState.view === 'login') {
    return <LoginPage onBackToHub={handleBack} targetModule={navState.targetModule} />
  }

  if (!session || effectiveView === 'hub') {
    return (
      <PortalHub
        onRequireLogin={handleOpenLogin}
        onOpenModule={handleOpenModule}
        deniedModule={deniedModule}
        onClearDenied={() => setDeniedModule(null)}
        clockInGateForPos={clockInGateForPos}
        onCompleteClockInGate={() => {
          setClockInGateForPos(false)
          pushNav({
            view: 'module',
            module: 'pos',
            subPage: getDefaultSubPage('pos'),
            targetModule: null,
          })
        }}
        onCancelClockInGate={() => setClockInGateForPos(false)}
      />
    )
  }

  const currentSubPage = navState.subPage || getDefaultSubPage(activeModule)

  const moduleBody = (
    <>
      {effectiveView === 'pos' &&
        (isMobileApp && currentSubPage === 'dashboard' ? (
          <MobilePosDashboard
            onNavigateSubPage={handleSelectSubPage}
          />
        ) : (
          <PosModule
            activeSubPage={currentSubPage || 'dashboard'}
            onNavigateSubPage={handleSelectSubPage}
          />
        ))}
      {effectiveView === 'finance' &&
        (isMobileApp && currentSubPage === 'dashboard' ? (
          <MobileFinanceDashboard
            onNavigateSubPage={handleSelectSubPage}
          />
        ) : (
          <FinanceModule
            activeSubPage={currentSubPage || 'dashboard'}
            onNavigateSubPage={handleSelectSubPage}
          />
        ))}
      {effectiveView === 'hr' &&
        (isMobileApp && currentSubPage === 'dashboard' ? (
          <MobileHrDashboard
            onNavigateSubPage={handleSelectSubPage}
          />
        ) : (
          <HrModule
            activeSubPage={currentSubPage || 'dashboard'}
            onNavigateSubPage={handleSelectSubPage}
          />
        ))}
      {effectiveView === 'settings' && <SettingsPage />}
    </>
  )

  if (isMobileApp) {
    return (
      <MobileShellLayout
        activeSubPage={navState.subPage || getDefaultSubPage(activeModule)}
        onSelectSubPage={handleSelectSubPage}
        onBack={handleBack}
        onBackToHub={handleBackToHub}
        onOpenModule={handleOpenModule}
      >
        {moduleBody}
      </MobileShellLayout>
    )
  }

  return (
    <PortalLayout
      activeSubPage={navState.subPage || getDefaultSubPage(activeModule)}
      onSelectSubPage={handleSelectSubPage}
      onBack={handleBack}
      onBackToHub={handleBackToHub}
      onOpenSettings={() => handleOpenModule('settings')}
    >
      {moduleBody}
    </PortalLayout>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
      <AppToastStack />
    </AppProvider>
  )
}
