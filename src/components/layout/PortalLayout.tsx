import React, { useState } from 'react'
import {
  ArrowLeft,
  Banknote,
  BarChart3,
  Calculator,
  CalendarCheck,
  Cloud,
  CloudOff,
  HardDrive,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Menu,
  Package,
  PiggyBank,
  RefreshCw,
  Settings,
  ShoppingCart,
  TrendingUp,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { ROLE_LABELS } from '../../data/seedData'
import { ModuleKey, UserRole } from '../../types'

export interface SidebarSubItem {
  key: string
  label: string
  icon: React.ReactNode
}

export interface SidebarMenuItem {
  key: string
  label: string
  icon: React.ReactNode
  children?: SidebarSubItem[]
}

const MODULE_META: Record<
  Exclude<ModuleKey, 'hub'>,
  {
    title: string
    subtitle: string
    iconSrc: string
    sidebarBg?: string
    menus: SidebarMenuItem[]
  }
> = {
  pos: {
    title: 'HEEJOO JEDA KASIR',
    subtitle: 'POS & Penjualan',
    iconSrc: '/icon-kasir.png',
    sidebarBg: '/bg-sidebar-kasir.jpg',
    menus: [
      { key: 'dashboard', label: 'Dashboard Kasir', icon: <LayoutDashboard className="w-4 h-4" /> },
      { key: 'pos', label: 'Kasir POS', icon: <ShoppingCart className="w-4 h-4" /> },
      {
        key: 'menu',
        label: 'Menu & HPP',
        icon: <UtensilsCrossed className="w-4 h-4" />,
        children: [
          {
            key: 'menu:daftar',
            label: 'Daftar Menu & HPP',
            icon: <List className="w-3.5 h-3.5" />,
          },
          {
            key: 'menu:bahan',
            label: 'Master Bahan Baku',
            icon: <Package className="w-3.5 h-3.5" />,
          },
          {
            key: 'menu:simulasi',
            label: 'Simulator HPP',
            icon: <Calculator className="w-3.5 h-3.5" />,
          },
        ],
      },
      { key: 'reports', label: 'Laporan & Riwayat', icon: <TrendingUp className="w-4 h-4" /> },
    ],
  },
  finance: {
    title: 'MANAJEMEN KEUANGAN',
    subtitle: 'Arus Kas & Laba Rugi',
    iconSrc: '/icon-keuangan.png',
    sidebarBg: '/bg-sidebar-keuangan.jpg',
    menus: [
      { key: 'dashboard', label: 'Ringkasan Keuangan', icon: <LayoutDashboard className="w-4 h-4" /> },
      { key: 'transactions', label: 'Mutasi Transaksi', icon: <List className="w-4 h-4" /> },
      { key: 'accounts', label: 'Rekening & Kas', icon: <Landmark className="w-4 h-4" /> },
      { key: 'budget', label: 'Anggaran Bulanan', icon: <PiggyBank className="w-4 h-4" /> },
      { key: 'report', label: 'Laporan Laba Rugi', icon: <BarChart3 className="w-4 h-4" /> },
    ],
  },
  hr: {
    title: 'MANAJEMEN HRD',
    subtitle: 'Pegawai, Absensi & Gaji',
    iconSrc: '/icon-hrd.png',
    sidebarBg: '/bg-sidebar-hrd.jpg',
    menus: [
      { key: 'employees', label: 'Data Pegawai', icon: <Users className="w-4 h-4" /> },
      { key: 'attendance', label: 'Absensi Harian', icon: <CalendarCheck className="w-4 h-4" /> },
      { key: 'payroll', label: 'Penggajian & Slip', icon: <Banknote className="w-4 h-4" /> },
    ],
  },
  settings: {
    title: 'PENGATURAN SISTEM',
    subtitle: 'Konfigurasi & User',
    iconSrc: '/icon-heejoo-jeda.png',
    menus: [
      { key: 'general', label: 'Pengaturan & User', icon: <Settings className="w-4 h-4" /> },
    ],
  },
}

interface PortalLayoutProps {
  activeSubPage: string
  onSelectSubPage: (subKey: string) => void
  onBack: () => void
  onBackToHub: () => void
  children: React.ReactNode
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  activeSubPage,
  onSelectSubPage,
  onBack,
  onBackToHub,
  children,
}) => {
  const {
    session,
    activeModule,
    logout,
    switchDemoRole,
    syncStatus,
    syncNow,
  } = useApp()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  if (!session || activeModule === 'hub') return null

  const meta = MODULE_META[activeModule]

  const getActiveLabel = () => {
    for (const m of meta.menus) {
      if (m.key === activeSubPage) return m.label
      if (m.children) {
        const sub = m.children.find((c) => c.key === activeSubPage)
        if (sub) return `${m.label} • ${sub.label}`
      }
    }
    return meta.title
  }

  const renderNavItems = (closeMobile?: () => void) => (
    <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
      <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300/60">
        Menu Modul
      </div>
      {meta.menus.map((item) => {
        const isParentActive =
          activeSubPage === item.key ||
          (item.children?.some((c) => c.key === activeSubPage) ?? false)

        return (
          <div key={item.key} className="space-y-1">
            <button
              type="button"
              onClick={() => {
                onSelectSubPage(item.children ? item.children[0].key : item.key)
                closeMobile?.()
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                isParentActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-emerald-100/80 hover:bg-emerald-900/50 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>

            {/* Sub-menu khusus modul aktif */}
            {item.children && (
              <div className="ml-4 pl-3 border-l border-emerald-800/60 space-y-1">
                {item.children.map((sub) => {
                  const subActive = activeSubPage === sub.key
                  return (
                    <button
                      key={sub.key}
                      type="button"
                      onClick={() => {
                        onSelectSubPage(sub.key)
                        closeMobile?.()
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        subActive
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30'
                          : 'text-emerald-200/65 hover:bg-emerald-900/40 hover:text-white'
                      }`}
                    >
                      {sub.icon}
                      <span className="truncate">{sub.label}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )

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
          <span className="hidden sm:inline">Menyinkronkan...</span>
        </span>
      )
    }

    if (syncStatus === 'error') {
      return (
        <button
          onClick={syncNow}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
        >
          <CloudOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sinkron Gagal • Coba Lagi</span>
        </button>
      )
    }

    return (
      <button
        onClick={syncNow}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
      >
        <Cloud className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Data Tersinkron</span>
        <RefreshCw className="w-3 h-3 opacity-70" />
      </button>
    )
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar — HANYA menampilkan menu & sub-menu modul aktif */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 relative overflow-hidden bg-[#071f1a] text-slate-200 shrink-0 no-print bg-cover bg-center bg-no-repeat"
        style={meta.sidebarBg ? { backgroundImage: `url('${meta.sidebarBg}')` } : undefined}
      >
        {meta.sidebarBg && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(4, 28, 18, 0.35) 0%, rgba(4, 24, 16, 0.22) 55%, rgba(4, 22, 15, 0.45) 100%)',
            }}
          />
        )}
        <div className="relative z-10 flex flex-col h-full">
          <div className="h-16 px-4 flex items-center gap-3 border-b border-white/15 bg-[#041b12]/45 backdrop-blur-xs">
            <div className="w-10 h-10 flex items-center justify-center shrink-0">
              <img
                src={meta.iconSrc}
                alt={meta.title}
                className="w-full h-full object-contain drop-shadow-sm"
              />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-xs text-white truncate tracking-tight drop-shadow-xs">
                {meta.title}
              </div>
              <div className="text-[11px] text-emerald-200/90 truncate">{meta.subtitle}</div>
            </div>
          </div>

          {renderNavItems()}

          {/* Tombol Kembali ke Portal Hub */}
          <div className="px-3 pb-2">
            <button
              type="button"
              onClick={onBackToHub}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#041b12]/70 hover:bg-[#06281b]/85 border border-white/20 backdrop-blur-md text-emerald-100 hover:text-white text-xs font-bold transition cursor-pointer shadow-sm"
            >
              <LayoutGrid className="w-4 h-4 text-emerald-300" />
              <span>Kembali ke Portal Hub</span>
            </button>
          </div>

          {/* Demo Quick Role Switcher */}
          {session.mode === 'demo' && (
            <div className="p-3 mx-3 mb-2 rounded-xl bg-[#041b12]/70 backdrop-blur-md border border-white/15 shadow-sm">
              <label className="block text-[11px] font-medium text-emerald-100/80 mb-1.5">
                Simulasi Role (Mode Demo)
              </label>
              <select
                value={session.user.role}
                onChange={(e) => switchDemoRole(e.target.value as UserRole)}
                className="w-full text-xs bg-[#041710]/90 text-white border border-white/20 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                <option value="owner">Owner / Admin</option>
                <option value="kasir">Kasir</option>
                <option value="keuangan">Staf Keuangan</option>
                <option value="hrd">HRD / Kepegawaian</option>
              </select>
            </div>
          )}

          {/* User Footer */}
          <div className="p-3 border-t border-white/15 bg-[#041b12]/70 backdrop-blur-md">
            <div className="flex items-center gap-3 px-2 py-1.5">
              {session.user.avatar ? (
                <img
                  src={session.user.avatar}
                  alt={session.user.name}
                  className="w-9 h-9 rounded-full object-cover border border-white/25"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-emerald-500/25 text-emerald-200 flex items-center justify-center font-bold text-sm border border-emerald-400/40">
                  {session.user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white truncate">{session.user.name}</div>
                <div className="text-[11px] text-emerald-300 truncate">
                  {ROLE_LABELS[session.user.role]}
                </div>
              </div>
              <button
                onClick={logout}
                title="Keluar"
                className="p-1.5 rounded-lg text-emerald-100/75 hover:text-white hover:bg-white/15 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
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
          <div
            className="relative w-72 max-w-[85vw] bg-[#071f1a] text-slate-200 flex flex-col h-full shadow-2xl overflow-hidden bg-cover bg-center bg-no-repeat"
            style={meta.sidebarBg ? { backgroundImage: `url('${meta.sidebarBg}')` } : undefined}
          >
            {meta.sidebarBg && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(4, 28, 18, 0.35) 0%, rgba(4, 24, 16, 0.22) 55%, rgba(4, 22, 15, 0.45) 100%)',
                }}
              />
            )}
            <div className="relative z-10 flex flex-col h-full">
              <div className="h-16 px-4 flex items-center justify-between border-b border-white/15 bg-[#041b12]/45 backdrop-blur-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img src={meta.iconSrc} alt={meta.title} className="w-8 h-8 object-contain shrink-0" />
                  <span className="font-bold text-xs text-white truncate">{meta.title}</span>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavItems(() => setMobileMenuOpen(false))}
              <div className="px-3 pb-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    onBackToHub()
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#041b12]/70 text-emerald-100 text-xs font-bold border border-white/20 backdrop-blur-md"
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>Kembali ke Portal Hub</span>
                </button>
              </div>
              <div className="p-4 border-t border-white/15 bg-[#041b12]/70 backdrop-blur-md flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">{session.user.name}</div>
                  <div className="text-[11px] text-emerald-300">{ROLE_LABELS[session.user.role]}</div>
                </div>
                <button
                  onClick={logout}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-rose-200"
                >
                  Keluar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold transition cursor-pointer shrink-0"
              title="Kembali ke halaman sebelumnya"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kembali</span>
            </button>
            <h1 className="text-sm lg:text-base font-extrabold text-[#0F172A] truncate">
              {getActiveLabel()}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {renderSyncBadge()}
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {ROLE_LABELS[session.user.role]}
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 pb-24 lg:p-6 lg:pb-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-1 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] no-print">
          <div
            className="grid gap-1 max-w-lg mx-auto"
            style={{ gridTemplateColumns: `repeat(${visibleNav.length}, minmax(0, 1fr))` }}
          >
            {visibleNav.map((item) => {
              const active = activeModule === item.key
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveModule(item.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition cursor-pointer ${
                    active ? 'text-indigo-600 bg-indigo-50/80 font-bold' : 'text-slate-500'
                  }`}
                >
                  <span className="[&>svg]:w-5 [&>svg]:h-5">{item.icon}</span>
                  <span className="text-[10px] leading-tight truncate max-w-full">
                    {item.shortLabel}
                  </span>
                </button>
              )
            })}
          </div>
        </nav>
      </div>
    </div>
  )
}
