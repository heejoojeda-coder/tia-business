import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  CalendarOff,
  Camera,
  CheckCircle2,
  Clock,
  FileEdit,
  FileText,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { DEFAULT_ATTENDANCE_SETTINGS } from '../../data/seedData'
import { ApprovalStatus, AttendanceStatus, LeaveType } from '../../types'
import { formatDate, getTodayISO } from '../../utils/format'
import {
  calculateDistanceMeters,
  captureCompressedSelfie,
  compressImageFile,
  estimateDataUrlKb,
  formatDistance,
  GeoPosition,
  getCurrentPosition,
} from '../../utils/geo'
import {
  evaluateClockIn,
  evaluateClockOut,
  formatShortDuration,
  resolveEmployeeSchedule,
} from '../../utils/workSchedule'
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from '../ui'
import { AttendanceSuccessData } from './AttendanceSuccessModal'
import { ShiftScheduleTab } from './ShiftScheduleTab'

export type SelfServiceTab = 'clock' | 'shifts' | 'leaves' | 'corrections'

interface EmployeeSelfServiceModalProps {
  open: boolean
  initialTab?: SelfServiceTab
  mandatoryGateMessage?: string | null
  onClose: () => void
  onClockSuccess?: (mode: 'in' | 'out', result?: AttendanceSuccessData) => void
  onOpenShiftReport?: () => void
}

const LEAVE_TYPES: LeaveType[] = ['Izin', 'Cuti Tahunan', 'Sakit', 'Cuti Khusus']
const ATT_STATUSES: AttendanceStatus[] = ['Hadir', 'Terlambat', 'Izin', 'Cuti', 'Sakit', 'Alpha']

const STATUS_BADGE: Record<ApprovalStatus, string> = {
  Menunggu: 'bg-amber-50 text-amber-700 border border-amber-200',
  Disetujui: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Ditolak: 'bg-rose-50 text-rose-700 border border-rose-200',
}

