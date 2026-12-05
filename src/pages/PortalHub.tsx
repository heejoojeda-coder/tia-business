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
        icon: Sunrise,
        color: 'text-[#D97706]',
      }
    }
    if (hour >= 11 && hour < 15) {
      return {
        text: 'Selamat Siang, Semangat Berkarya!',
        icon: Sun,
        color: 'text-[#D97706]',
      }
    }
    if (hour >= 15 && hour < 18) {
      return {
        text: 'Selamat Sore, Kerja Kerasmu Sangat Berarti!',
        icon: Sunset,
        color: 'text-orange-600',
      }
    }
    return {
      text: 'Selamat Malam, Waktunya Tenang & Syukuri Hari Ini!',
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
      {/* Background Gambar Full Screen — Cerah & Alami tanpa overlay gelap */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat pointer-events-none"
        style={{
          backgroundImage: "url('/bg-portal-login.jpg')",
          backgroundPosition: 'center center',
          backgroundSize: 'cover',
        }}
      />

      {/* Top Header Navbar — Frosted Light Glass (MDS Flobamora Tokens) */}
      <header className="relative z-20 border-b border-emerald-900/10 bg-white/75 backdrop-blur-md sticky top-0 shadow-xs">
        <div className="w-full px-4 sm:px-8 lg:px-12 h-16 sm:h-20 flex items-center justify-between gap-3">
          {/* Logo & Hub Branding */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center shrink-0">
              <img
                src="/icon-heejoo-jeda.png"
                alt="Logo Heejoo Jeda"
                className="w-full h-full object-contain drop-shadow-xs"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-lg font-extrabold tracking-tight text-[#0F172A] truncate">
                  TIA BUSINESS HUB
                </h1>
                <span className="hidden sm:inline-flex px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0] shrink-0">
                  Workspace
                </span>
              </div>
              <p className="text-[11px] text-[#475569] font-medium truncate">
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
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#D1FAE5]/80 hover:bg-[#D1FAE5] border border-[#A7F3D0] text-[#047857] text-[11px] font-semibold backdrop-blur-sm transition cursor-pointer"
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
                <div className="hidden md:flex items-center gap-1.5 bg-white/85 border border-slate-200 px-2.5 py-1.5 rounded-[10px] text-[11px] text-[#0F172A] shadow-2xs">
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

            {/* Jam & Tanggal Live (MDS Flobamora Numeric Token) */}
            <div className="hidden sm:flex items-center gap-2.5 bg-white/85 border border-slate-200 px-3.5 py-1.5 rounded-[12px] text-right backdrop-blur-sm shadow-2xs">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-[#475569]">
                  {formatTanggal(liveTime)}
                </span>
                <span className="mds-numeric text-xs font-bold tracking-tight text-[#007D85]">
                  {formatJam(liveTime)}
                </span>
              </div>
              <div className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
            </div>

            {/* Settings Button (jika sudah login & punya akses) */}
            {session && canAccess('settings') && (
              <button
                type="button"
                onClick={() => setActiveModule('settings')}
                className="p-2 rounded-[10px] bg-white/85 hover:bg-slate-100 border border-slate-200 text-[#475569] hover:text-[#0F172A] transition cursor-pointer shadow-2xs"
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#FEE2E2] hover:bg-rose-200 border border-[#FECACA] text-[#B91C1C] text-xs font-bold transition cursor-pointer shadow-2xs"
                title="Keluar dari Sesi Login"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRequireLogin?.()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#007D85] hover:bg-[#006B72] text-white text-xs font-bold transition cursor-pointer shadow-xs"
                title="Masuk ke Akun Anda"
              >
                <LogIn className="w-3.5 h-3.5" />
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
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/85 border border-emerald-700/20 text-xs font-bold text-[#14532D] mb-3 backdrop-blur-md shadow-xs hover:border-emerald-600/40 transition-colors">
            <GreetingIcon className={`w-4 h-4 ${greetingInfo.color} shrink-0 animate-bounce`} />
            <span>{greetingInfo.text}</span>
            <Sparkles className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
          </div>

          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-[#0F172A] tracking-tight leading-[1.15]">
            TIA{' '}
            <span className="bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] bg-clip-text text-transparent">
              BUSINESS HUB
            </span>
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#475569] font-semibold">
            Pilih aplikasi yang ingin Anda buka
          </p>
        </div>

        {/* Modules Launcher — Transparent PNG Icons (Tanpa Cover Putih di Luar Garis Hijau) */}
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
              className={`group flex flex-col items-center text-center transition-all duration-300 bg-transparent border-0 p-0 outline-none focus:outline-none focus-visible:ring-2 ${mod.ringClass} focus-visible:ring-offset-4 rounded-3xl select-none ${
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
              {/* Big App Icon — Transparan penuh di luar garis hijau */}
              <div className="relative w-32 h-32 sm:w-36 sm:h-36 md:w-40 md:h-40 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 pointer-events-none">
                <img
                  src={mod.iconSrc}
                  alt={mod.title}
                  draggable={false}
                  className={`w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(15,23,42,0.18)] transition-all duration-300 pointer-events-none ${
                    mod.allowed ? mod.glowClass : ''
                  }`}
                />
                {!mod.allowed && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-slate-900/85 border border-white/30 flex items-center justify-center text-white shadow-lg">
                      <Lock className="w-5 h-5" />
                    </div>
                  </div>
                )}
              </div>

              {/* Title & Subtitle (MDS Flobamora Typography) */}
              <h3
                className={`text-lg sm:text-xl font-extrabold text-[#0F172A] mt-3.5 transition-colors leading-[1.25] ${
                  mod.allowed ? mod.hoverText : ''
                }`}
              >
                {mod.title}
              </h3>
              <p className="text-xs sm:text-[13px] text-[#475569] font-semibold mt-0.5 leading-[1.4]">
                {mod.allowed ? mod.subtitle : `Khusus ${mod.title}`}
              </p>
            </button>
          ))}
        </div>

        {/* Kotak Quotes Harian Relevan dengan Role Login — Frosted Light Glass (MDS Flobamora) */}
        <div className="max-w-xl mx-auto w-full">
          <div className="relative bg-white/80 hover:bg-white/90 border border-emerald-900/12 rounded-[16px] px-5 py-3.5 backdrop-blur-md shadow-[0_8px_24px_rgba(15,23,42,0.08)] transition-all duration-200">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-[10px] bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] shrink-0 mt-0.5">
                <Quote className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#047857] flex items-center gap-1.5 flex-wrap">
                    <span>{quoteHeader}</span>
                    {currentQuote.tag && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="text-[#92400E] font-bold normal-case text-[11px]">
                          {currentQuote.tag}
                        </span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextQuote}
                    className="p-1 rounded-lg hover:bg-emerald-50 text-[#64748B] hover:text-[#047857] transition-all cursor-pointer shrink-0"
                    title="Ganti quotes motivasi berikutnya"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isRotatingQuote ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>

                <p className="text-xs sm:text-[13.5px] italic text-[#0F172A] leading-[1.5] font-medium">
                  &ldquo;{currentQuote.quote}&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Ringkas */}
      <footer className="relative z-20 border-t border-emerald-900/10 bg-white/70 py-3 text-center text-[11px] text-[#475569] font-medium backdrop-blur-md">
        <p>
          TIA BUSINESS HUB &copy; <span className="mds-numeric">{new Date().getFullYear()}</span> •
          Modul Kasir, Keuangan &amp; HRD Terpadu
        </p>
      </footer>
    </div>
  )
}
