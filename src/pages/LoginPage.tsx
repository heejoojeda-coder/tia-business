import React, { useState } from 'react'
import {
  Building2,
  Cloud,
  KeyRound,
  LayoutGrid,
  Loader2,
  ShieldCheck,
  ShoppingCart,
  Users,
  Wallet,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ROLE_LABELS } from '../data/seedData'
import { UserRole } from '../types'

const DEMO_ROLES: { role: UserRole; desc: string; icon: React.ReactNode; color: string }[] = [
  {
    role: 'owner',
    desc: 'Akses penuh semua modul & pengaturan',
    icon: <ShieldCheck className="w-5 h-5" />,
    color: 'border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100',
  },
  {
    role: 'kasir',
    desc: 'Akses khusus Aplikasi Kasir (POS)',
    icon: <ShoppingCart className="w-5 h-5" />,
    color: 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100',
  },
  {
    role: 'keuangan',
    desc: 'Akses khusus Manajemen Keuangan',
    icon: <Wallet className="w-5 h-5" />,
    color: 'border-amber-200 bg-amber-50/70 text-amber-700 hover:bg-amber-100',
  },
  {
    role: 'hrd',
    desc: 'Akses khusus Manajemen Kepegawaian',
    icon: <Users className="w-5 h-5" />,
    color: 'border-sky-200 bg-sky-50/70 text-sky-700 hover:bg-sky-100',
  },
]

export const LoginPage: React.FC = () => {
  const { db, loginDemo, loginGoogle } = useApp()
  const [clientId, setClientId] = useState(db.settings.googleClientId || '')
  const [scriptUrl, setScriptUrl] = useState(db.settings.appsScriptUrl || '')
  const [showConfig, setShowConfig] = useState(
    !db.settings.googleClientId || !db.settings.appsScriptUrl
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleGoogleLogin = async () => {
    setError(null)
    if (!scriptUrl.trim() || !clientId.trim()) {
      setShowConfig(true)
      setError(
        'Masukkan URL Web App Apps Script dan Google OAuth Client ID terlebih dahulu, atau gunakan Mode Demo di bawah.'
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-2 bg-white rounded-3xl shadow-2xl overflow-hidden">
        {/* Left Branding Panel */}
        <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-8 md:p-10 text-white flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 bg-white/15 backdrop-blur px-3.5 py-2 rounded-xl mb-8">
              <LayoutGrid className="w-5 h-5 text-indigo-200" />
              <span className="font-semibold tracking-tight text-sm">PORTAL HUB TERPADU</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight leading-tight mb-4">
              {db.settings.businessName}
            </h1>
            <p className="text-indigo-100 text-sm md:text-base leading-relaxed mb-8">
              Kelola operasional bisnis dalam satu portal dengan database Google Sheets bersama —
              aman dipakai banyak device dan banyak akun secara bersamaan.
            </p>

            <div className="space-y-4">
              <div className="flex items-start gap-3 bg-white/10 rounded-2xl p-3.5">
                <ShoppingCart className="w-5 h-5 text-emerald-300 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-sm">1. Aplikasi Kasir Penjualan (POS)</div>
                  <div className="text-xs text-indigo-100/90">
                    Transaksi cepat, cetak struk, stok otomatis & terhubung ke kas keuangan.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 bg-white/10 rounded-2xl p-3.5">
                <Wallet className="w-5 h-5 text-amber-300 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-sm">2. Aplikasi Manajemen Keuangan</div>
                  <div className="text-xs text-indigo-100/90">
                    Arus kas, multi akun bank/kas, anggaran bulanan & laporan laba rugi.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 bg-white/10 rounded-2xl p-3.5">
                <Users className="w-5 h-5 text-sky-300 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-sm">3. Aplikasi Manajemen Kepegawaian</div>
                  <div className="text-xs text-indigo-100/90">
                    Database pegawai, absensi harian & penggajian otomatis ke modul keuangan.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 flex items-center gap-2 text-xs text-indigo-200">
            <Cloud className="w-4 h-4 shrink-0" />
            <span>Database Google Sheets (Owner: heejoojeda@gmail.com)</span>
          </div>
        </div>

        {/* Right Login Panel */}
        <div className="p-8 md:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-2">
            <Building2 className="w-4 h-4" />
            <span>Masuk ke Portal</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">Selamat Datang</h2>
          <p className="text-sm text-slate-500 mb-6">
            Login dengan akun Google untuk terhubung ke database Google Sheets bersama, atau coba
            langsung dengan Mode Demo.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs leading-relaxed">
              {error}
            </div>
          )}

          {/* Google OAuth Section */}
          <div className="space-y-3 mb-6">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Cloud className="w-4 h-4 text-emerald-400" />
              )}
              <span>{loading ? 'Menghubungkan ke Google Sheets...' : 'Masuk dengan Google'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              className="w-full flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-indigo-600 transition cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{showConfig ? 'Sembunyikan' : 'Atur'} Koneksi Google Sheets & Client ID</span>
            </button>

            {showConfig && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Web App Google Apps Script
                  </label>
                  <input
                    type="url"
                    value={scriptUrl}
                    onChange={(e) => setScriptUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Google OAuth 2.0 Client ID
                  </label>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="xxxx-xxxx.apps.googleusercontent.com"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Lihat panduan lengkap di file{' '}
                  <code className="bg-white px-1 py-0.5 rounded border border-slate-200">
                    apps-script/PANDUAN_SETUP.md
                  </code>{' '}
                  atau menu Pengaturan.
                </p>
              </div>
            )}
          </div>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-slate-400 font-medium">
                Atau Coba Langsung (Mode Demo / Lokal)
              </span>
            </div>
          </div>

          {/* Demo Role Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2">
            {DEMO_ROLES.map((item) => (
              <button
                key={item.role}
                type="button"
                onClick={() => loginDemo(item.role)}
                className={`text-left p-3 rounded-xl border transition flex items-start gap-2.5 cursor-pointer ${item.color}`}
              >
                <div className="mt-0.5 shrink-0">{item.icon}</div>
                <div>
                  <div className="font-bold text-xs">{ROLE_LABELS[item.role]}</div>
                  <div className="text-[11px] opacity-80 leading-snug mt-0.5">{item.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
