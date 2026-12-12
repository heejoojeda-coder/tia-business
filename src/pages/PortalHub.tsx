import React, { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  Clock,
  Cloud,
  FileText,
  HardDrive,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Quote,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ROLE_LABELS } from '../data/seedData'
import { ModuleKey, UserRole } from '../types'
import { formatDateTime, getTodayISO } from '../utils/format'
import { evaluateClockIn, resolveEmployeeSchedule } from '../utils/workSchedule'
import { setBrowserTabBrand } from '../utils/tabBrandHelper'
import {
  AttendanceSuccessData,
  AttendanceSuccessModal,
} from '../components/hr/AttendanceSuccessModal'
import {
  ClockOutBeforeLogoutModal,
  EmployeeSelfServiceModal,
  SelfServiceTab,
} from '../components/hr/EmployeeSelfServiceModal'
import { ShiftSalesReportModal } from '../components/hr/ShiftSalesReportModal'
import { DevicePermissionsModal } from '../components/DevicePermissionsPanel'
import { NotificationBell } from '../components/NotificationBell'

interface RoleQuote {
  quote: string
  tag: string
}

const ROLE_QUOTES: Record<UserRole, RoleQuote[]> = {
  owner: [
    {
      quote:
        'Bisnis yang besar tidak dibangun dalam semalam, melainkan dari keputusan bijak, konsistensi harian, dan keberanian menjaga kualitas.',
      tag: 'Visi Owner',
    },
    {
      quote:
        'Pemimpin hebat bukan yang paling sibuk mengerjakan segalanya sendiri, tapi yang mampu menumbuhkan kepercayaan dan semangat timnya.',
      tag: 'Kepemimpinan',
    },
    {
      quote:
        'Jika lelah memikirkan banyak target, ambil jeda sejenak. Pikiran yang tenang selalu melahirkan strategi bisnis yang lebih tajam.',
      tag: 'Ketenangan Pemimpin',
    },
    {
      quote:
        'Keuntungan adalah hasil, bukan satu-satunya tujuan. Ketika pelanggan puas dan tim bahagia, pertumbuhan akan mengikuti dengan sendirinya.',
      tag: 'Filosofi Bisnis',
    },
    {
      quote:
        'Setiap tantangan hari ini adalah data berharga untuk membuat usahamu jauh lebih kuat, lebih rapi, dan lebih siap naik kelas.',
      tag: 'Pertumbuhan Bisnis',
    },
    {
      quote:
        'Syukuri setiap pencapaian kecil hari ini. Di balik usaha yang terus berjalan, ada doa, kerja keras, dan banyak orang yang terbantu.',
      tag: 'Rasa Syukur',
    },
  ],
  kasir: [
    {
      quote:
        'Senyum ramahmu di meja kasir adalah kesan pertama dan terakhir yang paling diingat pelanggan. Kamu adalah wajah hangat dari bisnis ini.',
      tag: 'Pelayanan Prima',
    },
    {
      quote:
        'Teliti dalam setiap transaksi, sabar dalam setiap antrean, dan tetap ceria — itulah keahlian luar biasa seorang kasir profesional.',
      tag: 'Ketelitian Kasir',
    },
    {
      quote:
        'Satu sapaan hangat dan ucapan terima kasih darimu hari ini bisa membuat hari seorang pelanggan jadi jauh lebih indah.',
      tag: 'Energi Positif',
    },
    {
      quote:
        'Saat jam ramai terasa melelahkan, tarik napas sebentar dan tersenyum. Setiap struk yang selesai dengan rapi adalah bukti kerja hebatmu.',
      tag: 'Semangat Frontliner',
    },
    {
      quote:
        'Kejujuran dan ketelitianmu menjaga kepercayaan pelanggan sekaligus menjaga amanah usaha. Terima kasih sudah bekerja dengan sepenuh hati.',
      tag: 'Amanah Kerja',
    },
  ],
  keuangan: [
    {
      quote:
        'Laporan keuangan yang rapi dan jujur adalah kompas utama bisnis. Ketelitianmu hari ini menjaga masa depan usaha tetap aman dan sehat.',
      tag: 'Amanah Keuangan',
    },
    {
      quote:
        'Di balik setiap angka yang seimbang, ada fokus, integritas, dan tanggung jawab besar yang patut kamu banggakan.',
      tag: 'Ketelitian Angka',
    },
    {
      quote:
        'Keuangan yang sehat itu seperti hati yang tenang: jelas pencatatannya, bijak pengelolaannya, dan transparan setiap laporannya.',
      tag: 'Keseimbangan',
    },
    {
      quote:
        'Jangan terburu-buru saat memeriksa angka. Jeda sejenak untuk memastikan detail jauh lebih berharga daripada mengulang dari awal.',
      tag: 'Fokus & Tenang',
    },
    {
      quote:
        'Setiap rupiah yang tercatat dengan baik adalah bentuk penghargaan atas kerja keras seluruh tim hari ini.',
      tag: 'Integritas',
    },
  ],
  hrd: [
    {
      quote:
        'Aset terbesar sebuah usaha bukan hanya produknya, tapi manusia di dalamnya. Kepedulianmu hari ini menumbuhkan tim yang solid.',
      tag: 'Harmoni Tim',
    },
    {
      quote:
        'Mendengarkan dengan empati dan bersikap adil adalah kunci menciptakan lingkungan kerja yang nyaman dan penuh semangat.',
      tag: 'Empati HRD',
    },
    {
      quote:
        'Apresiasi kecil untuk pegawai yang bekerja keras hari ini bisa menyalakan motivasi besar untuk esok hari.',
      tag: 'Apresiasi Pegawai',
    },
    {
      quote:
        'Tim yang saling mendukung selalu mampu melewati masa sulit dengan lebih ringan. Terima kasih sudah menjaga budaya kerja yang sehat.',
      tag: 'Budaya Kerja',
    },
    {
      quote:
        'Membantu rekan kerja bertumbuh adalah investasi terbaik yang hasilnya akan dirasakan bersama dalam jangka panjang.',
      tag: 'Pengembangan SDM',
    },
  ],
}

