import React, { useEffect } from 'react'
import { ArrowRight, Briefcase, Clock, FileSpreadsheet, User } from 'lucide-react'
import { AttendanceStatus, Employee } from '../../types'

export interface AttendanceSuccessData {
  mode: 'in' | 'out'
  employee: Employee
  dateISO: string
  timeHHMM: string
  checkInHHMM?: string
  status: AttendanceStatus
  isLate?: boolean
  isEarlyLeave?: boolean
  isOvertime?: boolean
  punctualityLabel: string
  workedLabel?: string | null
  distanceText?: string
}

interface AttendanceSuccessModalProps {
  open: boolean
  data: AttendanceSuccessData | null
  onClose: () => void
  onProceedToSalesReport?: () => void
}

function formatDateCompact(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00`)
  if (Number.isNaN(d.getTime())) return dateISO
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export const AttendanceSuccessModal: React.FC<AttendanceSuccessModalProps> = ({
  open,
  data,
  onClose,
  onProceedToSalesReport,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open || !data) return null

  const isClockIn = data.mode === 'in'
  const isLate = Boolean(isClockIn && data.isLate)
  const isEarlyLeave = Boolean(!isClockIn && data.isEarlyLeave)

  const accentPrimary = isLate
    ? '#f59e0b'
    : isEarlyLeave
    ? '#f43f5e'
    : isClockIn
    ? '#10b981'
    : '#6366f1'
  const accentDark = isLate
    ? '#d97706'
    : isEarlyLeave
    ? '#e11d48'
    : isClockIn
    ? '#059669'
    : '#4f46e5'
  const raySecondary = isLate ? '#fb923c' : '#38bdf8'

  const dateStr = formatDateCompact(data.dateISO)

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-[attFadeIn_0.2s_ease-out]"
      onClick={onClose}
    >
      <style>{`
        @keyframes attPopIn {
          0% { transform: scale(0.93) translateY(6px); opacity: 0; }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        @keyframes attFadeIn {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
      `}</style>

      {/* Compact Liquid Glass Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          animation: 'attPopIn 0.24s cubic-bezier(0.16, 1, 0.3, 1)',
          background:
            'linear-gradient(145deg, rgba(255, 255, 255, 0.82) 0%, rgba(248, 250, 252, 0.68) 52%, rgba(255, 255, 255, 0.78) 100%)',
          backdropFilter: 'blur(26px) saturate(195%)',
          WebkitBackdropFilter: 'blur(26px) saturate(195%)',
          boxShadow:
            '0 20px 45px -12px rgba(15, 23, 42, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
        }}
        className="relative w-full max-w-[330px] sm:max-w-[410px] max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[26px] border border-white/85 p-4 sm:p-5 box-border"
      >
        {/* Ambient liquid glow */}
        <div
          className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl opacity-30"
          style={{ backgroundColor: accentPrimary }}
        />
        <div
          className="pointer-events-none absolute -bottom-10 -left-10 w-36 h-36 rounded-full blur-3xl opacity-25"
          style={{ backgroundColor: raySecondary }}
        />

        {/* Header: Heejoo Jeda */}
        <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/icon-heejoo-jeda.png"
              alt="Heejoo Jeda"
              className="w-7 h-7 rounded-lg object-cover border border-white/80 shadow-xs shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
            <div className="leading-tight truncate">
              <div className="text-xs font-extrabold tracking-tight text-slate-900">
                Heejoo Jeda
              </div>
              <div className="text-[10px] font-medium text-slate-500">Absensi Karyawan</div>
            </div>
          </div>

          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border backdrop-blur-md ${
              isClockIn
                ? 'bg-emerald-500/12 text-emerald-800 border-emerald-400/40'
                : 'bg-indigo-500/12 text-indigo-800 border-indigo-400/40'
            }`}
          >
            {isClockIn ? 'Clock In' : 'Clock Out'}
          </span>
        </div>

        {/* Center Badge + Status */}
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="relative w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center">
            <svg
              width="98"
              height="98"
              viewBox="0 0 150 150"
              className="absolute -top-[25px] -left-[25px] sm:-top-[21px] sm:-left-[21px] pointer-events-none"
            >
              <line x1="75" y1="26" x2="75" y2="16" stroke={accentPrimary} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="97" y1="36" x2="105" y2="28" stroke={raySecondary} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="114" y1="52" x2="123" y2="48" stroke={accentPrimary} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="124" y1="75" x2="134" y2="75" stroke={accentPrimary} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="113" y1="98" x2="121" y2="106" stroke={raySecondary} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="37" y1="112" x2="29" y2="120" stroke={accentPrimary} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="26" y1="75" x2="16" y2="75" stroke={raySecondary} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="36" y1="53" x2="27" y2="47" stroke={raySecondary} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="53" y1="37" x2="45" y2="29" stroke={accentPrimary} strokeWidth="3.5" strokeLinecap="round" />
            </svg>

            <div
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${accentPrimary} 0%, ${accentDark} 100%)`,
                boxShadow: `0 6px 16px ${accentPrimary}55`,
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ffffff"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>

          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight mt-2.5">
            {isClockIn ? 'Clock In Berhasil!' : 'Clock Out Berhasil!'}
          </h2>

          {/* Status Pill: Tepat Waktu / Terlambat */}
          <div
            className={`mt-1.5 inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-bold border backdrop-blur-sm ${
              isClockIn
                ? isLate
                  ? 'bg-amber-500/15 text-amber-900 border-amber-400/50'
                  : 'bg-emerald-500/15 text-emerald-900 border-emerald-400/50'
                : isEarlyLeave
                ? 'bg-rose-500/15 text-rose-900 border-rose-400/50'
                : data.isOvertime
                ? 'bg-indigo-500/15 text-indigo-900 border-indigo-400/50'
                : 'bg-emerald-500/15 text-emerald-900 border-emerald-400/50'
            }`}
          >
            {isClockIn
              ? isLate
                ? `⏰ ${data.punctualityLabel}`
                : '✓ Tepat Waktu'
              : isEarlyLeave
              ? `⚠ ${data.punctualityLabel}`
              : data.isOvertime
              ? `★ ${data.punctualityLabel}`
              : `✓ ${data.punctualityLabel}`}
          </div>

          <p className="text-[11.5px] sm:text-xs text-slate-600 leading-relaxed mt-1.5 max-w-[300px]">
            {isClockIn
              ? isLate
                ? 'Kehadiran tercatat terlambat. Selamat bertugas!'
                : 'Kehadiran tercatat tepat waktu. Selamat bekerja!'
              : onProceedToSalesReport
              ? 'Terima kasih hari ini! Lanjut buat & kirim laporan penjualan shift.'
              : 'Absensi pulang telah tercatat. Terima kasih hari ini!'}
          </p>
        </div>

        {/* Compact Frosted Info Box */}
        <div className="relative z-10 mt-3.5 mb-3.5 rounded-2xl bg-white/55 backdrop-blur-md border border-white/80 p-2.5 sm:p-3 grid grid-cols-2 sm:grid-cols-3 gap-2 shadow-xs">
          {/* Nama */}
          <div className="col-span-2 sm:col-span-1 flex items-center sm:items-start gap-2 pb-2 sm:pb-0 border-b sm:border-b-0 sm:border-r border-slate-200/70 sm:pr-2">
            <div className="w-6 h-6 rounded-full bg-sky-500/15 flex items-center justify-center shrink-0">
              <User className="w-3 h-3 text-sky-700" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-slate-500 leading-none">Nama</div>
              <div className="text-[11.5px] font-bold text-slate-900 leading-tight mt-0.5 truncate">
                {data.employee.name}
              </div>
            </div>
          </div>

          {/* Waktu */}
          <div className="flex items-start gap-2 sm:border-r border-slate-200/70 sm:pr-2">
            <div className="w-6 h-6 rounded-full bg-sky-500/15 flex items-center justify-center shrink-0">
              <Clock className="w-3 h-3 text-sky-700" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-slate-500 leading-none">Waktu</div>
              <div className="text-[11.5px] font-bold text-slate-900 leading-tight mt-0.5">
                {data.timeHHMM} WITA
              </div>
              <div className="text-[10px] text-slate-500 leading-tight">
                {dateStr}
                {!isClockIn && data.workedLabel ? ` • ${data.workedLabel}` : ''}
              </div>
            </div>
          </div>

          {/* Jabatan */}
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded-full bg-sky-500/15 flex items-center justify-center shrink-0">
              <Briefcase className="w-3 h-3 text-sky-700" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-slate-500 leading-none">Jabatan</div>
              <div className="text-[11.5px] font-bold text-slate-900 leading-tight mt-0.5 truncate">
                {data.employee.position || 'Karyawan'}
              </div>
              <div className="text-[10px] text-slate-500 leading-tight truncate">
                {data.employee.department}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="relative z-10 flex flex-col items-center">
          {!isClockIn && onProceedToSalesReport ? (
            <div className="flex flex-col items-center gap-1.5 w-full">
              <button
                type="button"
                onClick={onProceedToSalesReport}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-md shadow-emerald-600/25 cursor-pointer transition"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Buat &amp; Kirim Laporan Penjualan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 py-1 px-3 cursor-pointer"
              >
                Tutup / Nanti Saja
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto sm:min-w-[140px] px-8 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 cursor-pointer transition"
            >
              Oke
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
