import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Cloud,
  HeartHandshake,
  KeyRound,
  LayoutGrid,
  Loader2,
  LogIn,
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

const QUICK_ACCOUNTS: {
  role: UserRole
  initials: string
  name: string
  username: string
  desc: string
  icon: React.ReactNode
}[] = [
  {
    role: 'owner',
    initials: 'OW',
    name: 'Yulitiani (Owner)',
    username: 'heejoojeda@gmail.com',
    desc: 'Akses penuh semua modul & pengaturan',
    icon: <ShieldCheck className="w-4 h-4" />,
  },
  {
    role: 'kasir',
    initials: 'KS',
    name: 'Rina Kasir',
    username: 'kasir@yulitiani.id',
    desc: 'Akses khusus Aplikasi Kasir (POS)',
    icon: <ShoppingCart className="w-4 h-4" />,
  },
  {
    role: 'keuangan',
    initials: 'KU',
    name: 'Budi Keuangan',
    username: 'keuangan@yulitiani.id',
    desc: 'Akses khusus Manajemen Keuangan',
    icon: <Wallet className="w-4 h-4" />,
  },
  {
    role: 'hrd',
    initials: 'HR',
    name: 'Sari HRD',
    username: 'hrd@yulitiani.id',
    desc: 'Akses khusus Manajemen HRD',
    icon: <Users className="w-4 h-4" />,
  },
]

interface LoginPageProps {
  onBackToHub?: () => void
  targetModule?: ModuleKey | null
}

const MODULE_LABELS: Record<ModuleKey, string> = {
  hub: 'Portal Hub',
  pos: 'Aplikasi Kasir',
  finance: 'Manajemen Keuangan',
  hr: 'Manajemen HRD',
  settings: 'Pengaturan',
}

