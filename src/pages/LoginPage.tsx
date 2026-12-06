import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  HeartHandshake,
  Loader2,
  Lock,
  LogIn,
  Receipt,
  Sparkles,
  Sun,
  User,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ModuleKey } from '../types'
import { setBrowserTabBrand } from '../utils/tabBrandHelper'

interface ModuleLoginTheme {
  tabTitle: string
  headerTitle: string
  headerBadge: string
  headerSubtitle: string
  iconSrc: string
  pillLabel: string
  heroPrefix: string
  heroHighlight: string
  heroDesc: string
  cardTitle: string
  cardDesc: string
  statusText: string
  features: { title: string; subtitle: string; accentColor: string }[]
}

const MODULE_LOGIN_THEMES: Record<ModuleKey, ModuleLoginTheme> = {
  pos: {
    tabTitle: 'Masuk Kasir (POS) | TIA BUSINESS HUB',
    headerTitle: 'HEEJOO JEDA KASIR',
    headerBadge: 'POS & PENJUALAN',
    headerSubtitle: 'Point of Sale, Cetak Struk & Sinkronisasi Stok Otomatis',
    iconSrc: '/icon-kasir.png',
    pillLabel: 'Modul Kasir Penjualan (POS)',
    heroPrefix: 'Selamat Datang di',
    heroHighlight: 'HEEJOO JEDA KASIR',
    heroDesc:
      'Catat transaksi penjualan harian lebih cepat dengan dukungan Tunai, QRIS & Transfer, cetak struk instan, serta pemotongan stok dan pencatatan kas keuangan otomatis.',
    cardTitle: 'Masuk ke Kasir',
    cardDesc: 'Masuk dengan akun Google Anda atau akun terdaftar.',
    statusText: 'Sistem Kasir Aktif • Stok & Kas Terintegrasi Real-Time',
    features: [
      { title: 'Transaksi Cepat', subtitle: 'Tunai, QRIS & Transfer', accentColor: 'text-[#047857]' },
      { title: 'Cetak Struk', subtitle: 'Nota Instan & Riwayat', accentColor: 'text-[#007D85]' },
      { title: 'Stok & Kas Auto', subtitle: 'Tersinkron Keuangan', accentColor: 'text-[#15803D]' },
    ],
  },
  finance: {
    tabTitle: 'Masuk Manajemen Keuangan | TIA BUSINESS HUB',
    headerTitle: 'MANAJEMEN KEUANGAN',
    headerBadge: 'FINANCE & KAS',
    headerSubtitle: 'Arus Kas, Multi Rekening, Anggaran & Laporan Laba Rugi',
    iconSrc: '/icon-keuangan.png',
    pillLabel: 'Modul Manajemen Keuangan',
    heroPrefix: 'Selamat Datang di',
    heroHighlight: 'MANAJEMEN KEUANGAN',
    heroDesc:
      'Pantau arus kas masuk dan keluar, kelola multi rekening bank/kas, susun anggaran bulanan, serta lihat laporan laba rugi yang tersinkronisasi otomatis dari Kasir dan HRD.',
    cardTitle: 'Masuk ke Keuangan',
    cardDesc: 'Masuk dengan akun Google Anda atau akun terdaftar.',
    statusText: 'Sistem Keuangan Aktif • Terenkripsi Multi-Role RBAC',
    features: [
      { title: 'Multi Rekening', subtitle: 'Kas Tunai & Bank', accentColor: 'text-[#047857]' },
      { title: 'Laba Rugi', subtitle: 'Laporan Real-Time', accentColor: 'text-[#007D85]' },
      { title: 'Anggaran', subtitle: 'Kontrol Pengeluaran', accentColor: 'text-[#D97706]' },
    ],
  },
  hr: {
    tabTitle: 'Masuk Manajemen HRD | TIA BUSINESS HUB',
    headerTitle: 'MANAJEMEN HRD',
    headerBadge: 'KEPEGAWAIAN',
    headerSubtitle: 'Database Pegawai, Absensi Harian & Penggajian Terintegrasi',
    iconSrc: '/icon-hrd.png',
    pillLabel: 'Modul Manajemen HRD',
    heroPrefix: 'Selamat Datang di',
    heroHighlight: 'MANAJEMEN HRD',
    heroDesc:
      'Kelola data pegawai, rekap kehadiran harian, perhitungan gaji & tunjangan, hingga cetak slip gaji yang terhubung langsung ke pencatatan pengeluaran keuangan.',
    cardTitle: 'Masuk ke HRD',
    cardDesc: 'Masuk dengan akun Google Anda atau akun terdaftar.',
    statusText: 'Sistem HRD Aktif • Absensi & Penggajian Terintegrasi',
    features: [
      { title: 'Data Pegawai', subtitle: 'Profil & Jabatan', accentColor: 'text-[#047857]' },
      { title: 'Absensi Harian', subtitle: 'Hadir, Izin & Cuti', accentColor: 'text-[#007D85]' },
      { title: 'Penggajian', subtitle: 'Slip Gaji Otomatis', accentColor: 'text-[#15803D]' },
    ],
  },
  hub: {
    tabTitle: 'TIA BUSINESS HUB | Masuk ke Portal',
    headerTitle: 'TIA BUSINESS HUB',
    headerBadge: 'HEEJOO JEDA',
    headerSubtitle: 'Portal Bisnis Terpadu • Kasir, Manajemen Keuangan & HRD',
    iconSrc: '/icon-heejoo-jeda.png',
    pillLabel: 'Portal Operasional & Bisnis Terpadu',
    heroPrefix: 'Selamat Datang di',
    heroHighlight: 'TIA BUSINESS HUB',
    heroDesc:
      'Kelola operasional bisnis dalam satu portal terpadu — Aplikasi Kasir (POS), Manajemen Keuangan, serta Manajemen HRD yang saling terintegrasi otomatis.',
    cardTitle: 'Masuk ke Sistem',
    cardDesc: 'Masuk dengan akun Google Anda atau akun terdaftar.',
    statusText: 'Sistem Aktif & Terenkripsi Keamanan Multi-Role RBAC',
    features: [
      { title: 'Kasir (POS)', subtitle: 'Transaksi & Stok', accentColor: 'text-[#047857]' },
      { title: 'Keuangan', subtitle: 'Arus Kas & Laba Rugi', accentColor: 'text-[#007D85]' },
      { title: 'Manajemen HRD', subtitle: 'Absensi & Penggajian', accentColor: 'text-[#15803D]' },
    ],
  },
  settings: {
    tabTitle: 'Pengaturan | TIA BUSINESS HUB',
    headerTitle: 'TIA BUSINESS HUB',
    headerBadge: 'PENGATURAN',
    headerSubtitle: 'Pengaturan Bisnis, Hak Akses & Sinkronisasi Google Sheets',
    iconSrc: '/icon-heejoo-jeda.png',
    pillLabel: 'Pengaturan Portal & Database',
    heroPrefix: 'Selamat Datang di',
    heroHighlight: 'TIA BUSINESS HUB',
    heroDesc: 'Masuk sebagai Owner / Admin untuk mengelola konfigurasi bisnis dan hak akses pengguna.',
    cardTitle: 'Masuk ke Pengaturan',
    cardDesc: 'Masuk dengan akun Google Anda atau akun terdaftar.',
    statusText: 'Akses Terlindungi Role Owner / Admin',
    features: [
      { title: 'Profil Bisnis', subtitle: 'Identitas & Struk', accentColor: 'text-[#047857]' },
      { title: 'Multi-Role', subtitle: 'Kontrol Hak Akses', accentColor: 'text-[#007D85]' },
      { title: 'Google Sheets', subtitle: 'Sinkronisasi Cloud', accentColor: 'text-[#15803D]' },
    ],
  },
}

