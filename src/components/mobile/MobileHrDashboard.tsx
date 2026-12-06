import React, { useMemo } from 'react'
import {
  Award,
  Banknote,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileEdit,
  Users,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { getTodayISO } from '../../utils/format'

interface MobileHrDashboardProps {
  onNavigateSubPage: (subKey: string) => void
}

export const MobileHrDashboard: React.FC<MobileHrDashboardProps> = ({
  onNavigateSubPage,
}) => {
  const { db } = useApp()
  const todayISO = getTodayISO()

  const summary = useMemo(() => {
    const activeEmployees = db.employees.filter((e) => e.status === 'Aktif')
    const todayAttendance = db.attendance.filter((a) => a.date === todayISO)
    const presentCount = todayAttendance.filter((a) => Boolean(a.checkIn)).length
    const lateCount = todayAttendance.filter((a) => a.status === 'Terlambat').length

    const pendingLeaves = db.leaveRequests.filter((l) => l.status === 'Menunggu').length
    const pendingCorrections = db.attendanceCorrections.filter(
      (c) => c.status === 'Menunggu'
    ).length
    const pendingSwaps = db.shiftSwapRequests.filter((s) => s.status === 'Menunggu').length
    const totalPending = pendingLeaves + pendingCorrections + pendingSwaps

    const recentAttendance = [...todayAttendance]
      .sort((a, b) => (b.checkIn || '').localeCompare(a.checkIn || ''))
      .slice(0, 6)

    return {
      activeCount: activeEmployees.length,
      presentCount,
      lateCount,
      pendingLeaves,
      pendingCorrections,
      pendingSwaps,
      totalPending,
      recentAttendance,
    }
  }, [db.employees, db.attendance, db.leaveRequests, db.attendanceCorrections, db.shiftSwapRequests, todayISO])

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
      badge: summary.pendingSwaps > 0 ? summary.pendingSwaps : undefined,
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
      badge: summary.pendingLeaves > 0 ? summary.pendingLeaves : undefined,
      onClick: () => onNavigateSubPage('leaves'),
    },
    {
      label: 'Koreksi',
      icon: <FileEdit className="w-5 h-5" />,
      bg: 'bg-rose-50 border-rose-100',
      color: 'text-rose-600',
      badge: summary.pendingCorrections > 0 ? summary.pendingCorrections : undefined,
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
      {/* Hero Card Kehadiran Hari Ini */}
      <section className="mbank-balance-card rounded-3xl p-4 border border-white/90 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              Kehadiran Pegawai Hari Ini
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
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="rounded-2xl bg-amber-50/80 border border-amber-100 px-3 py-2">
            <div className="text-[10px] font-semibold text-amber-800/80">Menunggu Approval</div>
            <div className="mds-numeric text-xs font-extrabold text-amber-700 mt-0.5">
              {summary.totalPending} Pengajuan
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 px-3 py-2">
            <div className="text-[10px] font-semibold text-slate-500">Terlambat Hari Ini</div>
            <div className="mds-numeric text-xs font-extrabold text-slate-700 mt-0.5">
              {summary.lateCount} Pegawai
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateSubPage('attendance')}
          className="w-full py-2.5 px-4 rounded-2xl mbank-fab-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
        >
          <Clock className="w-4 h-4" />
          <span>Buka Absensi &amp; Clock In/Out</span>
        </button>
      </section>

      {/* Grid Menu Ikon Simetris (Baris 1: 4 ikon, Baris 2: 3 ikon) */}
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

      {/* Aktivitas Absensi Hari Ini */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Absensi Hari Ini
          </h3>
          <button
            type="button"
            onClick={() => onNavigateSubPage('attendance')}
            className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {summary.recentAttendance.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">
            Belum ada pegawai yang Clock In hari ini.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {summary.recentAttendance.map((att) => {
              const emp = db.employees.find((e) => e.id === att.employeeId)
              const isLate = att.status === 'Terlambat'
              return (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => onNavigateSubPage('attendance')}
                  className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center gap-3 text-left cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 font-extrabold text-xs ${
                      isLate
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {(emp?.name || 'P').charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-[#0F172A] truncate">
                      {emp?.name || 'Pegawai'}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      In {att.checkIn || '-'}
                      {att.checkOut ? ` • Out ${att.checkOut}` : ' • Sedang Bertugas'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      isLate
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {att.status}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
