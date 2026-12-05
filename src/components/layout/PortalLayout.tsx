import React, { useState } from 'react'
import {
  Cloud,
  CloudOff,
  HardDrive,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShoppingCart,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { ROLE_LABELS } from '../../data/seedData'
import { ModuleKey, UserRole } from '../../types'

interface NavItem {
  key: ModuleKey
  label: string
  shortLabel: string
  icon: React.ReactNode
}

const NAV_ITEMS: NavItem[] = [
  { key: 'hub', label: 'Portal Hub', shortLabel: 'Hub', icon: <LayoutGrid className="w-5 h-5" /> },
  {
    key: 'pos',
    label: 'Kasir Penjualan',
    shortLabel: 'Kasir',
    icon: <ShoppingCart className="w-5 h-5" />,
  },
  {
    key: 'finance',
    label: 'Manajemen Keuangan',
    shortLabel: 'Keuangan',
    icon: <Wallet className="w-5 h-5" />,
  },
  {
    key: 'hr',
    label: 'Kepegawaian (HRD)',
    shortLabel: 'HRD',
    icon: <Users className="w-5 h-5" />,
  },
  {
    key: 'settings',
    label: 'Pengaturan & Sheets',
    shortLabel: 'Pengaturan',
    icon: <Settings className="w-5 h-5" />,
  },
]

export const PortalLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    session,
    activeModule,
    setActiveModule,
    canAccess,
    logout,
    switchDemoRole,
    syncStatus,
    syncNow,
  } = useApp()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  if (!session) return null

  const visibleNav = NAV_ITEMS.filter((item) => canAccess(item.key))

  const renderSyncBadge = () => {
    if (session.mode === 'demo') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
          <HardDrive className="w-3.5 h-3.5 text-slate-500" />
          <span className="hidden sm:inline">Mode Lokal / Demo</span>
        </span>
      )
    }

    if (syncStatus === 'syncing') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span className="hidden sm:inline">Menyinkronkan Sheets...</span>
        </span>
      )
    }

    if (syncStatus === 'error') {
      return (
        <button
          onClick={syncNow}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
          title="Klik untuk coba sinkronisasi ulang"
        >
          <CloudOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sheets Gagal • Coba Lagi</span>
        </button>
      )
    }

    return (
      <button
        onClick={syncNow}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
        title="Klik untuk muat data terbaru dari Google Sheets"
      >
        <Cloud className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Google Sheets Tersinkron</span>
        <RefreshCw className="w-3 h-3 opacity-70" />
      </button>
    )
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#071f1a] text-slate-200 shrink-0 no-print">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-emerald-900/50">
          <div className="w-9 h-9 rounded-xl bg-white overflow-hidden flex items-center justify-center shadow-sm shrink-0">
            <img
              src="/icon-heejoo-jeda.jpg"
              alt="Logo Heejoo Jeda"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-white truncate">{db.settings.businessName}</div>
            <div className="text-[11px] text-emerald-300/75 truncate">HEEJOO JEDA • Portal Hub</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {visibleNav.map((item) => {
            const active = activeModule === item.key
            return (
              <button
                key={item.key}
                onClick={() => setActiveModule(item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-100/80 hover:bg-emerald-900/50 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        {/* Demo Quick Role Switcher */}
        {session.mode === 'demo' && (
          <div className="p-3 mx-3 mb-2 rounded-xl bg-slate-800/80 border border-slate-700">
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Simulasi Role (Mode Demo)
            </label>
            <select
              value={session.user.role}
              onChange={(e) => switchDemoRole(e.target.value as UserRole)}
              className="w-full text-xs bg-slate-900 text-white border border-slate-700 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="owner">Owner / Admin</option>
              <option value="kasir">Kasir</option>
              <option value="keuangan">Staf Keuangan</option>
              <option value="hrd">HRD / Kepegawaian</option>
            </select>
          </div>
        )}

        {/* User Footer */}
        <div className="p-3 border-t border-slate-800">
          <div className="flex items-center gap-3 px-2 py-1.5">
            {session.user.avatar ? (
              <img
                src={session.user.avatar}
                alt={session.user.name}
                className="w-9 h-9 rounded-full object-cover border border-slate-700"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold text-sm border border-indigo-500/30">
                {session.user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{session.user.name}</div>
              <div className="text-[11px] text-indigo-300 truncate">
                {ROLE_LABELS[session.user.role]}
              </div>
            </div>
            <button
              onClick={logout}
              title="Keluar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#071f1a] text-slate-200 flex flex-col h-full shadow-2xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-emerald-900/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white overflow-hidden flex items-center justify-center">
                  <img
                    src="/icon-heejoo-jeda.jpg"
                    alt="Logo Heejoo Jeda"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="font-bold text-sm text-white">{db.settings.businessName}</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {visibleNav.map((item) => {
                const active = activeModule === item.key
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setActiveModule(item.key)
                      setMobileMenuOpen(false)
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'bg-emerald-600 text-white' : 'text-emerald-100/80 hover:bg-emerald-900/50'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">{session.user.name}</div>
                <div className="text-[11px] text-indigo-300">{ROLE_LABELS[session.user.role]}</div>
              </div>
              <button
                onClick={logout}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-rose-300 hover:bg-slate-700"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base lg:text-lg font-bold text-slate-900">
                {NAV_ITEMS.find((i) => i.key === activeModule)?.label || 'Portal Hub'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {renderSyncBadge()}
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {ROLE_LABELS[session.user.role]}
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}