interface LoginPageProps {
  onBackToHub?: () => void
  targetModule?: ModuleKey | null
}

export const LoginPage: React.FC<LoginPageProps> = ({ onBackToHub, targetModule }) => {
  const { db, loginGoogle, loginPassword } = useApp()
  const activeKey: ModuleKey = targetModule || 'hub'
  const theme = MODULE_LOGIN_THEMES[activeKey]

  const clientId = db.settings.googleClientId || ''
  const scriptUrl = db.settings.appsScriptUrl || ''
  const [overlayLevel, setOverlayLevel] = useState(14)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loadingPassword, setLoadingPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setBrowserTabBrand(theme.tabTitle, '/icon-heejoo-jeda.png')
  }, [theme.tabTitle])

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!identifier.trim() || !password) {
      setError('Masukkan Username / Email dan Password terlebih dahulu.')
      return
    }
    if (!scriptUrl.trim()) {
      setError('Server Google Sheets belum dikonfigurasi pada sistem ini.')
      return
    }
    setLoadingPassword(true)
    try {
      await loginPassword(identifier.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal login. Periksa kembali user & password.')
    } finally {
      setLoadingPassword(false)
    }
  }

  const handleGoogleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setError(null)
    if (!scriptUrl.trim() || !clientId.trim()) {
      setError(
        'Login Google belum dikonfigurasi pada sistem ini. Hubungi Owner / Administrator.'
      )
      return
    }
    setLoading(true)
    try {
      await loginGoogle(clientId.trim(), scriptUrl.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal login dengan Google.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-dvh w-full flex flex-col justify-between overflow-x-hidden selection:bg-[#059669] selection:text-white font-sans text-[#0F172A]">
      {/* 1. BACKGROUND GAMBAR FULL SCREEN DENGAN PENGATUR KEJERNIHAN */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat transition-all duration-500 scale-100"
        style={{
          backgroundImage: "url('/bg-portal-login.jpg')",
        }}
      >
        <div
          className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
          style={{
            background: `linear-gradient(135deg, rgba(18, 42, 32, ${overlayLevel / 100}) 0%, rgba(28, 48, 36, ${(overlayLevel * 0.72) / 100}) 48%, rgba(15, 36, 28, ${(overlayLevel * 1.25) / 100}) 100%)`,
          }}
        />
        <div className="absolute -top-24 left-1/4 w-96 h-96 bg-emerald-400/12 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-1/4 w-80 h-80 bg-amber-300/15 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* 2. TOP NAV / HEADER BRANDING — LIQUID GLASS */}
      <header className="relative z-10 w-full px-4 sm:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 sm:py-4 flex items-center justify-between border-b liquid-glass-bar">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 flex items-center justify-center shrink-0">
            <img
              src={theme.iconSrc}
              alt={theme.headerTitle}
              className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(15,23,42,0.14)]"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-extrabold tracking-tight text-[#0F172A] uppercase truncate">
                {theme.headerTitle}
              </span>
              <span className="hidden md:inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/12 text-[#047857] border border-emerald-500/25 shrink-0">
                {theme.headerBadge}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[#475569] font-medium truncate">
              {theme.headerSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full liquid-glass-pill text-[#047857] hover:text-[#065F46] text-xs font-bold transition cursor-pointer hover:scale-[1.02] active:scale-95"
              title="Kembali ke halaman sebelumnya"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
          )}

          {/* Slider Pengatur Kejernihan Latar Belakang */}
          <div className="hidden sm:flex items-center gap-2 liquid-glass-pill px-3.5 py-1.5 rounded-full text-xs text-[#0F172A]">
            <Sun className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
            <span className="text-[11px] font-semibold hidden md:inline text-[#475569]">
              Kejernihan:
            </span>
            <input
              type="range"
              min="0"
              max="55"
              step="5"
              value={overlayLevel}
              onChange={(e) => setOverlayLevel(Number(e.target.value))}
              className="w-16 sm:w-20 accent-[#059669] cursor-pointer h-1.5 bg-slate-200/80 rounded-lg"
              title={`Kepekatan Latar: ${overlayLevel}%`}
            />
            <span className="mds-numeric text-[11px] text-[#007D85] font-bold">
              {100 - overlayLevel}%
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-[#047857] font-semibold liquid-glass-pill px-3.5 py-1.5 rounded-full">
            <HeartHandshake className="w-4 h-4 text-[#059669] shrink-0" />
            <span>Melayani dengan Hati</span>
          </div>
        </div>
      </header>

      {/* 3. MAIN LOGIN CONTAINER */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Sisi Kiri: Branding & Highlight Khusus Modul (di bawah form pada mobile) */}
          <div className="lg:col-span-6 order-last lg:order-first space-y-5 p-1 sm:p-2 bg-transparent">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full liquid-glass-pill text-[#14532D] text-xs font-bold">
              {activeKey === 'pos' ? (
                <Receipt className="w-3.5 h-3.5 text-[#059669] shrink-0" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#059669] animate-pulse shrink-0" />
              )}
              <span>{theme.pillLabel}</span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.15] text-[#0F172A] drop-shadow-[0_2px_12px_rgba(255,255,255,0.75)]">
                {theme.heroPrefix} <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85]">
                  {theme.heroHighlight}
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-[#334155] font-medium leading-[1.6] max-w-xl">
                {theme.heroDesc}
              </p>
            </div>

            {/* 3 Feature Pills Liquid Glass Khusus Modul */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              {theme.features.map((feat, idx) => (
                <div
                  key={feat.title}
                  className={`p-3 rounded-[16px] liquid-glass-pill ${
                    idx === 2 ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <div className={`${feat.accentColor} font-extrabold text-xs tracking-tight`}>
                    {feat.title}
                  </div>
                  <div className="text-[#475569] text-[11px] mt-0.5 font-medium">
                    {feat.subtitle}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-1 flex items-center gap-2.5 text-xs text-[#0F172A] font-semibold">
              <div className="w-2.5 h-2.5 rounded-full bg-[#059669] shadow-[0_0_8px_rgba(5,150,105,0.6)] animate-ping shrink-0" />
              <span>{theme.statusText}</span>
            </div>
          </div>

          {/* Sisi Kanan: Kartu Login Liquid Glass Premium (tampil pertama di mobile) */}
          <div className="lg:col-span-6 order-first lg:order-last w-full max-w-md mx-auto">
            <div className="liquid-glass-card rounded-[28px] p-5 sm:p-8 relative overflow-hidden">
              {/* Top Accent Line + Specular Sheen */}
              <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85]" />

              <div className="mb-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={theme.iconSrc}
                      alt={theme.cardTitle}
                      className="w-8 h-8 object-contain shrink-0"
                    />
                    <h2 className="text-lg sm:text-2xl font-extrabold text-[#0F172A] tracking-tight truncate">
                      {theme.cardTitle}
                    </h2>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0] shrink-0">
                    Otentikasi Aman
                  </span>
                </div>
                <p className="text-xs text-[#475569] font-medium leading-relaxed mt-1">
                  {theme.cardDesc}
                </p>
              </div>

              {/* Error Message Alert */}
              {error && (
                <div className="mb-4 p-3.5 rounded-[14px] bg-[#FEE2E2]/90 border border-[#FECACA] text-[#B91C1C] text-xs flex items-start gap-2.5 shadow-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="leading-snug font-medium">{error}</div>
                </div>
              )}

              <form onSubmit={handlePasswordLogin} className="space-y-3.5">
                {/* Input Username / Email */}
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1.5">
                    Username atau Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="username atau email@gmail.com"
                      disabled={loadingPassword || loading}
                      className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-white/85 border border-slate-200/90 rounded-[12px] text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669]/40 focus:border-[#059669] transition"
                    />
                  </div>
                </div>

                {/* Input Password */}
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      disabled={loadingPassword || loading}
                      className="w-full pl-10 pr-11 py-2.5 text-base sm:text-sm bg-white/85 border border-slate-200/90 rounded-[12px] text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669]/40 focus:border-[#059669] transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer p-2 rounded-lg"
                      tabIndex={-1}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Tombol Login User & Password */}
                <button
                  type="submit"
                  disabled={loadingPassword || loading}
                  className="w-full py-3 px-4 rounded-[14px] bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] hover:from-[#166534] hover:via-[#047857] hover:to-[#006B72] text-white font-bold text-sm shadow-[0_10px_24px_-8px_rgba(5,150,105,0.6)] flex items-center justify-center gap-2.5 transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group active:scale-[0.99]"
                >
                  {loadingPassword ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memeriksa Akun...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4 text-emerald-100 group-hover:translate-x-0.5 transition-transform" />
                      <span>Masuk</span>
                    </>
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-900/10" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="px-2.5 rounded-full bg-white/75 text-[#64748B] font-semibold">
                    atau
                  </span>
                </div>
              </div>

              {/* Tombol Login Google */}
              <button
                type="button"
                onClick={() => handleGoogleLogin()}
                disabled={loading || loadingPassword}
                className="w-full py-3 px-4 rounded-[14px] bg-white/85 hover:bg-white border border-slate-200 text-[#0F172A] font-bold text-xs shadow-2xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 active:scale-[0.99]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#059669]" />
                    <span>Memverifikasi Akun Google...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                      />
                    </svg>
                    <span>Masuk dengan Google</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* 4. FOOTER — LIQUID GLASS */}
      <footer className="relative z-10 w-full px-4 sm:px-8 py-3.5 border-t liquid-glass-bar flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-[#475569]">
        <div className="flex items-center gap-2 font-medium">
          <span>
            &copy; <span className="mds-numeric">{new Date().getFullYear()}</span> TIA BUSINESS HUB
            • Portal Bisnis Terpadu.
          </span>
          <span className="hidden sm:inline">•</span>
          <span className="hidden sm:inline">Hak Cipta Dilindungi.</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1 text-[#047857] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
            Server Online (WITA)
          </span>
          <span className="mds-numeric font-semibold">v1.0.0</span>
        </div>
      </footer>
    </div>
  )
}
