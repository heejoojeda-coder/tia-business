import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  Banknote,
  BarChart3,
  Calculator,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  FileEdit,
  HardDrive,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Package,
  PiggyBank,
  Quote,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { ROLE_LABELS } from '../../data/seedData'
import { ModuleKey, UserRole } from '../../types'
import { formatRupiah, getTodayISO } from '../../utils/format'
import { evaluateClockIn, resolveEmployeeSchedule } from '../../utils/workSchedule'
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
import { MobileBottomNav } from './MobileBottomNav'

const HIDE_BALANCE_KEY = 'yulitiani_mobile_hide_balance_v1'

interface MobilePortalHubProps {
  onRequireLogin?: (targetModule?: ModuleKey) => void
  onOpenModule: (mod: ModuleKey, subPage?: string) => void
  deniedModule?: ModuleKey | null
  onClearDenied?: () => void
  clockInGateForPos?: boolean
  onCompleteClockInGate?: () => void
  onCancelClockInGate?: () => void
}

const MODULE_ACCESS_INFO: Record<
  Exclude<ModuleKey, 'hub'>,
  { name: string; allowedRoles: string }
> = {
  pos: { name: 'Aplikasi Kasir (POS)', allowedRoles: 'Owner / Admin atau Kasir' },
  finance: { name: 'Manajemen Keuangan', allowedRoles: 'Owner / Admin atau Staf Keuangan' },
  hr: { name: 'Manajemen HRD', allowedRoles: 'Owner / Admin atau HRD / Kepegawaian' },
  settings: { name: 'Pengaturan Sistem', allowedRoles: 'Owner / Admin' },
}

const SHORT_QUOTES = [
  'Konsistensi harian dan catatan rapi adalah fondasi bisnis yang tenang dan bertumbuh.',
  'Senyum ramah dan ketelitian di setiap transaksi membangun kepercayaan pelanggan.',
  'Jika hari terasa padat, ambil jeda sejenak — pikiran tenang melahirkan keputusan tepat.',
  'Setiap rupiah yang tercatat dengan jujur adalah penghargaan atas kerja keras seluruh tim.',
]

interface QuickMenuTile {
  id: string
  label: string
  icon: React.ReactNode
  bgClass: string
  iconColorClass: string
  allowed: boolean
  badgeDot?: boolean
  onClick: () => void
}

