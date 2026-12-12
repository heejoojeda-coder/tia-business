import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Award,
  Banknote,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileEdit,
  Repeat,
  TrendingUp,
  Users,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApp } from '../../context/AppContext'
import { formatDate, formatRupiah, getCurrentMonthISO, getTodayISO } from '../../utils/format'
import { computeEmployeePerformance } from '../../utils/hrPerformance'
import { resolveEmployeeSchedule } from '../../utils/workSchedule'
import { PremiumChartTooltip } from '../ui'

const HIDE_HR_KEY = 'yulitiani_mobile_hide_hr_v1'

type HrOpsTab = 'kehadiran' | 'approval' | 'performa'

interface MobileHrDashboardProps {
  onNavigateSubPage: (subKey: string) => void
}

export const MobileHrDashboard: React.FC<MobileHrDashboardProps> = ({
  onNavigateSubPage,
}) => {
  const { db } = useApp()
  const [hideAmount, setHideAmount] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_HR_KEY) === '1'
    } catch {
      return false
    }
  })
  const [opsTab, setOpsTab] = useState<HrOpsTab>('kehadiran')

  useEffect(() => {
    try {
      localStorage.setItem(HIDE_HR_KEY, hideAmount ? '1' : '0')
    } catch {
      // ignore
    }
  }, [hideAmount])

  const todayISO = getTodayISO()
  const currentMonth = getCurrentMonthISO()

  const monthLabel = useMemo(() => {
    const [y, m] = currentMonth.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
      month: 'short',
      year: 'numeric',
    })
  }, [currentMonth])

  const empName = (id: string) => db.employees.find((e) => e.id === id)?.name || 'Pegawai'

  const summary = useMemo(() => {
    const activeEmployees = db.employees.filter((e) => e.status !== 'Nonaktif')
    const todayAttendance = db.attendance.filter((a) => a.date === todayISO)

    const presentCount = todayAttendance.filter(
      (a) => a.status === 'Hadir' || a.status === 'Terlambat'
    ).length
    const lateCount = todayAttendance.filter((a) => a.status === 'Terlambat').length
    const leaveCount = todayAttendance.filter(
      (a) => a.status === 'Izin' || a.status === 'Cuti' || a.status === 'Sakit'
    ).length
    const alphaCount = todayAttendance.filter((a) => a.status === 'Alpha').length

    const scheduledWorkingEmployees = activeEmployees.filter((emp) => {
      const sch = resolveEmployeeSchedule(
        emp,
        db.settings.attendanceSettings,
        db.shiftSchedules,
        todayISO
      )
      return !sch.isDayOff
    })

    const notClockedInEmployees = scheduledWorkingEmployees.filter(
      (emp) => !todayAttendance.some((a) => a.employeeId === emp.id)
    )

    const attendanceRate =
      scheduledWorkingEmployees.length > 0
        ? Math.min(100, Math.round((presentCount / scheduledWorkingEmployees.length) * 100))
        : 0

    const pendingLeaves = (db.leaveRequests || []).filter((l) => l.status === 'Menunggu')
    const pendingCorrections = (db.attendanceCorrections || []).filter(
      (c) => c.status === 'Menunggu'
    )
    const pendingSwaps = (db.shiftSwapRequests || []).filter((s) => s.status === 'Menunggu')
    const totalPending =
      pendingLeaves.length + pendingCorrections.length + pendingSwaps.length

    const monthPayrolls = db.payrolls.filter((p) => p.period === currentMonth)
    const payrollPaid = monthPayrolls
      .filter((p) => p.status === 'Dibayar')
      .reduce((s, p) => s + p.netSalary, 0)
    const payrollDraft = monthPayrolls
      .filter((p) => p.status === 'Draft')
      .reduce((s, p) => s + p.netSalary, 0)

    const recentAttendance = [...todayAttendance]
      .sort((a, b) => (b.checkIn || '').localeCompare(a.checkIn || ''))
      .slice(0, 6)

    // Tren kehadiran 7 hari terakhir
    const attendance7Days: { label: string; Hadir: number; Terlambat: number }[] = []
    const now = new Date()
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`
      const recs = db.attendance.filter((a) => a.date === iso)
      attendance7Days.push({
        label: i === 0 ? 'Hari Ini' : `${dayNames[d.getDay()]} ${d.getDate()}`,
        Hadir: recs.filter((a) => a.status === 'Hadir' || a.status === 'Terlambat').length,
        Terlambat: recs.filter((a) => a.status === 'Terlambat').length,
      })
    }

    const monthPerformance = computeEmployeePerformance(
      db.employees,
      db.attendance,
      db.posTransactions,
      db.users,
      currentMonth
    )
    const topPerformer = monthPerformance[0] || null
    const sortedSales = [...monthPerformance].sort((a, b) => b.totalOmset - a.totalOmset)
    const topSales =
      sortedSales[0] && sortedSales[0].totalOmset > 0 ? sortedSales[0] : null

    return {
      activeCount: activeEmployees.length,
      totalEmployees: db.employees.length,
      presentCount,
      lateCount,
      leaveCount,
      absentOrNotInCount: alphaCount + notClockedInEmployees.length,
      notClockedInEmployees,
      attendanceRate,
      pendingLeaves,
      pendingCorrections,
      pendingSwaps,
      totalPending,
      payrollPaid,
      payrollDraft,
      payrollTotal: payrollPaid + payrollDraft,
      recentAttendance,
      attendance7Days,
      topPerformer,
      topSales,
    }
  }, [
    db.employees,
    db.attendance,
    db.leaveRequests,
    db.attendanceCorrections,
    db.shiftSchedules,
    db.shiftSwapRequests,
    db.settings.attendanceSettings,
    db.payrolls,
    db.posTransactions,
    db.users,
    todayISO,
    currentMonth,
  ])

  const masked = (val: number) => (hideAmount ? 'Rp ••••••' : formatRupiah(val))

  const menuIcons = [
    {
      label: 'Pegawai',
      icon: <Users className="w-5 h-5" />,
      bg: 'bg-emerald-50 border-emerald-100',
      color: 'text-emerald-600',
      onClick: () => onNavigateSubPage('employees'),
    },
    {
      label: 'Jadwal Shift',
      icon: <CalendarDays className="w-5 h-5" />,
      bg: 'bg-violet-50 border-violet-100',
      color: 'text-violet-600',
      badge: summary.pendingSwaps.length > 0 ? summary.pendingSwaps.length : undefined,
      onClick: () => onNavigateSubPage('shifts'),
    },
    {
      label: 'Absensi',
      icon: <CalendarCheck className="w-5 h-5" />,
      bg: 'bg-teal-50 border-teal-100',
      color: 'text-[#007D85]',
      onClick: () => onNavigateSubPage('attendance'),
    },
    {
      label: 'Izin & Cuti',
      icon: <CalendarOff className="w-5 h-5" />,
      bg: 'bg-amber-50 border-amber-100',
      color: 'text-amber-600',
      badge: summary.pendingLeaves.length > 0 ? summary.pendingLeaves.length : undefined,
      onClick: () => onNavigateSubPage('leaves'),
    },
    {
      label: 'Koreksi',
      icon: <FileEdit className="w-5 h-5" />,
      bg: 'bg-rose-50 border-rose-100',
      color: 'text-rose-600',
      badge:
        summary.pendingCorrections.length > 0
          ? summary.pendingCorrections.length
          : undefined,
      onClick: () => onNavigateSubPage('corrections'),
    },
    {
      label: 'Performa',
      icon: <Award className="w-5 h-5" />,
      bg: 'bg-indigo-50 border-indigo-100',
      color: 'text-indigo-600',
      onClick: () => onNavigateSubPage('performance'),
    },
    {
      label: 'Penggajian',
      icon: <Banknote className="w-5 h-5" />,
      bg: 'bg-cyan-50 border-cyan-100',
      color: 'text-cyan-700',
      onClick: () => onNavigateSubPage('payroll'),
    },
  ]

  return (
    <div className="space-y-4">
      {/* 1. Hero Card Kehadiran & Payroll */}
      <section className="mbank-balance-card rounded-3xl p-4 border border-white/90 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center flex-wrap gap-1.5">
              <span>Kehadiran Pegawai Hari Ini</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                {summary.attendanceRate}% Hadir
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="mds-numeric text-2xl font-extrabold text-[#0F172A]">
                {summary.presentCount}
              </span>
              <span className="mds-numeric text-sm font-bold text-slate-400">
                / {summary.activeCount} Aktif
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHideAmount((v) => !v)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
            aria-label="Toggle nominal gaji"
          >
            {hideAmount ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* 4 Mini Status Strip Kehadiran */}
        <div className="grid grid-cols-4 gap-1.5 pt-2.5 border-t border-slate-100 text-center">
          <div className="rounded-2xl bg-emerald-50/80 border border-emerald-100 py-2 px-1">
            <div className="mds-numeric text-sm font-extrabold text-[#047857]">
              {summary.presentCount}
            </div>
            <div className="text-[9.5px] font-bold text-emerald-800/80">Hadir</div>
          </div>
          <div className="rounded-2xl bg-amber-50/80 border border-amber-100 py-2 px-1">
            <div className="mds-numeric text-sm font-extrabold text-amber-700">
              {summary.lateCount}
            </div>
            <div className="text-[9.5px] font-bold text-amber-800/80">Telat</div>
          </div>
          <div className="rounded-2xl bg-teal-50/80 border border-teal-100 py-2 px-1">
            <div className="mds-numeric text-sm font-extrabold text-[#007D85]">
              {summary.leaveCount}
            </div>
            <div className="text-[9.5px] font-bold text-teal-800/80">Izin/Cuti</div>
          </div>
          <div className="rounded-2xl bg-rose-50/80 border border-rose-100 py-2 px-1">
            <div className="mds-numeric text-sm font-extrabold text-rose-600">
              {summary.absentOrNotInCount}
            </div>
            <div className="text-[9.5px] font-bold text-rose-800/80">Belum</div>
          </div>
        </div>

        {/* Strip Ringkas Penggajian Bulan Ini */}
        <button
          type="button"
          onClick={() => onNavigateSubPage('payroll')}
          className="w-full rounded-2xl bg-slate-50/90 border border-slate-100 px-3 py-2 flex items-center justify-between gap-2 text-left active:scale-[0.99] transition cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1.5">
              <span>Penggajian {monthLabel}</span>
              {summary.payrollDraft > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[9px] font-extrabold">
                  Ada Draft
                </span>
              )}
            </div>
            <div className="mds-numeric text-xs font-extrabold text-[#0F172A] mt-0.5 truncate">
              {summary.payrollTotal > 0
                ? masked(summary.payrollTotal)
                : 'Belum digenerate bulan ini'}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateSubPage('attendance')}
          className="w-full py-2.5 px-4 rounded-2xl mbank-fab-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
        >
          <Clock className="w-4 h-4" />
          <span>Buka Absensi &amp; Clock In/Out</span>
        </button>
      </section>

      {/* Banner Peringatan Antrean Approval */}
      {summary.totalPending > 0 && (
        <button
          type="button"
          onClick={() => setOpsTab('approval')}
          className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl bg-amber-50 border border-amber-200/80 text-left active:scale-[0.99] transition cursor-pointer"
        >
          <span className="w-9 h-9 rounded-xl bg-white text-amber-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-4 h-4" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-xs font-extrabold text-amber-900">
              {summary.totalPending} pengajuan menunggu approval
            </span>
            <span className="block text-[11px] text-amber-700/85 truncate">
              {summary.pendingLeaves.length} Izin/Cuti • {summary.pendingCorrections.length} Koreksi •{' '}
              {summary.pendingSwaps.length} Tukar Shift
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-amber-400 shrink-0" />
        </button>
      )}

      {/* 2. Grid Menu Ikon Simetris (Baris 1: 4 ikon, Baris 2: 3 ikon) */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
          Layanan HRD &amp; Tim
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-x-2">
            {menuIcons.slice(0, 4).map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
              >
                <div
                  className={`relative w-12 h-12 rounded-2xl border flex items-center justify-center shadow-2xs ${item.bg} ${item.color}`}
                >
                  {item.icon}
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-700 leading-tight text-center">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-x-2">
            {menuIcons.slice(4).map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
              >
                <div
                  className={`relative w-12 h-12 rounded-2xl border flex items-center justify-center shadow-2xs ${item.bg} ${item.color}`}
                >
                  {item.icon}
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-700 leading-tight text-center">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Kurva Tren Kehadiran 7 Hari Terakhir */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Tren Kehadiran 7 Hari
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Pegawai hadir &amp; terlambat sepekan terakhir
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-[10px] font-bold shrink-0">
            <span className="inline-flex items-center gap-1 text-[#047857]">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Hadir
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Telat
            </span>
          </div>
        </div>

        <div className="h-40 w-full -mx-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={summary.attendance7Days}
              margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
            >
              <defs>
                <linearGradient id="mobHrHadirGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="mobHrLateGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#D97706" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#D97706" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                minTickGap={10}
                tick={{ fontSize: 10, fill: '#64748B', fontWeight: 600 }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#94A3B8' }}
              />
              <Tooltip
                content={<PremiumChartTooltip valueFormatter={(v) => `${v} pegawai`} />}
              />
              <Area
                type="monotone"
                dataKey="Hadir"
                name="Hadir"
                stroke="#059669"
                strokeWidth={2.5}
                fill="url(#mobHrHadirGrad)"
                activeDot={{ r: 4.5, strokeWidth: 2, stroke: '#ffffff', fill: '#059669' }}
              />
              <Area
                type="monotone"
                dataKey="Terlambat"
                name="Terlambat"
                stroke="#D97706"
                strokeWidth={2}
                fill="url(#mobHrLateGrad)"
                activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: '#D97706' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 4. Operasional HRD (1 Kartu dengan 3 Tab Pill) */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Operasional HRD
          </h3>
          <button
            type="button"
            onClick={() =>
              onNavigateSubPage(
                opsTab === 'performa'
                  ? 'performance'
                  : opsTab === 'approval'
                  ? 'leaves'
                  : 'attendance'
              )
            }
            className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3 Tab Pill */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/70">
          {(
            [
              {
                key: 'kehadiran',
                label: 'Kehadiran',
                icon: <CalendarCheck className="w-3 h-3" />,
                count: summary.presentCount,
              },
              {
                key: 'approval',
                label: 'Approval',
                icon: <AlertCircle className="w-3 h-3" />,
                count: summary.totalPending,
              },
              {
                key: 'performa',
                label: 'Performa',
                icon: <Award className="w-3 h-3" />,
                count: 0,
              },
            ] as const
          ).map((tab) => {
            const active = opsTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setOpsTab(tab.key)}
                className={`py-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                      tab.key === 'approval'
                        ? 'bg-amber-100 text-amber-800'
                        : active
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* TAB 1: Kehadiran Hari Ini + Belum Clock In */}
        {opsTab === 'kehadiran' && (
          <div className="space-y-3">
            {summary.recentAttendance.length === 0 ? (
              <div className="rounded-2xl bg-slate-50/90 border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-400">
                Belum ada pegawai yang Clock In hari ini.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.recentAttendance.map((att) => {
                  const emp = db.employees.find((e) => e.id === att.employeeId)
                  const isLate = att.status === 'Terlambat'
                  const isAlpha = att.status === 'Alpha'
                  const isLeave =
                    att.status === 'Izin' || att.status === 'Cuti' || att.status === 'Sakit'
                  const avatarCls = isAlpha
                    ? 'bg-rose-50 text-rose-700'
                    : isLeave
                    ? 'bg-sky-50 text-sky-700'
                    : isLate
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-emerald-50 text-emerald-700'
                  const badgeCls = isAlpha
                    ? 'bg-rose-100 text-rose-800'
                    : isLeave
                    ? 'bg-sky-100 text-sky-800'
                    : isLate
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                  const subText =
                    isAlpha || isLeave
                      ? att.notes || `Status: ${att.status}`
                      : `In ${att.checkIn || '-'}${
                          att.checkOut ? ` • Out ${att.checkOut}` : ' • Sedang Bertugas'
                        }`
                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => onNavigateSubPage('attendance')}
                      className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <div
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 font-extrabold text-xs ${avatarCls}`}
                      >
                        {(emp?.name || 'P').charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-[#0F172A] truncate">
                          {emp?.name || 'Pegawai'}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mds-numeric">
                          {subText}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${badgeCls}`}
                      >
                        {att.status}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Pegawai Belum Clock In */}
            <div className="pt-2.5 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Belum Clock In ({summary.notClockedInEmployees.length})</span>
              </div>
              {summary.notClockedInEmployees.length === 0 ? (
                <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded-xl px-3 py-2 flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Semua pegawai aktif sudah tercatat hari ini.</span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {summary.notClockedInEmployees.map((emp) => {
                    const sch = resolveEmployeeSchedule(
                      emp,
                      db.settings.attendanceSettings,
                      db.shiftSchedules,
                      todayISO
                    )
                    return (
                      <span
                        key={emp.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-100 border border-slate-200/80 text-[10.5px] font-semibold text-slate-700"
                      >
                        <span>{emp.name}</span>
                        <span className="text-[9.5px] text-slate-400 mds-numeric">
                          {sch.workStartTime}
                        </span>
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Antrean Persetujuan */}
        {opsTab === 'approval' && (
          <>
            {summary.totalPending === 0 ? (
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 px-4 py-5 text-center space-y-1">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto" />
                <p className="text-xs font-bold text-emerald-800">
                  Tidak ada pengajuan tertunda
                </p>
                <p className="text-[11px] text-emerald-700/80">
                  Semua izin, koreksi absen, dan tukar shift sudah diproses.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {summary.pendingLeaves.slice(0, 3).map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onNavigateSubPage('leaves')}
                    className="w-full text-left p-2.5 rounded-2xl bg-amber-50/75 border border-amber-200/80 flex items-center justify-between gap-2 text-xs active:scale-[0.99] transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                        <CalendarOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="truncate">
                          {empName(req.employeeId)} • {req.type} ({req.totalDays} hr)
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                        {formatDate(req.startDate)} — {req.reason}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                      Tinjau
                    </span>
                  </button>
                ))}

                {summary.pendingCorrections.slice(0, 3).map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onNavigateSubPage('corrections')}
                    className="w-full text-left p-2.5 rounded-2xl bg-teal-50/75 border border-teal-200/80 flex items-center justify-between gap-2 text-xs active:scale-[0.99] transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                        <FileEdit className="w-3.5 h-3.5 text-[#007D85] shrink-0" />
                        <span className="truncate">
                          {empName(req.employeeId)} • Koreksi ({formatDate(req.date)})
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-500 truncate mt-0.5 mds-numeric">
                        {req.requestedStatus} ({req.requestedCheckIn || '--:--'}–
                        {req.requestedCheckOut || '--:--'})
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-teal-100 text-[#007D85] text-[10px] font-bold shrink-0">
                      Tinjau
                    </span>
                  </button>
                ))}

                {summary.pendingSwaps.slice(0, 3).map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onNavigateSubPage('shifts')}
                    className="w-full text-left p-2.5 rounded-2xl bg-violet-50/75 border border-violet-200/80 flex items-center justify-between gap-2 text-xs active:scale-[0.99] transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                        <Repeat className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                        <span className="truncate">
                          {empName(req.requesterEmployeeId)} ↔ {empName(req.targetEmployeeId)}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                        Tukar Shift ({req.requesterShift} ↔ {req.targetShift}) •{' '}
                        {formatDate(req.requesterDate)}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 text-[10px] font-bold shrink-0">
                      Tinjau
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {/* TAB 3: Sorotan Performa & Top Sales Bulan Ini */}
        {opsTab === 'performa' && (
          <div className="space-y-2.5">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-50/90 to-white border border-emerald-200/80 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#047857]">
                  Top Performer ({monthLabel})
                </div>
                <div className="text-sm font-extrabold text-[#0F172A] mt-0.5 truncate">
                  {summary.topPerformer ? summary.topPerformer.employee.name : 'Belum ada data'}
                </div>
                <div className="text-[11px] text-emerald-800 mt-0.5 mds-numeric">
                  {summary.topPerformer
                    ? `Skor ${summary.topPerformer.overallScore}/100 • Hadir ${summary.topPerformer.hadir}x`
                    : 'Catat absensi & kasir untuk melihat peringkat.'}
                </div>
              </div>
              {summary.topPerformer && (
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#047857] to-[#007D85] text-white font-extrabold text-base flex items-center justify-center shrink-0 shadow-sm">
                  {summary.topPerformer.grade}
                </div>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-gradient-to-br from-teal-50/90 to-white border border-teal-200/80 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#007D85]">
                  Top Sales ({monthLabel})
                </div>
                <div className="text-sm font-extrabold text-[#0F172A] mt-0.5 truncate">
                  {summary.topSales
                    ? summary.topSales.employee.name
                    : 'Belum ada penjualan terhubung'}
                </div>
                <div className="text-[11px] text-teal-900 mt-0.5 mds-numeric">
                  {summary.topSales
                    ? `${masked(summary.topSales.totalOmset)} • ${summary.topSales.trxCount} trx (${summary.topSales.itemsSold} item)`
                    : 'Hubungkan akun kasir di Data Pegawai.'}
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-teal-100/80 text-[#007D85] flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
