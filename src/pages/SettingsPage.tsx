import React, { useRef, useState } from 'react'
import {
  Building2,
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ROLE_LABELS } from '../data/seedData'
import { RolePermissions, UserRole } from '../types'
import { formatDateTime } from '../utils/format'

type SettingsTab = 'sheets' | 'rbac' | 'business'

export const SettingsPage: React.FC = () => {
  const {
    db,
    session,
    updateSettings,
    saveConnectionConfig,
    addUser,
    updateUser,
    deleteUser,
    loginGoogle,
    syncNow,
    syncStatus,
    lastSyncedAt,
    syncError,
    exportDatabaseJson,
    importDatabaseJson,
    resetDemoData,
  } = useApp()

  const [tab, setTab] = useState<SettingsTab>('sheets')
  const [clientId, setClientId] = useState(db.settings.googleClientId)
  const [scriptUrl, setScriptUrl] = useState(db.settings.appsScriptUrl)

  const [businessName, setBusinessName] = useState(db.settings.businessName)
  const [businessAddress, setBusinessAddress] = useState(db.settings.businessAddress)
  const [businessPhone, setBusinessPhone] = useState(db.settings.businessPhone)
  const [taxRate, setTaxRate] = useState(String(db.settings.taxRate))

  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [newUserRole, setNewUserRole] = useState<UserRole>('kasir')

  const [notice, setNotice] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const flashNotice = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), 4500)
  }

  const handleSaveConnection = () => {
    saveConnectionConfig({
      googleClientId: clientId.trim(),
      appsScriptUrl: scriptUrl.trim(),
    })
    flashNotice('Konfigurasi koneksi Google Sheets berhasil disimpan.')
  }

  const handleConnectGoogle = async () => {
    try {
      await loginGoogle(clientId.trim(), scriptUrl.trim())
      flashNotice('Berhasil terhubung ke Google Sheets!')
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal menghubungkan ke Google Sheets.')
    }
  }

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await updateSettings({
        businessName: businessName.trim() || 'Yulitiani Business Hub',
        businessAddress: businessAddress.trim(),
        businessPhone: businessPhone.trim(),
        taxRate: Math.max(0, Number(taxRate) || 0),
      })
      flashNotice('Profil bisnis berhasil diperbarui.')
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal menyimpan profil bisnis.')
    }
  }

  const handleTogglePermission = async (role: UserRole, key: keyof RolePermissions) => {
    if (role === 'owner') return
    const current = db.settings.rolePermissions[role]
    try {
      await updateSettings({
        rolePermissions: {
          ...db.settings.rolePermissions,
          [role]: { ...current, [key]: !current[key] },
        },
      })
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal mengubah hak akses.')
    }
  }

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newUserName.trim() || !newUserEmail.trim()) return
    try {
      await addUser({
        name: newUserName.trim(),
        email: newUserEmail.trim().toLowerCase(),
        role: newUserRole,
        active: true,
      })
      setNewUserName('')
      setNewUserEmail('')
      flashNotice('Pengguna baru berhasil ditambahkan ke daftar hak akses.')
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal menambah pengguna.')
    }
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        await importDatabaseJson(String(reader.result || ''))
        flashNotice('Backup JSON berhasil diimpor!')
      } catch (err) {
        flashNotice(err instanceof Error ? err.message : 'Gagal membaca file backup.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setTab('sheets')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === 'sheets'
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Cloud className="w-4 h-4" />
          <span>Database Google Sheets & Backup</span>
        </button>
        <button
          onClick={() => setTab('rbac')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === 'rbac'
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Hak Akses & Pengguna (RBAC)</span>
        </button>
        <button
          onClick={() => setTab('business')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === 'business'
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Profil Bisnis & Struk</span>
        </button>
      </div>

      {/* TAB 1: GOOGLE SHEETS */}
      {tab === 'sheets' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">
                    Koneksi Google Sheets + Apps Script (Multi-Device)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Semua perangkat menulis ke satu Spreadsheet milik{' '}
                    <strong>heejoojeda@gmail.com</strong> dengan kunci antrean (LockService).
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                    session?.mode === 'google'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {session?.mode === 'google' ? 'Terhubung' : 'Mode Lokal'}
                </span>
              </div>

              {syncError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {syncError}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Web App Google Apps Script
                  </label>
                  <input
                    type="url"
                    value={scriptUrl}
                    onChange={(e) => setScriptUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                    placeholder="1234567890-xxxx.apps.googleusercontent.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  onClick={handleSaveConnection}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan Konfigurasi</span>
                </button>
                <button
                  onClick={handleConnectGoogle}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Cloud className="w-4 h-4 text-emerald-400" />
                  <span>
                    {session?.mode === 'google'
                      ? 'Hubungkan Ulang Google'
                      : 'Login & Hubungkan Google Sheets'}
                  </span>
                </button>
                {session?.mode === 'google' && (
                  <button
                    onClick={() => syncNow().catch(() => {})}
                    disabled={syncStatus === 'syncing'}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Muat Data Terbaru</span>
                  </button>
                )}
                {db.settings.spreadsheetUrl && (
                  <a
                    href={db.settings.spreadsheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Buka Spreadsheet</span>
                  </a>
                )}
              </div>

              {lastSyncedAt && (
                <div className="text-xs text-slate-500">
                  Terakhir sinkron dengan Google Sheets:{' '}
                  <strong>{formatDateTime(lastSyncedAt)}</strong> (auto-refresh setiap 30 detik)
                </div>
              )}
            </div>

            {/* Backup & Restore */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <h3 className="font-bold text-slate-900">Backup & Restore (JSON)</h3>
                <p className="text-xs text-slate-500">
                  Unduh salinan seluruh database atau impor dari file JSON (di mode Google Sheets,
                  hanya Owner yang bisa mengimpor).
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={exportDatabaseJson}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Database (.json)</span>
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import Database (.json)</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                {session?.mode === 'demo' && (
                  <button
                    onClick={() => {
                      if (window.confirm('Reset seluruh data ke data contoh (demo) awal?')) {
                        resetDemoData()
                        flashNotice('Data demo berhasil direset.')
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Data Demo</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Setup Guide Card */}
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 space-y-3 h-fit">
            <h4 className="font-bold text-indigo-950 text-sm">
              Ringkasan Setup (Owner: heejoojeda@gmail.com)
            </h4>
            <ol className="list-decimal list-inside space-y-2 text-xs text-indigo-900/90 leading-relaxed">
              <li>
                Login ke Google Drive dengan <strong>heejoojeda@gmail.com</strong>, lalu buat 1
                Google Spreadsheet baru (misal: <em>Yulitiani Hub DB</em>).
              </li>
              <li>
                Buka menu <strong>Extensions → Apps Script</strong>, hapus kode bawaan, lalu tempel
                seluruh isi file <code className="bg-white px-1 py-0.5 rounded">apps-script/Code.gs</code>.
              </li>
              <li>
                Buat OAuth Client ID (tipe <em>Web application</em>) di Google Cloud Console dengan
                origin <code className="bg-white px-1 py-0.5 rounded">http://localhost:5173</code>{' '}
                (dan domain deploy Anda), lalu tempel ke <code className="bg-white px-1 py-0.5 rounded">GOOGLE_CLIENT_ID</code> di <code className="bg-white px-1 py-0.5 rounded">Code.gs</code>.
              </li>
              <li>
                Jalankan fungsi <strong>setup</strong> sekali di editor Apps Script untuk membuat 10
                sheet otomatis.
              </li>
              <li>
                Klik <strong>Deploy → New deployment → Web app</strong>. Pilih{' '}
                <em>Execute as: Me</em> dan <em>Who has access: Anyone</em>.
              </li>
              <li>
                Salin URL Web App (<code className="bg-white px-1 py-0.5 rounded">/exec</code>) dan
                Client ID ke kolom di samping.
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* TAB 2: RBAC */}
      {tab === 'rbac' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-bold text-slate-900 mb-1">Matriks Hak Akses per Role</h3>
            <p className="text-xs text-slate-500 mb-4">
              Atur modul mana saja yang dapat dibuka oleh masing-masing role pengguna. Diverifikasi
              juga di sisi server Google Apps Script.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 px-4 text-center">Kasir (POS)</th>
                    <th className="py-2.5 px-4 text-center">Keuangan</th>
                    <th className="py-2.5 px-4 text-center">Kepegawaian (HRD)</th>
                    <th className="py-2.5 px-4 text-center">Pengaturan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(['owner', 'kasir', 'keuangan', 'hrd'] as UserRole[]).map((role) => {
                    const p = db.settings.rolePermissions[role]
                    return (
                      <tr key={role}>
                        <td className="py-3 pr-4 font-semibold text-slate-800 text-xs">
                          {ROLE_LABELS[role]}
                        </td>
                        {(['pos', 'finance', 'hr', 'settings'] as (keyof RolePermissions)[]).map(
                          (mod) => (
                            <td key={mod} className="py-3 px-4 text-center">
                              <input
                                type="checkbox"
                                checked={role === 'owner' ? true : p[mod]}
                                disabled={role === 'owner'}
                                onChange={() => handleTogglePermission(role, mod)}
                                className="w-4 h-4 rounded text-indigo-600 cursor-pointer disabled:opacity-50"
                              />
                            </td>
                          )
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div>
              <h3 className="font-bold text-slate-900">Daftar Pengguna & Email Google</h3>
              <p className="text-xs text-slate-500">
                Hanya email Google yang terdaftar di sini (selain Owner{' '}
                <strong>heejoojeda@gmail.com</strong>) yang dapat login dan mengakses database
                Google Sheets.
              </p>
            </div>

            <form
              onSubmit={handleAddUser}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200"
            >
              <input
                type="text"
                placeholder="Nama lengkap"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                required
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
              <input
                type="email"
                placeholder="email@gmail.com"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                required
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="owner">Owner / Admin</option>
                <option value="kasir">Kasir</option>
                <option value="keuangan">Staf Keuangan</option>
                <option value="hrd">HRD / Kepegawaian</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Tambah User</span>
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2.5 pr-3">Nama</th>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.users.map((u) => {
                    const isPrimaryOwner = u.email.toLowerCase() === 'heejoojeda@gmail.com'
                    return (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">{u.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{u.email}</td>
                        <td className="py-2.5 px-3">
                          <select
                            value={u.role}
                            disabled={isPrimaryOwner}
                            onChange={(e) =>
                              updateUser(u.id, { role: e.target.value as UserRole }).catch((err) =>
                                flashNotice(err instanceof Error ? err.message : 'Gagal update user.')
                              )
                            }
                            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs disabled:opacity-60"
                          >
                            <option value="owner">Owner / Admin</option>
                            <option value="kasir">Kasir</option>
                            <option value="keuangan">Staf Keuangan</option>
                            <option value="hrd">HRD / Kepegawaian</option>
                          </select>
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            onClick={() =>
                              deleteUser(u.id).catch((err) =>
                                flashNotice(err instanceof Error ? err.message : 'Gagal hapus user.')
                              )
                            }
                            disabled={isPrimaryOwner || u.email === session?.user.email}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                            title="Hapus user"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BUSINESS PROFILE */}
      {tab === 'business' && (
        <form
          onSubmit={handleSaveBusiness}
          className="bg-white rounded-2xl border border-slate-200 p-5 max-w-2xl space-y-4"
        >
          <div>
            <h3 className="font-bold text-slate-900">Profil Bisnis & Pengaturan Struk</h3>
            <p className="text-xs text-slate-500">
              Informasi ini tampil pada header Portal Hub dan cetakan struk kasir.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Bisnis</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat</label>
            <input
              type="text"
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor Telepon
              </label>
              <input
                type="text"
                value={businessPhone}
                onChange={(e) => setBusinessPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pajak / PPN Default (%)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Profil Bisnis</span>
          </button>
        </form>
      )}
    </div>
  )
}