export const MobilePortalHub: React.FC<MobilePortalHubProps> = ({
  onRequireLogin,
  onOpenModule,
  deniedModule,
  onClearDenied,
  clockInGateForPos = false,
  onCompleteClockInGate,
  onCancelClockInGate,
}) => {
  const {
    db,
    session,
    canAccess,
    logout,
    switchDemoRole,
    syncStatus,
    syncNow,
    myEmployee,
    myTodayAttendance,
    needsClockInForPos,
  } = useApp()

  const [hideBalance, setHideBalance] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_BALANCE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [allMenuSheetOpen, setAllMenuSheetOpen] = useState(false)
  const [accountSheetOpen, setAccountSheetOpen] = useState(false)
  const [selfServiceOpen, setSelfServiceOpen] = useState(false)
  const [selfServiceTab, setSelfServiceTab] = useState<SelfServiceTab>('clock')
  const [logoutReminderOpen, setLogoutReminderOpen] = useState(false)
  const [logoutAfterClockOut, setLogoutAfterClockOut] = useState(false)
  const [shiftReportOpen, setShiftReportOpen] = useState(false)
  const [attendanceSuccess, setAttendanceSuccess] = useState<AttendanceSuccessData | null>(null)
  const [pendingPosGateAfterSuccess, setPendingPosGateAfterSuccess] = useState(false)
  const [permissionsOpen, setPermissionsOpen] = useState(false)
  const [localDeniedMod, setLocalDeniedMod] = useState<Exclude<ModuleKey, 'hub'> | null>(null)
  const [quoteIdx, setQuoteIdx] = useState(0)

  const currentRole: UserRole | null = session?.user.role || null
  const activeDeniedMod: Exclude<ModuleKey, 'hub'> | null =
    deniedModule && deniedModule !== 'hub' ? deniedModule : localDeniedMod

  const closeDeniedModal = () => {
    setLocalDeniedMod(null)
    onClearDenied?.()
  }

  useEffect(() => {
    try {
      localStorage.setItem(HIDE_BALANCE_KEY, hideBalance ? '1' : '0')
    } catch {
      // ignore storage errors
    }
  }, [hideBalance])

  const [greetingText] = useState<string>(() => {
    const h = new Date().getHours()
    if (h >= 4 && h < 11) return 'Selamat Pagi'
    if (h >= 11 && h < 15) return 'Selamat Siang'
    if (h >= 15 && h < 18) return 'Selamat Sore'
    return 'Selamat Malam'
  })

  const todayISO = getTodayISO()

  // Ringkasan angka untuk Kartu Hero gaya Mobile Banking
  const metrics = useMemo(() => {
    const totalInitial = db.financeAccounts.reduce((sum, a) => sum + (a.initialBalance || 0), 0)
    const netFinance = db.financeTransactions.reduce(
      (sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount),
      0
    )
    const totalBalance = totalInitial + netFinance

    const todayPos = db.posTransactions.filter((t) => (t.date || '').slice(0, 10) === todayISO)
    const todaySales = todayPos.reduce((sum, t) => sum + (t.total || 0), 0)
    const todayTxCount = todayPos.length

    const todayFinIncome = db.financeTransactions
      .filter((t) => (t.date || '').slice(0, 10) === todayISO && t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0)
    const todayFinExpense = db.financeTransactions
      .filter((t) => (t.date || '').slice(0, 10) === todayISO && t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0)

    const activeEmployees = db.employees.filter((e) => e.status === 'Aktif').length
    const todayPresent = db.attendance.filter(
      (a) => a.date === todayISO && Boolean(a.checkIn)
    ).length

    return {
      totalBalance,
      todaySales,
      todayTxCount,
      todayFinIncome,
      todayFinExpense,
      activeEmployees,
      todayPresent,
    }
  }, [db.financeAccounts, db.financeTransactions, db.posTransactions, db.employees, db.attendance, todayISO])

  // Aktivitas terbaru (gaya mutasi terakhir m-banking)
  const recentActivities = useMemo(() => {
    if (!session) return []

    type ActivityRow = {
      id: string
      title: string
      subtitle: string
      amountText?: string
      positive?: boolean
      neutral?: boolean
      kind: 'pos' | 'income' | 'expense' | 'hr'
      sortKey: string
    }

    const rows: ActivityRow[] = []

    if (canAccess('pos')) {
      db.posTransactions.slice(0, 8).forEach((tx) => {
        const timePart = tx.date?.includes('T')
          ? new Date(tx.date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
          : tx.date?.slice(0, 10) || ''
        rows.push({
          id: `pos-${tx.id}`,
          title: tx.customerName ? `Penjualan • ${tx.customerName}` : `Struk ${tx.invoiceNo}`,
          subtitle: `${tx.paymentMethod} • ${timePart}`,
          amountText: `+${formatRupiah(tx.total)}`,
          positive: true,
          kind: 'pos',
          sortKey: tx.date || '',
        })
      })
    }

    if (canAccess('finance')) {
      db.financeTransactions
        .filter((f) => f.source !== 'pos')
        .slice(0, 8)
        .forEach((ft) => {
          rows.push({
            id: `fin-${ft.id}`,
            title: ft.description || ft.category,
            subtitle: `${ft.category} • ${ft.date}`,
            amountText: `${ft.type === 'income' ? '+' : '-'}${formatRupiah(ft.amount)}`,
            positive: ft.type === 'income',
            kind: ft.type === 'income' ? 'income' : 'expense',
            sortKey: ft.date || '',
          })
        })
    }

    if (rows.length === 0 && canAccess('hr')) {
      db.attendance.slice(0, 6).forEach((att) => {
        const emp = db.employees.find((e) => e.id === att.employeeId)
        rows.push({
          id: `hr-${att.id}`,
          title: emp?.name || 'Absensi Pegawai',
          subtitle: `${att.date} • In ${att.checkIn || '-'}${att.checkOut ? ` / Out ${att.checkOut}` : ''}`,
          amountText: att.status,
          neutral: true,
          kind: 'hr',
          sortKey: att.date || '',
        })
      })
    }

    return rows.sort((a, b) => (b.sortKey || '').localeCompare(a.sortKey || '')).slice(0, 5)
  }, [session, canAccess, db.posTransactions, db.financeTransactions, db.attendance, db.employees])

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

  const triggerModuleAccess = (mod: Exclude<ModuleKey, 'hub'>, subPage?: string) => {
    if (!session) {
      onRequireLogin?.(mod)
      return
    }
    if (mod !== 'settings' && !canAccess(mod)) {
      setLocalDeniedMod(mod)
      return
    }
    onOpenModule(mod, subPage)
  }

  const openSelfService = (tab: SelfServiceTab) => {
    if (!session) {
      onRequireLogin?.()
      return
    }
    setSelfServiceTab(tab)
    setSelfServiceOpen(true)
  }

  // Grid 8 ikon utama gaya mobile banking (4 kolom x 2 baris)
  const quickMenuTiles: QuickMenuTile[] = [
    {
      id: 'pos-cashier',
      label: 'Kasir POS',
      icon: <ShoppingCart className="w-5 h-5" />,
      bgClass: 'bg-emerald-50 border-emerald-100',
      iconColorClass: 'text-emerald-600',
      allowed: !session || canAccess('pos'),
      badgeDot: Boolean(session && canAccess('pos') && needsClockInForPos),
      onClick: () => triggerModuleAccess('pos', 'pos'),
    },
    {
      id: 'pos-menu',
      label: 'Menu & HPP',
      icon: <UtensilsCrossed className="w-5 h-5" />,
      bgClass: 'bg-amber-50 border-amber-100',
      iconColorClass: 'text-amber-600',
      allowed: !session || canAccess('pos'),
      onClick: () => triggerModuleAccess('pos', 'menu:daftar'),
    },
    {
      id: 'fin-dashboard',
      label: 'Keuangan',
      icon: <Wallet className="w-5 h-5" />,
      bgClass: 'bg-teal-50 border-teal-100',
      iconColorClass: 'text-[#007D85]',
      allowed: !session || canAccess('finance'),
      onClick: () => triggerModuleAccess('finance', 'dashboard'),
    },
    {
      id: 'fin-mutasi',
      label: 'Mutasi Kas',
      icon: <ArrowLeftRight className="w-5 h-5" />,
      bgClass: 'bg-cyan-50 border-cyan-100',
      iconColorClass: 'text-cyan-700',
      allowed: !session || canAccess('finance'),
      onClick: () => triggerModuleAccess('finance', 'transactions'),
    },
    {
      id: 'absensi',
      label: 'Absensi',
      icon: <Clock className="w-5 h-5" />,
      bgClass: 'bg-indigo-50 border-indigo-100',
      iconColorClass: 'text-indigo-600',
      allowed: true,
      onClick: () => {
        if (myEmployee) {
          openSelfService('clock')
        } else {
          triggerModuleAccess('hr', 'attendance')
        }
      },
    },
    {
      id: 'shifts',
      label: 'Jadwal Shift',
      icon: <CalendarDays className="w-5 h-5" />,
      bgClass: 'bg-violet-50 border-violet-100',
      iconColorClass: 'text-violet-600',
      allowed: true,
      onClick: () => {
        if (currentRole === 'owner' || currentRole === 'hrd') {
          triggerModuleAccess('hr', 'shifts')
        } else if (myEmployee) {
          openSelfService('shifts')
        } else {
          triggerModuleAccess('hr', 'shifts')
        }
      },
    },
    {
      id: 'hr-dashboard',
      label: 'Data HRD',
      icon: <Users className="w-5 h-5" />,
      bgClass: 'bg-rose-50 border-rose-100',
      iconColorClass: 'text-rose-600',
      allowed: !session || canAccess('hr'),
      onClick: () => triggerModuleAccess('hr', 'dashboard'),
    },
    {
      id: 'all-menu',
      label: 'Lainnya',
      icon: <LayoutGrid className="w-5 h-5" />,
      bgClass: 'bg-slate-100 border-slate-200/80',
      iconColorClass: 'text-slate-700',
      allowed: true,
      onClick: () => setAllMenuSheetOpen(true),
    },
  ]

  const maskedMoney = (val: number) => (hideBalance ? 'Rp ••••••••' : formatRupiah(val))

  const attendanceEvaluation = useMemo(() => {
    if (!myEmployee || !myTodayAttendance?.checkIn) return null
    const sch = resolveEmployeeSchedule(
      myEmployee,
      db.settings.attendanceSettings,
      db.shiftSchedules,
      todayISO
    )
    return evaluateClockIn(myTodayAttendance.checkIn, sch)
  }, [myEmployee, myTodayAttendance, db.settings.attendanceSettings, db.shiftSchedules, todayISO])

  return (
    <div className="min-h-screen bg-[#F4F7F9] text-[#0F172A] pb-28 font-sans">
      {/* 1. Curved Deep Emerald Header (Mobile Banking Style) */}
      <header className="relative mbank-header-gradient text-white pt-[max(0.9rem,env(safe-area-inset-top))] pb-20 px-4 rounded-b-[28px] overflow-hidden">
        {/* Ambient decorative glow */}
        <div className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-teal-300/15 blur-2xl" />
        <div className="pointer-events-none absolute bottom-0 -left-10 w-36 h-36 rounded-full bg-emerald-300/15 blur-2xl" />

        <div className="relative z-10 max-w-md mx-auto flex items-center justify-between gap-2">
          {/* Kiri: Avatar + Sapaan + Nama */}
          <button
            type="button"
            onClick={() => (session ? setAccountSheetOpen(true) : onRequireLogin?.())}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            {session?.user.avatar ? (
              <img
                src={session.user.avatar}
                alt={session.user.name}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-white/30 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md ring-2 ring-white/25 flex items-center justify-center shrink-0 p-1.5">
                <img
                  src="/icon-heejoo-jeda.png"
                  alt="TIA Hub"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[11px] text-emerald-100/85 font-medium leading-tight">
                {greetingText}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold text-white truncate max-w-[155px]">
                  {session ? session.user.name : 'TIA Business Hub'}
                </span>
                {session && (
                  <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-[9px] font-bold uppercase tracking-wide text-emerald-100 shrink-0">
                    {currentRole}
                  </span>
                )}
              </div>
            </div>
          </button>

          {/* Kanan: Notifikasi, Sync & Izin */}
          <div className="flex items-center gap-1.5 shrink-0">
            {session && session.mode !== 'demo' && (
              <button
                type="button"
                onClick={syncNow}
                className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition cursor-pointer"
                title="Sinkronkan Data Sheets"
              >
                {syncStatus === 'syncing' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : syncStatus === 'error' ? (
                  <CloudOff className="w-4 h-4 text-rose-300" />
                ) : (
                  <Cloud className="w-4 h-4 text-emerald-200" />
                )}
              </button>
            )}

            {session && (
              <div className="[&_button]:!bg-white/12 [&_button]:!border-white/15 [&_button]:!text-white [&_button]:!rounded-full [&_button]:!w-9 [&_button]:!h-9 [&_button]:!p-0 [&_button]:!justify-center">
                <NotificationBell variant="topbar" />
              </div>
            )}

            <button
              type="button"
              onClick={() => setPermissionsOpen(true)}
              className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition cursor-pointer"
              title="Izin Perangkat"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-200" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Mobile Container */}
      <main className="relative z-10 max-w-md mx-auto px-4 space-y-4">
        {/* 2. Overlapping Hero Balance / Status Card */}
        <section className="-mt-14 mbank-balance-card rounded-3xl p-4 border border-white/90">
          {!session ? (
            /* Guest Card */
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#047857] text-[10px] font-bold">
                    <Sparkles className="w-3 h-3" />
                    Pusat Kendali Terpadu
                  </span>
                  <h2 className="text-base font-extrabold text-[#0F172A] mt-1">
                    Masuk ke TIA BUSINESS HUB
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Kelola Kasir POS, Keuangan &amp; HRD langsung dari genggaman Anda.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRequireLogin?.()}
                className="w-full py-2.5 px-4 rounded-2xl mbank-fab-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk ke Akun</span>
              </button>
            </div>
          ) : currentRole === 'owner' || currentRole === 'keuangan' ? (
            /* Owner / Keuangan: Balance + Omzet Card */
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                    <span>Total Saldo Kas &amp; Rekening</span>
                  </div>
                  <div className="mds-numeric text-2xl font-extrabold text-[#0F172A] tracking-tight mt-0.5">
                    {maskedMoney(metrics.totalBalance)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHideBalance((v) => !v)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
                  aria-label={hideBalance ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                >
                  {hideBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Mini KPI Split */}
              <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100">
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100/80 px-3 py-2">
                  <div className="text-[10px] font-semibold text-emerald-800/80">
                    Omzet Hari Ini ({metrics.todayTxCount} trx)
                  </div>
                  <div className="mds-numeric text-xs font-extrabold text-emerald-700 mt-0.5 truncate">
                    {maskedMoney(metrics.todaySales)}
                  </div>
                </div>
                <div className="rounded-2xl bg-teal-50/70 border border-teal-100/80 px-3 py-2">
                  <div className="text-[10px] font-semibold text-teal-800/80">
                    {currentRole === 'owner' ? 'Kehadiran Hari Ini' : 'Pengeluaran Hari Ini'}
                  </div>
                  <div className="mds-numeric text-xs font-extrabold text-[#007D85] mt-0.5 truncate">
                    {currentRole === 'owner'
                      ? `${metrics.todayPresent} / ${metrics.activeEmployees} Pegawai`
                      : maskedMoney(metrics.todayFinExpense)}
                  </div>
                </div>
              </div>

              {/* Quick Action Pill Strip */}
              <div className="flex items-center gap-2 pt-0.5">
                {canAccess('pos') && (
                  <button
                    type="button"
                    onClick={() => triggerModuleAccess('pos', 'pos')}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Buka Kasir</span>
                  </button>
                )}
                {canAccess('finance') && (
                  <button
                    type="button"
                    onClick={() => triggerModuleAccess('finance', 'transactions')}
                    className="flex-1 py-2 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[#007D85] text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Mutasi Kas</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Kasir / HRD: Shift & Attendance Status Hero Card */
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      myTodayAttendance?.checkOut
                        ? 'bg-indigo-100 text-indigo-700'
                        : myTodayAttendance?.checkIn
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {myTodayAttendance?.checkIn ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <Clock className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Status Absensi Hari Ini
                    </div>
                    <div className="text-sm font-extrabold text-[#0F172A] truncate">
                      {!myEmployee
                        ? 'Akun Belum Terhubung Pegawai'
                        : myTodayAttendance?.checkOut
                        ? `Selesai (${myTodayAttendance.checkIn} - ${myTodayAttendance.checkOut})`
                        : myTodayAttendance?.checkIn
                        ? `Clock In ${myTodayAttendance.checkIn} • ${
                            attendanceEvaluation?.isLate ? attendanceEvaluation.label : 'Tepat Waktu'
                          }`
                        : 'Belum Clock In'}
                    </div>
                  </div>
                </div>
                {currentRole === 'kasir' && (
                  <button
                    type="button"
                    onClick={() => setHideBalance((v) => !v)}
                    className="p-2 rounded-xl bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                    aria-label="Toggle nominal"
                  >
                    {hideBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100">
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 px-3 py-2">
                  <div className="text-[10px] font-semibold text-emerald-800/80">
                    {currentRole === 'kasir' ? 'Omzet Hari Ini' : 'Pegawai Hadir'}
                  </div>
                  <div className="mds-numeric text-xs font-extrabold text-emerald-700 mt-0.5 truncate">
                    {currentRole === 'kasir'
                      ? maskedMoney(metrics.todaySales)
                      : `${metrics.todayPresent} / ${metrics.activeEmployees} Hadir`}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-200/70 px-3 py-2">
                  <div className="text-[10px] font-semibold text-slate-500">
                    {currentRole === 'kasir' ? 'Transaksi Hari Ini' : 'Role Aktif'}
                  </div>
                  <div className="mds-numeric text-xs font-extrabold text-slate-800 mt-0.5 truncate">
                    {currentRole === 'kasir'
                      ? `${metrics.todayTxCount} Struk`
                      : ROLE_LABELS[currentRole || 'hrd']}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {myEmployee && !myTodayAttendance?.checkIn ? (
                  <button
                    type="button"
                    onClick={() => openSelfService('clock')}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Clock In Sekarang</span>
                  </button>
                ) : myEmployee && !myTodayAttendance?.checkOut ? (
                  <button
                    type="button"
                    onClick={() => openSelfService('clock')}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Clock Out</span>
                  </button>
                ) : null}

                {currentRole === 'kasir' && (
                  <button
                    type="button"
                    onClick={() => triggerModuleAccess('pos', 'pos')}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#007D85] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Buka Kasir</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Banner Cepat Absensi untuk Owner/Keuangan yang juga terdaftar sebagai pegawai */}
        {session && (currentRole === 'owner' || currentRole === 'keuangan') && myEmployee && (
          <button
            type="button"
            onClick={() => openSelfService('clock')}
            className="w-full bg-white rounded-2xl px-3.5 py-2.5 border border-slate-200/80 shadow-2xs flex items-center justify-between gap-2 text-left active:scale-[0.99] transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  myTodayAttendance?.checkIn
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-amber-50 text-amber-600'
                }`}
              >
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0F172A] truncate">
                  Absensi Saya ({myEmployee.name})
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {myTodayAttendance?.checkOut
                    ? `Selesai • ${myTodayAttendance.checkIn} - ${myTodayAttendance.checkOut}`
                    : myTodayAttendance?.checkIn
                    ? `Clock In ${myTodayAttendance.checkIn} • Tap untuk Clock Out`
                    : 'Belum Clock In hari ini • Tap untuk absen'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        )}

        {/* 3. Grid Menu Ikon 4 Kolom (Signature Mobile Banking Grid) */}
        <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Layanan Utama
            </h3>
            <button
              type="button"
              onClick={() => setAllMenuSheetOpen(true)}
              className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
            >
              <span>Semua Menu</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-y-4 gap-x-2">
            {quickMenuTiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={tile.onClick}
                className={`flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform ${
                  tile.allowed ? '' : 'opacity-55'
                }`}
              >
                <div
                  className={`relative w-12 h-12 rounded-2xl border flex items-center justify-center shadow-2xs transition-colors ${tile.bgClass} ${tile.iconColorClass}`}
                >
                  {tile.icon}
                  {!tile.allowed && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-800 text-white flex items-center justify-center ring-2 ring-white">
                      <Lock className="w-2.5 h-2.5" />
                    </span>
                  )}
                  {tile.badgeDot && tile.allowed && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 ring-2 ring-white" />
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-700 leading-tight text-center line-clamp-2">
                  {tile.label}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 4. Aktivitas Terbaru (Gaya Mutasi Terakhir M-Banking) */}
        {session && (
          <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Aktivitas Terbaru
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (canAccess('finance')) triggerModuleAccess('finance', 'transactions')
                  else if (canAccess('pos')) triggerModuleAccess('pos', 'reports')
                  else triggerModuleAccess('hr', 'attendance')
                }}
                className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
              >
                <span>Lihat Semua</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentActivities.length === 0 ? (
              <div className="text-center py-5 text-xs text-slate-400">
                Belum ada aktivitas tercatat hari ini.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentActivities.map((item) => (
                  <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                        item.kind === 'pos'
                          ? 'bg-emerald-50 text-emerald-600'
                          : item.kind === 'income'
                          ? 'bg-teal-50 text-[#007D85]'
                          : item.kind === 'expense'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-indigo-50 text-indigo-600'
                      }`}
                    >
                      {item.kind === 'pos' ? (
                        <ShoppingCart className="w-4 h-4" />
                      ) : item.kind === 'income' ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : item.kind === 'expense' ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <CalendarCheck className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-[#0F172A] truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                    </div>
                    {item.amountText && (
                      <div
                        className={`mds-numeric text-xs font-extrabold shrink-0 ${
                          item.neutral
                            ? 'text-slate-600'
                            : item.positive
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {item.neutral
                          ? item.amountText
                          : hideBalance
                          ? '••••••'
                          : item.amountText}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 5. Kartu Pengingat Harian Ringkas */}
        <section className="rounded-3xl bg-gradient-to-r from-[#042819] to-[#065F46] text-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-white/12 flex items-center justify-center shrink-0 text-amber-300">
              <Quote className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                  Pengingat Hari Ini
                </span>
                <button
                  type="button"
                  onClick={() => setQuoteIdx((prev) => (prev + 1) % SHORT_QUOTES.length)}
                  className="p-1 rounded-full hover:bg-white/15 text-emerald-200 cursor-pointer"
                  aria-label="Ganti pengingat"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-emerald-50/95 leading-relaxed">
                &ldquo;{SHORT_QUOTES[quoteIdx]}&rdquo;
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Navigation Bar Gaya Mobile Banking */}
      <MobileBottomNav
        activeTab="hub"
        role={currentRole}
        hasClockInBadge={Boolean(session && canAccess('pos') && needsClockInForPos)}
        onSelectHub={() => {}}
        onOpenModule={(mod, sub) => {
          if (mod === 'hub') return
          triggerModuleAccess(mod, sub)
        }}
        onQuickClockIn={myEmployee ? () => openSelfService('clock') : undefined}
        onOpenAccountOrMenu={() => (session ? setAccountSheetOpen(true) : onRequireLogin?.())}
        rightTabMode="account"
      />

      {/* Bottom Sheet: Semua Layanan (All Menu) */}
      {allMenuSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-xs">
          <div
            className="fixed inset-0"
            onClick={() => setAllMenuSheetOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-t-3xl max-h-[84vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="pt-2.5 pb-2 px-5 border-b border-slate-100 flex flex-col items-center">
              <div className="w-10 h-1 rounded-full bg-slate-300 mb-2.5" />
              <div className="w-full flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#0F172A]">Semua Layanan</h3>
                <button
                  type="button"
                  onClick={() => setAllMenuSheetOpen(false)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-5 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {/* Grup Kasir */}
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 mb-2.5">
                  Kasir &amp; Penjualan
                </div>
                <div className="grid grid-cols-4 gap-3">
                  {[
                    { label: 'Dashboard', sub: 'dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
                    { label: 'Kasir POS', sub: 'pos', icon: <ShoppingCart className="w-5 h-5" /> },
                    { label: 'Daftar Menu', sub: 'menu:daftar', icon: <UtensilsCrossed className="w-5 h-5" /> },
                    { label: 'Bahan Baku', sub: 'menu:bahan', icon: <Package className="w-5 h-5" /> },
                    { label: 'Simulasi HPP', sub: 'menu:simulasi', icon: <Calculator className="w-5 h-5" /> },
                    { label: 'Laporan POS', sub: 'reports', icon: <TrendingUp className="w-5 h-5" /> },
                  ].map((item) => (
                    <button
                      key={item.sub}
                      type="button"
                      onClick={() => {
                        setAllMenuSheetOpen(false)
                        triggerModuleAccess('pos', item.sub)
                      }}
                      className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
                        {item.icon}
                      </div>
                      <span className="text-[10.5px] font-semibold text-slate-700 text-center leading-tight">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Grup Keuangan */}
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#007D85] mb-2.5">
                  Manajemen Keuangan
                </div>
                <div className="grid grid-cols-4 gap-3">
                  {[
                    { label: 'Ringkasan', sub: 'dashboard', icon: <Wallet className="w-5 h-5" /> },
                    { label: 'Mutasi Kas', sub: 'transactions', icon: <ArrowLeftRight className="w-5 h-5" /> },
                    { label: 'Rekening', sub: 'accounts', icon: <Landmark className="w-5 h-5" /> },
                    { label: 'Anggaran', sub: 'budget', icon: <PiggyBank className="w-5 h-5" /> },
                    { label: 'Laba Rugi', sub: 'report', icon: <BarChart3 className="w-5 h-5" /> },
                  ].map((item) => (
                    <button
                      key={item.sub}
                      type="button"
                      onClick={() => {
                        setAllMenuSheetOpen(false)
                        triggerModuleAccess('finance', item.sub)
                      }}
                      className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-100 text-[#007D85] flex items-center justify-center">
                        {item.icon}
                      </div>
                      <span className="text-[10.5px] font-semibold text-slate-700 text-center leading-tight">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Grup HRD */}
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700 mb-2.5">
                  HRD &amp; Kepegawaian
                </div>
                <div className="grid grid-cols-4 gap-3">
                  {[
                    { label: 'Dashboard', sub: 'dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
                    { label: 'Pegawai', sub: 'employees', icon: <Users className="w-5 h-5" /> },
                    { label: 'Jadwal Shift', sub: 'shifts', icon: <CalendarDays className="w-5 h-5" /> },
                    { label: 'Absensi', sub: 'attendance', icon: <CalendarCheck className="w-5 h-5" /> },
                    { label: 'Izin & Cuti', sub: 'leaves', icon: <CalendarOff className="w-5 h-5" /> },
                    { label: 'Koreksi', sub: 'corrections', icon: <FileEdit className="w-5 h-5" /> },
                    { label: 'Performa', sub: 'performance', icon: <Award className="w-5 h-5" /> },
                    { label: 'Penggajian', sub: 'payroll', icon: <Banknote className="w-5 h-5" /> },
                  ].map((item) => (
                    <button
                      key={item.sub}
                      type="button"
                      onClick={() => {
                        setAllMenuSheetOpen(false)
                        triggerModuleAccess('hr', item.sub)
                      }}
                      className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
                        {item.icon}
                      </div>
                      <span className="text-[10.5px] font-semibold text-slate-700 text-center leading-tight">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Grup Layanan Mandiri & Sistem */}
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">
                  Layanan Mandiri &amp; Pengaturan
                </div>
                <div className="grid grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setAllMenuSheetOpen(false)
                      openSelfService('leaves')
                    }}
                    className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center">
                      <CalendarOff className="w-5 h-5" />
                    </div>
                    <span className="text-[10.5px] font-semibold text-slate-700 text-center leading-tight">
                      Ajukan Izin
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAllMenuSheetOpen(false)
                      setPermissionsOpen(true)
                    }}
                    className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <span className="text-[10.5px] font-semibold text-slate-700 text-center leading-tight">
                      Izin GPS/Cam
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAllMenuSheetOpen(false)
                      triggerModuleAccess('settings', 'general')
                    }}
                    className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
                      <Settings className="w-5 h-5" />
                    </div>
                    <span className="text-[10.5px] font-semibold text-slate-700 text-center leading-tight">
                      {canAccess('settings') ? 'Pengaturan' : 'Printer'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sheet: Akun & Pengaturan Cepat */}
      {accountSheetOpen && session && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => setAccountSheetOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white rounded-t-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl">
            <div className="flex flex-col items-center -mt-2">
              <div className="w-10 h-1 rounded-full bg-slate-300 mb-3" />
              <div className="w-full flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#059669] to-[#007D85] text-white flex items-center justify-center font-extrabold text-base shrink-0">
                    {session.user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#0F172A] truncate">
                      {session.user.name}
                    </div>
                    <div className="text-xs font-semibold text-[#047857]">
                      {ROLE_LABELS[session.user.role]}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountSheetOpen(false)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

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

            <div className="space-y-2">
              {myEmployee && (
                <button
                  type="button"
                  onClick={() => {
                    setAccountSheetOpen(false)
                    openSelfService('clock')
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-emerald-600" />
                    Absensi, Shift &amp; Izin Saya
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setAccountSheetOpen(false)
                  triggerModuleAccess('settings', 'general')
                }}
                className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-[#007D85]" />
                  {canAccess('settings') ? 'Pengaturan Sistem & User' : 'Pengaturan Printer'}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setAccountSheetOpen(false)
                  setPermissionsOpen(true)
                }}
                className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  Izin Kamera, GPS &amp; Bluetooth
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setAccountSheetOpen(false)
                  handleRequestLogout()
                }}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-xs font-extrabold text-rose-700 cursor-pointer mt-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar dari Akun</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Existing Modals (Self-Service, Clock In Gate, Attendance Success, Shift Sales, Permissions, Denied) */}
      <EmployeeSelfServiceModal
        open={selfServiceOpen || clockInGateForPos}
        initialTab={clockInGateForPos ? 'clock' : selfServiceTab}
        mandatoryGateMessage={
          clockInGateForPos
            ? 'Silakan lakukan absensi Clock In (verifikasi radius outlet & foto selfie) untuk mulai bekerja di Aplikasi Kasir.'
            : null
        }
        onClose={() => {
          setSelfServiceOpen(false)
          setLogoutAfterClockOut(false)
          if (clockInGateForPos) onCancelClockInGate?.()
        }}
        onClockSuccess={(mode, result) => {
          setSelfServiceOpen(false)
          if (mode === 'in' && clockInGateForPos) {
            if (result) {
              setPendingPosGateAfterSuccess(true)
              setAttendanceSuccess(result)
            } else {
              onCompleteClockInGate?.()
            }
            return
          }
          if (result) {
            setAttendanceSuccess(result)
          } else if (mode === 'out') {
            setShiftReportOpen(true)
          }
        }}
      />

      <AttendanceSuccessModal
        open={Boolean(attendanceSuccess)}
        data={attendanceSuccess}
        onClose={() => {
          const wasClockOut = attendanceSuccess?.mode === 'out'
          setAttendanceSuccess(null)
          if (pendingPosGateAfterSuccess) {
            setPendingPosGateAfterSuccess(false)
            onCompleteClockInGate?.()
            return
          }
          if (wasClockOut && logoutAfterClockOut) {
            setLogoutAfterClockOut(false)
            logout()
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
          setSelfServiceTab('clock')
          setSelfServiceOpen(true)
        }}
      />

      <DevicePermissionsModal
        open={permissionsOpen}
        onClose={() => setPermissionsOpen(false)}
      />

      {activeDeniedMod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl border border-slate-200 overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-[#DC2626] via-[#D97706] to-[#DC2626]" />
            <div className="p-5 text-center space-y-3.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-[#0F172A]">Akses Modul Dibatasi</h3>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Role{' '}
                  <strong className="text-[#0F172A]">
                    {ROLE_LABELS[currentRole || 'kasir']}
                  </strong>{' '}
                  tidak memiliki akses ke{' '}
                  <strong className="text-[#DC2626]">
                    {MODULE_ACCESS_INFO[activeDeniedMod].name}
                  </strong>
                  .
                </p>
                <p className="text-[11px] text-[#64748B] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  Khusus: <strong className="text-[#0F172A]">{MODULE_ACCESS_INFO[activeDeniedMod].allowedRoles}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeDeniedModal}
                  className="flex-1 py-2.5 rounded-xl bg-[#0F172A] text-white font-bold text-xs cursor-pointer"
                >
                  Mengerti
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeDeniedModal()
                    logout()
                  }}
                  className="py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
                >
                  Ganti Akun
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