const ROLE_QUOTE_HEADERS: Record<UserRole, string> = {
  owner: 'Pengingat untuk Owner',
  kasir: 'Semangat untuk Kasir',
  keuangan: 'Pengingat untuk Staf Keuangan',
  hrd: 'Inspirasi untuk HRD',
}

const GUEST_QUOTES: RoleQuote[] = [
  {
    quote:
      'Setiap langkah kecil yang kamu selesaikan hari ini sedang membangun masa depan bisnis yang lebih kuat dan penuh berkah.',
    tag: 'Semangat Hari Ini',
  },
  {
    quote:
      'Jika lelah, ambil jeda sejenak, tarik napas, dan lanjutkan dengan senyuman. Pikiran yang tenang melahirkan karya terbaik.',
    tag: 'Filosofi Jeda',
  },
  {
    quote:
      'Kesehatan fisik dan ketenangan jiwa adalah modal terbesar. Rawat keduanya sebelum kamu merawat hal-hal lain di dunia ini.',
    tag: 'Kesehatan',
  },
  {
    quote:
      'Kerja keras yang dijalani dengan hati tulus dan catatan yang rapi akan selalu menemukan jalannya menuju hasil yang indah.',
    tag: 'Harmoni Kerja',
  },
]

interface PortalHubProps {
  onRequireLogin?: (targetModule?: ModuleKey) => void
  onOpenModule?: (mod: ModuleKey) => void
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

export const PortalHub: React.FC<PortalHubProps> = ({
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
    setActiveModule,
    logout,
    switchDemoRole,
    syncStatus,
    lastSyncedAt,
    syncNow,
    myEmployee,
    myTodayAttendance,
    needsClockInForPos,
  } = useApp()

  const [selfServiceOpen, setSelfServiceOpen] = useState(false)
  const [selfServiceTab, setSelfServiceTab] = useState<SelfServiceTab>('clock')
  const [logoutReminderOpen, setLogoutReminderOpen] = useState(false)
  const [logoutAfterClockOut, setLogoutAfterClockOut] = useState(false)
  const [shiftReportOpen, setShiftReportOpen] = useState(false)
  const [attendanceSuccess, setAttendanceSuccess] = useState<AttendanceSuccessData | null>(null)
  const [pendingPosGateAfterSuccess, setPendingPosGateAfterSuccess] = useState(false)
  const [permissionsOpen, setPermissionsOpen] = useState(false)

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

  const currentRole: UserRole | null = session?.user.role || null
  const roleQuotes = currentRole ? ROLE_QUOTES[currentRole] : GUEST_QUOTES
  const quoteHeader = currentRole ? ROLE_QUOTE_HEADERS[currentRole] : 'Pengingat buat dirimu'

  const [liveTime, setLiveTime] = useState(new Date())
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [isRotatingQuote, setIsRotatingQuote] = useState(false)
  const [localDeniedMod, setLocalDeniedMod] = useState<Exclude<ModuleKey, 'hub'> | null>(null)

  const activeDeniedMod: Exclude<ModuleKey, 'hub'> | null =
    deniedModule && deniedModule !== 'hub' ? deniedModule : localDeniedMod

  const closeDeniedModal = () => {
    setLocalDeniedMod(null)
    onClearDenied?.()
  }

  // Reset & acak quote yang sesuai setiap kali role berubah
  useEffect(() => {
    const list = currentRole ? ROLE_QUOTES[currentRole] : GUEST_QUOTES
    setQuoteIndex(Math.floor(Math.random() * list.length))
  }, [currentRole])

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setBrowserTabBrand('TIA BUSINESS HUB', '/icon-heejoo-jeda.png')
  }, [])

  const formatTanggal = (date: Date) =>
    date.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  const formatJam = (date: Date) =>
    date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })

  const greetingInfo = useMemo(() => {
    const hour = liveTime.getHours()
    if (hour >= 4 && hour < 11) {
      return {
        text: 'Selamat Pagi, Semangat Memulai Hari!',
        shortText: 'Selamat Pagi, Semangat!',
        icon: Sunrise,
        color: 'text-[#D97706]',
      }
    }
    if (hour >= 11 && hour < 15) {
      return {
        text: 'Selamat Siang, Semangat Berkarya!',
        shortText: 'Selamat Siang, Semangat!',
        icon: Sun,
        color: 'text-[#D97706]',
      }
    }
    if (hour >= 15 && hour < 18) {
      return {
        text: 'Selamat Sore, Kerja Kerasmu Sangat Berarti!',
        shortText: 'Selamat Sore, Tetap Semangat!',
        icon: Sunset,
        color: 'text-orange-600',
      }
    }
    return {
      text: 'Selamat Malam, Waktunya Tenang & Syukuri Hari Ini!',
      shortText: 'Selamat Malam, Waktunya Tenang!',
      icon: Moon,
      color: 'text-[#007D85]',
    }
  }, [liveTime])

  const GreetingIcon = greetingInfo.icon

  const handleNextQuote = () => {
    setIsRotatingQuote(true)
    setQuoteIndex((prev) => (prev + 1) % roleQuotes.length)
    setTimeout(() => setIsRotatingQuote(false), 300)
  }

  const currentQuote = roleQuotes[quoteIndex % roleQuotes.length]

  const modules = [
    {
      key: 'pos' as const,
      title: 'Kasir',
      mobileTitle: 'Kasir',
      subtitle: 'Penjualan (POS) & Stok',
      iconSrc: '/icon-kasir.png',
      glowClass: 'group-hover:drop-shadow-[0_18px_28px_rgba(5,150,105,0.45)]',
      hoverText: 'group-hover:text-[#047857]',
      ringClass: 'focus-visible:ring-[#059669]',
      allowed: !session || canAccess('pos'),
    },
    {
      key: 'finance' as const,
      title: 'Manajemen Keuangan',
      mobileTitle: 'Keuangan',
      subtitle: 'Arus Kas & Laba Rugi',
      iconSrc: '/icon-keuangan.png',
      glowClass: 'group-hover:drop-shadow-[0_18px_28px_rgba(0,125,133,0.45)]',
      hoverText: 'group-hover:text-[#007D85]',
      ringClass: 'focus-visible:ring-[#007D85]',
      allowed: !session || canAccess('finance'),
    },
    {
      key: 'hr' as const,
      title: 'Manajemen HRD',
      mobileTitle: 'HRD',
      subtitle: 'Pegawai, Absensi & Gaji',
      iconSrc: '/icon-hrd.png',
      glowClass: 'group-hover:drop-shadow-[0_18px_28px_rgba(21,128,61,0.45)]',
      hoverText: 'group-hover:text-[#15803D]',
      ringClass: 'focus-visible:ring-[#15803D]',
      allowed: !session || canAccess('hr'),
    },
  ]

  return (
    <div className="min-h-screen relative text-[#0F172A] flex flex-col font-sans selection:bg-[#059669] selection:text-white overflow-x-hidden">
      {/* Background Gambar Full Screen — Sedikit diperdalam agar icon & Liquid Glass lebih mencolok */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat pointer-events-none"
        style={{
          backgroundImage: "url('/bg-portal-login.jpg')",
          backgroundPosition: 'center center',
          backgroundSize: 'cover',
        }}
      >
        {/* Subtle warm-forest deepening veil */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(18, 42, 32, 0.18) 0%, rgba(28, 48, 36, 0.13) 48%, rgba(15, 36, 28, 0.24) 100%)',
          }}
        />
        <div className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-emerald-400/12 blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-1/4 w-80 h-80 rounded-full bg-amber-300/15 blur-3xl pointer-events-none" />
      </div>

      {/* Top Header Navbar — Liquid Glass Premium */}
      <header className="relative z-20 border-b liquid-glass-bar sticky top-0">
        <div className="w-full px-3 sm:px-8 lg:px-12 h-15 sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
          {/* Logo & Hub Branding */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center shrink-0">
              <img
                src="/icon-heejoo-jeda.png"
                alt="Logo Heejoo Jeda"
                className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(15,23,42,0.12)]"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-[13px] sm:text-lg font-extrabold tracking-tight text-[#0F172A] whitespace-nowrap">
                  TIA BUSINESS HUB
                </h1>
                <span className="hidden sm:inline-flex px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-emerald-500/12 text-[#047857] border border-emerald-500/25 backdrop-blur-md shrink-0">
                  Workspace
                </span>
              </div>
              <p className="text-[10.5px] sm:text-[11px] text-[#475569] font-medium truncate">
                Pusat Kendali Terpadu
              </p>
            </div>
          </div>

          {/* Right Controls: Role/Sync (saat login), Clock, Settings & Logout (saat login) */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {session &&
              (session.mode === 'google' || session.mode === 'password' ? (
                <button
                  type="button"
                  onClick={() => syncNow().catch(() => {})}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-pill text-[#047857] text-[11px] font-semibold transition cursor-pointer hover:scale-[1.02]"
                  title="Klik untuk sinkronisasi ulang Google Sheets"
                >
                  <Cloud className="w-3.5 h-3.5 text-[#059669]" />
                  <span>
                    {syncStatus === 'syncing'
                      ? 'Menyinkronkan...'
                      : lastSyncedAt
                      ? `Sheets ${formatDateTime(lastSyncedAt)}`
                      : 'Sheets Tersinkron'}
                  </span>
                </button>
              ) : (
                <div className="hidden md:flex items-center gap-1.5 liquid-glass-pill px-3 py-1.5 rounded-full text-[11px] text-[#0F172A]">
                  <HardDrive className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                  <select
                    value={currentRole || 'owner'}
                    onChange={(e) => switchDemoRole(e.target.value as UserRole)}
                    className="bg-transparent text-[#0F172A] font-semibold focus:outline-none cursor-pointer"
                    title="Simulasi Role (Mode Demo)"
                  >
                    <option value="owner">Owner / Admin</option>
                    <option value="kasir">Kasir</option>
                    <option value="keuangan">Staf Keuangan</option>
                    <option value="hrd">HRD / Kepegawaian</option>
                  </select>
                </div>
              ))}

            {/* Jam & Tanggal Live — Liquid Glass Capsule (MDS Flobamora Numeric Token) */}
            <div className="hidden sm:flex items-center gap-2.5 liquid-glass-pill px-4 py-1.5 rounded-2xl text-right">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-[#475569]">
                  {formatTanggal(liveTime)}
                </span>
                <span className="mds-numeric text-xs font-bold tracking-tight text-[#007D85]">
                  {formatJam(liveTime)}
                </span>
              </div>
              <div className="w-2 h-2 rounded-full bg-[#059669] shadow-[0_0_8px_rgba(5,150,105,0.65)] animate-pulse" />
            </div>

            {/* Lonceng Notifikasi Aplikasi (Clock In, Clock Out & Transaksi) */}
            {session && (
              <div className="max-sm:[&_button]:!w-8 max-sm:[&_button]:!h-8 max-sm:[&_button]:!p-0 max-sm:[&_button]:!justify-center">
                <NotificationBell variant="hub" />
              </div>
            )}

            {/* Izin Perangkat (Kamera, Lokasi GPS, Notifikasi) — selalu tersedia di mobile & desktop */}
            <button
              type="button"
              onClick={() => setPermissionsOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 rounded-full liquid-glass-pill text-[#047857] hover:text-[#065F46] text-xs font-bold transition cursor-pointer hover:scale-[1.03]"
              title="Pengaturan Izin Kamera, Lokasi GPS & Perangkat"
            >
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">Izin Aplikasi</span>
            </button>

            {/* Settings Button: Owner/Admin = semua pengaturan, Karyawan/Kasir = Pengaturan Printer saja */}
            {session && (
              <button
                type="button"
                onClick={() => (onOpenModule ? onOpenModule('settings') : setActiveModule('settings'))}
                className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 rounded-full liquid-glass-pill text-[#334155] hover:text-[#047857] text-xs font-bold transition cursor-pointer hover:scale-[1.03]"
                title={canAccess('settings') ? 'Pengaturan, Pengguna & Hak Akses' : 'Pengaturan Printer'}
              >
                <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden md:inline">
                  {canAccess('settings') ? 'Pengaturan' : 'Printer'}
                </span>
              </button>
            )}

            {/* Logout Button (hanya muncul saat sudah login; tombol Masuk dihapus agar login via klik modul) */}
            {session && (
              <button
                type="button"
                onClick={handleRequestLogout}
                className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3.5 sm:py-2 rounded-full bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/25 backdrop-blur-md text-[#B91C1C] text-xs font-bold transition cursor-pointer shadow-2xs"
                title="Keluar dari Sesi Login"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-5 pb-6 sm:py-8 flex flex-col justify-start sm:justify-center">
        {/* Banner Ucapan Selamat Datang */}
        <div className="text-center max-w-3xl mx-auto mb-5 sm:mb-9">
          {/* Greeting — Minimalis Tanpa Box */}
          <div className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm md:text-base font-bold text-[#14532D] mb-1.5 sm:mb-2.5 drop-shadow-[0_1px_6px_rgba(255,255,255,0.8)]">
            <GreetingIcon className={`w-4 h-4 sm:w-5 sm:h-5 ${greetingInfo.color} shrink-0 animate-bounce`} />
            <span className="sm:hidden">{greetingInfo.shortText}</span>
            <span className="hidden sm:inline">{greetingInfo.text}</span>
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D97706] shrink-0" />
          </div>

          <h2 className="text-2xl sm:text-5xl lg:text-6xl font-extrabold text-[#0F172A] tracking-tight leading-[1.12] drop-shadow-[0_2px_12px_rgba(255,255,255,0.8)]">
            TIA{' '}
            <span className="bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] bg-clip-text text-transparent">
              BUSINESS HUB
            </span>
          </h2>
          <p className="mt-1 sm:mt-2 text-xs sm:text-sm text-[#475569] font-semibold">
            Pilih aplikasi yang ingin Anda buka
          </p>
          {/* Info Tanggal, Jam & Status Sinkron — Minimalis Tanpa Box khusus Mobile */}
          <button
            type="button"
            onClick={() => {
              if (session && session.mode !== 'demo') syncNow().catch(() => {})
            }}
            className="sm:hidden mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#475569] drop-shadow-[0_1px_6px_rgba(255,255,255,0.75)] cursor-pointer"
            title={
              session && session.mode !== 'demo'
                ? 'Ketuk untuk menyinkronkan data Google Sheets'
                : 'Tanggal & Jam saat ini'
            }
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                !session || session.mode === 'demo'
                  ? 'bg-[#059669] animate-pulse'
                  : syncStatus === 'error'
                  ? 'bg-rose-500'
                  : syncStatus === 'syncing'
                  ? 'bg-sky-500 animate-ping'
                  : 'bg-[#059669] animate-pulse'
              }`}
            />
            <span>{formatTanggal(liveTime)}</span>
            <span className="text-slate-400/80">•</span>
            <span className="mds-numeric font-bold text-[#007D85]">{formatJam(liveTime)}</span>
            {session && session.mode !== 'demo' && (
              <>
                <span className="text-slate-400/80">•</span>
                <span
                  className={`font-bold ${
                    syncStatus === 'error'
                      ? 'text-rose-600'
                      : syncStatus === 'syncing'
                      ? 'text-sky-600'
                      : 'text-[#059669]'
                  }`}
                >
                  {syncStatus === 'error'
                    ? 'Offline'
                    : syncStatus === 'syncing'
                    ? 'Sinkron...'
                    : 'Online'}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Kartu Ringkas Absensi & Izin Saya (Employee Self-Service) — Compact agar tidak mendominasi Ikon Modul */}
        {session && (myEmployee || session.user.role !== 'owner') && (
          <div className="max-w-md sm:max-w-2xl mx-auto w-full mb-5 sm:mb-7">
            <div className="liquid-glass-card rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    myTodayAttendance?.checkOut
                      ? 'bg-teal-100 text-[#007D85]'
                      : myTodayAttendance?.checkIn
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {myTodayAttendance?.checkIn ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Clock className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-extrabold text-[#0F172A] truncate">
                    {myEmployee ? myEmployee.name : 'Status Absensi Karyawan'}
                  </div>
                  <div className="text-[10.5px] sm:text-[11px] text-[#475569] font-medium truncate">
                    {!myEmployee ? (
                      <span className="text-rose-700">
                        Akun belum terhubung ke Data Pegawai
                      </span>
                    ) : myTodayAttendance?.checkOut ? (
                      <span>
                        In <strong>{myTodayAttendance.checkIn}</strong> • Out{' '}
                        <strong>{myTodayAttendance.checkOut}</strong> (Selesai)
                      </span>
                    ) : myTodayAttendance?.checkIn ? (
                      (() => {
                        const mySch = resolveEmployeeSchedule(
                          myEmployee,
                          db.settings.attendanceSettings,
                          db.shiftSchedules,
                          getTodayISO()
                        )
                        const inEv = evaluateClockIn(myTodayAttendance.checkIn, mySch)
                        return (
                          <span className={inEv?.isLate ? 'text-amber-700' : 'text-emerald-700'}>
                            Clock In <strong>{myTodayAttendance.checkIn}</strong> (
                            {inEv?.isLate ? inEv.label : 'Tepat Waktu'}) • Aktif
                          </span>
                        )
                      })()
                    ) : (
                      <span className="text-amber-800">
                        Belum Clock In — Wajib absen sebelum buka Kasir
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto shrink-0">
                {!myTodayAttendance?.checkIn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelfServiceTab('clock')
                      setSelfServiceOpen(true)
                    }}
                    className="inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] sm:text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <LogIn className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="sm:hidden">Clock In</span>
                    <span className="hidden sm:inline">Clock In Sekarang</span>
                  </button>
                ) : !myTodayAttendance?.checkOut ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelfServiceTab('clock')
                      setSelfServiceOpen(true)
                    }}
                    className="inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl bg-[#007D85] hover:bg-[#00666d] text-white text-[10.5px] sm:text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span>Clock Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShiftReportOpen(true)}
                    className="inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] sm:text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="sm:hidden">Laporan</span>
                    <span className="hidden sm:inline">Laporan Shift</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelfServiceTab('shifts')
                    setSelfServiceOpen(true)
                  }}
                  className="inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/85 hover:bg-white border border-slate-200 text-slate-700 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <CalendarDays className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600 shrink-0" />
                  <span className="sm:hidden">Shift</span>
                  <span className="hidden sm:inline">Jadwal Shift</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelfServiceTab('leaves')
                    setSelfServiceOpen(true)
                  }}
                  className="inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/85 hover:bg-white border border-slate-200 text-slate-700 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <CalendarOff className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="sm:hidden">Izin</span>
                  <span className="hidden sm:inline">Izin / Koreksi</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modules Launcher — Floating Icons Tanpa Cover Kotak, Elegan dengan Ambient Shadow & Lift */}
        <div className="grid grid-cols-3 gap-3 sm:gap-12 items-start justify-center max-w-3xl mx-auto w-full mb-6 sm:mb-10">
          {modules.map((mod) => (
            <button
              key={mod.key}
              type="button"
              onClick={() => {
                if (!session) {
                  onRequireLogin?.(mod.key)
                  return
                }
                if (!mod.allowed) {
                  setLocalDeniedMod(mod.key)
                  return
                }
                if (onOpenModule) {
                  onOpenModule(mod.key)
                } else {
                  setActiveModule(mod.key)
                }
              }}
              className={`group relative flex flex-col items-center text-center bg-transparent border-0 p-1 sm:p-2 rounded-3xl transition-all duration-300 outline-none focus:outline-none focus-visible:ring-2 ${mod.ringClass} focus-visible:ring-offset-4 select-none cursor-pointer ${
                mod.allowed
                  ? 'hover:-translate-y-2 active:scale-95'
                  : 'opacity-60 grayscale-[45%] hover:opacity-80'
              }`}
              title={
                !session
                  ? `Masuk untuk membuka ${mod.title}`
                  : mod.allowed
                  ? `Buka Aplikasi ${mod.title}`
                  : `Akses dibatasi untuk role ${ROLE_LABELS[currentRole || 'kasir']}`
              }
            >
              {/* Big Floating App Icon — Fokus Utama Halaman Hub */}
              <div className="relative w-[88px] h-[88px] sm:w-36 sm:h-36 md:w-40 md:h-40 flex items-center justify-center transition-transform duration-300 group-hover:scale-105 pointer-events-none">
                {/* Soft radial ambient halo di belakang icon aktif */}
                <div
                  className={`absolute inset-2 rounded-full blur-2xl transition-all duration-300 ${
                    mod.allowed
                      ? 'bg-emerald-400/20 group-hover:bg-emerald-400/35'
                      : 'bg-transparent'
                  }`}
                />
                <img
                  src={mod.iconSrc}
                  alt={mod.title}
                  draggable={false}
                  className={`relative z-10 w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(15,23,42,0.2)] sm:drop-shadow-[0_18px_26px_rgba(15,23,42,0.22)] transition-all duration-300 pointer-events-none ${
                    mod.allowed ? mod.glowClass : ''
                  }`}
                />
                {!mod.allowed && (
                  <div className="absolute -top-1 -right-1 sm:top-1 sm:right-1 z-20">
                    <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-slate-800/90 border-2 border-white flex items-center justify-center text-white shadow-md">
                      <Lock className="w-3 h-3 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                )}
              </div>

              {/* Title & Subtitle (MDS Flobamora Typography) */}
              <h3
                className={`text-[13px] sm:text-[19px] font-extrabold text-[#0F172A] mt-2 sm:mt-4 transition-colors leading-[1.25] whitespace-nowrap drop-shadow-[0_1px_8px_rgba(255,255,255,0.65)] ${
                  mod.allowed ? mod.hoverText : ''
                }`}
              >
                <span className="sm:hidden">{mod.mobileTitle}</span>
                <span className="hidden sm:inline">{mod.title}</span>
              </h3>
              <p className="hidden sm:block text-[13px] text-[#334155] font-semibold mt-0.5 leading-[1.4]">
                {mod.allowed ? mod.subtitle : `Khusus ${mod.title}`}
              </p>
              {session && mod.key === 'pos' && mod.allowed && needsClockInForPos && (
                <span
                  className={`mt-1 sm:mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold border ${
                    myTodayAttendance?.checkOut
                      ? 'bg-slate-100 border-slate-300 text-slate-700'
                      : 'bg-amber-100 border-amber-300 text-amber-900'
                  }`}
                >
                  {myTodayAttendance?.checkOut ? (
                    <>
                      <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      <span>Terkunci</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      <span>Clock In</span>
                    </>
                  )}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Quotes Harian Minimalis Tanpa Box Cover */}
        <div className="max-w-sm sm:max-w-lg mx-auto w-full px-3 pt-1 text-center">
          <div className="w-10 h-[1.5px] bg-gradient-to-r from-transparent via-emerald-700/35 to-transparent mx-auto mb-2.5" />
          <div className="inline-flex items-center justify-center gap-1.5 mb-1">
            <Quote className="w-3 h-3 text-[#047857]/75 shrink-0" />
            <span className="text-[9.5px] sm:text-[10.5px] font-extrabold uppercase tracking-wider text-[#047857]">
              {quoteHeader}
            </span>
            {currentQuote.tag && (
              <span className="text-[9.5px] font-bold text-[#92400E]/85">
                • {currentQuote.tag}
              </span>
            )}
            <button
              type="button"
              onClick={handleNextQuote}
              className="p-0.5 rounded-full hover:bg-white/50 text-[#64748B] hover:text-[#047857] transition-all cursor-pointer shrink-0"
              title="Ganti quotes motivasi berikutnya"
            >
              <RefreshCw
                className={`w-3 h-3 ${isRotatingQuote ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
          <p className="text-[11.5px] sm:text-xs italic text-[#334155] leading-[1.55] font-medium drop-shadow-[0_1px_6px_rgba(255,255,255,0.75)]">
            &ldquo;{currentQuote.quote}&rdquo;
          </p>
        </div>
      </main>

      {/* Footer Ringkas — Liquid Glass */}
      <footer className="relative z-20 border-t liquid-glass-bar py-3 text-center text-[11px] text-[#475569] font-medium">
        <p>
          TIA BUSINESS HUB &copy; <span className="mds-numeric">{new Date().getFullYear()}</span> •
          Modul Kasir, Keuangan &amp; HRD Terpadu
        </p>
      </footer>

      {/* Modal Self-Service Karyawan (Clock In/Out, Izin/Cuti, Koreksi) + Gerbang Wajib Clock In Kasir */}
      <EmployeeSelfServiceModal
        open={(selfServiceOpen || clockInGateForPos) && !attendanceSuccess}
        initialTab={clockInGateForPos ? 'clock' : selfServiceTab}
        mandatoryGateMessage={
          clockInGateForPos
            ? myTodayAttendance?.checkOut
              ? `Shift Anda hari ini sudah selesai (Clock Out ${myTodayAttendance.checkOut}). Menu Kasir otomatis dikunci setelah Clock Out — gunakan "Mulai Shift Tambahan" jika Anda bertugas lembur di outlet.`
              : 'Silakan lakukan absensi Clock In (verifikasi radius outlet & foto selfie) untuk mulai bekerja di Aplikasi Kasir.'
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
        onOpenShiftReport={() => setShiftReportOpen(true)}
      />

      {/* Pop-up Pemberitahuan Berhasil Clock In / Clock Out (referensi Flobamora) */}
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

      {/* Pop-up Laporan Penjualan Shift + Kirim WA setiap selesai Clock Out */}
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

      {/* Pengingat Clock Out sebelum Logout */}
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

      {/* Modal Pengaturan Izin Aplikasi (Kamera, GPS, Notifikasi, Bluetooth) */}
      <DevicePermissionsModal
        open={permissionsOpen}
        onClose={() => setPermissionsOpen(false)}
      />

      {/* Pop-up Pemberitahuan Akses Role Dibatasi */}
      {activeDeniedMod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-[#DC2626] via-[#D97706] to-[#DC2626]" />
            <div className="p-6 text-center space-y-4">
              <div className="flex justify-end -mt-2 -mr-2">
                <button
                  type="button"
                  onClick={closeDeniedModal}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="w-14 h-14 mx-auto -mt-4 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center shadow-xs">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-[#0F172A]">Akses Modul Dibatasi</h3>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                  Maaf, akun Anda saat ini login sebagai{' '}
                  <span className="font-extrabold text-[#0F172A]">
                    {ROLE_LABELS[currentRole || 'kasir']}
                  </span>{' '}
                  dan tidak memiliki hak akses untuk membuka modul{' '}
                  <span className="font-extrabold text-[#DC2626]">
                    {MODULE_ACCESS_INFO[activeDeniedMod].name}
                  </span>
                  .
                </p>
                <p className="text-[11px] text-[#64748B] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 mt-2">
                  Modul ini hanya dapat diakses oleh role:{' '}
                  <strong className="text-[#0F172A]">
                    {MODULE_ACCESS_INFO[activeDeniedMod].allowedRoles}
                  </strong>
                  .
                </p>
              </div>
              <div className="pt-2 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={closeDeniedModal}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-xs cursor-pointer transition"
                >
                  Mengerti
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeDeniedModal()
                    logout()
                  }}
                  className="py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#475569] font-bold text-xs cursor-pointer transition"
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
