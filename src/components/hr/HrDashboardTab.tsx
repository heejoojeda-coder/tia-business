import React, { useMemo } from 'react'
import {
  AlertCircle,
  ArrowLeftRight,
  Award,
  Banknote,
  CalendarCheck,
  CalendarOff,
  CheckCircle2,
  Clock,
  FileEdit,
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
import { Employee } from '../../types'
import { formatDate, formatRupiah, getCurrentMonthISO, getTodayISO } from '../../utils/format'
import { computeEmployeePerformance } from '../../utils/hrPerformance'
import { resolveEmployeeSchedule } from '../../utils/workSchedule'
import { PremiumChartTooltip, StatCard } from '../ui'

interface HrDashboardTabProps {
  activeEmployees: Employee[]
  onNavigateTab: (tab: 'employees' | 'shifts' | 'attendance' | 'leaves' | 'corrections' | 'performance' | 'payroll') => void
}

export const HrDashboardTab: React.FC<HrDashboardTabProps> = ({
  activeEmployees,
  onNavigateTab,
}) => {
  const { db } = useApp()
  const today = getTodayISO()
  const currentMonth = getCurrentMonthISO()

  const todayAttendance = useMemo(
    () => db.attendance.filter((a) => a.date === today),
    [db.attendance, today]
  )

  const todayPresentCount = todayAttendance.filter(
    (a) => a.status === 'Hadir' || a.status === 'Terlambat'
  ).length
  const todayLateCount = todayAttendance.filter((a) => a.status === 'Terlambat').length
  const todayLeaveCount = todayAttendance.filter(
    (a) => a.status === 'Izin' || a.status === 'Cuti' || a.status === 'Sakit'
  ).length
  const todayAlphaCount = todayAttendance.filter((a) => a.status === 'Alpha').length

  const scheduledWorkingEmployees = useMemo(() => {
    return activeEmployees.filter((emp) => {
      const sch = resolveEmployeeSchedule(emp, db.settings.attendanceSettings, db.shiftSchedules, today)
      return !sch.isDayOff
    })
  }, [activeEmployees, db.settings.attendanceSettings, db.shiftSchedules, today])

  const notClockedInEmployees = useMemo(() => {
    return scheduledWorkingEmployees.filter(
      (emp) => !todayAttendance.some((a) => a.employeeId === emp.id)
    )
  }, [scheduledWorkingEmployees, todayAttendance])

  const attendanceRateToday =
    scheduledWorkingEmployees.length > 0
      ? Math.min(100, Math.round((todayPresentCount / scheduledWorkingEmployees.length) * 100))
      : 0

  const pendingLeaves = useMemo(
    () => (db.leaveRequests || []).filter((r) => r.status === 'Menunggu'),
    [db.leaveRequests]
  )
  const pendingCorrections = useMemo(
    () => (db.attendanceCorrections || []).filter((r) => r.status === 'Menunggu'),
    [db.attendanceCorrections]
  )
  const pendingSwaps = useMemo(
    () => (db.shiftSwapRequests || []).filter((r) => r.status === 'Menunggu'),
    [db.shiftSwapRequests]
  )
  const totalPendingApprovals = pendingLeaves.length + pendingCorrections.length + pendingSwaps.length

  const monthPayrolls = useMemo(
    () => db.payrolls.filter((p) => p.period === currentMonth),
    [db.payrolls, currentMonth]
  )
  const payrollPaid = monthPayrolls
    .filter((p) => p.status === 'Dibayar')
    .reduce((s, p) => s + p.netSalary, 0)
  const payrollDraft = monthPayrolls
    .filter((p) => p.status === 'Draft')
    .reduce((s, p) => s + p.netSalary, 0)

  const monthPerformance = useMemo(
    () =>
      computeEmployeePerformance(
        db.employees,
        db.attendance,
        db.posTransactions,
        db.users,
        currentMonth
      ),
    [db.employees, db.attendance, db.posTransactions, db.users, currentMonth]
  )

  const topPerformer = monthPerformance[0] || null
  const topSales = useMemo(() => {
    const sorted = [...monthPerformance].sort((a, b) => b.totalOmset - a.totalOmset)
    return sorted[0] && sorted[0].totalOmset > 0 ? sorted[0] : null
  }, [monthPerformance])

  const empName = (id: string) => db.employees.find((e) => e.id === id)?.name || '-'

  // 7-day attendance curve
  const attendance7Days = useMemo(() => {
    const out: { label: string; Hadir: number; Terlambat: number; Izin: number }[] = []
    const now = new Date()
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const recs = db.attendance.filter((a) => a.date === iso)
      out.push({
        label: i === 0 ? 'Hari Ini' : `${dayNames[d.getDay()]} ${d.getDate()}`,
        Hadir: recs.filter((a) => a.status === 'Hadir' || a.status === 'Terlambat').length,
        Terlambat: recs.filter((a) => a.status === 'Terlambat').length,
        Izin: recs.filter((a) => a.status === 'Izin' || a.status === 'Cuti' || a.status === 'Sakit').length,
      })
    }
    return out
  }, [db.attendance])

  const sparkAttendance = useMemo(() => attendance7Days.map((d) => d.Hadir), [attendance7Days])

  return (
    <div className="space-y-5">
      {/* KPI Utama HRD */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Pegawai Aktif"
          value={`${activeEmployees.length} / ${db.employees.length}`}
          hint={`${db.employees.filter((e) => e.status === 'Cuti').length} sedang cuti`}
          accent="teal"
          badge="SDM Aktif"
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="Kehadiran Hari Ini"
          value={`${todayPresentCount} / ${activeEmployees.length}`}
          hint={todayLateCount > 0 ? `${todayLateCount} pegawai terlambat` : 'Semua tepat waktu'}
          tone="text-[#047857]"
          accent="emerald"
          badge={`${attendanceRateToday}% Hadir`}
          icon={<CalendarCheck className="w-4 h-4" />}
          sparkline={sparkAttendance}
        />
        <StatCard
          label="Menunggu Approval"
          value={`${totalPendingApprovals}`}
          hint={`${pendingLeaves.length} Izin/Cuti • ${pendingCorrections.length} Koreksi • ${pendingSwaps.length} Tukar Shift`}
          tone={totalPendingApprovals > 0 ? 'text-amber-600' : 'text-slate-900'}
          accent={totalPendingApprovals > 0 ? 'amber' : 'slate'}
          badge={totalPendingApprovals > 0 ? 'Perlu Tinjau' : 'Bersih'}
          icon={<AlertCircle className="w-4 h-4" />}
        />
        <StatCard
          label={`Penggajian (${currentMonth})`}
          value={formatRupiah(payrollPaid + payrollDraft)}
          hint={
            payrollDraft > 0
              ? `Draft: ${formatRupiah(payrollDraft)} • Dibayar: ${formatRupiah(payrollPaid)}`
              : payrollPaid > 0
              ? 'Semua slip bulan ini sudah dibayar'
              : 'Belum digenerate untuk bulan ini'
          }
          accent="emerald"
          badge={payrollDraft > 0 ? 'Ada Draft' : 'Payroll'}
          icon={<Banknote className="w-4 h-4" />}
        />
      </div>

      {/* Kurva Tren Kehadiran 7 Hari Terakhir */}
      <div className="premium-chart-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#007D85] mb-1">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Analitik Kehadiran 7 Hari</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
              Kurva Tren Kehadiran &amp; Kedisiplinan Pegawai
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan jumlah pegawai hadir, terlambat, dan izin/cuti selama 7 hari terakhir.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#047857]">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Hadir
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              Terlambat
            </span>
          </div>
        </div>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={attendance7Days} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="hrHadirGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="hrLateGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#D97706" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#D97706" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                dy={6}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#64748B' }}
              />
              <Tooltip
                content={<PremiumChartTooltip valueFormatter={(v) => `${v} pegawai`} />}
              />
              <Area
                type="monotone"
                dataKey="Hadir"
                name="Hadir"
                stroke="#059669"
                strokeWidth={3}
                fill="url(#hrHadirGrad)"
                activeDot={{ r: 6, strokeWidth: 2, stroke: '#ffffff', fill: '#059669' }}
              />
              <Area
                type="monotone"
                dataKey="Terlambat"
                name="Terlambat"
                stroke="#D97706"
                strokeWidth={2.5}
                fill="url(#hrLateGrad)"
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#D97706' }}
              />
              <Area
                type="monotone"
                dataKey="Izin"
                name="Izin / Cuti / Sakit"
                stroke="#0284C7"
                strokeWidth={2}
                fillOpacity={0.12}
                fill="#0284C7"
                activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: '#0284C7' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Baris Tengah: Status Absensi Hari Ini + Antrean Approval Owner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Monitoring Absensi Hari Ini */}
        <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">
                Status Kehadiran Hari Ini ({formatDate(today)})
              </h3>
              <p className="text-[11px] text-slate-500">
                Pantauan pegawai yang sudah Clock In dan yang belum absen.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('attendance')}
              className="text-xs font-bold text-[#007D85] hover:underline cursor-pointer shrink-0"
            >
              Kelola Absensi →
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2.5 text-center">
            <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200/80">
              <div className="text-lg font-extrabold text-[#047857] mds-numeric">{todayPresentCount}</div>
              <div className="text-[10px] font-bold text-emerald-800 mt-0.5">Hadir</div>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80">
              <div className="text-lg font-extrabold text-amber-700 mds-numeric">{todayLateCount}</div>
              <div className="text-[10px] font-bold text-amber-800 mt-0.5">Terlambat</div>
            </div>
            <div className="p-3 rounded-2xl bg-teal-50/80 border border-teal-200/80">
              <div className="text-lg font-extrabold text-[#007D85] mds-numeric">{todayLeaveCount}</div>
              <div className="text-[10px] font-bold text-teal-800 mt-0.5">Izin/Cuti</div>
            </div>
            <div className="p-3 rounded-2xl bg-rose-50/80 border border-rose-200/80">
              <div className="text-lg font-extrabold text-rose-700 mds-numeric">
                {todayAlphaCount + notClockedInEmployees.length}
              </div>
              <div className="text-[10px] font-bold text-rose-800 mt-0.5">Belum/Alpha</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Pegawai Belum Clock In Hari Ini ({notClockedInEmployees.length})</span>
            </div>
            {notClockedInEmployees.length === 0 ? (
              <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Seluruh pegawai aktif sudah tercatat absensinya hari ini.</span>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {notClockedInEmployees.map((emp) => {
                  const sch = resolveEmployeeSchedule(
                    emp,
                    db.settings.attendanceSettings,
                    db.shiftSchedules,
                    today
                  )
                  return (
                    <span
                      key={emp.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs font-semibold text-slate-700"
                    >
                      <span>{emp.name}</span>
                      <span className="text-[10px] font-medium text-slate-500 mds-numeric">
                        ({sch.workStartTime}–{sch.workEndTime})
                      </span>
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Antrean Persetujuan Owner */}
        <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">
                Antrean Persetujuan Owner ({totalPendingApprovals})
              </h3>
              <p className="text-[11px] text-slate-500">
                Pengajuan Izin/Cuti &amp; Koreksi Absen yang membutuhkan keputusan.
              </p>
            </div>
          </div>

          {totalPendingApprovals === 0 ? (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Tidak ada pengajuan tertunda. Semua pengajuan sudah diproses.</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {pendingLeaves.slice(0, 3).map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => onNavigateTab('leaves')}
                  className="w-full text-left p-3 rounded-2xl bg-amber-50/70 hover:bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <CalendarOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="truncate">
                        {empName(req.employeeId)} • {req.type} ({req.totalDays} hr)
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate mt-0.5">
                      {formatDate(req.startDate)} — {req.reason}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                    Tinjau
                  </span>
                </button>
              ))}
              {pendingCorrections.slice(0, 3).map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => onNavigateTab('corrections')}
                  className="w-full text-left p-3 rounded-2xl bg-teal-50/70 hover:bg-teal-50 border border-teal-200 flex items-center justify-between gap-2 text-xs cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <FileEdit className="w-3.5 h-3.5 text-[#007D85] shrink-0" />
                      <span className="truncate">
                        {empName(req.employeeId)} • Koreksi ({formatDate(req.date)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate mt-0.5 mds-numeric">
                      Usulan: {req.requestedStatus} ({req.requestedCheckIn || '--:--'}–{req.requestedCheckOut || '--:--'})
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-[#007D85] text-[10px] font-bold shrink-0">
                    Tinjau
                  </span>
                </button>
              ))}
              {pendingSwaps.slice(0, 3).map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => onNavigateTab('shifts')}
                  className="w-full text-left p-3 rounded-2xl bg-violet-50/70 hover:bg-violet-50 border border-violet-200 flex items-center justify-between gap-2 text-xs cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <ArrowLeftRight className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                      <span className="truncate">
                        {empName(sw.requesterEmployeeId)} ⇄ {empName(sw.targetEmployeeId)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate mt-0.5">
                      Tukar Shift {formatDate(sw.requesterDate)} — {sw.reason || '-'}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-bold shrink-0">
                    Tinjau
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Highlight Performa & Statistik Penjualan Karyawan Bulan Ini */}
      <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#047857]" />
              <span>Sorotan Performa &amp; Penjualan Karyawan ({currentMonth})</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Gabungan kedisiplinan absensi dan kontribusi transaksi kasir bulan berjalan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('performance')}
            className="text-xs font-bold text-[#007D85] hover:underline cursor-pointer"
          >
            Buka Laporan Performa &amp; Penjualan →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/90 to-white border border-emerald-200/80 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#047857]">
                Top Performer Bulan Ini
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {topPerformer ? topPerformer.employee.name : 'Belum ada data'}
              </div>
              <div className="text-[11px] text-emerald-800 mt-0.5 mds-numeric">
                {topPerformer
                  ? `Skor ${topPerformer.overallScore}/100 (Grade ${topPerformer.grade}) • Hadir ${topPerformer.hadir}x`
                  : 'Catat absensi & transaksi kasir untuk melihat peringkat.'}
              </div>
            </div>
            {topPerformer && (
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#047857] to-[#007D85] text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-sm">
                {topPerformer.grade}
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-teal-50/90 to-white border border-teal-200/80 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#007D85]">
                Top Sales Karyawan Bulan Ini
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {topSales ? topSales.employee.name : 'Belum ada penjualan terhubung'}
              </div>
              <div className="text-[11px] text-teal-900 mt-0.5 mds-numeric">
                {topSales
                  ? `${formatRupiah(topSales.totalOmset)} • ${topSales.trxCount} transaksi (${topSales.itemsSold} item)`
                  : 'Pastikan nama/email akun Kasir terhubung di Data Pegawai.'}
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-teal-100/80 text-[#007D85] flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
