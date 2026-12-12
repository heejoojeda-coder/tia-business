import React, { useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  Clock,
  Crosshair,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Upload,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { DEFAULT_ATTENDANCE_SETTINGS } from '../../data/seedData'
import { AttendanceRecord, AttendanceSettings, AttendanceStatus, Employee } from '../../types'
import {
  calculateDistanceMeters,
  captureCompressedSelfie,
  compressImageFile,
  estimateDataUrlKb,
  formatDistance,
  GeoPosition,
  getCurrentPosition,
} from '../../utils/geo'
import { getTodayISO } from '../../utils/format'
import {
  evaluateClockIn,
  evaluateClockOut,
  formatShortDuration,
  resolveEmployeeSchedule,
} from '../../utils/workSchedule'
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from '../ui'
import { AttendanceSuccessData, AttendanceSuccessModal } from './AttendanceSuccessModal'
import { ShiftSalesReportModal } from './ShiftSalesReportModal'

interface ClockInOutPanelProps {
  activeEmployees: Employee[]
  onNotice: (msg: string) => void
  onPreviewPhoto: (info: {
    title: string
    photo: string
    time?: string
    distance?: number
    lat?: number
    lng?: number
  }) => void
}

function getCurrentTimeHHMM(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const ClockInOutPanel: React.FC<ClockInOutPanelProps> = ({
  activeEmployees,
  onNotice,
  onPreviewPhoto,
}) => {
  const { db, session, upsertAttendance, updateSettings } = useApp()
  const isOwner = session?.user.role === 'owner'
  const attSettings: AttendanceSettings =
    db.settings.attendanceSettings || DEFAULT_ATTENDANCE_SETTINGS

  // Cocokkan user login dengan data pegawai jika ada
  const matchedEmployee = activeEmployees.find((e) => {
    const email = (session?.user.email || '').trim().toLowerCase()
    const username = (session?.user.username || '').trim().toLowerCase()
    const empKey = (e.linkedUserId || e.email || '').trim().toLowerCase()
    return Boolean(empKey && (empKey === email || (username && empKey === username)))
  })

  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    matchedEmployee?.id || activeEmployees[0]?.id || ''
  )
  const [nowClock, setNowClock] = useState<string>(() => new Date().toLocaleTimeString('id-ID'))

  // Clock In/Out Modal state
  const [modalMode, setModalMode] = useState<'in' | 'out' | null>(null)
  const [geo, setGeo] = useState<GeoPosition | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Settings Modal (Owner only)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [cfgForm, setCfgForm] = useState<AttendanceSettings>(attSettings)
  const [locatingOffice, setLocatingOffice] = useState(false)

  // Pop-up Pemberitahuan Berhasil Clock In / Clock Out (referensi Flobamora)
  const [successModalData, setSuccessModalData] = useState<AttendanceSuccessData | null>(null)

  // Pop-up Laporan Penjualan Shift setelah Clock Out
  const [shiftReportInfo, setShiftReportInfo] = useState<{
    employee: Employee
    dateISO: string
    checkIn?: string
    checkOut: string
  } | null>(null)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowClock(new Date().toLocaleTimeString('id-ID'))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (activeEmployees.length === 0) return
    const exists = activeEmployees.some((e) => e.id === selectedEmpId)
    if (!selectedEmpId || !exists) {
      setSelectedEmpId(matchedEmployee?.id || activeEmployees[0].id)
    }
  }, [activeEmployees, matchedEmployee, selectedEmpId])

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }

  useEffect(() => {
    return () => stopCamera()
  }, [])

  const today = getTodayISO()
  const selectedEmployee = activeEmployees.find((e) => e.id === selectedEmpId)
  const selectedSchedule = resolveEmployeeSchedule(
    selectedEmployee,
    attSettings,
    db.shiftSchedules,
    today
  )
  const todayRecord: AttendanceRecord | undefined = db.attendance.find(
    (a) => a.employeeId === selectedEmpId && a.date === today
  )
  const todayInEval = todayRecord?.checkIn
    ? evaluateClockIn(todayRecord.checkIn, selectedSchedule)
    : null
  const todayOutEval = todayRecord?.checkOut
    ? evaluateClockOut(todayRecord.checkOut, selectedSchedule, todayRecord.checkIn)
    : null

  const distanceMeters =
    geo !== null
      ? calculateDistanceMeters(geo.lat, geo.lng, attSettings.officeLat, attSettings.officeLng)
      : null
  const withinRadius =
    distanceMeters !== null ? distanceMeters <= attSettings.radiusMeters : false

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

  const fetchGeoLocation = async () => {
    setGeoLoading(true)
    setGeoError(null)
    try {
      const pos = await getCurrentPosition()
      setGeo(pos)
    } catch (err) {
      setGeo(null)
      setGeoError(err instanceof Error ? err.message : 'Gagal mengambil lokasi GPS.')
    } finally {
      setGeoLoading(false)
    }
  }

  const startCamera = async () => {
    setCameraError(null)
    stopCamera()
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Kamera langsung tidak tersedia di browser ini. Gunakan tombol unggah foto.')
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
          : 'Tidak dapat membuka kamera. Pastikan izin kamera aktif atau gunakan tombol unggah foto.'
      )
    }
  }

  const openClockModal = (mode: 'in' | 'out') => {
    if (!selectedEmployee) {
      onNotice('Pilih pegawai terlebih dahulu.')
      return
    }
    setModalMode(mode)
    setSelfieDataUrl(null)
    setGeo(null)
    setGeoError(null)
    setCameraError(null)
    fetchGeoLocation()
    if (attSettings.requireSelfie) {
      startCamera()
    }
  }

  const closeClockModal = () => {
    stopCamera()
    setModalMode(null)
    setSelfieDataUrl(null)
    setCameraError(null)
  }

  const handleCaptureSelfie = () => {
    if (!videoRef.current) return
    try {
      const timeStr = `${today} ${getCurrentTimeHHMM()}`
      const locStr =
        geo && distanceMeters !== null
          ? `${geo.lat}, ${geo.lng} (${formatDistance(distanceMeters)})`
          : 'Lokasi belum terdeteksi'
      const photo = captureCompressedSelfie(videoRef.current, [
        `${modalMode === 'in' ? 'CLOCK IN' : 'CLOCK OUT'} • ${selectedEmployee?.name || ''}`,
        `${timeStr} • ${locStr}`,
      ])
      setSelfieDataUrl(photo)
      stopCamera()
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Gagal mengambil foto selfie.')
    }
  }

  const handleFallbackPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const timeStr = `${today} ${getCurrentTimeHHMM()}`
      const locStr =
        geo && distanceMeters !== null
          ? `${geo.lat}, ${geo.lng} (${formatDistance(distanceMeters)})`
          : 'Lokasi GPS'
      const photo = await compressImageFile(file, [
        `${modalMode === 'in' ? 'CLOCK IN' : 'CLOCK OUT'} • ${selectedEmployee?.name || ''}`,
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

  const canSubmit = () => {
    if (submitting) return false
    if (attSettings.requireRadius && (!geo || !withinRadius)) return false
    if (attSettings.requireSelfie && !selfieDataUrl) return false
    return true
  }

  const handleSubmitClock = async () => {
    if (!selectedEmployee || !modalMode) return
    if (attSettings.requireRadius && (!geo || !withinRadius)) {
      onNotice('Anda berada di luar radius lokasi absensi yang diizinkan.')
      return
    }
    if (attSettings.requireSelfie && !selfieDataUrl) {
      onNotice('Foto selfie wajib diambil sebelum melakukan absensi.')
      return
    }

    setSubmitting(true)
    try {
      const timeNow = getCurrentTimeHHMM()
      if (modalMode === 'in') {
        const inEval = selectedSchedule.isDayOff ? null : evaluateClockIn(timeNow, selectedSchedule)
        const nextStatus: AttendanceStatus = inEval?.status || 'Hadir'
        const gpsNote = `Clock In via GPS (${distanceMeters !== null ? formatDistance(distanceMeters) : '-'})`
        const schedNote = selectedSchedule.isDayOff
          ? ' • Masuk di Hari Libur (Shift Pengganti)'
          : inEval?.isLate
          ? ` • ${inEval.label} (Jadwal ${selectedSchedule.workStartTime})`
          : ` • Jadwal ${selectedSchedule.workStartTime}–${selectedSchedule.workEndTime}`
        await upsertAttendance({
          employeeId: selectedEmployee.id,
          date: today,
          checkIn: timeNow,
          checkOut: todayRecord?.checkOut,
          status: nextStatus,
          notes: todayRecord?.notes || `${gpsNote}${schedNote}`,
          checkInLat: geo?.lat,
          checkInLng: geo?.lng,
          checkInDistance: distanceMeters ?? undefined,
          checkInPhoto: selfieDataUrl || undefined,
          checkOutLat: todayRecord?.checkOutLat,
          checkOutLng: todayRecord?.checkOutLng,
          checkOutDistance: todayRecord?.checkOutDistance,
          checkOutPhoto: todayRecord?.checkOutPhoto,
        })
        onNotice(
          `Clock In ${selectedEmployee.name} berhasil pukul ${timeNow} (${
            inEval?.isLate ? inEval.label : 'Tepat Waktu'
          }).`
        )
        setSuccessModalData({
          mode: 'in',
          employee: selectedEmployee,
          dateISO: today,
          timeHHMM: timeNow,
          status: nextStatus,
          isLate: Boolean(inEval?.isLate),
          punctualityLabel: inEval?.label || 'Tepat Waktu',
          distanceText: distanceMeters !== null ? formatDistance(distanceMeters) : undefined,
        })
      } else {
        const outEval = evaluateClockOut(timeNow, selectedSchedule, todayRecord?.checkIn)
        const outTag =
          outEval && (outEval.isEarlyLeave || outEval.isOvertime) ? ` • ${outEval.label}` : ''
        const baseNotes =
          todayRecord?.notes ||
          `Clock Out via GPS (${distanceMeters !== null ? formatDistance(distanceMeters) : '-'})`
        await upsertAttendance({
          employeeId: selectedEmployee.id,
          date: today,
          checkIn: todayRecord?.checkIn,
          checkOut: timeNow,
          status: todayRecord?.status || 'Hadir',
          notes: outTag && !baseNotes.includes(outTag) ? `${baseNotes}${outTag}` : baseNotes,
          checkInLat: todayRecord?.checkInLat,
          checkInLng: todayRecord?.checkInLng,
          checkInDistance: todayRecord?.checkInDistance,
          checkInPhoto: todayRecord?.checkInPhoto,
          checkOutLat: geo?.lat,
          checkOutLng: geo?.lng,
          checkOutDistance: distanceMeters ?? undefined,
          checkOutPhoto: selfieDataUrl || undefined,
        })
        onNotice(
          `Clock Out ${selectedEmployee.name} berhasil pukul ${timeNow}${
            outEval ? ` (${outEval.label})` : ''
          }.`
        )
        setSuccessModalData({
          mode: 'out',
          employee: selectedEmployee,
          dateISO: today,
          timeHHMM: timeNow,
          checkInHHMM: todayRecord?.checkIn,
          status: todayRecord?.status || 'Hadir',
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
      closeClockModal()
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Gagal menyimpan data absensi.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUseCurrentLocationForOffice = async () => {
    setLocatingOffice(true)
    try {
      const pos = await getCurrentPosition()
      setCfgForm((prev) => ({
        ...prev,
        officeLat: pos.lat,
        officeLng: pos.lng,
      }))
      onNotice(`Koordinat kantor berhasil diambil (${pos.lat}, ${pos.lng}). Jangan lupa klik Simpan.`)
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Gagal mengambil lokasi saat ini.')
    } finally {
      setLocatingOffice(false)
    }
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await updateSettings({
        attendanceSettings: {
          ...cfgForm,
          radiusMeters: Math.max(10, Number(cfgForm.radiusMeters) || 100),
          lateToleranceMinutes: Math.max(0, Number(cfgForm.lateToleranceMinutes) || 0),
        },
      })
      setSettingsOpen(false)
      onNotice('Pengaturan radius & absensi berhasil disimpan.')
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan absensi.')
    }
  }

  return (
    <div className="premium-card rounded-3xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <h3 className="font-bold text-slate-900">Absensi Clock In &amp; Clock Out</h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <MapPin className="w-3 h-3" />
              Radius {attSettings.radiusMeters}m
            </span>
            {attSettings.requireSelfie && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-[#007D85] border border-teal-200">
                <Camera className="w-3 h-3" />
                Wajib Selfie
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Lokasi: <span className="font-medium text-slate-700">{attSettings.officeName}</span> • Default
            Jam Kerja {attSettings.workStartTime}–{attSettings.workEndTime || '17:00'} (toleransi{' '}
            {attSettings.lateToleranceMinutes} mnt)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-[#06281c] to-[#005f66] text-white text-xs mds-numeric font-extrabold shadow-sm">
            <Clock className="w-3.5 h-3.5 text-emerald-300" />
            <span>{nowClock}</span>
          </div>
          {isOwner && (
            <button
              type="button"
              onClick={() => {
                setCfgForm(attSettings)
                setSettingsOpen(true)
              }}
              className={btnSecondary}
              title="Atur Titik Lokasi GPS & Radius Kantor"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Atur Radius</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-slate-50 rounded-xl p-4 border border-slate-200/80">
        <div className="lg:col-span-4 space-y-1.5">
          <label className="block text-[11px] font-semibold text-slate-600">
            Pegawai yang Melakukan Absensi ({today})
          </label>
          <select
            value={selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
            className={inputCls}
          >
            {activeEmployees.length === 0 && <option value="">Belum ada pegawai aktif</option>}
            {activeEmployees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} — {e.position}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4 grid grid-cols-2 gap-2.5">
          <div className="bg-white rounded-xl p-2.5 border border-slate-200 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Clock In</div>
              <div className="text-sm font-extrabold text-slate-900 mds-numeric">
                {todayRecord?.checkIn || '--:--'}
              </div>
              {todayInEval ? (
                <div
                  className={`text-[10px] font-semibold ${
                    todayInEval.isLate ? 'text-amber-600' : 'text-emerald-600'
                  }`}
                >
                  {todayInEval.isLate ? todayInEval.label : 'Tepat Waktu'}
                </div>
              ) : (
                todayRecord?.checkInDistance !== undefined && (
                  <div className="text-[10px] text-emerald-600">
                    {formatDistance(todayRecord.checkInDistance)}
                  </div>
                )
              )}
            </div>
            {todayRecord?.checkInPhoto && (
              <button
                type="button"
                onClick={() =>
                  onPreviewPhoto({
                    title: `Selfie Clock In — ${selectedEmployee?.name || ''}`,
                    photo: todayRecord.checkInPhoto!,
                    time: `${todayRecord.date} ${todayRecord.checkIn || ''}`,
                    distance: todayRecord.checkInDistance,
                    lat: todayRecord.checkInLat,
                    lng: todayRecord.checkInLng,
                  })
                }
                className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 shrink-0 cursor-pointer hover:ring-2 hover:ring-emerald-400"
                title="Lihat foto selfie Clock In"
              >
                <img
                  src={todayRecord.checkInPhoto}
                  alt="Selfie Masuk"
                  className="w-full h-full object-cover"
                />
              </button>
            )}
          </div>

          <div className="bg-white rounded-xl p-2.5 border border-slate-200 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Clock Out</div>
              <div className="text-sm font-bold text-slate-900">
                {todayRecord?.checkOut || '--:--'}
              </div>
              {todayOutEval ? (
                <div
                  className={`text-[10px] font-semibold ${
                    todayOutEval.isEarlyLeave
                      ? 'text-rose-600'
                      : todayOutEval.isOvertime
                      ? 'text-[#007D85]'
                      : 'text-emerald-600'
                  }`}
                >
                  {todayOutEval.label}
                  {todayOutEval.workedMinutes !== null
                    ? ` • ${formatShortDuration(todayOutEval.workedMinutes)}`
                    : ''}
                </div>
              ) : (
                todayRecord?.checkOutDistance !== undefined && (
                  <div className="text-[10px] text-[#007D85]">
                    {formatDistance(todayRecord.checkOutDistance)}
                  </div>
                )
              )}
            </div>
            {todayRecord?.checkOutPhoto && (
              <button
                type="button"
                onClick={() =>
                  onPreviewPhoto({
                    title: `Selfie Clock Out — ${selectedEmployee?.name || ''}`,
                    photo: todayRecord.checkOutPhoto!,
                    time: `${todayRecord.date} ${todayRecord.checkOut || ''}`,
                    distance: todayRecord.checkOutDistance,
                    lat: todayRecord.checkOutLat,
                    lng: todayRecord.checkOutLng,
                  })
                }
                className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 shrink-0 cursor-pointer hover:ring-2 hover:ring-emerald-400"
                title="Lihat foto selfie Clock Out"
              >
                <img
                  src={todayRecord.checkOutPhoto}
                  alt="Selfie Pulang"
                  className="w-full h-full object-cover"
                />
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-wrap sm:flex-nowrap gap-2 justify-end">
          <button
            type="button"
            disabled={!selectedEmployee || Boolean(todayRecord?.checkIn)}
            onClick={() => openClockModal('in')}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <LogIn className="w-4 h-4" />
            <span>{todayRecord?.checkIn ? 'Sudah Clock In' : 'Clock In'}</span>
          </button>
          <button
            type="button"
            disabled={!selectedEmployee || !todayRecord?.checkIn || Boolean(todayRecord?.checkOut)}
            onClick={() => openClockModal('out')}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#007D85] hover:bg-[#00666d] text-white text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <LogOut className="w-4 h-4" />
            <span>{todayRecord?.checkOut ? 'Sudah Clock Out' : 'Clock Out'}</span>
          </button>
        </div>
      </div>

      {/* Modal Verifikasi Radius & Selfie */}
      <Modal
        open={modalMode !== null}
        title={
          modalMode === 'in'
            ? `Clock In — ${selectedEmployee?.name || ''}`
            : `Clock Out — ${selectedEmployee?.name || ''}`
        }
        onClose={closeClockModal}
      >
        <div className="space-y-4">
          {/* 1. Status Radius GPS */}
          <div
            className={`p-3.5 rounded-xl border text-xs space-y-2 ${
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
                    ? 'Mendeteksi lokasi GPS...'
                    : geo && withinRadius
                    ? `Dalam Radius (${formatDistance(distanceMeters!)} / maks ${attSettings.radiusMeters} m)`
                    : geo
                    ? `Di Luar Radius (${formatDistance(distanceMeters!)} > maks ${attSettings.radiusMeters} m)`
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
                  onClick={fetchGeoLocation}
                  disabled={geoLoading}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Perbarui GPS
                </button>
              </div>
            </div>
            {geo && (
              <div className="text-[11px] opacity-80">
                Koordinat Anda: {geo.lat}, {geo.lng} (akurasi ±{geo.accuracy}m) • Kantor:{' '}
                {attSettings.officeLat}, {attSettings.officeLng}
              </div>
            )}
            {geoError && <div className="text-[11px] font-medium text-rose-700">{geoError}</div>}
            {!attSettings.requireRadius && (
              <div className="text-[11px] text-slate-600 italic">
                Validasi radius sedang nonaktif oleh Owner (tetap mencatat koordinat jika tersedia).
              </div>
            )}
          </div>

          {/* 2. Kamera Selfie */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Foto Selfie {attSettings.requireSelfie ? '(Wajib)' : '(Opsional)'}
              </span>
              <div className="flex gap-2">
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
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] flex items-center justify-center border border-slate-200">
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
                <div className="text-center p-4 space-y-2 text-slate-300">
                  <Camera className="w-8 h-8 mx-auto opacity-70" />
                  <p className="text-xs">
                    {cameraError || 'Klik "Buka Kamera" atau unggah foto selfie dari perangkat.'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {cameraActive && !selfieDataUrl && (
                <button
                  type="button"
                  onClick={handleCaptureSelfie}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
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
                onChange={handleFallbackPhotoFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={btnSecondary}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Unggah / Kamera HP</span>
              </button>
            </div>
            {selfieDataUrl && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Foto dikompres otomatis menjadi <strong>{estimateDataUrlKb(selfieDataUrl)} KB</strong> (hemat ruang Google Drive)
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={closeClockModal} className={btnSecondary}>
              Batal
            </button>
            <button
              type="button"
              disabled={!canSubmit()}
              onClick={handleSubmitClock}
              className={btnPrimary}
            >
              {submitting
                ? 'Menyimpan...'
                : modalMode === 'in'
                ? 'Konfirmasi Clock In'
                : 'Konfirmasi Clock Out'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Pengaturan Radius & Lokasi Kantor (Khusus Owner) */}
      <Modal
        open={settingsOpen}
        title="Pengaturan Lokasi & Radius Absensi"
        onClose={() => setSettingsOpen(false)}
      >
        <form onSubmit={handleSaveSettings} className="space-y-3.5">
          <Field label="Nama Lokasi / Outlet">
            <input
              required
              value={cfgForm.officeName}
              onChange={(e) => setCfgForm({ ...cfgForm, officeName: e.target.value })}
              className={inputCls}
            />
          </Field>

          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900">Titik Koordinat GPS Kantor</span>
              <button
                type="button"
                disabled={locatingOffice}
                onClick={handleUseCurrentLocationForOffice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60 shrink-0"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{locatingOffice ? 'Mendeteksi...' : 'Gunakan Lokasi Saya'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Field label="Latitude">
                <input
                  type="number"
                  step="any"
                  required
                  value={cfgForm.officeLat}
                  onChange={(e) => setCfgForm({ ...cfgForm, officeLat: Number(e.target.value) })}
                  className={inputCls}
                />
              </Field>
              <Field label="Longitude">
                <input
                  type="number"
                  step="any"
                  required
                  value={cfgForm.officeLng}
                  onChange={(e) => setCfgForm({ ...cfgForm, officeLng: Number(e.target.value) })}
                  className={inputCls}
                />
              </Field>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Radius Maks (meter)">
              <input
                type="number"
                min={10}
                required
                value={cfgForm.radiusMeters}
                onChange={(e) => setCfgForm({ ...cfgForm, radiusMeters: Number(e.target.value) })}
                className={inputCls}
              />
            </Field>
            <Field label="Toleransi Telat (mnt)">
              <input
                type="number"
                min={0}
                required
                value={cfgForm.lateToleranceMinutes}
                onChange={(e) =>
                  setCfgForm({ ...cfgForm, lateToleranceMinutes: Number(e.target.value) })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Jam Masuk Default">
              <input
                type="time"
                required
                value={cfgForm.workStartTime}
                onChange={(e) => setCfgForm({ ...cfgForm, workStartTime: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Jam Pulang Default">
              <input
                type="time"
                required
                value={cfgForm.workEndTime || '17:00'}
                onChange={(e) => setCfgForm({ ...cfgForm, workEndTime: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <p className="text-[11px] text-slate-500">
            Jam masuk &amp; pulang di atas berlaku sebagai default. Jam kerja khusus per karyawan dapat
            diatur masing-masing pada menu <strong>Data Pegawai</strong>.
          </p>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgForm.requireRadius}
                onChange={(e) => setCfgForm({ ...cfgForm, requireRadius: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span className="font-medium">Wajib berada di dalam radius kantor untuk Clock In/Out</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgForm.requireSelfie}
                onChange={(e) => setCfgForm({ ...cfgForm, requireSelfie: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span className="font-medium">Wajib mengambil foto selfie saat Clock In/Out</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setSettingsOpen(false)} className={btnSecondary}>
              Batal
            </button>
            <button type="submit" className={btnPrimary}>
              Simpan Pengaturan
            </button>
          </div>
        </form>
      </Modal>

      <AttendanceSuccessModal
        open={Boolean(successModalData)}
        data={successModalData}
        onClose={() => setSuccessModalData(null)}
        onProceedToSalesReport={
          successModalData?.mode === 'out'
            ? () => {
                const info = successModalData
                setSuccessModalData(null)
                setShiftReportInfo({
                  employee: info.employee,
                  dateISO: info.dateISO,
                  checkIn: info.checkInHHMM,
                  checkOut: info.timeHHMM,
                })
              }
            : undefined
        }
      />

      <ShiftSalesReportModal
        open={Boolean(shiftReportInfo)}
        employee={shiftReportInfo?.employee}
        dateISO={shiftReportInfo?.dateISO}
        checkIn={shiftReportInfo?.checkIn}
        checkOut={shiftReportInfo?.checkOut}
        onClose={() => setShiftReportInfo(null)}
      />
    </div>
  )
}
