import React, { useMemo } from 'react'
import {
  AlertCircle,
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
import { useApp } from '../../context/AppContext'
import { Employee } from '../../types'
import { formatDate, formatRupiah, getCurrentMonthISO, getTodayISO } from '../../utils/format'
import { computeEmployeePerformance } from '../../utils/hrPerformance'
import { resolveEmployeeSchedule } from '../../utils/workSchedule'
import { StatCard } from '../ui'

interface HrDashboardTabProps {
  activeEmployees: Employee[]
  onNavigateTab: (tab: 'employees' | 'attendance' | 'leaves' | 'corrections' | 'performance' | 'payroll') => void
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

  const notClockedInEmployees = useMemo(() => {
    return activeEmployees.filter(
      (emp) => !todayAttendance.some((a) => a.employeeId === emp.id)
    )
  }, [activeEmployees, todayAttendance])

  const attendanceRateToday =
    activeEmployees.length > 0
      ? Math.round((todayPresentCount / activeEmployees.length) * 100)
      : 0

  const pendingLeaves = useMemo(
    () => (db.leaveRequests || []).filter((r) => r.status === 'Menunggu'),
    [db.leaveRequests]
  )
  const pendingCorrections = useMemo(
    () => (db.attendanceCorrections || []).filter((r) => r.status === 'Menunggu'),
    [db.attendanceCorrections]
  )
  const totalPendingApprovals = pendingLeaves.length + pendingCorrections.length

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

  return (
    <div className="space-y-5">
      {/* KPI Utama HRD */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Pegawai Aktif"
          value={`${activeEmployees.length} / ${db.employees.length}`}
          hint={`${db.employees.filter((e) => e.status === 'Cuti').length} sedang cuti`}
          icon={<Users className="w-4 h-4 text-indigo-600" />}
        />
        <StatCard
          label="Kehadiran Hari Ini"
          value={`${todayPresentCount} / ${activeEmployees.length}`}
          hint={`Tingkat kehadiran ${attendanceRateToday}%${todayLateCount > 0 ? ` • ${todayLateCount} terlambat` : ''}`}
          tone="text-emerald-600"
          icon={<CalendarCheck className="w-4 h-4 text-emerald-600" />}
        />
        <StatCard
          label="Menunggu Approval Owner"
          value={`${totalPendingApprovals}`}
          hint={`${pendingLeaves.length} Izin/Cuti • ${pendingCorrections.length} Koreksi Absen`}
          tone={totalPendingApprovals > 0 ? 'text-amber-600' : 'text-slate-900'}
          icon={<AlertCircle className="w-4 h-4 text-amber-500" />}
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
          icon={<Banknote className="w-4 h-4 text-emerald-600" />}
        />
      </div>

      {/* Baris Tengah: Status Absensi Hari Ini + Antrean Approval Owner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Monitoring Absensi Hari Ini */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Status Kehadiran Hari Ini ({formatDate(today)})
              </h3>
              <p className="text-[11px] text-slate-500">
                Pantauan pegawai yang sudah Clock In dan yang belum absen.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('attendance')}
              className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer shrink-0"
            >
              Kelola Absensi →
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-base font-extrabold text-emerald-700">{todayPresentCount}</div>
              <div className="text-[10px] font-semibold text-emerald-800">Hadir</div>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-base font-extrabold text-amber-700">{todayLateCount}</div>
              <div className="text-[10px] font-semibold text-amber-800">Terlambat</div>
            </div>
            <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
              <div className="text-base font-extrabold text-sky-700">{todayLeaveCount}</div>
              <div className="text-[10px] font-semibold text-sky-800">Izin/Cuti</div>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
              <div className="text-base font-extrabold text-rose-700">
                {todayAlphaCount + notClockedInEmployees.length}
              </div>
              <div className="text-[10px] font-semibold text-rose-800">Belum/Alpha</div>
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
                  const sch = resolveEmployeeSchedule(emp, db.settings.attendanceSettings)
                  return (
                    <span
                      key={emp.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <span>{emp.name}</span>
                      <span className="text-[10px] font-medium text-slate-500">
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
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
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
                  className="w-full text-left p-3 rounded-xl bg-amber-50/70 hover:bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs cursor-pointer transition"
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
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                    Tinjau
                  </span>
                </button>
              ))}
              {pendingCorrections.slice(0, 3).map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => onNavigateTab('corrections')}
                  className="w-full text-left p-3 rounded-xl bg-indigo-50/70 hover:bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-2 text-xs cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <FileEdit className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">
                        {empName(req.employeeId)} • Koreksi ({formatDate(req.date)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate mt-0.5">
                      Usulan: {req.requestedStatus} ({req.requestedCheckIn || '--:--'}–{req.requestedCheckOut || '--:--'})
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold shrink-0">
                    Tinjau
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Highlight Performa & Statistik Penjualan Karyawan Bulan Ini */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Award className="w-4 h-4 text-emerald-600" />
              <span>Sorotan Performa &amp; Penjualan Karyawan ({currentMonth})</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Gabungan kedisiplinan absensi dan kontribusi transaksi kasir bulan berjalan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('performance')}
            className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
          >
            Buka Laporan Performa &amp; Penjualan →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-extrabold uppercase text-emerald-700">
                Top Performer Bulan Ini
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {topPerformer ? topPerformer.employee.name : 'Belum ada data'}
              </div>
              <div className="text-[11px] text-emerald-800 mt-0.5">
                {topPerformer
                  ? `Skor ${topPerformer.overallScore}/100 (Grade ${topPerformer.grade}) • Hadir ${topPerformer.hadir}x`
                  : 'Catat absensi & transaksi kasir untuk melihat peringkat.'}
              </div>
            </div>
            {topPerformer && (
              <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white font-extrabold text-lg flex items-center justify-center shrink-0">
                {topPerformer.grade}
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-extrabold uppercase text-indigo-700">
                Top Sales Karyawan Bulan Ini
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {topSales ? topSales.employee.name : 'Belum ada penjualan terhubung'}
              </div>
              <div className="text-[11px] text-indigo-800 mt-0.5">
                {topSales
                  ? `${formatRupiah(topSales.totalOmset)} • ${topSales.trxCount} transaksi (${topSales.itemsSold} item)`
                  : 'Pastikan nama/email akun Kasir terhubung di Data Pegawai.'}
              </div>
            </div>
            <TrendingUp className="w-8 h-8 text-indigo-500 shrink-0" />
          </div>
        </div>
      </div>
    </div>
  )
}
