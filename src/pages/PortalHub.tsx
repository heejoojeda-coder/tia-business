import React, { useEffect, useMemo, useState } from 'react'
import {
  Cloud,
  HardDrive,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Quote,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ROLE_LABELS } from '../data/seedData'
import { ModuleKey, UserRole } from '../types'
import { formatDateTime } from '../utils/format'
import { setBrowserTabBrand } from '../utils/tabBrandHelper'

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
}

export const PortalHub: React.FC<PortalHubProps> = ({ onRequireLogin }) => {
  const {
    session,
    canAccess,
    setActiveModule,
    logout,
    switchDemoRole,
    syncStatus,
    lastSyncedAt,
    syncNow,
  } = useApp()

  const currentRole: UserRole | null = session?.user.role || null
  const roleQuotes = currentRole ? ROLE_QUOTES[currentRole] : GUEST_QUOTES
  const quoteHeader = currentRole ? ROLE_QUOTE_HEADERS[currentRole] : 'Pengingat buat dirimu'

  const [liveTime, setLiveTime] = useState(new Date())
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [isRotatingQuote, setIsRotatingQuote] = useState(false)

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
    setBrowserTabBrand('TIA BUSINESS HUB', '/icon-heejoo-jeda.jpg')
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
        icon: Sunrise,
        color: 'text-amber-300',
      }
    }
    if (hour >= 11 && hour < 15) {
      return {
        text: 'Selamat Siang, Semangat Berkarya!',
        icon: Sun,
        color: 'text-amber-400',
      }
    }
    if (hour >= 15 && hour < 18) {
      return {
        text: 'Selamat Sore, Kerja Kerasmu Sangat Berarti!',
        icon: Sunset,
        color: 'text-orange-300',
      }
    }
    return {
      text: 'Selamat Malam, Waktunya Tenang & Syukuri Hari Ini!',
      icon: Moon,
      color: 'text-emerald-300',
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
      subtitle: 'Penjualan (POS) & Stok',
      iconSrc: '/icon-kasir.jpg',
      glowClass: 'group-hover:drop-shadow-[0_20px_30px_rgba(16,185,129,0.55)]',
      hoverText: 'group-hover:text-emerald-300',
      ringClass: 'focus-visible:ring-emerald-400',
      allowed: !session || canAccess('pos'),
    },
    {
      key: 'finance' as const,
      title: 'Manajemen Keuangan',
      subtitle: 'Arus Kas & Laba Rugi',
      iconSrc: '/icon-keuangan.jpg',
      glowClass: 'group-hover:drop-shadow-[0_20px_30px_rgba(245,158,11,0.55)]',
      hoverText: 'group-hover:text-amber-300',
      ringClass: 'focus-visible:ring-amber-400',
      allowed: !session || canAccess('finance'),
    },
    {
      key: 'hr' as const,
      title: 'Manajemen HRD',
      subtitle: 'Pegawai, Absensi & Gaji',
      iconSrc: '/icon-hrd.jpg',
      glowClass: 'group-hover:drop-shadow-[0_20px_30px_rgba(132,204,22,0.55)]',
      hoverText: 'group-hover:text-lime-300',
      ringClass: 'focus-visible:ring-lime-400',
      allowed: !session || canAccess('hr'),
    },
  ]

  return (
    <div className="min-h-screen relative text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-white overflow-x-hidden">
      {/* Background Gambar Full Screen */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat pointer-events-none"
        style={{
          backgroundImage: "url('/bg-portal-login.jpg')",
          backgroundPosition: 'center center',
          backgroundSize: 'cover',
        }}
      >
        {/* Soft Glass Tint Overlay */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(8, 34, 24, 0.50) 0%, rgba(16, 48, 34, 0.36) 45%, rgba(8, 28, 20, 0.58) 100%)',
          }}
        />
      </div>

      {/* Top Header Navbar */}
      <header className="relative z-20 border-b border-emerald-800/40 bg-[#061e18]/80 backdrop-blur-md sticky top-0 shadow-md">
        <div className="w-full px-4 sm:px-8 lg:px-12 h-16 sm:h-20 flex items-center justify-between gap-3">
          {/* Logo & Hub Branding */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 via-lime-400 to-amber-300 p-0.5 shadow-md shadow-emerald-950/60 flex items-center justify-center shrink-0">
              <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center overflow-hidden">
                <img
                  src="/icon-heejoo-jeda.jpg"
                  alt="Logo Heejoo Jeda"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-lg font-black tracking-tight text-white drop-shadow-sm truncate">
                  TIA BUSINESS HUB
                </h1>
                <span className="hidden sm:inline-flex px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                  Workspace
                </span>
              </div>
              <p className="text-[11px] text-emerald-200/80 font-medium truncate">
                Pusat Kendali Terpadu
              </p>
            </div>
          </div>

          {/* Right Controls: Role/Sync, Clock, Settings, Login/Logout */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {session &&
              (session.mode === 'google' ? (
                <button
                  type="button"
                  onClick={syncNow}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/30 text-emerald-200 text-[11px] font-semibold backdrop-blur-sm transition cursor-pointer"
                  title="Klik untuk sinkronisasi ulang Google Sheets"
                >
                  <Cloud className="w-3.5 h-3.5 text-emerald-300" />
                  <span>
                    {syncStatus === 'syncing'
                      ? 'Menyinkronkan...'
                      : lastSyncedAt
                      ? `Sheets ${formatDateTime(lastSyncedAt)}`
                      : 'Sheets Tersinkron'}
                  </span>
                </button>
              ) : (
                <div className="hidden md:flex items-center gap-1.5 bg-emerald-950/70 border border-emerald-500/30 px-2.5 py-1.5 rounded-xl text-[11px] text-emerald-200">
                  <HardDrive className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <select
                    value={currentRole || 'owner'}
                    onChange={(e) => switchDemoRole(e.target.value as UserRole)}
                    className="bg-transparent text-emerald-100 font-semibold focus:outline-none cursor-pointer"
                    title="Simulasi Role (Mode Demo)"
                  >
                    <option value="owner" className="bg-slate-900 text-white">
                      Owner / Admin
                    </option>
                    <option value="kasir" className="bg-slate-900 text-white">
                      Kasir
                    </option>
                    <option value="keuangan" className="bg-slate-900 text-white">
                      Staf Keuangan
                    </option>
                    <option value="hrd" className="bg-slate-900 text-white">
                      HRD / Kepegawaian
                    </option>
                  </select>
                </div>
              ))}

            {/* Jam & Tanggal Live */}
            <div className="hidden sm:flex items-center gap-2.5 bg-[#0a2b22]/80 border border-emerald-700/40 px-3.5 py-1.5 rounded-xl text-right backdrop-blur-sm shadow-sm">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-emerald-200">
                  {formatTanggal(liveTime)}
                </span>
                <span className="text-xs font-black font-mono tracking-wider text-lime-300">
                  {formatJam(liveTime)}
                </span>
              </div>
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>

            {/* Settings Button (jika sudah login & punya akses) */}
            {session && canAccess('settings') && (
              <button
                type="button"
                onClick={() => setActiveModule('settings')}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
                title="Pengaturan & Google Sheets"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            {/* Login / Logout Button */}
            {session ? (
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-bold transition cursor-pointer"
                title="Keluar dari Sesi Login"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRequireLogin?.()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-100 text-xs font-bold transition cursor-pointer"
                title="Masuk ke Akun Anda"
              >
                <LogIn className="w-3.5 h-3.5 text-emerald-300" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-center">
        {/* Banner Ucapan Selamat Datang */}
        <div className="text-center max-w-3xl mx-auto mb-7 sm:mb-10">
          {/* Greeting Pill Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#082c22]/85 border border-emerald-400/35 text-xs font-bold text-emerald-100 mb-3 backdrop-blur-md shadow-lg shadow-emerald-950/40 hover:border-emerald-300 transition-colors">
            <GreetingIcon className={`w-4 h-4 ${greetingInfo.color} shrink-0 animate-bounce`} />
            <span>{greetingInfo.text}</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          </div>

          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-tight drop-shadow-lg">
            TIA{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-lime-300 to-amber-300 bg-clip-text text-transparent">
              BUSINESS HUB
            </span>
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-emerald-50 font-medium drop-shadow-md">
            Pilih aplikasi yang ingin Anda buka
          </p>
        </div>

        {/* Modules Launcher - Clean App Launcher (Tanpa Cover Square Box) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-12 items-start justify-center max-w-3xl mx-auto mb-8 sm:mb-11">
          {modules.map((mod) => (
            <button
              key={mod.key}
              type="button"
              disabled={!mod.allowed}
              onClick={() => {
                if (!session) {
                  onRequireLogin?.(mod.key)
                  return
                }
                if (mod.allowed) setActiveModule(mod.key)
              }}
              className={`group flex flex-col items-center text-center transition-all duration-300 bg-transparent border-0 p-0 outline-none focus:outline-none focus-visible:ring-2 ${mod.ringClass} focus-visible:ring-offset-4 focus-visible:ring-offset-slate-900 rounded-3xl select-none ${
                mod.allowed
                  ? 'cursor-pointer active:scale-95'
                  : 'opacity-55 cursor-not-allowed grayscale-[40%]'
              }`}
              title={
                !session
                  ? `Masuk untuk membuka ${mod.title}`
                  : mod.allowed
                  ? `Buka Aplikasi ${mod.title}`
                  : `Tidak tersedia untuk role ${ROLE_LABELS[currentRole || 'kasir']}`
              }
            >
              {/* Big App Icon */}
              <div className="relative w-32 h-32 sm:w-36 sm:h-36 md:w-40 md:h-40 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 pointer-events-none">
                <div
                  className={`w-full h-full rounded-[28px] overflow-hidden bg-white shadow-[0_16px_26px_rgba(0,0,0,0.48)] transition-all duration-300 ${
                    mod.allowed ? mod.glowClass : ''
                  }`}
                >
                  <img
                    src={mod.iconSrc}
                    alt={mod.title}
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </div>
                {!mod.allowed && (
                  <div className="absolute inset-0 rounded-[28px] bg-slate-950/45 flex items-center justify-center backdrop-blur-[1px]">
                    <div className="w-10 h-10 rounded-full bg-slate-900/90 border border-white/20 flex items-center justify-center text-slate-200 shadow-lg">
                      <Lock className="w-5 h-5" />
                    </div>
                  </div>
                )}
              </div>

              {/* Title & Subtitle */}
              <h3
                className={`text-lg sm:text-xl font-black text-white mt-4 transition-colors drop-shadow-md ${
                  mod.allowed ? mod.hoverText : ''
                }`}
              >
                {mod.title}
              </h3>
              <p className="text-xs sm:text-sm text-emerald-100/85 font-semibold mt-0.5 drop-shadow-sm">
                {mod.allowed ? mod.subtitle : `Khusus ${mod.title}`}
              </p>
            </button>
          ))}
        </div>

        {/* Kotak Quotes Harian Relevan dengan Role Login */}
        <div className="max-w-xl mx-auto w-full">
          <div className="relative bg-white/20 hover:bg-white/25 border border-white/35 rounded-2xl px-5 py-3.5 backdrop-blur-lg shadow-xl shadow-emerald-950/20 transition-all duration-200">
            <div className="flex items-start gap-3">
              <div className="p-1.5 rounded-xl bg-amber-300/25 border border-amber-300/40 text-amber-300 shrink-0 mt-0.5 shadow-xs">
                <Quote className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-200 drop-shadow-sm flex items-center gap-1.5 flex-wrap">
                    <span>{quoteHeader}</span>
                    {currentQuote.tag && (
                      <>
                        <span className="text-white/40">•</span>
                        <span className="text-white/90 font-bold normal-case text-[11px]">
                          {currentQuote.tag}
                        </span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextQuote}
                    className="p-1 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-all cursor-pointer shrink-0"
                    title="Ganti quotes motivasi berikutnya"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isRotatingQuote ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>

                <p className="text-xs sm:text-sm italic text-white leading-relaxed font-medium drop-shadow-sm">
                  &ldquo;{currentQuote.quote}&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Ringkas */}
      <footer className="relative z-20 border-t border-emerald-950/80 bg-[#041410]/85 py-3 text-center text-[11px] text-emerald-300/70 backdrop-blur-md">
        <p>
          TIA BUSINESS HUB &copy; {new Date().getFullYear()} • Modul Kasir, Keuangan &amp; HRD
          Terpadu
        </p>
      </footer>
    </div>
  )
}