function getCurrentTimeHHMM(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const EmployeeSelfServiceModal: React.FC<EmployeeSelfServiceModalProps> = ({
  open,
  initialTab = 'clock',
  mandatoryGateMessage,
  onClose,
  onClockSuccess,
  onOpenShiftReport,
}) => {
  const {
    db,
    session,
    myEmployee,
    myTodayAttendance,
    upsertAttendance,
    createLeaveRequest,
    deleteLeaveRequest,
    createAttendanceCorrection,
    deleteAttendanceCorrection,
  } = useApp()

  const attSettings = db.settings.attendanceSettings || DEFAULT_ATTENDANCE_SETTINGS
  const today = getTodayISO()
  const mySchedule = resolveEmployeeSchedule(myEmployee, attSettings, db.shiftSchedules, today)
  const myTodayInEval = myTodayAttendance?.checkIn
    ? evaluateClockIn(myTodayAttendance.checkIn, mySchedule)
    : null
  const myTodayOutEval = myTodayAttendance?.checkOut
    ? evaluateClockOut(myTodayAttendance.checkOut, mySchedule, myTodayAttendance.checkIn)
    : null

  const [activeTab, setActiveTab] = useState<SelfServiceTab>(initialTab)
  const [notice, setNotice] = useState<string | null>(null)
  const [extraShiftMode, setExtraShiftMode] = useState(false)

  // GPS + Camera state
  const [geo, setGeo] = useState<GeoPosition | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [clockSubmitting, setClockSubmitting] = useState(false)

  // Leave form state
  const [leaveType, setLeaveType] = useState<LeaveType>('Izin')
  const [leaveStart, setLeaveStart] = useState(today)
  const [leaveEnd, setLeaveEnd] = useState(today)
  const [leaveReason, setLeaveReason] = useState('')
  const [leaveSubmitting, setLeaveSubmitting] = useState(false)

  // Correction form state
  const [corrDate, setCorrDate] = useState(today)
  const [corrCheckIn, setCorrCheckIn] = useState(mySchedule.workStartTime)
  const [corrCheckOut, setCorrCheckOut] = useState(mySchedule.workEndTime)
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('Hadir')
  const [corrReason, setCorrReason] = useState('')
  const [corrSubmitting, setCorrSubmitting] = useState(false)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const hasCompletedShiftToday = Boolean(
    myTodayAttendance?.checkIn && myTodayAttendance?.checkOut
  )
  const isExtraShift = hasCompletedShiftToday && extraShiftMode
  const clockMode: 'in' | 'out' | 'done' = !myTodayAttendance?.checkIn
    ? 'in'
    : !myTodayAttendance?.checkOut
    ? 'out'
    : extraShiftMode
    ? 'in'
    : 'done'

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }

  const isLocalDev =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

  const simulateOutletGps = () => {
    setGeoLoading(false)
    setGeoError(null)
    setGeo({
      lat: attSettings.officeLat,
      lng: attSettings.officeLng,
      accuracy: 5,
    })
  }

  const fetchGeo = async () => {
    setGeoLoading(true)
    setGeoError(null)
    try {
      const pos = await getCurrentPosition()
      setGeo(pos)
    } catch (err) {
      setGeo(null)
      setGeoError(err instanceof Error ? err.message : 'Gagal mendeteksi lokasi GPS.')
    } finally {
      setGeoLoading(false)
    }
  }

  const startCamera = async () => {
    setCameraError(null)
    stopCamera()
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Kamera langsung tidak tersedia. Gunakan tombol Unggah / Kamera HP.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {})
        }
      }, 60)
    } catch (err) {
      setCameraActive(false)
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Tidak dapat membuka kamera. Gunakan tombol Unggah / Kamera HP.'
      )
    }
  }

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab)
      setNotice(null)
      setExtraShiftMode(false)
      setSelfieDataUrl(null)
      setCameraError(null)
      setLeaveStart(today)
      setLeaveEnd(today)
      setCorrDate(today)
      setCorrCheckIn(myTodayAttendance?.checkIn || mySchedule.workStartTime)
      setCorrCheckOut(myTodayAttendance?.checkOut || mySchedule.workEndTime)
      if (initialTab === 'clock' && myEmployee && (!myTodayAttendance?.checkIn || !myTodayAttendance?.checkOut)) {
        fetchGeo()
        if (attSettings.requireSelfie) startCamera()
      }
    } else {
      setExtraShiftMode(false)
      stopCamera()
    }
    return () => stopCamera()
  }, [open, initialTab])

  const handleStartExtraShift = () => {
    setExtraShiftMode(true)
    setNotice(null)
    setSelfieDataUrl(null)
    setCameraError(null)
    fetchGeo()
    if (attSettings.requireSelfie) startCamera()
  }

  useEffect(() => {
    if (!open) return
    if (activeTab === 'clock' && myEmployee && clockMode !== 'done' && !selfieDataUrl) {
      if (!geo && !geoLoading) fetchGeo()
      if (attSettings.requireSelfie && !cameraActive) startCamera()
    } else if (activeTab !== 'clock') {
      stopCamera()
    }
  }, [activeTab])

  const distanceMeters =
    geo !== null
      ? calculateDistanceMeters(geo.lat, geo.lng, attSettings.officeLat, attSettings.officeLng)
      : null
  const withinRadius = distanceMeters !== null && distanceMeters <= attSettings.radiusMeters

  const myLeaves = useMemo(
    () =>
      (db.leaveRequests || [])
        .filter((r) => myEmployee && r.employeeId === myEmployee.id)
        .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || '')),
    [db.leaveRequests, myEmployee]
  )

  const myCorrections = useMemo(
    () =>
      (db.attendanceCorrections || [])
        .filter((c) => myEmployee && c.employeeId === myEmployee.id)
        .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || '')),
    [db.attendanceCorrections, myEmployee]
  )

  const existingCorrAttendance = useMemo(
    () =>
      myEmployee
        ? db.attendance.find((a) => a.employeeId === myEmployee.id && a.date === corrDate)
        : undefined,
    [db.attendance, myEmployee, corrDate]
  )

  const handleCaptureSelfie = () => {
    if (!videoRef.current || !myEmployee) return
    try {
      const timeStr = `${today} ${getCurrentTimeHHMM()}`
      const locStr =
        geo && distanceMeters !== null
          ? `${geo.lat}, ${geo.lng} (${formatDistance(distanceMeters)})`
          : 'Lokasi GPS'
      const photo = captureCompressedSelfie(videoRef.current, [
        `${clockMode === 'in' ? 'CLOCK IN' : 'CLOCK OUT'} • ${myEmployee.name}`,
        `${timeStr} • ${locStr}`,
      ])
      setSelfieDataUrl(photo)
      stopCamera()
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Gagal mengambil foto.')
    }
  }

  const handleFileSelfie = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !myEmployee) return
    try {
      const timeStr = `${today} ${getCurrentTimeHHMM()}`
      const locStr =
        geo && distanceMeters !== null
          ? `${geo.lat}, ${geo.lng} (${formatDistance(distanceMeters)})`
          : 'Lokasi GPS'
      const photo = await compressImageFile(file, [
        `${clockMode === 'in' ? 'CLOCK IN' : 'CLOCK OUT'} • ${myEmployee.name}`,
        `${timeStr} • ${locStr}`,
      ])
      setSelfieDataUrl(photo)
      stopCamera()
      setCameraError(null)
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Gagal memuat foto.')
    } finally {
      e.target.value = ''
    }
  }

  const gpsReady = !attSettings.requireRadius || (Boolean(geo) && withinRadius)
  const selfieReady = !attSettings.requireSelfie || Boolean(selfieDataUrl)

  const canClockSubmit =
    Boolean(myEmployee) &&
    clockMode !== 'done' &&
    !clockSubmitting &&
    gpsReady &&
    selfieReady

  const missingSubmitReasons: string[] = []
  if (!gpsReady) {
    missingSubmitReasons.push(
      geoLoading
        ? 'menunggu deteksi lokasi GPS outlet'
        : geo
        ? `lokasi GPS masih di luar radius ${attSettings.radiusMeters} m`
        : 'lokasi GPS belum terdeteksi'
    )
  }
  if (!selfieReady) {
    missingSubmitReasons.push('klik "Ambil Foto Selfie" terlebih dahulu')
  }

  const liveClockOutEval =
    clockMode === 'out' && myTodayAttendance?.checkIn
      ? evaluateClockOut(getCurrentTimeHHMM(), mySchedule, myTodayAttendance.checkIn)
      : null
  const isVeryShortShift =
    clockMode === 'out' &&
    liveClockOutEval?.workedMinutes !== null &&
    liveClockOutEval?.workedMinutes !== undefined &&
    liveClockOutEval.workedMinutes < 60

  const handleClockSubmit = async () => {
    if (!myEmployee || clockMode === 'done' || !canClockSubmit) return
    setClockSubmitting(true)
    setNotice(null)
    try {
      const timeNow = getCurrentTimeHHMM()
      if (clockMode === 'in') {
        if (isExtraShift && myTodayAttendance) {
          const gpsDist = distanceMeters !== null ? formatDistance(distanceMeters) : '-'
          const prevSummary = `[Shift Sebelumnya: ${myTodayAttendance.checkIn || '-'}–${
            myTodayAttendance.checkOut || '-'
          }]`
          const prevNotes = myTodayAttendance.notes
            ? `${myTodayAttendance.notes} | `
            : ''
          const extraNote = `${prevNotes}${prevSummary} • Shift Tambahan masuk ${timeNow} (GPS ${gpsDist})`
          await upsertAttendance({
            employeeId: myEmployee.id,
            date: today,
            checkIn: timeNow,
            checkOut: '',
            status: myTodayAttendance.status || 'Hadir',
            notes: extraNote,
            checkInLat: geo?.lat,
            checkInLng: geo?.lng,
            checkInDistance: distanceMeters ?? undefined,
            checkInPhoto: selfieDataUrl || undefined,
            checkOutLat: undefined,
            checkOutLng: undefined,
            checkOutDistance: undefined,
            checkOutPhoto: '',
          })
          stopCamera()
          setSelfieDataUrl(null)
          setExtraShiftMode(false)
          onClockSuccess?.('in', {
            mode: 'in',
            employee: myEmployee,
            dateISO: today,
            timeHHMM: timeNow,
            status: myTodayAttendance.status || 'Hadir',
            isLate: false,
            punctualityLabel: 'Shift Tambahan Aktif',
            distanceText: distanceMeters !== null ? formatDistance(distanceMeters) : undefined,
          })
          return
        }

        const inEval = mySchedule.isDayOff ? null : evaluateClockIn(timeNow, mySchedule)
        const nextStatus: AttendanceStatus = inEval?.status || 'Hadir'
        const gpsNote = `Clock In via GPS (${distanceMeters !== null ? formatDistance(distanceMeters) : '-'})`
        const schedNote = mySchedule.isDayOff
          ? ' • Masuk di Hari Libur (Shift Pengganti)'
          : inEval?.isLate
          ? ` • ${inEval.label} (Jadwal ${mySchedule.workStartTime})`
          : ` • Jadwal ${mySchedule.workStartTime}–${mySchedule.workEndTime}`
        await upsertAttendance({
          employeeId: myEmployee.id,
          date: today,
          checkIn: timeNow,
          checkOut: myTodayAttendance?.checkOut,
          status: nextStatus,
          notes: `${gpsNote}${schedNote}`,
          checkInLat: geo?.lat,
          checkInLng: geo?.lng,
          checkInDistance: distanceMeters ?? undefined,
          checkInPhoto: selfieDataUrl || undefined,
        })
        stopCamera()
        setSelfieDataUrl(null)
        onClockSuccess?.('in', {
          mode: 'in',
          employee: myEmployee,
          dateISO: today,
          timeHHMM: timeNow,
          status: nextStatus,
          isLate: Boolean(inEval?.isLate),
          punctualityLabel: inEval?.label || 'Tepat Waktu',
          distanceText: distanceMeters !== null ? formatDistance(distanceMeters) : undefined,
        })
      } else {
        const outEval = evaluateClockOut(timeNow, mySchedule, myTodayAttendance?.checkIn)
        const outTag =
          outEval && (outEval.isEarlyLeave || outEval.isOvertime) ? ` • ${outEval.label}` : ''
        const baseNotes =
          myTodayAttendance?.notes ||
          `Clock Out via GPS (${distanceMeters !== null ? formatDistance(distanceMeters) : '-'})`
        await upsertAttendance({
          employeeId: myEmployee.id,
          date: today,
          checkIn: myTodayAttendance?.checkIn,
          checkOut: timeNow,
          status: myTodayAttendance?.status || 'Hadir',
          notes: outTag && !baseNotes.includes(outTag) ? `${baseNotes}${outTag}` : baseNotes,
          checkInLat: myTodayAttendance?.checkInLat,
          checkInLng: myTodayAttendance?.checkInLng,
          checkInDistance: myTodayAttendance?.checkInDistance,
          checkInPhoto: myTodayAttendance?.checkInPhoto,
          checkOutLat: geo?.lat,
          checkOutLng: geo?.lng,
          checkOutDistance: distanceMeters ?? undefined,
          checkOutPhoto: selfieDataUrl || undefined,
        })
        stopCamera()
        setSelfieDataUrl(null)
        onClockSuccess?.('out', {
          mode: 'out',
          employee: myEmployee,
          dateISO: today,
          timeHHMM: timeNow,
          checkInHHMM: myTodayAttendance?.checkIn,
          status: myTodayAttendance?.status || 'Hadir',
          isEarlyLeave: Boolean(outEval?.isEarlyLeave),
          isOvertime: Boolean(outEval?.isOvertime),
          punctualityLabel: outEval?.label || 'Sesuai Jadwal',
          workedLabel:
            outEval?.workedMinutes !== null && outEval?.workedMinutes !== undefined
              ? formatShortDuration(outEval.workedMinutes)
              : null,
          distanceText: distanceMeters !== null ? formatDistance(distanceMeters) : undefined,
        })
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan absensi.')
    } finally {
      setClockSubmitting(false)
    }
  }

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!myEmployee) return
    setLeaveSubmitting(true)
    setNotice(null)
    try {
      await createLeaveRequest({
        employeeId: myEmployee.id,
        type: leaveType,
        startDate: leaveStart,
        endDate: leaveEnd,
        reason: leaveReason.trim(),
      })
      setLeaveReason('')
      setNotice('Pengajuan izin/cuti terkirim. Menunggu persetujuan Owner.')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.')
    } finally {
      setLeaveSubmitting(false)
    }
  }

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!myEmployee) return
    setCorrSubmitting(true)
    setNotice(null)
    try {
      await createAttendanceCorrection({
        employeeId: myEmployee.id,
        date: corrDate,
        originalCheckIn: existingCorrAttendance?.checkIn,
        originalCheckOut: existingCorrAttendance?.checkOut,
        originalStatus: existingCorrAttendance?.status,
        requestedCheckIn: corrCheckIn || undefined,
        requestedCheckOut: corrCheckOut || undefined,
        requestedStatus: corrStatus,
        reason: corrReason.trim(),
      })
      setCorrReason('')
      setNotice('Pengajuan koreksi absen terkirim. Menunggu persetujuan Owner.')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal mengirim koreksi absen.')
    } finally {
      setCorrSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Absensi & Pengajuan Saya"
      onClose={() => {
        stopCamera()
        onClose()
      }}
      wide
    >
      <div className="space-y-4">
        {mandatoryGateMessage && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Clock In Wajib Sebelum Membuka Kasir</div>
              <div className="mt-0.5 text-amber-800">{mandatoryGateMessage}</div>
            </div>
          </div>
        )}

        {!myEmployee ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1.5">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>Akun Belum Terhubung ke Data Pegawai</span>
            </div>
            <p className="text-rose-800">
              Email akun Anda (<strong>{session?.user.email}</strong>) belum ditautkan pada Data
              Pegawai. Minta <strong>Owner / HRD</strong> mengisi email Anda di kolom{' '}
              <em>User ID / Email Login Portal</em> pada menu <strong>Manajemen HRD → Data Pegawai</strong>.
            </p>
          </div>
        ) : (
          <>
            {/* Info Pegawai & Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-slate-100">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900 truncate">{myEmployee.name}</div>
                <div className="text-[11px] text-slate-500 truncate">
                  {myEmployee.nip} • {myEmployee.position} ({myEmployee.department})
                </div>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 w-full sm:w-auto">
                {[
                  { key: 'clock' as const, label: 'Clock In/Out', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
                  { key: 'shifts' as const, label: 'Jadwal Shift', icon: <CalendarDays className="w-3.5 h-3.5 shrink-0" /> },
                  { key: 'leaves' as const, label: 'Izin & Cuti', icon: <CalendarOff className="w-3.5 h-3.5 shrink-0" /> },
                  { key: 'corrections' as const, label: 'Koreksi', icon: <FileEdit className="w-3.5 h-3.5 shrink-0" /> },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setActiveTab(t.key)
                      setNotice(null)
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                      activeTab === t.key
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {notice && (
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-medium">
                {notice}
              </div>
            )}

            {/* TAB 1: CLOCK IN / OUT */}
            {activeTab === 'clock' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      Clock In Hari Ini ({today})
                    </div>
                    <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                      {myTodayAttendance?.checkIn || '--:--'}
                    </div>
                    {myTodayAttendance?.checkIn && (
                      <div
                        className={`text-[11px] font-semibold ${
                          myTodayInEval?.isLate ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {myTodayInEval?.isLate ? myTodayInEval.label : 'Tepat Waktu'}
                      </div>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      Clock Out Hari Ini
                    </div>
                    <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                      {myTodayAttendance?.checkOut || '--:--'}
                    </div>
                    {myTodayOutEval ? (
                      <div
                        className={`text-[11px] font-semibold ${
                          myTodayOutEval.isEarlyLeave
                            ? 'text-rose-700'
                            : myTodayOutEval.isOvertime
                            ? 'text-[#007D85]'
                            : 'text-emerald-700'
                        }`}
                      >
                        {myTodayOutEval.label}
                        {myTodayOutEval.workedMinutes !== null
                          ? ` • ${formatShortDuration(myTodayOutEval.workedMinutes)}`
                          : ''}
                      </div>
                    ) : (
                      myTodayAttendance?.checkOutDistance !== undefined && (
                        <div className="text-[11px] text-[#007D85]">
                          Jarak: {formatDistance(myTodayAttendance.checkOutDistance)}
                        </div>
                      )
                    )}
                  </div>
                </div>

                {clockMode === 'done' ? (
                  <div className="space-y-3">
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-3">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold">Absensi Shift Hari Ini Sudah Selesai</div>
                          <div className="mt-0.5">
                            Clock In pukul <strong>{myTodayAttendance?.checkIn}</strong> • Clock Out
                            pukul <strong>{myTodayAttendance?.checkOut}</strong>. Menu{' '}
                            <strong>Kasir</strong> otomatis dikunci setelah Clock Out.
                          </div>
                        </div>
                      </div>
                      {onOpenShiftReport && (
                        <div className="pt-2 border-t border-emerald-200/80 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-emerald-800">
                            Belum sempat kirim laporan ke Owner atau ingin unduh PDF lagi?
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              stopCamera()
                              onClose()
                              onOpenShiftReport()
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Buka Laporan Shift Hari Ini</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Opsi Shift Tambahan / Lembur (Wajib GPS Outlet + Selfie) */}
                    <div className="p-4 rounded-xl bg-teal-50/80 border border-teal-200 text-teal-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-bold text-[#007D85]">
                          Ada Shift Tambahan / Lembur Hari Ini?
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Anda dapat membuka kembali akses Kasir dengan verifikasi{' '}
                          <strong>GPS di area outlet</strong> dan <strong>Foto Selfie baru</strong>.
                          Riwayat shift sebelumnya tetap tersimpan.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleStartExtraShift}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#007D85] hover:bg-[#00666d] text-white text-xs font-bold cursor-pointer shadow-xs shrink-0"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Mulai Shift Tambahan</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Info Banner khusus Mode Shift Tambahan */}
                    {isExtraShift && (
                      <div className="p-3 rounded-xl bg-teal-50 border border-teal-300 text-teal-950 text-xs flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#007D85]">
                            Mode Clock In Shift Tambahan / Lembur
                          </div>
                          <div className="text-[11px] text-slate-700 mt-0.5">
                            Riwayat shift sebelumnya ({myTodayAttendance?.checkIn}–
                            {myTodayAttendance?.checkOut}) otomatis tersimpan di catatan absensi.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            stopCamera()
                            setExtraShiftMode(false)
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                        >
                          Batal
                        </button>
                      </div>
                    )}

                    {/* Panduan Checklist 2 Langkah agar Karyawan Langsung Paham */}
                    <div className="grid grid-cols-2 gap-2">
                      <div
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold ${
                          gpsReady
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50/80 border-amber-200 text-amber-900'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                            gpsReady
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-200 text-amber-900'
                          }`}
                        >
                          {gpsReady ? '✓' : '1'}
                        </span>
                        <span className="truncate">
                          {gpsReady ? 'Lokasi GPS Siap' : '1. Cek GPS Outlet'}
                        </span>
                      </div>
                      <div
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold ${
                          selfieReady
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50/80 border-amber-200 text-amber-900'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                            selfieReady
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-200 text-amber-900'
                          }`}
                        >
                          {selfieReady ? '✓' : '2'}
                        </span>
                        <span className="truncate">
                          {selfieReady ? 'Foto Selfie Siap' : '2. Ambil Foto Selfie'}
                        </span>
                      </div>
                    </div>

                    {/* GPS Status */}
                    <div
                      className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                        geoLoading
                          ? 'bg-slate-50 border-slate-200 text-slate-700'
                          : geo && withinRadius
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold">
                          {geoLoading ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : geo && withinRadius ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <ShieldAlert className="w-4 h-4 text-rose-600" />
                          )}
                          <span>
                            {geoLoading
                              ? 'Mendeteksi lokasi GPS outlet...'
                              : geo && withinRadius
                              ? `Dalam Radius Outlet (${formatDistance(distanceMeters!)} / maks ${attSettings.radiusMeters} m)`
                              : geo
                              ? `Di Luar Radius Outlet (${formatDistance(distanceMeters!)} > maks ${attSettings.radiusMeters} m)`
                              : 'Lokasi GPS Belum Terdeteksi'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isLocalDev && (
                            <button
                              type="button"
                              onClick={simulateOutletGps}
                              className="px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-900 hover:bg-amber-200 cursor-pointer"
                              title="Khusus localhost: simulasi posisi GPS tepat di titik outlet agar bisa uji Clock In/Out"
                            >
                              Simulasi GPS Outlet (Dev)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={fetchGeo}
                            disabled={geoLoading}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Perbarui GPS
                          </button>
                        </div>
                      </div>
                      <div className="text-[11px] opacity-80 flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>
                          {attSettings.officeName}
                          {geo ? ` • Anda: ${geo.lat}, ${geo.lng} (±${geo.accuracy}m)` : ''}
                        </span>
                      </div>
                      {geoError && <div className="text-[11px] font-medium text-rose-700">{geoError}</div>}
                    </div>

                    {/* Selfie Camera */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          Foto Selfie {attSettings.requireSelfie ? '(Wajib)' : '(Opsional)'}
                        </span>
                        {selfieDataUrl ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelfieDataUrl(null)
                              startCamera()
                            }}
                            className="text-xs font-semibold text-[#007D85] hover:underline cursor-pointer"
                          >
                            Ulangi Foto
                          </button>
                        ) : (
                          !cameraActive && (
                            <button
                              type="button"
                              onClick={startCamera}
                              className="text-xs font-semibold text-[#007D85] hover:underline cursor-pointer"
                            >
                              Buka Kamera
                            </button>
                          )
                        )}
                      </div>

                      <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] max-h-64 mx-auto flex items-center justify-center border border-slate-200">
                        {selfieDataUrl ? (
                          <img
                            src={selfieDataUrl}
                            alt="Preview Selfie"
                            className="w-full h-full object-cover"
                          />
                        ) : cameraActive ? (
                          <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            className="w-full h-full object-cover scale-x-[-1]"
                          />
                        ) : (
                          <div className="text-center p-4 space-y-1.5 text-slate-300">
                            <Camera className="w-7 h-7 mx-auto opacity-70" />
                            <p className="text-xs">
                              {cameraError || 'Klik "Buka Kamera" atau gunakan tombol kamera HP.'}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {cameraActive && !selfieDataUrl && (
                          <button
                            type="button"
                            onClick={handleCaptureSelfie}
                            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                          >
                            <Camera className="w-4 h-4" />
                            <span>Ambil Foto Selfie</span>
                          </button>
                        )}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          capture="user"
                          onChange={handleFileSelfie}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className={
                            cameraActive && !selfieDataUrl
                              ? 'inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-600 text-[11px] font-semibold cursor-pointer'
                              : `${btnSecondary} flex-1`
                          }
                          title="Alternatif jika kamera langsung tidak muncul"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{cameraActive && !selfieDataUrl ? 'Kamera HP' : 'Unggah / Kamera HP'}</span>
                        </button>
                      </div>
                      {selfieDataUrl && (
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Foto dikompres otomatis menjadi{' '}
                            <strong>{estimateDataUrlKb(selfieDataUrl)} KB</strong> (hemat ruang
                            Google Drive)
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Peringatan Pulang Lebih Awal / Durasi Shift Singkat saat Clock Out */}
                    {clockMode === 'out' && (liveClockOutEval?.isEarlyLeave || isVeryShortShift) && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="leading-snug">
                          <div className="font-bold">Perhatian: Anda Clock Out Lebih Awal</div>
                          <div className="text-[11px] text-amber-900 mt-0.5">
                            {liveClockOutEval?.isEarlyLeave
                              ? `Jadwal pulang shift Anda adalah ${mySchedule.workEndTime} (${liveClockOutEval.label}). `
                              : ''}
                            {liveClockOutEval?.workedMinutes !== null &&
                            liveClockOutEval?.workedMinutes !== undefined
                              ? `Durasi kerja saat ini baru ${formatShortDuration(
                                  liveClockOutEval.workedMinutes
                                )}. `
                              : ''}
                            Pastikan shift Anda benar-benar sudah selesai karena Clock Out hanya
                            dapat dilakukan 1 kali per hari.
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Petunjuk Jelas Jika Tombol Konfirmasi Belum Aktif */}
                    {!canClockSubmit && !clockSubmitting && missingSubmitReasons.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-[11px] flex items-center gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          Untuk mengaktifkan tombol{' '}
                          <strong>
                            {clockMode === 'in' ? 'Konfirmasi Clock In' : 'Konfirmasi Clock Out'}
                          </strong>
                          , silakan: <strong>{missingSubmitReasons.join(' dan ')}</strong>.
                        </span>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          stopCamera()
                          onClose()
                        }}
                        className={btnSecondary}
                      >
                        Tutup
                      </button>
                      <button
                        type="button"
                        disabled={!canClockSubmit}
                        onClick={handleClockSubmit}
                        className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          clockMode === 'in'
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-[#007D85] hover:bg-[#00666d]'
                        }`}
                      >
                        {clockMode === 'in' ? (
                          <LogIn className="w-4 h-4" />
                        ) : (
                          <LogOut className="w-4 h-4" />
                        )}
                        <span>
                          {clockSubmitting
                            ? 'Menyimpan...'
                            : isExtraShift
                            ? 'Konfirmasi Shift Tambahan'
                            : clockMode === 'in'
                            ? 'Konfirmasi Clock In'
                            : 'Konfirmasi Clock Out'}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB: JADWAL SHIFT SAYA (Karyawan bisa buat jadwal mingguan / bulanan sendiri) */}
            {activeTab === 'shifts' && myEmployee && (
              <ShiftScheduleTab
                activeEmployees={[myEmployee]}
                onlyEmployee={myEmployee}
                onNotice={(m) => setNotice(m)}
              />
            )}

            {/* TAB 2: IZIN & CUTI SAYA */}
            {activeTab === 'leaves' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleLeaveSubmit}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="text-xs font-bold text-slate-900">Ajukan Izin / Cuti Baru</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <Field label="Jenis">
                      <select
                        value={leaveType}
                        onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                        className={inputCls}
                      >
                        {LEAVE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Tanggal Mulai">
                      <input
                        type="date"
                        required
                        value={leaveStart}
                        onChange={(e) => {
                          setLeaveStart(e.target.value)
                          if (e.target.value > leaveEnd) setLeaveEnd(e.target.value)
                        }}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Tanggal Selesai">
                      <input
                        type="date"
                        required
                        min={leaveStart}
                        value={leaveEnd}
                        onChange={(e) => setLeaveEnd(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <Field label="Alasan">
                    <input
                      required
                      value={leaveReason}
                      onChange={(e) => setLeaveReason(e.target.value)}
                      placeholder="Tuliskan alasan izin / cuti..."
                      className={inputCls}
                    />
                  </Field>
                  <div className="flex justify-end">
                    <button type="submit" disabled={leaveSubmitting} className={btnPrimary}>
                      {leaveSubmitting ? 'Mengirim...' : 'Kirim ke Owner'}
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">Riwayat Pengajuan Saya</div>
                  {myLeaves.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-5">
                      Belum ada riwayat pengajuan izin/cuti.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {myLeaves.map((r) => (
                        <div key={r.id} className="p-3 flex items-start justify-between gap-3 bg-white text-xs">
                          <div>
                            <div className="font-bold text-slate-900">
                              {r.type} • {formatDate(r.startDate)}
                              {r.endDate !== r.startDate ? ` – ${formatDate(r.endDate)}` : ''} ({r.totalDays} hr)
                            </div>
                            <div className="text-slate-600 mt-0.5">{r.reason}</div>
                            {r.reviewNote && (
                              <div className="text-[11px] text-[#007D85] mt-0.5">
                                Catatan Owner: {r.reviewNote}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE[r.status]}`}>
                              {r.status === 'Menunggu' ? 'Menunggu Owner' : r.status}
                            </span>
                            {r.status === 'Menunggu' && (
                              <button
                                type="button"
                                onClick={() => deleteLeaveRequest(r.id)}
                                className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                                title="Batalkan pengajuan"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: KOREKSI ABSEN SAYA */}
            {activeTab === 'corrections' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleCorrectionSubmit}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="text-xs font-bold text-slate-900">Ajukan Koreksi Absen</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Field label="Tanggal Absensi">
                      <input
                        type="date"
                        required
                        value={corrDate}
                        onChange={(e) => {
                          const nextDate = e.target.value
                          setCorrDate(nextDate)
                          const rec = db.attendance.find(
                            (a) => a.employeeId === myEmployee.id && a.date === nextDate
                          )
                          const dateSchedule = resolveEmployeeSchedule(
                            myEmployee,
                            attSettings,
                            db.shiftSchedules,
                            nextDate
                          )
                          setCorrCheckIn(rec?.checkIn || dateSchedule.workStartTime)
                          setCorrCheckOut(rec?.checkOut || dateSchedule.workEndTime)
                          setCorrStatus(rec?.status || 'Hadir')
                        }}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Status Koreksi">
                      <select
                        value={corrStatus}
                        onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)}
                        className={inputCls}
                      >
                        {ATT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Jam Masuk Koreksi">
                      <input
                        type="time"
                        value={corrCheckIn}
                        onChange={(e) => setCorrCheckIn(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Jam Pulang Koreksi">
                      <input
                        type="time"
                        value={corrCheckOut}
                        onChange={(e) => setCorrCheckOut(e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Data saat ini ({formatDate(corrDate)}):{' '}
                    {existingCorrAttendance
                      ? `${existingCorrAttendance.status} (${existingCorrAttendance.checkIn || '--:--'} – ${existingCorrAttendance.checkOut || '--:--'})`
                      : 'Belum ada data absen'}
                  </div>
                  <Field label="Alasan Koreksi">
                    <input
                      required
                      value={corrReason}
                      onChange={(e) => setCorrReason(e.target.value)}
                      placeholder="Contoh: Lupa clock out saat tutup kasir..."
                      className={inputCls}
                    />
                  </Field>
                  <div className="flex justify-end">
                    <button type="submit" disabled={corrSubmitting} className={btnPrimary}>
                      {corrSubmitting ? 'Mengirim...' : 'Kirim Koreksi ke Owner'}
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">Riwayat Koreksi Saya</div>
                  {myCorrections.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-5">
                      Belum ada pengajuan koreksi absen.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {myCorrections.map((c) => (
                        <div key={c.id} className="p-3 flex items-start justify-between gap-3 bg-white text-xs">
                          <div>
                            <div className="font-bold text-slate-900">
                              {formatDate(c.date)} → {c.requestedStatus} ({c.requestedCheckIn || '--:--'} – {c.requestedCheckOut || '--:--'})
                            </div>
                            <div className="text-slate-600 mt-0.5">{c.reason}</div>
                            {c.reviewNote && (
                              <div className="text-[11px] text-[#007D85] mt-0.5">
                                Catatan Owner: {c.reviewNote}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE[c.status]}`}>
                              {c.status === 'Menunggu' ? 'Menunggu Owner' : c.status}
                            </span>
                            {c.status === 'Menunggu' && (
                              <button
                                type="button"
                                onClick={() => deleteAttendanceCorrection(c.id)}
                                className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                                title="Batalkan koreksi"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

export const ClockOutBeforeLogoutModal: React.FC<{
  open: boolean
  checkInTime?: string
  onClockOutNow: () => void
  onLogoutAnyway: () => void
  onCancel: () => void
}> = ({ open, checkInTime, onClockOutNow, onLogoutAnyway, onCancel }) => (
  <Modal open={open} title="Belum Clock Out Hari Ini" onClose={onCancel}>
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <div className="font-bold">Anda belum melakukan Clock Out!</div>
          <p className="mt-1 text-amber-800">
            Anda tercatat Clock In pukul <strong>{checkInTime || '--:--'}</strong> hari ini.
            Disarankan melakukan <strong>Clock Out</strong> terlebih dahulu sebelum pulang kerja.
          </p>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row justify-end gap-2">
        <button type="button" onClick={onCancel} className={btnSecondary}>
          Batal
        </button>
        <button
          type="button"
          onClick={onLogoutAnyway}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
        >
          Keluar Tanpa Clock Out
        </button>
        <button
          type="button"
          onClick={onClockOutNow}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#007D85] hover:bg-[#00666d] text-white text-xs font-bold cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Clock Out Sekarang</span>
        </button>
      </div>
    </div>
  </Modal>
)
