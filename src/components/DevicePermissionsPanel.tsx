import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  Bluetooth,
  Camera,
  CheckCircle2,
  HelpCircle,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react'
import { getCurrentPosition } from '../utils/geo'
import { isNativeAndroidApp } from '../utils/printer'
import { btnPrimary, btnSecondary, Modal } from './ui'

type PermState = 'granted' | 'prompt' | 'denied' | 'unsupported' | 'unknown'

interface PermissionSummary {
  geolocation: PermState
  camera: PermState
  notifications: PermState
  bluetooth: 'supported' | 'unsupported'
  secureContext: boolean
}

const STATE_BADGE: Record<PermState, { label: string; cls: string }> = {
  granted: {
    label: 'Diizinkan',
    cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
  prompt: {
    label: 'Belum Diminta',
    cls: 'bg-amber-50 text-amber-800 border border-amber-200',
  },
  denied: {
    label: 'Ditolak / Diblokir',
    cls: 'bg-rose-50 text-rose-700 border border-rose-200',
  },
  unsupported: {
    label: 'Tidak Didukung',
    cls: 'bg-slate-100 text-slate-500 border border-slate-200',
  },
  unknown: {
    label: 'Perlu Diuji',
    cls: 'bg-slate-100 text-slate-600 border border-slate-200',
  },
}

async function queryBrowserPermission(name: 'geolocation' | 'camera'): Promise<PermState> {
  if (name === 'geolocation' && !navigator.geolocation) return 'unsupported'
  if (name === 'camera' && (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)) {
    return 'unsupported'
  }
  try {
    if (navigator.permissions && navigator.permissions.query) {
      const res = await navigator.permissions.query({ name: name as PermissionName })
      if (res.state === 'granted' || res.state === 'prompt' || res.state === 'denied') {
        return res.state
      }
    }
  } catch {
    // Safari iOS & beberapa WebView tidak mendukung permissions.query untuk camera/geolocation
  }
  return 'prompt'
}

export const DevicePermissionsPanel: React.FC = () => {
  const [status, setStatus] = useState<PermissionSummary>({
    geolocation: 'unknown',
    camera: 'unknown',
    notifications: 'unknown',
    bluetooth:
      isNativeAndroidApp() || (typeof navigator !== 'undefined' && 'bluetooth' in navigator)
        ? 'supported'
        : 'unsupported',
    secureContext: typeof window !== 'undefined' ? Boolean(window.isSecureContext) : true,
  })
  const [checking, setChecking] = useState(false)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showGuide, setShowGuide] = useState(false)

  const refreshPermissions = useCallback(async () => {
    setChecking(true)
    try {
      const [geoState, camState] = await Promise.all([
        queryBrowserPermission('geolocation'),
        queryBrowserPermission('camera'),
      ])
      let notifState: PermState = 'unsupported'
      if (typeof window !== 'undefined' && 'Notification' in window) {
        const p = Notification.permission
        notifState = p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt'
      }
      setStatus({
        geolocation: geoState,
        camera: camState,
        notifications: notifState,
        bluetooth:
      isNativeAndroidApp() || (typeof navigator !== 'undefined' && 'bluetooth' in navigator)
        ? 'supported'
        : 'unsupported',
        secureContext: typeof window !== 'undefined' ? Boolean(window.isSecureContext) : true,
      })
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    refreshPermissions()
  }, [refreshPermissions])

  const requestGeo = async () => {
    setBusyKey('geolocation')
    setFeedback(null)
    try {
      const pos = await getCurrentPosition()
      setStatus((prev) => ({ ...prev, geolocation: 'granted' }))
      setFeedback({
        type: 'success',
        text: `Izin Lokasi (GPS) aktif! Koordinat terdeteksi: ${pos.lat}, ${pos.lng} (akurasi ±${pos.accuracy}m).`,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Izin lokasi ditolak.'
      if (msg.toLowerCase().includes('ditolak')) {
        setStatus((prev) => ({ ...prev, geolocation: 'denied' }))
        setShowGuide(true)
      }
      setFeedback({ type: 'error', text: msg })
    } finally {
      setBusyKey(null)
    }
  }

  const requestCamera = async () => {
    setBusyKey('camera')
    setFeedback(null)
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Browser ini tidak mendukung akses kamera langsung. Pastikan membuka lewat Chrome/Safari HTTPS.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      })
      stream.getTracks().forEach((t) => t.stop())
      setStatus((prev) => ({ ...prev, camera: 'granted' }))
      setFeedback({
        type: 'success',
        text: 'Izin Kamera aktif! Kamera depan siap digunakan untuk foto selfie absensi.',
      })
    } catch (err) {
      const name = err instanceof DOMException ? err.name : ''
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setStatus((prev) => ({ ...prev, camera: 'denied' }))
        setShowGuide(true)
        setFeedback({
          type: 'error',
          text: 'Izin Kamera ditolak oleh browser/HP. Ikuti panduan di bawah untuk mengaktifkan kembali.',
        })
      } else {
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Gagal mengakses kamera perangkat.',
        })
      }
    } finally {
      setBusyKey(null)
    }
  }

  const requestNotifications = async () => {
    setBusyKey('notifications')
    setFeedback(null)
    try {
      if (!('Notification' in window)) {
        throw new Error('Browser ini tidak mendukung notifikasi web.')
      }
      const res = await Notification.requestPermission()
      const mapped: PermState = res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'prompt'
      setStatus((prev) => ({ ...prev, notifications: mapped }))
      if (res === 'granted') {
        setFeedback({ type: 'success', text: 'Izin Notifikasi berhasil diaktifkan.' })
      } else if (res === 'denied') {
        setShowGuide(true)
        setFeedback({ type: 'error', text: 'Izin Notifikasi diblokir. Aktifkan melalui pengaturan situs browser.' })
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal meminta izin notifikasi.',
      })
    } finally {
      setBusyKey(null)
    }
  }

  const requestEssentialAll = async () => {
    setBusyKey('all')
    setFeedback(null)
    const results: string[] = []
    let hasError = false

    try {
      const pos = await getCurrentPosition()
      setStatus((prev) => ({ ...prev, geolocation: 'granted' }))
      results.push(`Lokasi aktif (±${pos.accuracy}m)`)
    } catch (err) {
      hasError = true
      const msg = err instanceof Error ? err.message.toLowerCase() : ''
      const isDenied = msg.includes('ditolak') || msg.includes('denied') || msg.includes('izin')
      setStatus((prev) => ({ ...prev, geolocation: isDenied ? 'denied' : 'prompt' }))
      results.push(isDenied ? 'Lokasi ditolak' : 'Lokasi gagal dideteksi')
    }

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        })
        stream.getTracks().forEach((t) => t.stop())
        setStatus((prev) => ({ ...prev, camera: 'granted' }))
        results.push('Kamera aktif')
      } else {
        hasError = true
        results.push('Kamera tidak didukung')
      }
    } catch (err) {
      hasError = true
      const errName = err instanceof Error ? err.name : ''
      const isDenied = errName === 'NotAllowedError' || errName === 'PermissionDeniedError'
      setStatus((prev) => ({ ...prev, camera: isDenied ? 'denied' : 'prompt' }))
      results.push(isDenied ? 'Kamera ditolak' : 'Kamera tidak tersedia')
    }

    if (hasError) setShowGuide(true)
    setFeedback({
      type: hasError ? 'error' : 'success',
      text: results.join(' • '),
    })
    setBusyKey(null)
  }

  const hasAnyDenied =
    status.geolocation === 'denied' ||
    status.camera === 'denied' ||
    status.notifications === 'denied'

  return (
    <div className="space-y-4">
      {!status.secureContext && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Koneksi Bukan HTTPS</div>
            <p className="mt-0.5 text-rose-800">
              Di perangkat mobile, akses <strong>Kamera</strong> dan <strong>Lokasi GPS</strong>{' '}
              hanya diizinkan browser jika aplikasi dibuka melalui alamat <strong>HTTPS</strong>{' '}
              (mis. <code className="break-all">https://tiabusiness-hub.vercel.app</code>).
            </p>
          </div>
        </div>
      )}

      {/* Header aksi cepat */}
      <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-emerald-950">
              Pengaturan Izin Perangkat (HP &amp; Browser)
            </div>
            <p className="text-[11px] text-emerald-800 mt-0.5">
              Aktifkan izin <strong>Lokasi (GPS)</strong> dan <strong>Kamera</strong> agar absensi
              Clock In / Clock Out di HP berjalan lancar.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={requestEssentialAll}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{busyKey === 'all' ? 'Meminta Izin...' : 'Izinkan Lokasi & Kamera'}</span>
          </button>
          <button
            type="button"
            disabled={checking}
            onClick={refreshPermissions}
            className={btnSecondary}
            title="Periksa ulang status izin"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>Cek Ulang</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Daftar Izin */}
      <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
        {/* 1. Lokasi GPS */}
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-900">Lokasi (GPS)</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATE_BADGE[status.geolocation].cls}`}
                >
                  {STATE_BADGE[status.geolocation].label}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Wajib untuk validasi radius outlet saat Clock In &amp; Clock Out.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busyKey !== null || status.geolocation === 'unsupported'}
            onClick={requestGeo}
            className={status.geolocation === 'granted' ? btnSecondary : btnPrimary}
          >
            {busyKey === 'geolocation'
              ? 'Memeriksa...'
              : status.geolocation === 'granted'
              ? 'Uji GPS'
              : 'Izinkan Lokasi'}
          </button>
        </div>

        {/* 2. Kamera */}
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#007D85] flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-900">Kamera (Selfie)</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATE_BADGE[status.camera].cls}`}
                >
                  {STATE_BADGE[status.camera].label}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Wajib untuk pengambilan foto selfie bukti kehadiran Clock In &amp; Clock Out.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busyKey !== null || status.camera === 'unsupported'}
            onClick={requestCamera}
            className={status.camera === 'granted' ? btnSecondary : btnPrimary}
          >
            {busyKey === 'camera'
              ? 'Membuka...'
              : status.camera === 'granted'
              ? 'Uji Kamera'
              : 'Izinkan Kamera'}
          </button>
        </div>

        {/* 3. Notifikasi */}
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-900">Notifikasi Browser</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATE_BADGE[status.notifications].cls}`}
                >
                  {STATE_BADGE[status.notifications].label}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Opsional untuk pengingat operasional dan pemberitahuan di perangkat.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={
              busyKey !== null ||
              status.notifications === 'unsupported' ||
              status.notifications === 'granted'
            }
            onClick={requestNotifications}
            className={status.notifications === 'granted' ? btnSecondary : btnPrimary}
          >
            {busyKey === 'notifications'
              ? 'Meminta...'
              : status.notifications === 'granted'
              ? 'Sudah Aktif'
              : 'Izinkan Notifikasi'}
          </button>
        </div>

        {/* 4. Bluetooth Printer */}
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <Bluetooth className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-900">Bluetooth (Printer Struk)</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    status.bluetooth === 'supported'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}
                >
                  {status.bluetooth === 'supported' ? 'Didukung Browser' : 'Tidak Didukung di Browser Ini'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Digunakan di Chrome Android untuk koneksi langsung ke printer thermal Bluetooth.
              </p>
            </div>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            {status.bluetooth === 'supported' ? 'Atur di Pengaturan → Printer' : 'Gunakan Cetak Browser'}
          </span>
        </div>
      </div>

      {/* Panduan jika izin diblokir di HP */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left text-xs font-bold text-slate-800 cursor-pointer"
        >
          <span className="inline-flex items-start gap-1.5 min-w-0">
            {hasAnyDenied ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <HelpCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            )}
            <span>Cara Membuka Blokir Izin Kamera / Lokasi di HP (Android &amp; iPhone)</span>
          </span>
          <span className="text-[11px] text-[#007D85] shrink-0 ml-2">{showGuide || hasAnyDenied ? 'Tutup' : 'Lihat'}</span>
        </button>

        {(showGuide || hasAnyDenied) && (
          <div className="text-[11px] text-slate-600 space-y-2 pt-1 border-t border-slate-200">
            <div>
              <strong className="text-slate-800">Android (Google Chrome / PWA):</strong>
              <ol className="list-decimal ml-4 mt-0.5 space-y-0.5">
                <li>Ketuk ikon gembok / pengaturan di sebelah kiri alamat URL (atau tahan ikon aplikasi → <em>Info Aplikasi</em>).</li>
                <li>Pilih <strong>Izin (Permissions)</strong> → aktifkan <strong>Kamera</strong> dan <strong>Lokasi</strong> ke <em>Izinkan</em>.</li>
                <li>Kembali ke aplikasi ini lalu ketuk tombol <strong>Cek Ulang</strong>.</li>
              </ol>
            </div>
            <div>
              <strong className="text-slate-800">iPhone / iPad (Safari):</strong>
              <ol className="list-decimal ml-4 mt-0.5 space-y-0.5">
                <li>Buka <strong>Pengaturan (Settings)</strong> → <strong>Safari</strong> → pastikan <strong>Kamera</strong> &amp; <strong>Lokasi</strong> disetel ke <em>Tanya</em> atau <em>Izinkan</em>.</li>
                <li>Atau di Safari, ketuk ikon <strong>aA / Pengaturan Situs Web</strong> di bilah alamat → ubah Kamera &amp; Lokasi ke <em>Izinkan</em>.</li>
                <li>Muat ulang halaman lalu ketuk <strong>Cek Ulang</strong>.</li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export const DevicePermissionsModal: React.FC<{
  open: boolean
  onClose: () => void
}> = ({ open, onClose }) => (
  <Modal open={open} title="Izin Aplikasi & Perangkat" onClose={onClose} wide>
    <DevicePermissionsPanel />
  </Modal>
)
