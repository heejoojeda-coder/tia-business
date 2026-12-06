import React, { useEffect, useState } from 'react'
import { ArrowRight, Briefcase, Clock, FileSpreadsheet, User } from 'lucide-react'
import { useApp } from '../../context/AppContext'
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
  punctualityLabel: string // e.g. 'Tepat Waktu', 'Terlambat 15 mnt', 'Sesuai Jadwal', 'Pulang Awal 20 mnt'
  workedLabel?: string | null
  distanceText?: string
}

interface AttendanceSuccessModalProps {
  open: boolean
  data: AttendanceSuccessData | null
  onClose: () => void
  onProceedToSalesReport?: () => void
}

function formatDateIndonesian(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00`)
  if (Number.isNaN(d.getTime())) return dateISO
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export const AttendanceSuccessModal: React.FC<AttendanceSuccessModalProps> = ({
  open,
  data,
  onClose,
  onProceedToSalesReport,
}) => {
  const { db } = useApp()
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  )

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 640)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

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
    ? '#22c55e'
    : '#4f46e5'
  const accentDark = isLate
    ? '#d97706'
    : isEarlyLeave
    ? '#e11d48'
    : isClockIn
    ? '#16a34a'
    : '#4338ca'
  const raySecondary = isLate ? '#fb923c' : '#0284c7'

  const businessName = db.settings.businessName || 'HEEJOO X JEDA'
  const dateStr = formatDateIndonesian(data.dateISO)

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]"
      onClick={onClose}
    >
      <style>{`
        @keyframes attPopIn {
          0% { transform: scale(0.92); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes fadeIn {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{ animation: 'attPopIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)' }}
        className={`relative bg-white w-full overflow-hidden box-border shadow-2xl border border-slate-200/80 ${
          isMobile ? 'rounded-[20px] max-w-[380px] p-4' : 'rounded-[24px] max-w-[490px] p-6'
        }`}
      >
        {/* Soft decorative gradient glow at the bottom */}
        <div
          className="pointer-events-none absolute bottom-0 left-0 w-full h-28 opacity-20"
          style={{
            background: `linear-gradient(to top, ${accentPrimary}44 0%, transparent 100%)`,
          }}
        />

        {/* Header: Brand & Module Logo (referensi Flobamora) */}
        <div className="relative z-10 flex items-center justify-between w-full mb-3">
          <div className="flex items-center gap-2">
            <img
              src="/icon-heejoo-jeda.png"
              alt={businessName}
              className="w-7 h-7 rounded-lg object-cover border border-slate-200 shadow-xs"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
            <div className="leading-tight">
              <div className="text-xs font-extrabold tracking-wide text-slate-900 uppercase">
                {businessName}
              </div>
              <div className="text-[10px] font-semibold text-slate-500">
                Sistem Absensi Karyawan
              </div>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
              isClockIn
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-indigo-50 text-indigo-700 border-indigo-200'
            }`}
          >
            {isClockIn ? 'Clock In' : 'Clock Out'}
          </span>
        </div>

        {/* Center: Radiant Celebration Badge */}
        <div className="relative z-10 flex flex-col items-center justify-center mt-1">
          <div className="relative w-16 h-16 flex items-center justify-center">
            <svg
              width="126"
              height="126"
              viewBox="0 0 150 150"
              className="absolute -top-[31px] -left-[31px] pointer-events-none"
            >
              <line x1="75" y1="26" x2="75" y2="16" stroke={accentPrimary} strokeWidth="3" strokeLinecap="round" />
              <line x1="97" y1="36" x2="105" y2="28" stroke={raySecondary} strokeWidth="3" strokeLinecap="round" />
              <line x1="114" y1="52" x2="123" y2="48" stroke={accentPrimary} strokeWidth="3" strokeLinecap="round" />
              <line x1="124" y1="75" x2="134" y2="75" stroke={accentPrimary} strokeWidth="3" strokeLinecap="round" />
              <line x1="113" y1="98" x2="121" y2="106" stroke={raySecondary} strokeWidth="3" strokeLinecap="round" />
              <line x1="37" y1="112" x2="29" y2="120" stroke={accentPrimary} strokeWidth="3" strokeLinecap="round" />
              <line x1="26" y1="75" x2="16" y2="75" stroke={raySecondary} strokeWidth="3" strokeLinecap="round" />
              <line x1="36" y1="53" x2="27" y2="47" stroke={raySecondary} strokeWidth="3" strokeLinecap="round" />
              <line x1="53" y1="37" x2="45" y2="29" stroke={accentPrimary} strokeWidth="3" strokeLinecap="round" />
            </svg>

            <div
              className="w-16 h-16 rounded-full flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${accentPrimary} 0%, ${accentDark} 100%)`,
                boxShadow: `0 6px 18px ${accentPrimary}55`,
              }}
            >
              <svg
                width="32"
                height="32"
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

          {/* Heading */}
          <h2 className="text-lg sm:text-[19px] font-extrabold text-slate-900 tracking-wide mt-2.5 text-center">
            {isClockIn ? 'CLOCK IN BERHASIL!' : 'CLOCK OUT BERHASIL!'}
          </h2>

          {/* Accent divider */}
          <div
            className="w-7 h-[3px] rounded-full my-1.5"
            style={{ backgroundColor: accentPrimary }}
          />

          {/* Status Ketepatan Waktu Pill (Tepat Waktu / Terlambat) */}
          <div
            className={`mt-1 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold border ${
              isClockIn
                ? isLate
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : isEarlyLeave
                ? 'bg-rose-50 text-rose-800 border-rose-300'
                : data.isOvertime
                ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
            }`}
          >
            <span>
              {isClockIn
                ? isLate
                  ? `⏰ ${data.punctualityLabel}`
                  : `✅ Tepat Waktu (${data.punctualityLabel})`
                : isEarlyLeave
                ? `⚠️ ${data.punctualityLabel}`
                : data.isOvertime
                ? `⭐ ${data.punctualityLabel}`
                : `✅ ${data.punctualityLabel}`}
            </span>
          </div>

          {/* Subtitle */}
          <p className="text-xs sm:text-[13px] text-slate-600 text-center leading-relaxed mt-2 max-w-[380px]">
            {isClockIn ? (
              isLate ? (
                <>
                  Kehadiran Anda telah tercatat sebagai <strong>Terlambat</strong>.<br />
                  Selamat bertugas dan tetap semangat!
                </>
              ) : (
                <>
                  Kehadiran Anda telah tercatat <strong>Tepat Waktu</strong>.<br />
                  Selamat bekerja dan semoga harimu produktif!
                </>
              )
            ) : (
              <>
                Absensi pulang Anda telah tercatat. Terima kasih atas kerja keras hari ini!
                {onProceedToSalesReport && (
                  <span className="block text-indigo-700 font-semibold mt-1">
                    Jangan lupa buat &amp; kirim laporan penjualan shift Anda.
                  </span>
                )}
              </>
            )}
          </p>
        </div>

        {/* 3-Column Info Card (referensi Flobamora) */}
        <div className="relative z-10 bg-slate-50 border border-slate-200 rounded-2xl p-3 my-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Column 1: Nama */}
          <div className="flex items-start gap-2.5 sm:pr-2.5 sm:border-r border-b sm:border-b-0 border-slate-200 pb-2.5 sm:pb-0">
            <div className="w-7 h-7 rounded-full bg-sky-100 flex items-center justify-center shrink-0 mt-0.5">
              <User className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-medium text-slate-500">Nama</div>
              <div className="text-xs font-bold text-slate-900 leading-snug break-words">
                {data.employee.name}
              </div>
              {data.employee.nip && (
                <div className="text-[10px] text-slate-500">{data.employee.nip}</div>
              )}
            </div>
          </div>

          {/* Column 2: Waktu Absensi */}
          <div className="flex items-start gap-2.5 sm:pr-2.5 sm:border-r border-b sm:border-b-0 border-slate-200 pb-2.5 sm:pb-0">
            <div className="w-7 h-7 rounded-full bg-sky-100 flex items-center justify-center shrink-0 mt-0.5">
              <Clock className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-medium text-slate-500">
                {isClockIn ? 'Waktu Clock In' : 'Waktu Clock Out'}
              </div>
              <div className="text-xs font-bold text-slate-900 leading-snug">{dateStr}</div>
              <div className="text-xs font-extrabold text-slate-900 leading-snug">
                {data.timeHHMM} WITA
              </div>
              {!isClockIn && data.workedLabel && (
                <div className="text-[10px] font-semibold text-emerald-700 mt-0.5">
                  Durasi: {data.workedLabel}
                </div>
              )}
            </div>
          </div>

          {/* Column 3: Jabatan / Status */}
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-full bg-sky-100 flex items-center justify-center shrink-0 mt-0.5">
              <Briefcase className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-medium text-slate-500">Jabatan &amp; Status</div>
              <div className="text-xs font-bold text-slate-900 leading-snug">
                {data.employee.position || 'Karyawan'}
              </div>
              <div className="text-[10px] text-slate-500 leading-snug">
                {data.employee.department}
                {data.distanceText ? ` • ${data.distanceText}` : ''}
              </div>
            </div>
          </div>
        </div>

        {/* Slogan & Action Buttons */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="text-[9.5px] font-extrabold text-sky-700 tracking-wider text-center uppercase leading-snug">
            {businessName} • DISIPLIN &amp; PELAYANAN TERBAIK
          </div>

          {!isClockIn && onProceedToSalesReport ? (
            <div className="flex flex-col items-center gap-2 mt-3.5 w-full">
              <button
                type="button"
                onClick={onProceedToSalesReport}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 cursor-pointer transition"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Buat &amp; Kirim Laporan Penjualan</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-slate-500 hover:text-slate-700 underline py-1.5 px-3 cursor-pointer"
              >
                Tutup / Nanti Saja
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="mt-3.5 min-w-[150px] px-10 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-bold shadow-md shadow-teal-600/25 cursor-pointer transition"
            >
              Oke
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
