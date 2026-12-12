import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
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
  MoreHorizontal,
  Package,
  PiggyBank,
  Plus,
  Printer,
  Repeat,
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
import { requestFinanceAddTx } from '../../utils/mobileActions'
import {
  AttendanceSuccessData,
  AttendanceSuccessModal,
} from '../hr/AttendanceSuccessModal'
import {
  ClockOutBeforeLogoutModal,
  EmployeeSelfServiceModal,
  SelfServiceTab,
} from '../hr/EmployeeSelfServiceModal'
import { ShiftSalesReportModal } from '../hr/ShiftSalesReportModal'
import { DevicePermissionsModal } from '../DevicePermissionsPanel'
import { NotificationBell } from '../NotificationBell'
import { MobileBottomNav, MobileNavItem } from './MobileBottomNav'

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
    headerBg: string
    items: FlatSubMenuItem[]
  }
> = {
  pos: {
    title: 'Kasir & Penjualan',
    subtitle: 'Heejoo Jeda POS',
    headerBg: '/bg-mobile-header-kasir.jpg',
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
    headerBg: '/bg-mobile-header-keuangan.jpg',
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
    headerBg: '/bg-mobile-header-hrd.jpg',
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
    headerBg: '/bg-mobile-header-kasir.jpg',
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
    db,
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

  const [moreSheetOpen, setMoreSheetOpen] = useState(false)
  const [selfServiceOpen, setSelfServiceOpen] = useState(false)
  const [selfServiceTab, setSelfServiceTab] = useState<SelfServiceTab>('clock')
  const [logoutReminderOpen, setLogoutReminderOpen] = useState(false)
  const [logoutAfterClockOut, setLogoutAfterClockOut] = useState(false)
  const [attendanceSuccess, setAttendanceSuccess] = useState<AttendanceSuccessData | null>(null)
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
  const showBottomNav = activeModule !== 'settings'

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

  const openSelfService = (tab: SelfServiceTab) => {
    setSelfServiceTab(tab)
    setSelfServiceOpen(true)
  }

  const pendingLeaves = canAccess('hr')
    ? db.leaveRequests.filter((l) => l.status === 'Menunggu').length
    : 0

  // ===== Bottom bar kontekstual per modul (item ke-3 = tombol tengah) =====
  const moreLabel = activeModule === 'pos' ? 'Pengaturan' : 'Lainnya'
  const moreItem: MobileNavItem = {
    key: 'more',
    label: moreLabel,
    icon: activeModule === 'pos' ? Settings : MoreHorizontal,
    active: moreSheetOpen,
    onClick: () => setMoreSheetOpen(true),
  }

  let navItems: MobileNavItem[] = []
  if (activeModule === 'pos') {
    navItems = [
      { key: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard, active: activeSubPage === 'dashboard', onClick: () => onSelectSubPage('dashboard') },
      { key: 'menu', label: 'Menu', icon: UtensilsCrossed, active: activeSubPage.startsWith('menu'), onClick: () => onSelectSubPage('menu:daftar') },
      { key: 'pos', label: 'Kasir', icon: ShoppingCart, active: activeSubPage === 'pos', badge: Boolean(needsClockInForPos), onClick: () => onSelectSubPage('pos') },
      { key: 'reports', label: 'Laporan', icon: TrendingUp, active: activeSubPage === 'reports', onClick: () => onSelectSubPage('reports') },
      moreItem,
    ]
  } else if (activeModule === 'finance') {
    navItems = [
      { key: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard, active: activeSubPage === 'dashboard', onClick: () => onSelectSubPage('dashboard') },
      { key: 'transactions', label: 'Mutasi', icon: ArrowLeftRight, active: activeSubPage === 'transactions', onClick: () => onSelectSubPage('transactions') },
      {
        key: 'add',
        label: 'Catat',
        icon: Plus,
        onClick: () => {
          requestFinanceAddTx('expense')
          if (activeSubPage === 'dashboard') onSelectSubPage('transactions')
        },
      },
      { key: 'accounts', label: 'Rekening', icon: Landmark, active: activeSubPage === 'accounts', onClick: () => onSelectSubPage('accounts') },
      { key: 'report', label: 'Laporan', icon: BarChart3, active: activeSubPage === 'report', onClick: () => onSelectSubPage('report') },
    ]
  } else if (activeModule === 'hr') {
    navItems = [
      { key: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard, active: activeSubPage === 'dashboard', onClick: () => onSelectSubPage('dashboard') },
      { key: 'attendance', label: 'Absensi', icon: CalendarCheck, active: activeSubPage === 'attendance', onClick: () => onSelectSubPage('attendance') },
      { key: 'performance', label: 'Performa', icon: Award, active: activeSubPage === 'performance', onClick: () => onSelectSubPage('performance') },
      { key: 'leaves', label: 'Izin', icon: CalendarOff, active: activeSubPage === 'leaves', badge: pendingLeaves, onClick: () => onSelectSubPage('leaves') },
      moreItem,
    ]
  }

  const sheetTitle =
    activeModule === 'pos' ? 'Pengaturan Kasir' : activeModule === 'hr' ? 'Menu Lainnya' : config.title

  const clockStatusText = myTodayAttendance?.checkOut
    ? `Selesai • ${myTodayAttendance.checkIn} - ${myTodayAttendance.checkOut}`
    : myTodayAttendance?.checkIn
    ? `Clock In ${myTodayAttendance.checkIn} • Ketuk untuk Clock Out`
    : 'Belum Clock In • Ketuk untuk absen'

  const renderSheetRow = (
    icon: React.ReactNode,
    label: string,
    onClick: () => void,
    hint?: string
  ) => (
    <button
      key={label}
      type="button"
      onClick={() => {
        setMoreSheetOpen(false)
        onClick()
      }}
      className="w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 active:scale-[0.99] transition text-left cursor-pointer"
    >
      <span className="flex items-center gap-3 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center shrink-0">
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-bold text-slate-800 truncate">{label}</span>
          {hint && <span className="block text-[11px] text-slate-500 truncate">{hint}</span>}
        </span>
      </span>
      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
    </button>
  )

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7F9] text-[#0F172A]">
      {/* Sticky Top App Header + Sub-Tab Pill Bar */}
      <div className={`${isModuleDashboard ? 'relative z-0' : 'sticky top-0 z-30'} no-print`}>
        <header
          className={`bg-[#042819] text-white pt-[max(0.75rem,env(safe-area-inset-top))] px-3.5 shadow-sm relative overflow-hidden ${
            isModuleDashboard ? 'pb-24 rounded-b-[28px]' : 'pb-3'
          }`}
        >
          {/* Ilustrasi Background Header Mobile (Botanical, Bunga & Ikon Makanan Sehat senada Sidebar) */}
          <div
            className="pointer-events-none absolute inset-0 bg-no-repeat"
            style={{
              backgroundImage: `url('${config.headerBg}')`,
              backgroundSize: 'cover',
              backgroundPosition: isModuleDashboard ? 'center center' : 'right center',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: isModuleDashboard
                ? 'linear-gradient(110deg, rgba(4, 40, 25, 0.56) 0%, rgba(4, 40, 25, 0.22) 52%, rgba(4, 40, 25, 0.14) 100%)'
                : 'linear-gradient(95deg, rgba(4, 40, 25, 0.72) 0%, rgba(4, 40, 25, 0.45) 60%, rgba(4, 40, 25, 0.28) 100%)',
            }}
          />
          <div className="relative z-10 flex items-center justify-between gap-2 max-w-2xl mx-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={isModuleDashboard ? onBackToHub : onBack}
                className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white shrink-0 active:scale-95 transition cursor-pointer"
                aria-label={isModuleDashboard ? 'Kembali ke Portal Hub' : 'Kembali'}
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
                  onClick={() => syncNow().catch(() => {})}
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

              <NotificationBell variant="mobile-dark" />

              {showBottomNav && (
                <button
                  type="button"
                  onClick={() => setMoreSheetOpen(true)}
                  className="w-8 h-8 rounded-full bg-white/12 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                  aria-label="Semua menu modul"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Sub-Tab Pill Bar khusus grup yang punya sub-halaman (Kasir -> Menu: Daftar / Bahan / Simulasi) */}
        {activeModule === 'pos' && activeSubPage.startsWith('menu:') && (
          <div className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 py-2">
            <div className="grid grid-cols-3 gap-1.5 max-w-2xl mx-auto">
              {config.items
                .filter((item) => item.key.startsWith('menu:'))
                .map((item) => {
                  const isActive = activeSubPage === item.key
                  return (
                    <button
                      key={item.key}
                      ref={isActive ? activePillRef : null}
                      type="button"
                      onClick={() => onSelectSubPage(item.key)}
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-[#047857] to-[#007D85] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate">{item.shortLabel}</span>
                    </button>
                  )
                })}
            </div>
          </div>
        )}
      </div>

      {/* Main Content — tanpa z-index agar modal fixed z-50 di dalam modul selalu di atas MobileBottomNav (z-40) */}
      <main
        className={`relative flex-1 px-3.5 w-full max-w-2xl mx-auto ${
          showBottomNav ? 'pb-28' : 'pb-8'
        } ${isModuleDashboard ? '-mt-12' : 'pt-3.5'}`}
      >
        {children}
      </main>

      {/* Bottom Navigation Bar kontekstual per modul */}
      {showBottomNav && <MobileBottomNav items={navItems} />}

      {/* Bottom Sheet: Pengaturan / Lainnya */}
      {moreSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-xs no-print">
          <div className="fixed inset-0" onClick={() => setMoreSheetOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white rounded-t-3xl max-h-[86vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="pt-2.5 pb-2 px-5 border-b border-slate-100 flex flex-col items-center">
              <div className="w-10 h-1 rounded-full bg-slate-300 mb-2.5" />
              <div className="w-full flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A]">{sheetTitle}</h3>
                  <p className="text-[11px] text-slate-500">
                    {session.user.name} • {ROLE_LABELS[session.user.role]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreSheetOpen(false)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-500 cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {/* Layanan Saya / Shift & Izin (shift, tukar shift, cuti/izin, koreksi, absensi) */}
              {(myEmployee || (activeModule === 'pos' && canAccess('hr'))) && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    {myEmployee ? 'Layanan Saya' : 'Shift, Cuti & Izin'}
                  </div>
                  {myEmployee &&
                    renderSheetRow(
                      <Clock className="w-4 h-4 text-emerald-600" />,
                      'Absensi Clock In / Out',
                      () => openSelfService('clock'),
                      clockStatusText
                    )}
                  {renderSheetRow(
                    <CalendarDays className="w-4 h-4 text-violet-600" />,
                    myEmployee ? 'Jadwal Shift Saya' : 'Jadwal Shift',
                    () => (myEmployee ? openSelfService('shifts') : onOpenModule('hr', 'shifts')),
                    'Lihat jadwal mingguan & bulanan'
                  )}
                  {renderSheetRow(
                    <Repeat className="w-4 h-4 text-indigo-600" />,
                    'Pengajuan Tukar Shift',
                    () => (myEmployee ? openSelfService('shifts') : onOpenModule('hr', 'shifts')),
                    myEmployee ? 'Ajukan tukar shift dengan rekan' : 'Kelola pengajuan tukar shift'
                  )}
                  {renderSheetRow(
                    <CalendarOff className="w-4 h-4 text-amber-600" />,
                    'Pengajuan Cuti / Izin',
                    () => (myEmployee ? openSelfService('leaves') : onOpenModule('hr', 'leaves')),
                    myEmployee ? 'Ajukan cuti, izin, atau sakit' : 'Kelola pengajuan cuti & izin'
                  )}
                  {renderSheetRow(
                    <FileEdit className="w-4 h-4 text-rose-600" />,
                    'Koreksi Absen',
                    () =>
                      myEmployee
                        ? openSelfService('corrections')
                        : onOpenModule('hr', 'corrections'),
                    myEmployee ? 'Ajukan perbaikan data absensi' : 'Kelola koreksi absensi'
                  )}
                </div>
              )}

              {/* Semua halaman modul aktif */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Halaman {config.title}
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
                          setMoreSheetOpen(false)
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

              {/* Sistem */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Sistem
                </div>
                {renderSheetRow(
                  canAccess('settings') ? (
                    <Settings className="w-4 h-4 text-[#007D85]" />
                  ) : (
                    <Printer className="w-4 h-4 text-violet-600" />
                  ),
                  canAccess('settings') ? 'Pengaturan Sistem & Printer' : 'Pengaturan Printer',
                  () => onOpenModule('settings', 'general'),
                  'Printer struk, bisnis & pengguna'
                )}
                {renderSheetRow(
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />,
                  'Izin Kamera, GPS & Bluetooth',
                  () => setPermissionsOpen(true)
                )}
                {renderSheetRow(
                  <LayoutGrid className="w-4 h-4 text-slate-700" />,
                  'Kembali ke Portal Hub',
                  onBackToHub
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false)
                    handleRequestLogout()
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-xs font-extrabold text-rose-700 cursor-pointer mt-1"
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
        initialTab={selfServiceTab}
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
          if (wasClockOut && activeModule === 'pos' && session.user.role !== 'owner') {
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
          openSelfService('clock')
        }}
      />

      <DevicePermissionsModal
        open={permissionsOpen}
        onClose={() => setPermissionsOpen(false)}
      />
    </div>
  )
}
