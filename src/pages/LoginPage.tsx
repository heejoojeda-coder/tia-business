import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  HeartHandshake,
  KeyRound,
  LayoutGrid,
  Loader2,
  LogIn,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Sun,
  Users,
  Wallet,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ROLE_LABELS } from '../data/seedData'
import { ModuleKey, UserRole } from '../types'
import { setBrowserTabBrand } from '../utils/tabBrandHelper'

interface QuickAccountItem {
  role: UserRole
  initials: string
  name: string
  email: string
  desc: string
  allowedModules: ModuleKey[]
  icon: React.ReactNode
}

const QUICK_ACCOUNTS: QuickAccountItem[] = [
  {
    role: 'owner',
    initials: 'OW',
    name: 'Yulitiani (Owner)',
    email: 'heejoojeda@gmail.com',
    desc: 'Akses penuh semua modul & pengaturan',
    allowedModules: ['hub', 'pos', 'finance', 'hr', 'settings'],
    icon: <ShieldCheck className="w-4 h-4" />,
  },
  {
    role: 'kasir',
    initials: 'KS',
    name: 'Rina Kasir',
    email: 'kasir@yulitiani.id',
    desc: 'Akses khusus Aplikasi Kasir (POS)',
    allowedModules: ['hub', 'pos'],
    icon: <ShoppingCart className="w-4 h-4" />,
  },
  {
    role: 'keuangan',
    initials: 'KU',
    name: 'Budi Keuangan',
    email: 'keuangan@yulitiani.id',
    desc: 'Akses khusus Manajemen Keuangan',
    allowedModules: ['hub', 'finance'],
    icon: <Wallet className="w-4 h-4" />,
  },
  {
    role: 'hrd',
    initials: 'HR',
    name: 'Sari HRD',
    email: 'hrd@yulitiani.id',
    desc: 'Akses khusus Manajemen HRD',
    allowedModules: ['hub', 'hr'],
    icon: <Users className="w-4 h-4" />,
  },
]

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
    tabTitle: 'Masuk Kasir (POS) — TIA BUSINESS HUB',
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
    cardDesc: 'Masuk dengan akun Google Sheets atau pilih akun kasir/owner terdaftar.',
    statusText: 'Sistem Kasir Aktif • Stok & Kas Terintegrasi Real-Time',
    features: [
      { title: 'Transaksi Cepat', subtitle: 'Tunai, QRIS & Transfer', accentColor: 'text-[#047857]' },
      { title: 'Cetak Struk', subtitle: 'Nota Instan & Riwayat', accentColor: 'text-[#007D85]' },
      { title: 'Stok & Kas Auto', subtitle: 'Tersinkron Keuangan', accentColor: 'text-[#15803D]' },
    ],
  },
  finance: {
    tabTitle: 'Masuk Manajemen Keuangan — TIA BUSINESS HUB',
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
    cardDesc: 'Masuk dengan akun Google Sheets atau pilih akun keuangan/owner terdaftar.',
    statusText: 'Sistem Keuangan Aktif • Terenkripsi Multi-Role RBAC',
    features: [
      { title: 'Multi Rekening', subtitle: 'Kas Tunai & Bank', accentColor: 'text-[#047857]' },
      { title: 'Laba Rugi', subtitle: 'Laporan Real-Time', accentColor: 'text-[#007D85]' },
      { title: 'Anggaran', subtitle: 'Kontrol Pengeluaran', accentColor: 'text-[#D97706]' },
    ],
  },
  hr: {
    tabTitle: 'Masuk Manajemen HRD — TIA BUSINESS HUB',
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
    cardDesc: 'Masuk dengan akun Google Sheets atau pilih akun HRD/owner terdaftar.',
    statusText: 'Sistem HRD Aktif • Absensi & Penggajian Terintegrasi',
    features: [
      { title: 'Data Pegawai', subtitle: 'Profil & Jabatan', accentColor: 'text-[#047857]' },
      { title: 'Absensi Harian', subtitle: 'Hadir, Izin & Cuti', accentColor: 'text-[#007D85]' },
      { title: 'Penggajian', subtitle: 'Slip Gaji Otomatis', accentColor: 'text-[#15803D]' },
    ],
  },
  hub: {
    tabTitle: 'TIA BUSINESS HUB — Masuk ke Portal',
    headerTitle: 'TIA BUSINESS HUB',
    headerBadge: 'HEEJOO JEDA',
    headerSubtitle: 'Portal Bisnis Terpadu • Kasir, Manajemen Keuangan & HRD',
    iconSrc: '/icon-heejoo-jeda.png',
    pillLabel: 'Portal Operasional & Bisnis Terpadu',
    heroPrefix: 'Selamat Datang di',
    heroHighlight: 'TIA BUSINESS HUB',
    heroDesc:
      'Kelola operasional bisnis dalam satu portal dengan database Google Sheets bersama — Aplikasi Kasir (POS), Manajemen Keuangan, serta Manajemen HRD yang saling terintegrasi otomatis.',
    cardTitle: 'Masuk ke Sistem',
    cardDesc: 'Masuk dengan akun Google Sheets atau pilih akun cepat untuk Mode Demo.',
    statusText: 'Sistem Aktif & Terenkripsi Keamanan Multi-Role RBAC',
    features: [
      { title: 'Kasir (POS)', subtitle: 'Transaksi & Stok', accentColor: 'text-[#047857]' },
      { title: 'Keuangan', subtitle: 'Arus Kas & Laba Rugi', accentColor: 'text-[#007D85]' },
      { title: 'Manajemen HRD', subtitle: 'Absensi & Penggajian', accentColor: 'text-[#15803D]' },
    ],
  },
  settings: {
    tabTitle: 'Pengaturan — TIA BUSINESS HUB',
    headerTitle: 'TIA BUSINESS HUB',
    headerBadge: 'PENGATURAN',
    headerSubtitle: 'Pengaturan Bisnis, Hak Akses & Sinkronisasi Google Sheets',
    iconSrc: '/icon-heejoo-jeda.png',
    pillLabel: 'Pengaturan Portal & Database',
    heroPrefix: 'Selamat Datang di',
    heroHighlight: 'TIA BUSINESS HUB',
    heroDesc: 'Masuk sebagai Owner / Admin untuk mengelola konfigurasi bisnis dan koneksi Google Sheets.',
    cardTitle: 'Masuk ke Pengaturan',
    cardDesc: 'Akses khusus Owner / Admin.',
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
  const { db, loginDemo, loginGoogle } = useApp()
  const activeKey: ModuleKey = targetModule || 'hub'
  const theme = MODULE_LOGIN_THEMES[activeKey]

  const [clientId, setClientId] = useState(db.settings.googleClientId || '')
  const [scriptUrl, setScriptUrl] = useState(db.settings.appsScriptUrl || '')
  const [showConfig, setShowConfig] = useState(false)
  const [activeTab, setActiveTab] = useState<'google' | 'quick'>('google')
  const [overlayLevel, setOverlayLevel] = useState(14)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setBrowserTabBrand(theme.tabTitle, '/icon-heejoo-jeda.png')
  }, [theme.tabTitle])

  // Tampilkan akun yang memiliki akses ke modul tujuan (untuk modul spesifik), atau semua akun untuk hub
  const visibleAccounts =
    targetModule && targetModule !== 'hub'
      ? QUICK_ACCOUNTS.filter((acc) => acc.allowedModules.includes(targetModule))
      : QUICK_ACCOUNTS

  const handleGoogleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setError(null)
    if (!scriptUrl.trim() || !clientId.trim()) {
      setShowConfig(true)
      setError(
        'Masukkan URL Web App Apps Script dan Google OAuth Client ID terlebih dahulu, atau gunakan tab "Pilih Akun Cepat" untuk Mode Demo.'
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
    <div className="relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden selection:bg-[#059669] selection:text-white font-sans text-[#0F172A]">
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
      <header className="relative z-10 w-full px-4 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between border-b liquid-glass-bar">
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
              title="Kembali ke TIA BUSINESS HUB"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Portal Hub</span>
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
          {/* Sisi Kiri: Branding & Highlight Khusus Modul */}
          <div className="lg:col-span-6 space-y-5 p-1 sm:p-2 bg-transparent">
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

          {/* Sisi Kanan: Kartu Login Liquid Glass Premium */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="liquid-glass-card rounded-[28px] p-6 sm:p-8 relative overflow-hidden">
              {/* Top Accent Line + Specular Sheen */}
              <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85]" />

              <div className="mb-5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={theme.iconSrc}
                      alt={theme.cardTitle}
                      className="w-8 h-8 object-contain"
                    />
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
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

              {/* Tab Navigasi Mode Login */}
              <div className="flex rounded-[14px] bg-white/60 p-1 mb-5 border border-white/80 shadow-inner">
                <button
                  type="button"
                  onClick={() => setActiveTab('google')}
                  className={`flex-1 py-2 text-xs font-bold rounded-[10px] transition-all cursor-pointer ${
                    activeTab === 'google'
                      ? 'bg-gradient-to-r from-[#059669] to-[#007D85] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Login Google
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('quick')}
                  className={`flex-1 py-2 text-xs font-bold rounded-[10px] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'quick'
                      ? 'bg-gradient-to-r from-[#059669] to-[#007D85] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <span>Pilih Akun Cepat</span>
                  <span
                    className={`mds-numeric text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                      activeTab === 'quick'
                        ? 'bg-white/25 text-white'
                        : 'bg-[#D1FAE5] text-[#047857]'
                    }`}
                  >
                    {visibleAccounts.length}
                  </span>
                </button>
              </div>

              {activeTab === 'google' ? (
                <form onSubmit={handleGoogleLogin} className="space-y-4">
                  <div className="p-3.5 rounded-[16px] bg-white/65 border border-emerald-700/15 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-[12px] bg-[#D1FAE5] border border-[#A7F3D0] flex items-center justify-center text-[#047857] shrink-0">
                      <Cloud className="w-4 h-4" />
                    </div>
                    <div className="text-xs text-[#334155] leading-relaxed">
                      <div className="font-bold text-[#0F172A]">Database Google Sheets Bersama</div>
                      <p className="text-[11px] text-[#475569] mt-0.5">
                        Owner:{' '}
                        <span className="mds-numeric font-semibold text-[#007D85]">
                          heejoojeda@gmail.com
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Tombol Login Google */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-[14px] bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] hover:from-[#166534] hover:via-[#047857] hover:to-[#006B72] text-white font-bold text-sm shadow-[0_10px_24px_-8px_rgba(5,150,105,0.6)] flex items-center justify-center gap-2.5 transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group active:scale-[0.99]"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menghubungkan ke Google Sheets...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4 text-emerald-100 group-hover:translate-x-0.5 transition-transform" />
                        <span>Masuk dengan Google</span>
                      </>
                    )}
                  </button>

                  {/* Toggle Pengaturan Koneksi */}
                  <button
                    type="button"
                    onClick={() => setShowConfig((v) => !v)}
                    className="w-full flex items-center justify-center gap-1.5 text-xs text-[#007D85] hover:text-[#047857] font-semibold transition cursor-pointer pt-0.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {showConfig ? 'Sembunyikan' : 'Atur'} Koneksi Google Sheets &amp; Client ID
                    </span>
                  </button>

                  {showConfig && (
                    <div className="p-3.5 rounded-[16px] bg-white/75 border border-slate-200 space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#0F172A] mb-1">
                          URL Web App Google Apps Script
                        </label>
                        <input
                          type="url"
                          value={scriptUrl}
                          onChange={(e) => setScriptUrl(e.target.value)}
                          placeholder="https://script.google.com/macros/s/.../exec"
                          className="w-full px-3 py-2 text-xs bg-white text-[#0F172A] placeholder:text-[#94A3B8] border border-slate-300 rounded-[10px] focus:outline-none focus:border-[#00A3AD] focus:ring-2 focus:ring-[#00A3AD]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#0F172A] mb-1">
                          Google OAuth 2.0 Client ID
                        </label>
                        <input
                          type="text"
                          value={clientId}
                          onChange={(e) => setClientId(e.target.value)}
                          placeholder="xxxx-xxxx.apps.googleusercontent.com"
                          className="w-full px-3 py-2 text-xs bg-white text-[#0F172A] placeholder:text-[#94A3B8] border border-slate-300 rounded-[10px] focus:outline-none focus:border-[#00A3AD] focus:ring-2 focus:ring-[#00A3AD]/20"
                        />
                      </div>
                      <p className="text-[10px] text-[#64748B] leading-relaxed">
                        Panduan setup tersedia di{' '}
                        <code className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-[#047857]">
                          apps-script/PANDUAN_SETUP.md
                        </code>
                        .
                      </p>
                    </div>
                  )}

                  {/* Shortcut ke Mode Demo */}
                  <div className="pt-2.5 border-t border-slate-900/10 text-center">
                    <button
                      type="button"
                      onClick={() => setActiveTab('quick')}
                      className="text-xs text-[#475569] hover:text-[#047857] font-medium transition cursor-pointer"
                    >
                      Coba langsung tanpa login Google?{' '}
                      <span className="text-[#007D85] font-bold underline underline-offset-2">
                        Pilih Akun Cepat →
                      </span>
                    </button>
                  </div>
                </form>
              ) : (
                /* Tab Quick Account Selector (difilter sesuai modul yang diklik) */
                <div className="space-y-3">
                  <p className="text-[11px] text-[#475569] font-medium">
                    Pilih akun yang memiliki akses ke modul ini (Mode Demo / Lokal):
                  </p>
                  <div className="max-h-64 overflow-y-auto pr-1 space-y-2.5">
                    {visibleAccounts.map((acc) => (
                      <div
                        key={acc.role}
                        className="p-3 rounded-[16px] bg-white/75 hover:bg-white/95 border border-white/90 hover:border-emerald-400/60 flex items-center justify-between gap-3 transition-all shadow-2xs"
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-[12px] bg-gradient-to-br from-[#059669] to-[#007D85] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                            {acc.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0F172A] truncate flex items-center gap-1.5">
                              <span>{acc.name}</span>
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                            </div>
                            <div className="text-[10.5px] text-[#047857] truncate font-semibold">
                              {ROLE_LABELS[acc.role]} •{' '}
                              <span className="text-[#64748B] font-medium">{acc.desc}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => loginDemo(acc.role)}
                          className="text-[11px] px-3 py-1.5 rounded-[10px] bg-[#007D85] hover:bg-[#006B72] text-white font-bold flex items-center gap-1 transition cursor-pointer shadow-xs shrink-0 active:scale-95"
                          title={`Langsung masuk sebagai ${ROLE_LABELS[acc.role]}`}
                        >
                          <span>Masuk</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
