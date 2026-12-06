import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Banknote,
  BarChart3,
  Calculator,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  ChevronRight,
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
  Package,
  PiggyBank,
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
  ClockOutBeforeLogoutModal,
  EmployeeSelfServiceModal,
} from '../hr/EmployeeSelfServiceModal'
import { ShiftSalesReportModal } from '../hr/ShiftSalesReportModal'
import { DevicePermissionsModal } from '../DevicePermissionsPanel'
import { NotificationBell } from '../NotificationBell'
import { MobileBottomNav, MobileNavTabKey } from './MobileBottomNav'

interface FlatSubMenuItem {
  key: string
  label: string
  shortLabel: string
  icon: React.ReactNode
}

const MOBILE_MODULE_CONFIG: Record<
  Exclude<ModuleKey, 'hub'>,
  {
    title: string
    subtitle: string
    items: FlatSubMenuItem[]
  }
> = {
  pos: {
    title: 'Kasir & Penjualan',
    subtitle: 'Heejoo Jeda POS',
    items: [
      { key: 'dashboard', label: 'Dashboard Kasir', shortLabel: 'Ringkasan', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
      { key: 'pos', label: 'Kasir POS', shortLabel: 'Kasir POS', icon: <ShoppingCart className="w-3.5 h-3.5" /> },
      { key: 'menu:daftar', label: 'Daftar Menu & HPP', shortLabel: 'Menu', icon: <UtensilsCrossed className="w-3.5 h-3.5" /> },
      { key: 'menu:bahan', label: 'Master Bahan Baku', shortLabel: 'Bahan', icon: <Package className="w-3.5 h-3.5" /> },
      { key: 'menu:simulasi', label: 'Simulator HPP', shortLabel: 'Simulasi', icon: <Calculator className="w-3.5 h-3.5" /> },
      { key: 'reports', label: 'Laporan & Riwayat', shortLabel: 'Laporan', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    ],
  },
  finance: {
    title: 'Manajemen Keuangan',
    subtitle: 'Arus Kas & Laba Rugi',
    items: [
      { key: 'dashboard', label: 'Ringkasan Keuangan', shortLabel: 'Ringkasan', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
      { key: 'transactions', label: 'Mutasi Transaksi', shortLabel: 'Mutasi', icon: <List className="w-3.5 h-3.5" /> },
      { key: 'accounts', label: 'Rekening & Kas', shortLabel: 'Rekening', icon: <Landmark className="w-3.5 h-3.5" /> },
      { key: 'budget', label: 'Anggaran Bulanan', shortLabel: 'Anggaran', icon: <PiggyBank className="w-3.5 h-3.5" /> },
      { key: 'report', label: 'Laporan Laba Rugi', shortLabel: 'Laba Rugi', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    ],
  },
  hr: {
    title: 'Manajemen HRD',
    subtitle: 'Pegawai, Absensi & Gaji',
    items: [
      { key: 'dashboard', label: 'Dashboard HRD', shortLabel: 'Ringkasan', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
      { key: 'employees', label: 'Data Pegawai', shortLabel: 'Pegawai', icon: <Users className="w-3.5 h-3.5" /> },
      { key: 'shifts', label: 'Jadwal Shift', shortLabel: 'Shift', icon: <CalendarDays className="w-3.5 h-3.5" /> },
      { key: 'attendance', label: 'Absensi & Clock In/Out', shortLabel: 'Absensi', icon: <CalendarCheck className="w-3.5 h-3.5" /> },
      { key: 'leaves', label: 'Izin & Cuti', shortLabel: 'Izin/Cuti', icon: <CalendarOff className="w-3.5 h-3.5" /> },
      { key: 'corrections', label: 'Koreksi Absen', shortLabel: 'Koreksi', icon: <FileEdit className="w-3.5 h-3.5" /> },
      { key: 'performance', label: 'Performa & Penjualan', shortLabel: 'Performa', icon: <Award className="w-3.5 h-3.5" /> },
      { key: 'payroll', label: 'Penggajian & Slip', shortLabel: 'Gaji', icon: <Banknote className="w-3.5 h-3.5" /> },
    ],
  },
  settings: {
    title: 'Pengaturan Sistem',
    subtitle: 'Konfigurasi & Perangkat',
    items: [
      { key: 'general', label: 'Pengaturan & User', shortLabel: 'Pengaturan', icon: <Settings className="w-3.5 h-3.5" /> },
    ],
  },
}

interface MobileShellLayoutProps {
  activeSubPage: string
  onSelectSubPage: (subKey: string) => void
  onBack: () => void
  onBackToHub: () => void
  onOpenModule: (mod: ModuleKey, subPage?: string) => void
  children: React.ReactNode
}

export const MobileShellLayout: React.FC<MobileShellLayoutProps> = ({
  activeSubPage,
  onSelectSubPage,
  onBack,
  onBackToHub,
  onOpenModule,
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
    needsClockInForPos,
  } = useApp()

  const [menuSheetOpen, setMenuSheetOpen] = useState(false)
  const [selfServiceOpen, setSelfServiceOpen] = useState(false)
  const [logoutReminderOpen, setLogoutReminderOpen] = useState(false)
  const [logoutAfterClockOut, setLogoutAfterClockOut] = useState(false)
  const [shiftReportOpen, setShiftReportOpen] = useState(false)
  const [permissionsOpen, setPermissionsOpen] = useState(false)

  const activePillRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    activePillRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    })
  }, [activeSubPage, activeModule])

  if (!session || activeModule === 'hub') return null

  const config = MOBILE_MODULE_CONFIG[activeModule]
  const activeItem = config.items.find((i) => i.key === activeSubPage) || config.items[0]
  const isModuleDashboard = activeSubPage === 'dashboard' && activeModule !== 'settings'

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

  const bottomActiveTab: MobileNavTabKey =
    activeModule === 'pos'
      ? 'pos'
      : activeModule === 'finance'
      ? 'finance'
      : activeModule === 'hr'
      ? 'hr'
      : 'menu'

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7F9] text-[#0F172A]">
      {/* Sticky Top App Header + Horizontal Pill Sub-Menu */}
      <div className={`${isModuleDashboard ? 'relative' : 'sticky top-0'} z-30 no-print`}>
        <header
          className={`mbank-header-gradient text-white pt-[max(0.65rem,env(safe-area-inset-top))] px-3.5 shadow-sm relative overflow-hidden ${
            isModuleDashboard ? 'pb-14 rounded-b-[28px]' : 'pb-3'
          }`}
        >
          {isModuleDashboard && (
            <>
              <div className="pointer-events-none absolute -top-12 -right-10 w-40 h-40 rounded-full bg-teal-300/15 blur-2xl" />
              <div className="pointer-events-none absolute bottom-0 -left-10 w-32 h-32 rounded-full bg-emerald-300/15 blur-2xl" />
            </>
          )}
          <div className="relative z-10 flex items-center justify-between gap-2 max-w-2xl mx-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={isModuleDashboard ? onBackToHub : onBack}
                className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white shrink-0 active:scale-95 transition cursor-pointer"
                aria-label="Kembali"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold text-white truncate leading-tight">
                  {isModuleDashboard ? config.title : activeItem?.label || config.title}
                </h1>
                <p className="text-[11px] text-emerald-100/80 font-medium truncate">
                  {isModuleDashboard
                    ? `${session.user.name} • ${ROLE_LABELS[session.user.role]}`
                    : config.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {session.mode !== 'demo' && (
                <button
                  type="button"
                  onClick={syncNow}
                  className="w-8 h-8 rounded-full bg-white/12 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                  title="Sinkronisasi Data"
                >
                  {syncStatus === 'syncing' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : syncStatus === 'error' ? (
                    <CloudOff className="w-3.5 h-3.5 text-rose-300" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5 text-emerald-200" />
                  )}
                </button>
              )}

              <div className="[&_button]:!bg-white/12 [&_button]:!border-white/15 [&_button]:!text-white [&_button]:!rounded-full [&_button]:!w-8 [&_button]:!h-8 [&_button]:!p-0 [&_button]:!justify-center">
                <NotificationBell variant="topbar" />
              </div>

              <button
                type="button"
                onClick={() => setMenuSheetOpen(true)}
                className="w-8 h-8 rounded-full bg-white/12 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                aria-label="Menu Modul"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Horizontal Scrollable Pill Sub-Menu Bar (tampil saat di sub-halaman modul) */}
        {!isModuleDashboard && config.items.length > 1 && (
          <div className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 py-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {config.items.map((item) => {
                const isActive = activeSubPage === item.key
                return (
                  <button
                    key={item.key}
                    ref={isActive ? activePillRef : null}
                    type="button"
                    onClick={() => onSelectSubPage(item.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#047857] to-[#007D85] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                    }`}
                  >
                    {item.icon}
                    <span>{item.shortLabel}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main
        className={`relative z-30 flex-1 px-3.5 pb-28 w-full max-w-2xl mx-auto ${
          isModuleDashboard ? '-mt-10' : 'pt-3.5'
        }`}
      >
        {children}
      </main>

      {/* Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={bottomActiveTab}
        role={session.user.role}
        hasClockInBadge={Boolean(canAccess('pos') && needsClockInForPos)}
        onSelectHub={onBackToHub}
        onOpenModule={(mod, sub) => onOpenModule(mod, sub)}
        onQuickClockIn={myEmployee ? () => setSelfServiceOpen(true) : undefined}
        onOpenAccountOrMenu={() => setMenuSheetOpen(true)}
        rightTabMode="menu"
      />

      {/* Bottom Sheet: Menu Modul & Akun Cepat */}
      {menuSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-xs no-print">
          <div className="fixed inset-0" onClick={() => setMenuSheetOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white rounded-t-3xl max-h-[84vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="pt-2.5 pb-2 px-5 border-b border-slate-100 flex flex-col items-center">
              <div className="w-10 h-1 rounded-full bg-slate-300 mb-2.5" />
              <div className="w-full flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A]">{config.title}</h3>
                  <p className="text-[11px] text-slate-500">
                    {session.user.name} • {ROLE_LABELS[session.user.role]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuSheetOpen(false)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {/* Daftar Sub-Menu Modul Aktif */}
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                  Menu {config.title}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {config.items.map((item) => {
                    const isActive = activeSubPage === item.key
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          onSelectSubPage(item.key)
                          setMenuSheetOpen(false)
                        }}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold border text-left transition cursor-pointer ${
                          isActive
                            ? 'bg-emerald-50 border-emerald-300 text-[#047857]'
                            : 'bg-slate-50 border-slate-200/70 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="shrink-0">{item.icon}</span>
                        <span className="truncate">{item.shortLabel}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Simulasi Role (Mode Demo) */}
              {session.mode === 'demo' && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                    <HardDrive className="w-3.5 h-3.5 text-amber-600" />
                    <span>Simulasi Role (Mode Demo)</span>
                  </div>
                  <select
                    value={session.user.role}
                    onChange={(e) => switchDemoRole(e.target.value as UserRole)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-[#0F172A]"
                  >
                    <option value="owner">Owner / Admin</option>
                    <option value="kasir">Kasir</option>
                    <option value="keuangan">Staf Keuangan</option>
                    <option value="hrd">HRD / Kepegawaian</option>
                  </select>
                </div>
              )}

              {/* Aksi Cepat */}
              <div className="space-y-1.5">
                {myEmployee && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuSheetOpen(false)
                      setSelfServiceOpen(true)
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-emerald-600" />
                      {myTodayAttendance?.checkOut
                        ? `Absensi Selesai (${myTodayAttendance.checkOut})`
                        : myTodayAttendance?.checkIn
                        ? `Clock In ${myTodayAttendance.checkIn} • Clock Out`
                        : 'Absensi Clock In Sekarang'}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuSheetOpen(false)
                    setPermissionsOpen(true)
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    Izin Kamera, GPS &amp; Bluetooth
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>

                {activeModule !== 'settings' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuSheetOpen(false)
                      onOpenModule('settings', 'general')
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Settings className="w-4 h-4 text-[#007D85]" />
                      {canAccess('settings') ? 'Pengaturan Sistem' : 'Pengaturan Printer'}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuSheetOpen(false)
                    handleRequestLogout()
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-xs font-extrabold text-rose-700 cursor-pointer mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar dari Akun</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Existing Modals */}
      <EmployeeSelfServiceModal
        open={selfServiceOpen}
        initialTab="clock"
        onClose={() => {
          setSelfServiceOpen(false)
          setLogoutAfterClockOut(false)
        }}
        onClockSuccess={(mode) => {
          setSelfServiceOpen(false)
          if (mode === 'out') {
            setShiftReportOpen(true)
          }
        }}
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
