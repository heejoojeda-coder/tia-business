import React, { useEffect, useMemo, useState } from 'react'
import {
  Cloud,
  HardDrive,
  Lock,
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
import { UserRole } from '../types'
import { formatDateTime, formatRupiah, getTodayISO } from '../utils/format'
import { setBrowserTabBrand } from '../utils/tabBrandHelper'

const MOTIVATIONAL_QUOTES = [
  {
    quote:
      'Usaha yang tumbuh besar selalu dimulai dari catatan kecil yang rapi, pelayanan tulus, dan konsistensi setiap hari.',
    tag: 'Semangat Bisnis',
  },
  {
    quote:
      'Jika lelah, ambil jeda sejenak, tarik napas, dan lanjutkan lagi. Ingat, setiap langkah kecil hari ini sedang membangun masa depan yang indah.',
    tag: 'Filosofi Jeda',
  },
  {
    quote:
      'Laporan keuangan yang sehat itu seperti hati yang tenang: jujur, transparan, dan selalu seimbang antara pemasukan dan kebutuhan.',
    tag: 'Keuangan Bijak',
  },
  {
    quote:
      'Jangan lupa tersenyum hari ini. Senyum hangatmu adalah pelayanan terbaik yang selalu diingat pelanggan.',
    tag: 'Energi Positif',
  },
  {
    quote:
      'Tim yang hebat bukan yang tidak pernah salah, melainkan yang saling mendukung, bertumbuh bersama, dan menjaga amanah.',
    tag: 'Harmoni Kerja',
  },
  {
    quote:
      'Rezeki tidak pernah tertukar. Tugas kita adalah bekerja sebaik mungkin, menjaga kejujuran, dan tetap bersyukur.',
    tag: 'Pengingat Diri',
  },
  {
    quote:
      'Kunci ketenangan hidup: jangan bandingkan bab 1 prosesmu dengan bab 20 kesuksesan orang lain. Setiap bunga mekar pada musimnya.',
    tag: 'Kebijaksanaan',
  },
  {
    quote:
      'Berterima kasihlah pada dirimu sendiri hari ini. Kamu sudah bertahan dan melangkah sejauh ini dengan luar biasa.',
    tag: 'Peluk Diri Sendiri',
  },
]

export const PortalHub: React.FC = () => {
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
  } = useApp()

  const [liveTime, setLiveTime] = useState(new Date())
  const [quoteIndex, setQuoteIndex] = useState(() =>
    Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)
  )
  const [isRotatingQuote, setIsRotatingQuote] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setBrowserTabBrand('HEEJOO JEDA — Portal Hub Terpadu', '/icon-heejoo-jeda.jpg')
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
    setQuoteIndex((prev) => (prev + 1) % MOTIVATIONAL_QUOTES.length)
    setTimeout(() => setIsRotatingQuote(false), 300)
  }

  const currentQuote = MOTIVATIONAL_QUOTES[quoteIndex]

  // Live metrics per modul
  const today = getTodayISO()
  const todayPosTx = db.posTransactions.filter((t) => t.date.startsWith(today))
  const todaySales = todayPosTx.reduce((sum, t) => sum + t.total, 0)

  const totalBalance = db.financeAccounts.reduce((accSum, acc) => {
    const txDelta = db.financeTransactions
      .filter((t) => t.accountId === acc.id)
      .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0)
    return accSum + acc.initialBalance + txDelta
  }, 0)

  const activeEmployees = db.employees.filter((e) => e.status === 'Aktif').length
  const todayPresent = db.attendance.filter(
    (a) => a.date === today && (a.status === 'Hadir' || a.status === 'Terlambat')
  ).length

  const modules = [
    {
      key: 'pos' as const,
      title: 'Kasir Penjualan',
      subtitle: 'Point of Sale (POS) & Stok',
      iconSrc: '/icon-kasir.jpg',
      glowClass: 'group-hover:drop-shadow-[0_20px_30px_rgba(16,185,129,0.55)]',
      hoverText: 'group-hover:text-emerald-300',
      ringClass: 'focus-visible:ring-emerald-400',
      badge: `${todayPosTx.length} trx • ${formatRupiah(todaySales)}`,
      allowed: canAccess('pos'),
    },
    {
      key: 'finance' as const,
      title: 'Manajemen Keuangan',
      subtitle: 'Arus Kas & Laba Rugi',
      iconSrc: '/icon-keuangan.jpg',
      glowClass: 'group-hover:drop-shadow-[0_20px_30px_rgba(245,158,11,0.55)]',
      hoverText: 'group-hover:text-amber-300',
      ringClass: 'focus-visible:ring-amber-400',
      badge: `Saldo ${formatRupiah(totalBalance)}`,
      allowed: canAccess('finance'),
    },
    {
      key: 'hr' as const,
      title: 'Manajemen HRD',
      subtitle: 'Pegawai, Absensi & Gaji',
      iconSrc: '/icon-hrd.jpg',
      glowClass: 'group-hover:drop-shadow-[0_20px_30px_rgba(132,204,22,0.55)]',
      hoverText: 'group-hover:text-lime-300',
      ringClass: 'focus-visible:ring-lime-400',
      badge: `${todayPresent}/${activeEmployees} hadir hari ini`,
      allowed: canAccess('hr'),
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
              'linear-gradient(135deg, rgba(6, 28, 22, 0.58) 0%, rgba(10, 44, 34, 0.42) 45%, rgba(5, 22, 18, 0.68) 100%)',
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
                  HEEJOO JEDA PORTAL HUB
                </h1>
                <span className="hidden sm:inline-flex px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                  Workspace
                </span>
              </div>
              <p className="text-[11px] text-emerald-200/80 font-medium truncate">
                {db.settings.businessName} • Pusat Kendali Terpadu
              </p>
            </div>
          </div>

          {/* Right Controls: Sync, Clock, Role/Settings, Logout */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Sync / Mode Badge */}
            {session?.mode === 'google' ? (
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
                  value={session?.user.role || 'owner'}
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
            )}

            {/* Jam & Tanggal Live */}
            <div className="hidden lg:flex items-center gap-2.5 bg-[#0a2b22]/80 border border-emerald-700/40 px-3.5 py-1.5 rounded-xl text-right backdrop-blur-sm shadow-sm">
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

            {/* Settings Button */}
            {canAccess('settings') && (
              <button
                type="button"
                onClick={() => setActiveModule('settings')}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
                title="Pengaturan & Google Sheets"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            {/* Logout Button */}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-bold transition cursor-pointer"
              title="Keluar ke Halaman Login"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-center">
        {/* Banner Ucapan Selamat Datang */}
        <div className="text-center max-w-3xl mx-auto mb-6 sm:mb-9">
          {/* Greeting Pill Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#082c22]/80 border border-emerald-400/35 text-xs font-bold text-emerald-100 mb-3 backdrop-blur-md shadow-lg shadow-emerald-950/50 hover:border-emerald-300 transition-colors">
            <GreetingIcon className={`w-4 h-4 ${greetingInfo.color} shrink-0 animate-bounce`} />
            <span>{greetingInfo.text}</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          </div>

          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight drop-shadow-lg">
            HEEJOO JEDA{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-lime-300 to-amber-300 bg-clip-text text-transparent whitespace-nowrap">
              PORTAL HUB
            </span>
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-emerald-50 font-medium drop-shadow-md">
            Halo, <span className="font-bold text-lime-200">{session?.user.name || 'Pengguna'}</span>{' '}
            ({ROLE_LABELS[session?.user.role || 'owner']}) • Pilih modul aplikasi yang ingin Anda buka
          </p>
        </div>

        {/* Modules Launcher - Clean App Launcher (Tanpa Cover Square Box) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-12 items-start justify-center max-w-3xl mx-auto mb-8 sm:mb-10">
          {modules.map((mod) => (
            <button
              key={mod.key}
              type="button"
              disabled={!mod.allowed}
              onClick={() => mod.allowed && setActiveModule(mod.key)}
              className={`group flex flex-col items-center text-center transition-all duration-300 bg-transparent border-0 p-0 outline-none focus:outline-none focus-visible:ring-2 ${mod.ringClass} focus-visible:ring-offset-4 focus-visible:ring-offset-slate-900 rounded-3xl select-none ${
                mod.allowed
                  ? 'cursor-pointer active:scale-95'
                  : 'opacity-55 cursor-not-allowed grayscale-[40%]'
              }`}
              title={
                mod.allowed
                  ? `Buka ${mod.title}`
                  : `Tidak tersedia untuk role ${ROLE_LABELS[session?.user.role || 'kasir']}`
              }
            >
              {/* Big App Icon */}
              <div className="relative w-32 h-32 sm:w-36 sm:h-36 md:w-40 md:h-40 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 pointer-events-none">
                <div
                  className={`w-full h-full rounded-[28px] overflow-hidden bg-white shadow-[0_16px_26px_rgba(0,0,0,0.5)] transition-all duration-300 ${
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
                {mod.subtitle}
              </p>

              {/* Compact Live Stat Pill */}
              <span className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-950/45 border border-white/15 text-[11px] font-semibold text-emerald-100 backdrop-blur-xs">
                {mod.allowed ? mod.badge : 'Akses Terbatas'}
              </span>
            </button>
          ))}
        </div>

        {/* Kotak Pengingat Buat Dirimu - Frosted Glass Cerah & Transparan */}
        <div className="max-w-xl mx-auto w-full">
          <div className="relative bg-white/20 hover:bg-white/25 border border-white/35 rounded-2xl px-5 py-3.5 backdrop-blur-lg shadow-xl shadow-emerald-950/20 transition-all duration-200">
            <div className="flex items-start gap-3">
              <div className="p-1.5 rounded-xl bg-amber-300/25 border border-amber-300/40 text-amber-300 shrink-0 mt-0.5 shadow-xs">
                <Quote className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-200 drop-shadow-sm flex items-center gap-1.5">
                    <span>Pengingat buat dirimu</span>
                    {currentQuote.tag && (
                      <>
                        <span className="text-white/40">•</span>
                        <span className="text-white/85 font-bold normal-case text-[11px]">
                          {currentQuote.tag}
                        </span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextQuote}
                    className="p-1 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-all cursor-pointer"
                    title="Ganti kata mutiara berikutnya"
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
          HEEJOO JEDA PORTAL HUB &copy; {new Date().getFullYear()} • Modul Kasir, Keuangan &amp; HRD
          Terpadu
        </p>
      </footer>
    </div>
  )
}
