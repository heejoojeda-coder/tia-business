import React, { useState } from 'react'
import {
  ArrowLeft,
  Award,
  Banknote,
  BarChart3,
  Calculator,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Clock,
  Cloud,
  CloudOff,
  FileEdit,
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
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { ROLE_LABELS } from '../../data/seedData'
import { ModuleKey, UserRole } from '../../types'
import {
  AttendanceSuccessData,
  AttendanceSuccessModal,
} from '../hr/AttendanceSuccessModal'
import {
  ClockOutBeforeLogoutModal,
  EmployeeSelfServiceModal,
} from '../hr/EmployeeSelfServiceModal'
import { ShiftSalesReportModal } from '../hr/ShiftSalesReportModal'
import { DevicePermissionsModal } from '../DevicePermissionsPanel'
import { NotificationBell } from '../NotificationBell'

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
      { key: 'dashboard', label: 'Dashboard HRD', icon: <LayoutDashboard className="w-4 h-4" /> },
      { key: 'employees', label: 'Data Pegawai', icon: <Users className="w-4 h-4" /> },
      { key: 'shifts', label: 'Jadwal Shift', icon: <CalendarDays className="w-4 h-4" /> },
      { key: 'attendance', label: 'Absensi & Clock In/Out', icon: <CalendarCheck className="w-4 h-4" /> },
      { key: 'leaves', label: 'Izin & Cuti', icon: <CalendarOff className="w-4 h-4" /> },
      { key: 'corrections', label: 'Koreksi Absen', icon: <FileEdit className="w-4 h-4" /> },
      { key: 'performance', label: 'Performa & Penjualan', icon: <Award className="w-4 h-4" /> },
      { key: 'payroll', label: 'Penggajian & Slip', icon: <Banknote className="w-4 h-4" /> },
    ],
  },
  settings: {
    title: 'PENGATURAN SISTEM',
    subtitle: 'Konfigurasi & User',
    iconSrc: '/icon-heejoo-jeda.png',
    sidebarBg: '/bg-sidebar-pengaturan.jpg',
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
  onOpenSettings?: () => void
  children: React.ReactNode
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  activeSubPage,
  onSelectSubPage,
  onBack,
  onBackToHub,
  onOpenSettings,
  children,
}) => {
  const {
    session,
    activeModule,
    canAccess,
    logout,
    switchDemoRole,
    syncStatus,
    syncNow,
    myEmployee,
    myTodayAttendance,
  } = useApp()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [selfServiceOpen, setSelfServiceOpen] = useState(false)
  const [logoutReminderOpen, setLogoutReminderOpen] = useState(false)
  const [logoutAfterClockOut, setLogoutAfterClockOut] = useState(false)
  const [attendanceSuccess, setAttendanceSuccess] = useState<AttendanceSuccessData | null>(null)
  const [shiftReportOpen, setShiftReportOpen] = useState(false)
  const [permissionsOpen, setPermissionsOpen] = useState(false)

  const handleRequestLogout = () => {
    if (
      session &&
      session.user.role !== 'owner' &&
      myEmployee &&
      myTodayAttendance?.checkIn &&
      !myTodayAttendance?.checkOut
    ) {
      setLogoutReminderOpen(true)
      return
    }
    logout()
  }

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
                  ? 'bg-gradient-to-r from-emerald-600 to-[#007D85] text-white shadow-[0_8px_18px_-6px_rgba(5,150,105,0.6)] ring-1 ring-white/15'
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
          onClick={() => syncNow().catch(() => {})}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
        >
          <CloudOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sinkron Gagal • Coba Lagi</span>
        </button>
      )
    }

    return (
      <button
        onClick={() => syncNow().catch(() => {})}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
      >
        <Cloud className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Data Tersinkron</span>
        <RefreshCw className="w-3 h-3 opacity-70" />
      </button>
    )
  }

  return (
    <div className="min-h-screen flex premium-canvas">
      {/* Desktop Sidebar — sticky setinggi layar dengan transisi atas halus (tanpa garis potong & tanpa zoom-in) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:sticky lg:top-0 lg:h-screen relative overflow-hidden bg-[#042819] text-slate-200 shrink-0 no-print">
        {meta.sidebarBg && (
          <>
            <div
              className="absolute inset-x-0 bottom-0 w-full aspect-[1/2] pointer-events-none bg-no-repeat"
              style={{
                backgroundImage: `url('${meta.sidebarBg}')`,
                backgroundSize: '100% 100%',
                backgroundPosition: 'bottom center',
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0%, transparent 18%, rgba(0,0,0,0.65) 34%, black 50%, black 100%)',
                maskImage:
                  'linear-gradient(to bottom, transparent 0%, transparent 18%, rgba(0,0,0,0.65) 34%, black 50%, black 100%)',
              }}
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(4, 34, 22, 0.35) 0%, rgba(4, 34, 22, 0.12) 55%, rgba(4, 24, 16, 0.25) 100%)',
              }}
            />
          </>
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
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#042819] text-slate-200 flex flex-col h-full shadow-2xl overflow-hidden">
            {meta.sidebarBg && (
              <>
                <div
                  className="absolute inset-x-0 bottom-0 w-full aspect-[1/2] pointer-events-none bg-no-repeat"
                  style={{
                    backgroundImage: `url('${meta.sidebarBg}')`,
                    backgroundSize: '100% 100%',
                    backgroundPosition: 'bottom center',
                    WebkitMaskImage:
                      'linear-gradient(to bottom, transparent 0%, transparent 18%, rgba(0,0,0,0.65) 34%, black 50%, black 100%)',
                    maskImage:
                      'linear-gradient(to bottom, transparent 0%, transparent 18%, rgba(0,0,0,0.65) 34%, black 50%, black 100%)',
                  }}
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(4, 34, 22, 0.35) 0%, rgba(4, 34, 22, 0.12) 55%, rgba(4, 24, 16, 0.25) 100%)',
                  }}
                />
              </>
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
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white/85 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_4px_24px_-14px_rgba(15,23,42,0.1)] px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30 no-print">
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

          {/* Kanan Atas: Notifikasi, Izin Perangkat, Absensi Cepat, Portal Hub, Status/Role, Profil User & Keluar */}
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell variant="topbar" />

            <button
              type="button"
              onClick={() => setPermissionsOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              title="Pengaturan Izin Kamera, Lokasi GPS & Perangkat"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="hidden xl:inline">Izin</span>
            </button>

            {myEmployee && (
              <button
                type="button"
                onClick={() => setSelfServiceOpen(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                  myTodayAttendance?.checkOut
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                    : myTodayAttendance?.checkIn
                    ? 'bg-teal-50 hover:bg-teal-100 border-teal-300 text-[#007D85]'
                    : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800'
                }`}
                title="Absensi Clock In/Out, Izin & Koreksi Absen"
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span className="md:hidden">
                  {myTodayAttendance?.checkOut
                    ? 'Selesai'
                    : myTodayAttendance?.checkIn
                    ? 'Clock Out'
                    : 'Clock In'}
                </span>
                <span className="hidden md:inline">
                  {myTodayAttendance?.checkOut
                    ? `Selesai (${myTodayAttendance.checkOut})`
                    : myTodayAttendance?.checkIn
                    ? `In ${myTodayAttendance.checkIn} • Clock Out`
                    : 'Clock In'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D1FAE5] hover:bg-emerald-200 border border-[#A7F3D0] text-[#047857] text-xs font-bold transition cursor-pointer"
              title="Kembali ke TIA BUSINESS HUB"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Portal Hub</span>
            </button>

            {activeModule !== 'settings' && onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 border border-slate-200 text-slate-700 hover:text-[#047857] text-xs font-bold transition cursor-pointer"
                title={canAccess('settings') ? 'Pengaturan Sistem' : 'Pengaturan Printer'}
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {canAccess('settings') ? 'Pengaturan' : 'Printer'}
                </span>
              </button>
            )}

            {session.mode === 'demo' ? (
              <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs">
                <HardDrive className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <select
                  value={session.user.role}
                  onChange={(e) => switchDemoRole(e.target.value as UserRole)}
                  className="bg-transparent text-xs font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
                  title="Simulasi Role (Mode Demo)"
                >
                  <option value="owner">Owner / Admin</option>
                  <option value="kasir">Kasir</option>
                  <option value="keuangan">Staf Keuangan</option>
                  <option value="hrd">HRD / Kepegawaian</option>
                </select>
              </div>
            ) : (
              renderSyncBadge()
            )}

            {/* User Login Info Chip */}
            <div className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
              {session.user.avatar ? (
                <img
                  src={session.user.avatar}
                  alt={session.user.name}
                  className="w-7 h-7 rounded-full object-cover border border-emerald-200 shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#059669] to-[#007D85] text-white flex items-center justify-center font-bold text-xs shrink-0">
                  {session.user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="hidden md:block leading-tight pr-1">
                <div className="text-xs font-bold text-[#0F172A] max-w-[120px] truncate">
                  {session.user.name}
                </div>
                <div className="text-[10px] font-semibold text-[#047857]">
                  {ROLE_LABELS[session.user.role]}
                </div>
              </div>
              <button
                type="button"
                onClick={handleRequestLogout}
                title="Keluar"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 pb-24 lg:p-6 lg:pb-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-1 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] no-print">
          <div className="flex items-stretch justify-around gap-0.5 max-w-xl mx-auto overflow-x-auto">
            <button
              type="button"
              onClick={onBackToHub}
              className="flex-1 min-w-[56px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-slate-500 hover:text-[#007D85] transition cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span className="text-[10px] font-semibold leading-tight truncate max-w-full">
                Hub
              </span>
            </button>
            {meta.menus.map((item) => {
              const isActive =
                activeSubPage === item.key ||
                Boolean(item.children?.some((c) => c.key === activeSubPage))
              const shortLabel = item.label.split(' ')[0]
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    onSelectSubPage(item.children ? item.children[0].key : item.key)
                  }
                  className={`flex-1 min-w-[56px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition cursor-pointer ${
                    isActive
                      ? 'text-[#007D85] bg-emerald-50/90 font-bold'
                      : 'text-slate-500 hover:text-[#007D85]'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="text-[10px] leading-tight truncate max-w-full">
                    {shortLabel}
                  </span>
                </button>
              )
            })}
          </div>
        </nav>
      </div>

      <EmployeeSelfServiceModal
        open={selfServiceOpen}
        initialTab="clock"
        onClose={() => {
          setSelfServiceOpen(false)
          setLogoutAfterClockOut(false)
        }}
        onClockSuccess={(mode, result) => {
          setSelfServiceOpen(false)
          if (result) {
            setAttendanceSuccess(result)
          } else if (mode === 'out') {
            setShiftReportOpen(true)
          }
        }}
        onOpenShiftReport={() => setShiftReportOpen(true)}
      />

      <AttendanceSuccessModal
        open={Boolean(attendanceSuccess)}
        data={attendanceSuccess}
        onClose={() => {
          const wasClockOut = attendanceSuccess?.mode === 'out'
          setAttendanceSuccess(null)
          if (wasClockOut && logoutAfterClockOut) {
            setLogoutAfterClockOut(false)
            logout()
            return
          }
          // Setelah Clock Out di modul Kasir, non-Owner otomatis kembali ke Portal Hub (kunci Kasir aktif)
          if (wasClockOut && activeModule === 'pos' && session?.user.role !== 'owner') {
            onBackToHub()
          }
        }}
        onProceedToSalesReport={
          attendanceSuccess?.mode === 'out'
            ? () => {
                setAttendanceSuccess(null)
                setShiftReportOpen(true)
              }
            : undefined
        }
      />

      <ShiftSalesReportModal
        open={shiftReportOpen}
        employee={myEmployee}
        checkIn={myTodayAttendance?.checkIn}
        checkOut={myTodayAttendance?.checkOut}
        closeLabel={logoutAfterClockOut ? 'Selesai & Keluar' : 'Selesai'}
        onClose={() => {
          setShiftReportOpen(false)
          if (logoutAfterClockOut) {
            setLogoutAfterClockOut(false)
            logout()
            return
          }
          if (activeModule === 'pos' && session.user.role !== 'owner' && myTodayAttendance?.checkOut) {
            onBackToHub()
          }
        }}
      />

      <ClockOutBeforeLogoutModal
        open={logoutReminderOpen}
        checkInTime={myTodayAttendance?.checkIn}
        onCancel={() => setLogoutReminderOpen(false)}
        onLogoutAnyway={() => {
          setLogoutReminderOpen(false)
          logout()
        }}
        onClockOutNow={() => {
          setLogoutReminderOpen(false)
          setLogoutAfterClockOut(true)
          setSelfServiceOpen(true)
        }}
      />
      <DevicePermissionsModal
        open={permissionsOpen}
        onClose={() => setPermissionsOpen(false)}
      />
    </div>
  )
}