export const LoginPage: React.FC<LoginPageProps> = ({ onBackToHub, targetModule }) => {
  const { db, loginDemo, loginGoogle } = useApp()
  const [clientId, setClientId] = useState(db.settings.googleClientId || '')
  const [scriptUrl, setScriptUrl] = useState(db.settings.appsScriptUrl || '')
  const [showConfig, setShowConfig] = useState(false)
  const [activeTab, setActiveTab] = useState<'google' | 'quick'>('google')
  const [overlayLevel, setOverlayLevel] = useState(30)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setBrowserTabBrand('TIA BUSINESS HUB — Masuk ke Portal', '/icon-heejoo-jeda.jpg')
  }, [])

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
    <div className="relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden selection:bg-emerald-500 selection:text-white font-sans">
      {/* 1. BACKGROUND GAMBAR FULL SCREEN (TAJAM, TANPA BLUR) */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat transition-all duration-500 scale-100"
        style={{
          backgroundImage: "url('/bg-portal-login.jpg')",
        }}
      >
        {/* Overlay terukur transparan tanpa blur */}
        <div
          className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
          style={{
            background: `linear-gradient(135deg, rgba(2, 6, 23, ${(overlayLevel + 12) / 100}) 0%, rgba(6, 44, 38, ${(overlayLevel + 4) / 100}) 50%, rgba(2, 6, 23, ${(overlayLevel + 14) / 100}) 100%)`,
          }}
        />
        {/* Soft subtle ambient glow */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* 2. TOP NAV / HEADER BRANDING */}
      <header className="relative z-10 w-full px-4 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between border-b border-white/10 bg-slate-950/50 backdrop-blur-md">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-0.5 shadow-lg shadow-emerald-950/50 flex items-center justify-center">
            <div className="w-full h-full rounded-[10px] bg-white flex items-center justify-center overflow-hidden">
              <img
                src="/icon-heejoo-jeda.jpg"
                alt="Logo Heejoo Jeda"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-black tracking-wider text-emerald-400 uppercase">
                TIA BUSINESS HUB
              </span>
              <span className="hidden md:inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                HEEJOO JEDA
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 font-medium">
              Portal Bisnis Terpadu • Kasir, Manajemen Keuangan &amp; HRD
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold transition cursor-pointer active:scale-95 shadow-sm"
              title="Kembali ke TIA BUSINESS HUB"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Portal Hub</span>
            </button>
          )}

          {/* Slider Pengatur Kejernihan Latar Belakang */}
          <div className="flex items-center gap-2 bg-slate-950/65 border border-white/15 px-3 py-1.5 rounded-full backdrop-blur-md text-xs text-slate-200 shadow-sm">
            <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="text-[11px] font-medium hidden sm:inline text-slate-300">
              Kejernihan Latar:
            </span>
            <input
              type="range"
              min="10"
              max="70"
              step="5"
              value={overlayLevel}
              onChange={(e) => setOverlayLevel(Number(e.target.value))}
              className="w-16 sm:w-20 accent-emerald-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              title={`Kepekatan Overlay: ${overlayLevel}% (Semakin kecil semakin jernih)`}
            />
            <span className="font-mono text-[10px] text-emerald-300 font-bold">
              {100 - overlayLevel}%
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-emerald-200/90 font-medium bg-emerald-950/60 border border-emerald-500/20 px-3 py-1.5 rounded-full backdrop-blur-sm shadow-sm">
            <HeartHandshake className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Melayani dengan Hati</span>
          </div>
        </div>
      </header>

      {/* 3. MAIN LOGIN CONTAINER */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Sisi Kiri: Visual & Informasi Heejoo Jeda */}
          <div className="lg:col-span-6 text-white space-y-5 p-1 sm:p-2 bg-transparent">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/60 border border-emerald-400/40 text-emerald-300 text-xs font-semibold backdrop-blur-xs shadow-md">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-pulse shrink-0" />
              <span>Portal Operasional &amp; Bisnis Terpadu</span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)]">
                Selamat Datang di <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-teal-200 to-lime-200 drop-shadow-[0_3px_10px_rgba(0,0,0,0.8)]">
                  TIA BUSINESS HUB
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-white font-medium leading-relaxed max-w-xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                Kelola operasional bisnis dalam satu portal dengan database Google Sheets bersama —
                Aplikasi Kasir (POS), Manajemen Keuangan, serta Manajemen HRD yang saling
                terintegrasi otomatis.
              </p>
            </div>

            {/* Quick feature pills transparan ringan */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="p-2.5 rounded-xl bg-slate-950/45 border border-white/20 backdrop-blur-xs shadow-md">
                <div className="text-emerald-300 font-bold text-xs uppercase tracking-wider drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  Kasir (POS)
                </div>
                <div className="text-white text-[11px] mt-0.5 font-medium drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  Transaksi &amp; Stok
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/45 border border-white/20 backdrop-blur-xs shadow-md">
                <div className="text-teal-300 font-bold text-xs uppercase tracking-wider drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  Keuangan
                </div>
                <div className="text-white text-[11px] mt-0.5 font-medium drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  Arus Kas &amp; Laba Rugi
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/45 border border-white/20 backdrop-blur-xs shadow-md col-span-2 sm:col-span-1">
                <div className="text-lime-300 font-bold text-xs uppercase tracking-wider drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  Manajemen HRD
                </div>
                <div className="text-white text-[11px] mt-0.5 font-medium drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  Absensi &amp; Penggajian
                </div>
              </div>
            </div>

            <div className="pt-1 flex items-center gap-2.5 text-xs text-white font-medium drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
              <span>Sistem Aktif &amp; Terenkripsi Keamanan Multi-Role RBAC</span>
            </div>
          </div>

          {/* Sisi Kanan: Card Form Login (Dark Glassmorphism seperti Annisa PKM Work) */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="bg-slate-950/65 sm:bg-slate-950/70 border border-white/20 rounded-2xl sm:rounded-3xl shadow-2xl shadow-black/60 backdrop-blur-md p-6 sm:p-8 relative overflow-hidden">
              {/* Top Accent Line */}
              <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-emerald-400 via-teal-300 to-lime-400" />

              <div className="mb-6">
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    Masuk ke Sistem
                  </h2>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 backdrop-blur-xs shadow-xs">
                    Otentikasi Aman
                  </span>
                </div>
                <p className="text-xs text-white/90 font-medium drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  {targetModule
                    ? `Masuk terlebih dahulu untuk membuka modul ${MODULE_LABELS[targetModule]}.`
                    : 'Masuk dengan akun Google Sheets atau pilih akun cepat untuk Mode Demo.'}
                </p>
              </div>

              {/* Error Message Alert */}
              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-100 text-xs flex items-start gap-2.5 shadow-lg backdrop-blur-sm">
                  <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <div className="leading-snug font-medium drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                    {error}
                  </div>
                </div>
              )}

              {/* Tab Navigasi Mode Login */}
              <div className="flex rounded-xl bg-slate-950/55 p-1 mb-5 border border-white/15 backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('google')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === 'google'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Login Google
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('quick')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'quick'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>Pilih Akun Cepat</span>
                  <span className="text-[9px] bg-emerald-400/20 text-emerald-300 px-1.5 py-0.5 rounded-full font-bold">
                    {QUICK_ACCOUNTS.length}
                  </span>
                </button>
              </div>

              {activeTab === 'google' ? (
                <form onSubmit={handleGoogleLogin} className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-emerald-950/45 border border-emerald-400/25 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
                      <Cloud className="w-4 h-4" />
                    </div>
                    <div className="text-xs text-slate-200 leading-relaxed">
                      <div className="font-bold text-emerald-300">Database Google Sheets Bersama</div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Terhubung ke Spreadsheet Owner ({' '}
                        <span className="font-mono text-emerald-200">heejoojeda@gmail.com</span> ).
                      </p>
                    </div>
                  </div>

                  {/* Tombol Login Google */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:via-teal-500 hover:to-emerald-600 text-white font-extrabold text-sm shadow-lg shadow-emerald-950/50 flex items-center justify-center gap-2.5 transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menghubungkan ke Google Sheets...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4 text-emerald-200 group-hover:translate-x-0.5 transition-transform" />
                        <span>Masuk dengan Google</span>
                      </>
                    )}
                  </button>

                  {/* Toggle Pengaturan Koneksi */}
                  <button
                    type="button"
                    onClick={() => setShowConfig((v) => !v)}
                    className="w-full flex items-center justify-center gap-1.5 text-xs text-emerald-300/90 hover:text-emerald-200 transition cursor-pointer pt-1"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {showConfig ? 'Sembunyikan' : 'Atur'} Koneksi Google Sheets &amp; Client ID
                    </span>
                  </button>

                  {showConfig && (
                    <div className="p-3.5 rounded-xl bg-slate-950/60 border border-white/15 space-y-3 backdrop-blur-xs">
                      <div>
                        <label className="block text-[11px] font-bold text-white mb-1">
                          URL Web App Google Apps Script
                        </label>
                        <input
                          type="url"
                          value={scriptUrl}
                          onChange={(e) => setScriptUrl(e.target.value)}
                          placeholder="https://script.google.com/macros/s/.../exec"
                          className="w-full px-3 py-2 text-xs bg-slate-900/80 text-white placeholder:text-slate-400 border border-white/20 rounded-xl focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-white mb-1">
                          Google OAuth 2.0 Client ID
                        </label>
                        <input
                          type="text"
                          value={clientId}
                          onChange={(e) => setClientId(e.target.value)}
                          placeholder="xxxx-xxxx.apps.googleusercontent.com"
                          className="w-full px-3 py-2 text-xs bg-slate-900/80 text-white placeholder:text-slate-400 border border-white/20 rounded-xl focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
                        />
                      </div>
                      <p className="text-[10px] text-slate-300 leading-relaxed">
                        Lihat panduan lengkap di{' '}
                        <code className="bg-slate-900 px-1.5 py-0.5 rounded border border-white/15 text-emerald-300">
                          apps-script/PANDUAN_SETUP.md
                        </code>{' '}
                        atau menu Pengaturan.
                      </p>
                    </div>
                  )}

                  {/* Shortcut ke Mode Demo */}
                  <div className="pt-2 border-t border-white/10 text-center">
                    <button
                      type="button"
                      onClick={() => setActiveTab('quick')}
                      className="text-xs text-slate-300 hover:text-emerald-300 font-medium transition cursor-pointer"
                    >
                      Ingin coba langsung tanpa login Google?{' '}
                      <span className="text-emerald-300 font-bold underline underline-offset-2">
                        Pilih Akun Cepat →
                      </span>
                    </button>
                  </div>
                </form>
              ) : (
                /* Tab Quick Account Selector (seperti Annisa PKM Work) */
                <div className="space-y-3">
                  <p className="text-[11px] text-white/85 font-medium drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                    Pilih role akun untuk masuk langsung (Mode Demo / Lokal):
                  </p>
                  <div className="max-h-64 overflow-y-auto pr-1 space-y-2">
                    {QUICK_ACCOUNTS.map((acc) => (
                      <div
                        key={acc.role}
                        className="p-2.5 rounded-xl bg-slate-950/45 border border-white/15 hover:border-emerald-400/50 flex items-center justify-between gap-3 transition-colors group backdrop-blur-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                            {acc.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                              {acc.name}
                            </div>
                            <div className="text-[10px] text-emerald-300 truncate font-medium">
                              {ROLE_LABELS[acc.role]} •{' '}
                              <span className="text-slate-300">{acc.desc}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => loginDemo(acc.role)}
                          className="text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1 transition cursor-pointer shadow-xs shrink-0"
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

      {/* 4. FOOTER */}
      <footer className="relative z-10 w-full px-4 sm:px-8 py-3.5 border-t border-white/10 bg-slate-950/60 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span>&copy; {new Date().getFullYear()} TIA BUSINESS HUB • Portal Bisnis Terpadu.</span>
          <span className="hidden sm:inline">•</span>
          <span className="hidden sm:inline">Hak Cipta Dilindungi.</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Server Online (WITA)
          </span>
          <span>v1.0.0</span>
        </div>
      </footer>
    </div>
  )
}
