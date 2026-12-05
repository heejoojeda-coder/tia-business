import React, { useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ROLE_LABELS } from '../data/seedData'
import { PortalUser, RolePermissions, UserRole } from '../types'
import { formatDateTime } from '../utils/format'
import { btnPrimary, btnSecondary, Field, inputCls, Modal, StatCard } from '../components/ui'

type SettingsTab = 'rbac' | 'business' | 'sheets'

const PRIMARY_OWNER_EMAIL = 'heejoojeda@gmail.com'

const ALL_ROLES: UserRole[] = ['owner', 'kasir', 'keuangan', 'hrd']

const MODULE_LABELS: { key: keyof RolePermissions; label: string }[] = [
  { key: 'pos', label: 'Kasir (POS)' },
  { key: 'finance', label: 'Keuangan' },
  { key: 'hr', label: 'Kepegawaian (HRD)' },
  { key: 'settings', label: 'Pengaturan' },
]

interface UserFormState {
  name: string
  email: string
  username: string
  password: string
  role: UserRole
  active: boolean
}

const EMPTY_USER_FORM: UserFormState = {
  name: '',
  email: '',
  username: '',
  password: '',
  role: 'kasir',
  active: true,
}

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
  } = useApp()

  const [tab, setTab] = useState<SettingsTab>('rbac')
  const [clientId, setClientId] = useState(db.settings.googleClientId)
  const [scriptUrl, setScriptUrl] = useState(db.settings.appsScriptUrl)

  const [businessName, setBusinessName] = useState(db.settings.businessName)
  const [businessAddress, setBusinessAddress] = useState(db.settings.businessAddress)
  const [businessPhone, setBusinessPhone] = useState(db.settings.businessPhone)
  const [taxRate, setTaxRate] = useState(String(db.settings.taxRate))

  // User Management state
  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<PortalUser | null>(null)
  const [userForm, setUserForm] = useState<UserFormState>(EMPTY_USER_FORM)
  const [userFormError, setUserFormError] = useState<string | null>(null)
  const [savingUser, setSavingUser] = useState(false)

  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null)
  const [importing, setImporting] = useState(false)
  const [importStatus, setImportStatus] = useState<{
    type: 'info' | 'success' | 'error'
    text: string
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const flashNotice = (text: string, type: 'info' | 'error' = 'info') => {
    setNotice({ type, text })
    window.setTimeout(() => setNotice(null), 4500)
  }

  // Derived user stats & filtering
  const userStats = useMemo(() => {
    const total = db.users.length
    const active = db.users.filter((u) => u.active).length
    const inactive = total - active
    const byRole: Record<UserRole, number> = {
      owner: 0,
      kasir: 0,
      keuangan: 0,
      hrd: 0,
    }
    db.users.forEach((u) => {
      if (byRole[u.role] !== undefined) byRole[u.role] += 1
    })
    return { total, active, inactive, byRole }
  }, [db.users])

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return db.users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false
      if (statusFilter === 'active' && !u.active) return false
      if (statusFilter === 'inactive' && u.active) return false
      if (q) {
        const matchName = u.name.toLowerCase().includes(q)
        const matchEmail = u.email.toLowerCase().includes(q)
        if (!matchName && !matchEmail) return false
      }
      return true
    })
  }, [db.users, userSearch, roleFilter, statusFilter])

  // Active HR employees whose email is not yet registered as a portal user
  const unregisteredEmployees = useMemo(() => {
    const existingEmails = new Set(db.users.map((u) => u.email.toLowerCase()))
    return db.employees.filter(
      (emp) =>
        emp.status !== 'Nonaktif' &&
        emp.email.trim() !== '' &&
        !existingEmails.has(emp.email.trim().toLowerCase())
    )
  }, [db.employees, db.users])

  const openAddUserModal = () => {
    setEditingUser(null)
    setUserForm(EMPTY_USER_FORM)
    setUserFormError(null)
    setUserModalOpen(true)
  }

  const openEditUserModal = (user: PortalUser) => {
    setEditingUser(user)
    setUserForm({
      name: user.name,
      email: user.email,
      username: user.username || '',
      password: '',
      role: user.role,
      active: user.active,
    })
    setUserFormError(null)
    setUserModalOpen(true)
  }

  const handleSelectEmployeeTemplate = (empId: string) => {
    const emp = unregisteredEmployees.find((e) => e.id === empId)
    if (!emp) return
    const posLower = `${emp.position} ${emp.department}`.toLowerCase()
    let suggestedRole: UserRole = 'kasir'
    if (posLower.includes('keuangan') || posLower.includes('finance') || posLower.includes('akuntan')) {
      suggestedRole = 'keuangan'
    } else if (posLower.includes('hr') || posLower.includes('sdm') || posLower.includes('personalia')) {
      suggestedRole = 'hrd'
    }
    setUserForm((prev) => ({
      ...prev,
      name: emp.name,
      email: emp.email.trim().toLowerCase(),
      role: suggestedRole,
    }))
  }

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setUserFormError(null)
    const cleanName = userForm.name.trim()
    const cleanEmail = userForm.email.trim().toLowerCase()
    if (!cleanName) {
      setUserFormError('Nama lengkap wajib diisi.')
      return
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setUserFormError('Format email Google tidak valid.')
      return
    }

    setSavingUser(true)
    try {
      if (editingUser) {
        const isPrimaryOwner = editingUser.email.toLowerCase() === PRIMARY_OWNER_EMAIL
        const isSelf = editingUser.email.toLowerCase() === session?.user.email.toLowerCase()
        await updateUser(editingUser.id, {
          name: cleanName,
          email: isPrimaryOwner ? editingUser.email : cleanEmail,
          username: userForm.username.trim().toLowerCase(),
          ...(userForm.password.trim() ? { password: userForm.password } : {}),
          role: isPrimaryOwner ? 'owner' : userForm.role,
          active: isPrimaryOwner || isSelf ? true : userForm.active,
        })
        flashNotice(`Data pengguna "${cleanName}" berhasil diperbarui.`)
      } else {
        await addUser({
          name: cleanName,
          email: cleanEmail,
          username: userForm.username.trim().toLowerCase(),
          ...(userForm.password.trim() ? { password: userForm.password } : {}),
          role: userForm.role,
          active: userForm.active,
        })
        flashNotice(`Pengguna baru "${cleanName}" berhasil ditambahkan.`)
      }
      setUserModalOpen(false)
    } catch (err) {
      setUserFormError(err instanceof Error ? err.message : 'Gagal menyimpan data pengguna.')
    } finally {
      setSavingUser(false)
    }
  }

  const handleToggleUserActive = async (user: PortalUser) => {
    const isPrimaryOwner = user.email.toLowerCase() === PRIMARY_OWNER_EMAIL
    const isSelf = user.email.toLowerCase() === session?.user.email.toLowerCase()
    if (isPrimaryOwner || isSelf) return

    const nextActive = !user.active
    try {
      await updateUser(user.id, { active: nextActive })
      flashNotice(
        nextActive
          ? `Akun "${user.name}" kembali diaktifkan.`
          : `Akun "${user.name}" dinonaktifkan dan tidak dapat login.`
      )
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal mengubah status pengguna.', 'error')
    }
  }

  const handleDeleteUser = async (user: PortalUser) => {
    const isPrimaryOwner = user.email.toLowerCase() === PRIMARY_OWNER_EMAIL
    const isSelf = user.email.toLowerCase() === session?.user.email.toLowerCase()
    if (isPrimaryOwner || isSelf) return
    if (
      !window.confirm(
        `Hapus akun "${user.name}" (${user.email}) dari daftar pengguna? Akun ini tidak akan bisa login lagi.`
      )
    ) {
      return
    }
    try {
      await deleteUser(user.id)
      flashNotice(`Pengguna "${user.name}" berhasil dihapus.`)
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal menghapus pengguna.', 'error')
    }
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
      flashNotice(
        err instanceof Error ? err.message : 'Gagal menghubungkan ke Google Sheets.',
        'error'
      )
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
      flashNotice(err instanceof Error ? err.message : 'Gagal menyimpan profil bisnis.', 'error')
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
      flashNotice(err instanceof Error ? err.message : 'Gagal mengubah hak akses.', 'error')
    }
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    setImportStatus({
      type: 'info',
      text: `Membaca & mengimpor "${file.name}" (${(file.size / 1024).toFixed(0)} KB)... Mohon tunggu beberapa detik.`,
    })
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const raw = String(reader.result || '')
        const preview = JSON.parse(raw)
        await importDatabaseJson(raw)
        const summary = `Berhasil diimpor! ${preview.products?.length ?? 0} menu, ${preview.posTransactions?.length ?? 0} transaksi kasir, ${preview.financeTransactions?.length ?? 0} mutasi keuangan.`
        setImportStatus({ type: 'success', text: summary })
        flashNotice(summary)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membaca file backup.'
        setImportStatus({ type: 'error', text: `Import gagal: ${msg}` })
        flashNotice(msg, 'error')
      } finally {
        setImporting(false)
      }
    }
    reader.onerror = () => {
      setImporting(false)
      setImportStatus({ type: 'error', text: 'Gagal membaca file dari komputer.' })
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const previewPerms: RolePermissions =
    userForm.role === 'owner'
      ? { pos: true, finance: true, hr: true, settings: true }
      : db.settings.rolePermissions[userForm.role]

  const isEditingPrimaryOwner =
    editingUser?.email.toLowerCase() === PRIMARY_OWNER_EMAIL
  const isEditingSelf =
    editingUser?.email.toLowerCase() === session?.user.email.toLowerCase()

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2 border ${
            notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {notice.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setTab('rbac')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === 'rbac'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Pengguna &amp; Hak Akses</span>
        </button>
        <button
          onClick={() => setTab('business')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === 'business'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Profil Bisnis &amp; Struk</span>
        </button>
        <button
          onClick={() => setTab('sheets')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === 'sheets'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Cloud className="w-4 h-4" />
          <span>Database Google Sheets &amp; Backup</span>
        </button>
      </div>

      {/* TAB 1: USER MANAGEMENT & RBAC */}
      {tab === 'rbac' && (
        <div className="space-y-6">
          {/* KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Total Pengguna Terdaftar"
              value={`${userStats.total} Akun`}
              hint={`Owner: ${userStats.byRole.owner} • Kasir: ${userStats.byRole.kasir} • Keuangan: ${userStats.byRole.keuangan} • HRD: ${userStats.byRole.hrd}`}
              icon={<Users className="w-4 h-4 text-emerald-600" />}
            />
            <StatCard
              label="Akun Aktif"
              value={`${userStats.active} Aktif`}
              hint="Dapat login ke portal sesuai hak akses role"
              icon={<UserCheck className="w-4 h-4 text-emerald-600" />}
              tone="text-emerald-700"
            />
            <StatCard
              label="Akun Nonaktif"
              value={`${userStats.inactive} Nonaktif`}
              hint="Akses login diblokir sementara tanpa hapus data"
              icon={<UserX className="w-4 h-4 text-slate-400" />}
              tone={userStats.inactive > 0 ? 'text-amber-700' : 'text-slate-700'}
            />
          </div>

          {/* Daftar Pengguna */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900">Manajemen Pengguna</h3>
                <p className="text-xs text-slate-500">
                  Kelola akun Google yang diizinkan masuk ke TIA Business Hub, ubah nama, role, atau
                  nonaktifkan akses kapan saja.
                </p>
              </div>
              <button
                type="button"
                onClick={openAddUserModal}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0 shadow-xs"
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah User</span>
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div className="sm:col-span-6 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama atau email pengguna..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="sm:col-span-3">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="all">Semua Role</option>
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="all">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </div>
            </div>

            {/* Users Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2.5 pr-3">Pengguna</th>
                    <th className="py-2.5 px-3">Email Google</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Login Terakhir</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Tidak ada pengguna yang cocok dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isPrimaryOwner = u.email.toLowerCase() === PRIMARY_OWNER_EMAIL
                      const isSelf = u.email.toLowerCase() === session?.user.email.toLowerCase()
                      const lockStatus = isPrimaryOwner || isSelf

                      return (
                        <tr key={u.id} className={u.active ? '' : 'bg-slate-50/70 opacity-75'}>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                  u.active
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-slate-200 text-slate-500'
                                }`}
                              >
                                {u.name.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                  <span>{u.name}</span>
                                  {isPrimaryOwner && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                      Owner Utama
                                    </span>
                                  )}
                                  {isSelf && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                      Anda
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-600">{u.email}</td>
                          <td className="py-3 px-3">
                            <select
                              value={u.role}
                              disabled={isPrimaryOwner}
                              onChange={(e) =>
                                updateUser(u.id, { role: e.target.value as UserRole })
                                  .then(() =>
                                    flashNotice(
                                      `Role "${u.name}" diubah menjadi ${
                                        ROLE_LABELS[e.target.value as UserRole]
                                      }.`
                                    )
                                  )
                                  .catch((err) =>
                                    flashNotice(
                                      err instanceof Error ? err.message : 'Gagal update role.',
                                      'error'
                                    )
                                  )
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {ALL_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              disabled={lockStatus}
                              onClick={() => handleToggleUserActive(u)}
                              title={
                                lockStatus
                                  ? 'Status akun ini tidak dapat dinonaktifkan'
                                  : u.active
                                  ? 'Klik untuk menonaktifkan akun'
                                  : 'Klik untuk mengaktifkan kembali akun'
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                                u.active
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-600 border border-slate-300 hover:bg-slate-200'
                              } ${lockStatus ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  u.active ? 'bg-emerald-500' : 'bg-slate-400'
                                }`}
                              />
                              <span>{u.active ? 'Aktif' : 'Nonaktif'}</span>
                            </button>
                          </td>
                          <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                            {u.lastLogin ? formatDateTime(u.lastLogin) : 'Belum pernah login'}
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditUserModal(u)}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-emerald-700 cursor-pointer"
                                title="Edit nama, email, role, atau status"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                disabled={lockStatus}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                title={
                                  lockStatus ? 'Akun ini tidak dapat dihapus' : 'Hapus pengguna'
                                }
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Matriks Hak Akses per Role */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-bold text-slate-900 mb-1">Matriks Hak Akses per Role</h3>
            <p className="text-xs text-slate-500 mb-4">
              Atur modul mana saja yang dapat dibuka oleh masing-masing role. Perubahan berlaku
              langsung di aplikasi dan diverifikasi di server Google Apps Script.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2.5 pr-4">Role</th>
                    {MODULE_LABELS.map((m) => (
                      <th key={m.key} className="py-2.5 px-4 text-center">
                        {m.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ALL_ROLES.map((role) => {
                    const p = db.settings.rolePermissions[role]
                    return (
                      <tr key={role}>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800 text-xs">
                              {ROLE_LABELS[role]}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                              {userStats.byRole[role]} user
                            </span>
                          </div>
                        </td>
                        {MODULE_LABELS.map((mod) => (
                          <td key={mod.key} className="py-3 px-4 text-center">
                            <input
                              type="checkbox"
                              checked={role === 'owner' ? true : p[mod.key]}
                              disabled={role === 'owner'}
                              onChange={() => handleTogglePermission(role, mod.key)}
                              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                          </td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BUSINESS PROFILE */}
      {tab === 'business' && (
        <form
          onSubmit={handleSaveBusiness}
          className="bg-white rounded-2xl border border-slate-200 p-5 max-w-2xl space-y-4"
        >
          <div>
            <h3 className="font-bold text-slate-900">Profil Bisnis &amp; Pengaturan Struk</h3>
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
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Profil Bisnis</span>
          </button>
        </form>
      )}

      {/* TAB 3: GOOGLE SHEETS */}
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
                    <strong>{PRIMARY_OWNER_EMAIL}</strong> dengan kunci antrean (LockService).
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
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  onClick={handleSaveConnection}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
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
                <h3 className="font-bold text-slate-900">Backup &amp; Restore (JSON)</h3>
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
                  disabled={importing}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  <span>{importing ? 'Sedang Mengimpor...' : 'Import Database (.json)'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </div>
              {importStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium border ${
                    importStatus.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : importStatus.type === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-sky-50 border-sky-200 text-sky-800'
                  }`}
                >
                  {importStatus.text}
                </div>
              )}
            </div>
          </div>

          {/* Setup Guide Card */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-3 h-fit">
            <h4 className="font-bold text-emerald-950 text-sm">
              Ringkasan Setup (Owner: {PRIMARY_OWNER_EMAIL})
            </h4>
            <ol className="list-decimal list-inside space-y-2 text-xs text-emerald-900/90 leading-relaxed">
              <li>
                Login ke Google Drive dengan <strong>{PRIMARY_OWNER_EMAIL}</strong>, lalu buat 1
                Google Spreadsheet baru (misal: <em>Yulitiani Hub DB</em>).
              </li>
              <li>
                Buka menu <strong>Extensions → Apps Script</strong>, hapus kode bawaan, lalu tempel
                seluruh isi file <code className="bg-white px-1 py-0.5 rounded">apps-script/Code.gs</code>.
              </li>
              <li>
                Buat OAuth Client ID (tipe <em>Web application</em>) di Google Cloud Console dengan
                origin <code className="bg-white px-1 py-0.5 rounded">http://localhost:5173</code>{' '}
                (dan domain deploy Anda), lalu tempel ke{' '}
                <code className="bg-white px-1 py-0.5 rounded">GOOGLE_CLIENT_ID</code> di{' '}
                <code className="bg-white px-1 py-0.5 rounded">Code.gs</code>.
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

      {/* MODAL TAMBAH / EDIT USER */}
      <Modal
        open={userModalOpen}
        title={editingUser ? `Edit Pengguna — ${editingUser.name}` : 'Tambah Pengguna Baru'}
        onClose={() => setUserModalOpen(false)}
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          {userFormError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{userFormError}</span>
            </div>
          )}

          {/* Quick-fill dari Data Pegawai (HRD) saat tambah user baru */}
          {!editingUser && unregisteredEmployees.length > 0 && (
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
              <label className="block text-[11px] font-bold text-emerald-900">
                Isi Cepat dari Data Pegawai (Opsional)
              </label>
              <select
                defaultValue=""
                onChange={(e) => handleSelectEmployeeTemplate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">— Pilih pegawai dari HRD untuk mengisi otomatis —</option>
                {unregisteredEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.position || emp.department}) — {emp.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Field label="Nama Lengkap">
            <input
              type="text"
              required
              value={userForm.name}
              onChange={(e) => setUserForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Contoh: Siti Rahma"
              className={inputCls}
            />
          </Field>

          <Field label="Email Akun Google">
            <input
              type="email"
              required
              disabled={Boolean(isEditingPrimaryOwner)}
              value={userForm.email}
              onChange={(e) => setUserForm((prev) => ({ ...prev, email: e.target.value }))}
              placeholder="nama@gmail.com"
              className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
            />
            {isEditingPrimaryOwner && (
              <span className="block text-[11px] text-amber-700 mt-1">
                Email Owner Utama dilindungi sistem dan tidak dapat diubah.
              </span>
            )}
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Username (untuk Login)">
              <input
                type="text"
                value={userForm.username}
                onChange={(e) => setUserForm((prev) => ({ ...prev, username: e.target.value }))}
                placeholder="Contoh: kasir1 / owner"
                className={inputCls}
              />
            </Field>

            <Field label={editingUser ? 'Password Baru (Opsional)' : 'Password Login'}>
              <input
                type="password"
                value={userForm.password}
                onChange={(e) => setUserForm((prev) => ({ ...prev, password: e.target.value }))}
                placeholder={editingUser ? 'Kosongkan jika tidak diubah' : 'Minimal 4 karakter'}
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Role / Jabatan Sistem">
              <select
                value={userForm.role}
                disabled={Boolean(isEditingPrimaryOwner)}
                onChange={(e) =>
                  setUserForm((prev) => ({ ...prev, role: e.target.value as UserRole }))
                }
                className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Status Akun">
              <select
                value={userForm.active ? 'active' : 'inactive'}
                disabled={Boolean(isEditingPrimaryOwner || isEditingSelf)}
                onChange={(e) =>
                  setUserForm((prev) => ({ ...prev, active: e.target.value === 'active' }))
                }
                className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
              >
                <option value="active">Aktif (Bisa Login)</option>
                <option value="inactive">Nonaktif (Diblokir)</option>
              </select>
            </Field>
          </div>

          {/* Preview Hak Akses Modul */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-600">
              Hak akses modul untuk role {ROLE_LABELS[userForm.role]}:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MODULE_LABELS.map((m) => {
                const allowed = previewPerms[m.key]
                return (
                  <span
                    key={m.key}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                      allowed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200/70 text-slate-400 line-through'
                    }`}
                  >
                    {m.label}
                  </span>
                )
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className={btnSecondary}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className={`${btnPrimary} !bg-emerald-600 hover:!bg-emerald-700`}
            >
              <Save className="w-4 h-4" />
              <span>{savingUser ? 'Menyimpan...' : editingUser ? 'Simpan Perubahan' : 'Tambah User'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
