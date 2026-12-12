import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Bluetooth,
  Building2,
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  Pencil,
  Printer,
  Receipt,
  RefreshCw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  DEFAULT_RECEIPT_SETTINGS,
  ROLE_LABELS,
} from '../data/seedData'
import { PortalUser, PrinterSettings, ReceiptSettings, RolePermissions, UserRole } from '../types'
import { formatDateTime, formatRupiah } from '../utils/format'
import {
  connectBluetoothPrinter,
  connectNativeBluetoothPrinter,
  createSampleReceipt,
  disconnectBluetoothPrinter,
  getConnectedBluetoothPrinterName,
  getEffectivePrinterSettings,
  isNativeAndroidApp,
  isWebBluetoothSupported,
  listNativeBluetoothPrinters,
  PairedBluetoothDevice,
  printReceipt,
  refreshNativeBluetoothStatus,
} from '../utils/printer'
import { btnPrimary, btnSecondary, Field, inputCls, Modal, StatCard, TabBar } from '../components/ui'
import { DevicePermissionsPanel } from '../components/DevicePermissionsPanel'

type SettingsTab = 'rbac' | 'business' | 'receipt' | 'printer' | 'permissions' | 'sheets'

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
    canAccess,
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

  const isFullSettings = canAccess('settings')
  const [rawTab, setTab] = useState<SettingsTab>(isFullSettings ? 'rbac' : 'printer')
  const tab: SettingsTab = isFullSettings ? rawTab : 'printer'
  const [clientId, setClientId] = useState(db.settings.googleClientId)
  const [scriptUrl, setScriptUrl] = useState(db.settings.appsScriptUrl)

  const [businessName, setBusinessName] = useState(db.settings.businessName)
  const [businessAddress, setBusinessAddress] = useState(db.settings.businessAddress)
  const [businessPhone, setBusinessPhone] = useState(db.settings.businessPhone)
  const [taxRate, setTaxRate] = useState(String(db.settings.taxRate))

  const [receiptForm, setReceiptForm] = useState<ReceiptSettings>({
    ...DEFAULT_RECEIPT_SETTINGS,
    ...(db.settings.receiptSettings || {}),
  })
  const [printerForm, setPrinterForm] = useState<PrinterSettings>(() =>
    getEffectivePrinterSettings(db.settings)
  )
  const [btConnectedName, setBtConnectedName] = useState<string | null>(() =>
    getConnectedBluetoothPrinterName()
  )
  const [btConnecting, setBtConnecting] = useState(false)
  const [testingPrint, setTestingPrint] = useState(false)
  const [nativeDevices, setNativeDevices] = useState<PairedBluetoothDevice[]>([])
  const [loadingNativeDevices, setLoadingNativeDevices] = useState(false)
  const nativeAndroid = isNativeAndroidApp()

  const isCloudSession = session?.mode === 'google' || session?.mode === 'password'

  // Sinkronkan form Pengaturan bila db.settings berubah setelah syncNow() atau Import JSON
  useEffect(() => {
    setClientId(db.settings.googleClientId)
    setScriptUrl(db.settings.appsScriptUrl)
    setBusinessName(db.settings.businessName)
    setBusinessAddress(db.settings.businessAddress)
    setBusinessPhone(db.settings.businessPhone)
    setTaxRate(String(db.settings.taxRate))
    setReceiptForm({
      ...DEFAULT_RECEIPT_SETTINGS,
      ...(db.settings.receiptSettings || {}),
    })
    setPrinterForm(getEffectivePrinterSettings(db.settings))
  }, [db.settings])

  useEffect(() => {
    if (!nativeAndroid) return
    let active = true
    refreshNativeBluetoothStatus().then((status) => {
      if (!active) return
      if (status.connected && status.name) {
        setBtConnectedName(status.name)
      }
    })
    return () => {
      active = false
    }
  }, [nativeAndroid])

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
        const matchUsername = (u.username || '').toLowerCase().includes(q)
        if (!matchName && !matchEmail && !matchUsername) return false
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
    const cleanPass = userForm.password.trim()
    if (cleanPass && cleanPass.length < 4) {
      setUserFormError('Password minimal 4 karakter.')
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
        businessName: businessName.trim() || 'HEEJOO X JEDA',
        businessAddress: businessAddress.trim(),
        businessPhone: businessPhone.trim(),
        taxRate: Math.max(0, Number(taxRate) || 0),
      })
      flashNotice('Profil bisnis berhasil diperbarui.')
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal menyimpan profil bisnis.', 'error')
    }
  }

  const handleSaveReceipt = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await updateSettings({ receiptSettings: receiptForm })
      flashNotice('Pengaturan struk berhasil disimpan.')
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan struk.', 'error')
    }
  }

  const handleSavePrinter = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await updateSettings({ printerSettings: printerForm })
      flashNotice('Pengaturan printer berhasil disimpan.')
    } catch (err) {
      flashNotice(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan printer.',
        'error'
      )
    }
  }

  const handleLoadNativePrinters = async () => {
    setLoadingNativeDevices(true)
    try {
      const devices = await listNativeBluetoothPrinters()
      setNativeDevices(devices)
      if (devices.length === 0) {
        flashNotice(
          'Belum ada perangkat Bluetooth terpasang. Pair printer WOYA di Pengaturan Bluetooth HP Anda terlebih dahulu.',
          'error'
        )
      }
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal membaca daftar Bluetooth.', 'error')
    } finally {
      setLoadingNativeDevices(false)
    }
  }

  const handleConnectNativePrinter = async (dev: PairedBluetoothDevice) => {
    setBtConnecting(true)
    try {
      const res = await connectNativeBluetoothPrinter(dev.address)
      setBtConnectedName(res.name)
      const next: PrinterSettings = {
        ...printerForm,
        connectionType: 'bluetooth',
        printerName: res.name,
        printerAddress: res.address,
      }
      setPrinterForm(next)
      try {
        localStorage.setItem('yulitiani_hub_printer_v1', JSON.stringify(next))
      } catch {
        // ignore
      }
      await updateSettings({ printerSettings: next })
      flashNotice(`Printer Bluetooth "${res.name}" berhasil terhubung!`)
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal menghubungkan printer.', 'error')
    } finally {
      setBtConnecting(false)
    }
  }

  const handleConnectBluetooth = async () => {
    setBtConnecting(true)
    try {
      const name = await connectBluetoothPrinter()
      setBtConnectedName(name)
      const next = { ...printerForm, connectionType: 'bluetooth' as const, printerName: name }
      setPrinterForm(next)
      await updateSettings({ printerSettings: next })
      flashNotice(`Printer Bluetooth "${name}" berhasil terhubung!`)
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal menghubungkan Bluetooth.', 'error')
    } finally {
      setBtConnecting(false)
    }
  }

  const handleDisconnectBluetooth = () => {
    disconnectBluetoothPrinter()
    setBtConnectedName(null)
    flashNotice('Koneksi printer Bluetooth diputuskan.')
  }

  const handleTestPrint = async () => {
    setTestingPrint(true)
    try {
      const mergedSettings = {
        ...db.settings,
        businessName,
        businessAddress,
        businessPhone,
        receiptSettings: receiptForm,
        printerSettings: printerForm,
      }
      await printReceipt(createSampleReceipt(mergedSettings), mergedSettings, {
        ignoreLocalOverride: true,
      })
      flashNotice('Perintah tes cetak struk berhasil dikirim!')
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal tes cetak struk.', 'error')
    } finally {
      setTestingPrint(false)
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
      <TabBar
        tabs={[
          ...(isFullSettings
            ? [
                { key: 'rbac' as SettingsTab, label: 'Pengguna & Hak Akses', icon: <Shield className="w-4 h-4" /> },
                { key: 'business' as SettingsTab, label: 'Profil Bisnis', icon: <Building2 className="w-4 h-4" /> },
                { key: 'receipt' as SettingsTab, label: 'Pengaturan Struk', icon: <Receipt className="w-4 h-4" /> },
                { key: 'permissions' as SettingsTab, label: 'Izin Perangkat', icon: <ShieldCheck className="w-4 h-4" /> },
              ]
            : []),
          { key: 'printer' as SettingsTab, label: 'Pengaturan Printer', icon: <Printer className="w-4 h-4" /> },
          ...(isFullSettings
            ? [
                {
                  key: 'sheets' as SettingsTab,
                  label: 'Google Sheets & Backup',
                  icon: <Cloud className="w-4 h-4" />,
                },
              ]
            : []),
        ]}
        active={tab}
        onChange={setTab}
      />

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
          <div className="premium-card rounded-3xl p-5 space-y-4">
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
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0 shadow-xs"
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah User</span>
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div className="col-span-2 sm:col-span-6 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama atau email pengguna..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="col-span-1 sm:col-span-3">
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
              <div className="col-span-1 sm:col-span-3">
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

            {/* Mobile Card List — Daftar Pengguna (< md) */}
            <div className="md:hidden space-y-2.5">
              {filteredUsers.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Tidak ada pengguna yang cocok dengan filter pencarian.
                </div>
              ) : (
                filteredUsers.map((u) => {
                  const isPrimaryOwner = u.email.toLowerCase() === PRIMARY_OWNER_EMAIL
                  const isSelf = u.email.toLowerCase() === session?.user.email.toLowerCase()
                  const lockStatus = isPrimaryOwner || isSelf

                  return (
                    <div
                      key={u.id}
                      className={`rounded-2xl border border-slate-200/85 p-3.5 space-y-2.5 ${
                        u.active ? 'bg-slate-50/50' : 'bg-slate-100/70 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                              u.active
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {u.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{u.name}</span>
                              {isPrimaryOwner && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9.5px] font-bold">
                                  Owner Utama
                                </span>
                              )}
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[9.5px] font-bold">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {u.email}
                              {u.username ? ` • @${u.username}` : ''}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={lockStatus}
                          onClick={() => handleToggleUserActive(u)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                            u.active
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-200 text-slate-600'
                          } ${lockStatus ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.active ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {u.active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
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
                          className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold disabled:opacity-60"
                        >
                          {ALL_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditUserModal(u)}
                            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 cursor-pointer"
                            title="Edit pengguna"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            disabled={lockStatus}
                            className="p-2 rounded-xl bg-rose-50 text-rose-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            title="Hapus pengguna"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            {/* Desktop Users Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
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
          <div className="premium-card rounded-3xl p-4 sm:p-5">
            <h3 className="font-bold text-slate-900 mb-1">Matriks Hak Akses per Role</h3>
            <p className="text-xs text-slate-500 mb-4">
              Atur modul mana saja yang dapat dibuka oleh masing-masing role. Perubahan berlaku
              langsung di aplikasi dan diverifikasi di server Google Apps Script.
            </p>

            {/* Mobile Card List — RBAC (< md) */}
            <div className="md:hidden space-y-2.5">
              {ALL_ROLES.map((role) => {
                const p = db.settings.rolePermissions[role]
                return (
                  <div
                    key={role}
                    className="rounded-2xl border border-slate-200/85 bg-slate-50/50 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900 text-xs">
                        {ROLE_LABELS[role]}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 text-[10px] font-bold">
                        {userStats.byRole[role]} user
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {MODULE_LABELS.map((mod) => {
                        const checked = role === 'owner' ? true : p[mod.key]
                        return (
                          <label
                            key={mod.key}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-[11px] font-semibold transition ${
                              checked
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-white border-slate-200 text-slate-600'
                            } ${role === 'owner' ? 'opacity-70' : 'cursor-pointer'}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={role === 'owner'}
                              onChange={() => handleTogglePermission(role, mod.key)}
                              className="w-4 h-4 rounded accent-emerald-600 shrink-0"
                            />
                            <span className="truncate">{mod.label}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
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
          className="premium-card rounded-3xl p-5 max-w-2xl space-y-4"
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

      {/* TAB 3: PENGATURAN STRUK */}
      {tab === 'receipt' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveReceipt}
            className="lg:col-span-7 premium-card rounded-3xl p-5 space-y-4"
          >
            <div>
              <h3 className="font-bold text-slate-900">Pengaturan Tampilan Struk</h3>
              <p className="text-xs text-slate-500">
                Sesuaikan header, footer, logo, dan detail informasi yang tercetak pada struk kasir.
              </p>
            </div>

            <Field label="Tagline / Sub-Header Struk">
              <input
                type="text"
                value={receiptForm.headerText}
                onChange={(e) => setReceiptForm((p) => ({ ...p, headerText: e.target.value }))}
                placeholder="Contoh: Fresh Salad & Artisan Coffee"
                className={inputCls}
              />
            </Field>

            <Field label="Pesan Footer (Ucapan Terima Kasih)">
              <input
                type="text"
                value={receiptForm.footerText}
                onChange={(e) => setReceiptForm((p) => ({ ...p, footerText: e.target.value }))}
                placeholder="Terima kasih atas kunjungan Anda!"
                className={inputCls}
              />
            </Field>

            <Field label="Info Tambahan di Bawah Struk (Sosmed / WiFi / Catatan)">
              <textarea
                rows={2}
                value={receiptForm.extraInfo}
                onChange={(e) => setReceiptForm((p) => ({ ...p, extraInfo: e.target.value }))}
                placeholder="Contoh: IG: @heejoo.jeda | WiFi: heejoo123"
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {(
                [
                  { key: 'showLogo', label: 'Tampilkan Logo di Atas Struk' },
                  { key: 'showCashier', label: 'Tampilkan Nama Kasir' },
                  { key: 'showOrderInfo', label: 'Tampilkan Tipe (Dine In/Take Away) & Meja' },
                  { key: 'showItemNotes', label: 'Tampilkan Catatan per Menu' },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={receiptForm[opt.key]}
                    onChange={(e) =>
                      setReceiptForm((p) => ({ ...p, [opt.key]: e.target.checked }))
                    }
                    className="w-4 h-4 rounded accent-emerald-600"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan Struk</span>
              </button>
              <button
                type="button"
                disabled={testingPrint}
                onClick={handleTestPrint}
                className={btnSecondary}
              >
                <Printer className="w-4 h-4" />
                <span>{testingPrint ? 'Mencetak...' : 'Tes Cetak Struk'}</span>
              </button>
            </div>
          </form>

          {/* Live Preview Struk */}
          <div className="lg:col-span-5 bg-slate-100 rounded-2xl border border-slate-200 p-5 flex flex-col items-center">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
              Live Preview Struk ({printerForm.paperWidth.toUpperCase()})
            </div>
            <div
              className={`bg-white text-slate-900 rounded-2xl shadow-md p-5 font-mono text-[11px] w-full ${
                printerForm.paperWidth === '58mm' ? 'max-w-[260px]' : 'max-w-[330px]'
              }`}
            >
              <div className="text-center space-y-1">
                {receiptForm.showLogo && (
                  <img
                    src="/icon-heejoo-jeda.png"
                    alt="Logo"
                    className="w-10 h-10 object-contain mx-auto mb-1"
                  />
                )}
                <div className="font-extrabold text-sm">{businessName || 'Heejoo Jeda'}</div>
                {receiptForm.headerText && (
                  <div className="text-[10px] text-slate-500">{receiptForm.headerText}</div>
                )}
                <div className="text-[10px] text-slate-500">
                  {businessAddress} {businessPhone ? `• ${businessPhone}` : ''}
                </div>
              </div>
              <div className="border-t border-dashed border-slate-300 my-2.5" />
              <div className="space-y-0.5 text-[10.5px]">
                <div className="flex justify-between">
                  <span>No. Nota</span>
                  <strong>INV-2026-0001</strong>
                </div>
                {receiptForm.showCashier && (
                  <div className="flex justify-between">
                    <span>Kasir</span>
                    <span>{session?.user.name || 'Kasir'}</span>
                  </div>
                )}
                {receiptForm.showOrderInfo && (
                  <div className="flex justify-between">
                    <span>Tipe</span>
                    <span>Dine In (Meja 01)</span>
                  </div>
                )}
              </div>
              <div className="border-t border-dashed border-slate-300 my-2.5" />
              <div className="space-y-1.5">
                <div>
                  <div className="font-bold">[HEEJOO] HEEJOO ROLL</div>
                  <div className="flex justify-between">
                    <span>1 x {formatRupiah(40000)}</span>
                    <strong>{formatRupiah(40000)}</strong>
                  </div>
                  {receiptForm.showItemNotes && (
                    <div className="text-[9.5px] text-slate-500">Cat: Saus terpisah</div>
                  )}
                </div>
                <div>
                  <div className="font-bold">[JEDA] ES TEH</div>
                  <div className="flex justify-between">
                    <span>2 x {formatRupiah(8000)}</span>
                    <strong>{formatRupiah(16000)}</strong>
                  </div>
                </div>
              </div>
              <div className="border-t border-dashed border-slate-300 my-2.5" />
              <div className="flex justify-between font-extrabold text-xs">
                <span>TOTAL</span>
                <span>{formatRupiah(56000)}</span>
              </div>
              <div className="flex justify-between text-[10.5px] mt-1">
                <span>Tunai</span>
                <span>{formatRupiah(100000)}</span>
              </div>
              <div className="flex justify-between text-[10.5px] font-bold">
                <span>Kembalian</span>
                <span>{formatRupiah(44000)}</span>
              </div>
              <div className="border-t border-dashed border-slate-300 my-2.5" />
              <div className="text-center text-[10px] text-slate-600 space-y-1">
                {receiptForm.footerText && <div>{receiptForm.footerText}</div>}
                {receiptForm.extraInfo && (
                  <div className="whitespace-pre-line text-slate-500">{receiptForm.extraInfo}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PENGATURAN PRINTER */}
      {tab === 'printer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSavePrinter}
            className="lg:col-span-8 premium-card rounded-3xl p-5 space-y-5"
          >
            <div>
              <h3 className="font-bold text-slate-900">Pengaturan Printer Kasir (Thermal &amp; Umum)</h3>
              <p className="text-xs text-slate-500">
                Atur metode koneksi printer, ukuran kertas thermal, jumlah salinan, dan cetak
                otomatis setelah transaksi.
              </p>
            </div>

            {/* Mode Koneksi */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Mode Koneksi Printer
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setPrinterForm((p) => ({ ...p, connectionType: 'rawbt' }))}
                  className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                    printerForm.connectionType === 'rawbt'
                      ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs text-slate-900">
                    <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>RawBT Android (Bluetooth Classic)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    <strong>Paling stabil di HP Android.</strong> Mendukung 99% printer thermal
                    58mm/80mm (Eppos, Panda, VSC, Kassen, Xprinter, RPP02N).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPrinterForm((p) => ({ ...p, connectionType: 'bluetooth' }))}
                  className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                    printerForm.connectionType === 'bluetooth'
                      ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs text-slate-900">
                    <Bluetooth className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>
                      {nativeAndroid
                        ? 'Bluetooth Classic Native (Langsung WOYA)'
                        : 'Web Bluetooth (BLE)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {nativeAndroid ? (
                      <>
                        <strong>Mode APK Native.</strong> Konek langsung ke printer Bluetooth Classic
                        (WOYA 58mm, RPP02N, Eppos, Xprinter) tanpa RawBT.
                      </>
                    ) : (
                      <>
                        Khusus printer thermal yang mendukung <strong>BLE (Dual-Mode)</strong> via
                        Chrome Android / Windows (tidak didukung Safari iPhone).
                      </>
                    )}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPrinterForm((p) => ({ ...p, connectionType: 'browser' }))}
                  className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                    printerForm.connectionType === 'browser'
                      ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs text-slate-900">
                    <Printer className="w-4 h-4 text-[#007D85] shrink-0" />
                    <span>Dialog Print Browser (iOS / USB / WiFi)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Cocok untuk <strong>iPhone/iPad (AirPrint)</strong> dan Laptop Windows/Mac
                    (printer USB/WiFi/OS).
                  </p>
                </button>
              </div>
            </div>

            {/* Panduan Cepat RawBT Android */}
            {printerForm.connectionType === 'rawbt' && (
              <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2 text-xs text-emerald-950">
                <div className="font-bold flex items-center justify-between gap-2 flex-wrap">
                  <span>Cara Pakai RawBT di HP Android (Sekali Setup)</span>
                  <a
                    href="https://play.google.com/store/apps/details?id=ru.a402d.rawbtprinter"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                  >
                    <span>Unduh RawBT di Play Store</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-emerald-900">
                  <li>Pasangkan (Pair) printer thermal di <strong>Pengaturan Bluetooth HP Android</strong> (PIN umum: <code>0000</code> atau <code>1234</code>).</li>
                  <li>Buka aplikasi <strong>RawBT</strong> → pilih metode <strong>Bluetooth</strong> → pilih nama printer Anda → tes cetak di RawBT.</li>
                  <li>Klik <strong>Simpan Pengaturan Printer</strong> di bawah lalu klik <strong>Tes Cetak Struk</strong> — struk langsung tercetak otomatis!</li>
                </ol>
              </div>
            )}

            {/* Panel Koneksi Bluetooth (Native Android Classic / Web BLE) */}
            {printerForm.connectionType === 'bluetooth' && (
              <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-sky-950">
                      Status Printer Bluetooth{nativeAndroid ? ' Classic Native' : ' BLE'}:{' '}
                      {btConnectedName ? (
                        <span className="text-emerald-700">Terhubung ({btConnectedName})</span>
                      ) : (
                        <span className="text-amber-700">
                          Belum terhubung{printerForm.printerName ? ` (Terakhir: ${printerForm.printerName})` : ''}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-sky-900/80 mt-0.5">
                      {nativeAndroid
                        ? 'Pastikan printer WOYA sudah di-pair di Pengaturan Bluetooth HP, lalu pilih dari daftar di bawah.'
                        : isWebBluetoothSupported()
                        ? 'Pastikan Bluetooth & Lokasi (GPS) HP aktif. Jika printer tidak muncul saat scan, berarti printer bertipe Bluetooth Classic — gunakan mode RawBT Android atau versi APK.'
                        : 'Browser ini tidak mendukung Web Bluetooth (Safari/Chrome iPhone memblokir Web Bluetooth). Gunakan mode Dialog Print Browser atau RawBT di Android.'}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {nativeAndroid ? (
                      <button
                        type="button"
                        disabled={loadingNativeDevices || btConnecting}
                        onClick={handleLoadNativePrinters}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Bluetooth className="w-3.5 h-3.5" />
                        <span>
                          {loadingNativeDevices ? 'Memuat...' : 'Pilih Printer Terpasang'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={btConnecting || !isWebBluetoothSupported()}
                        onClick={handleConnectBluetooth}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Bluetooth className="w-3.5 h-3.5" />
                        <span>{btConnecting ? 'Mencari...' : 'Hubungkan Printer'}</span>
                      </button>
                    )}
                    {btConnectedName && (
                      <button
                        type="button"
                        onClick={handleDisconnectBluetooth}
                        className={btnSecondary}
                      >
                        Putuskan
                      </button>
                    )}
                  </div>
                </div>

                {nativeAndroid && nativeDevices.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-sky-200">
                    <div className="text-[11px] font-bold text-sky-950">
                      Perangkat Bluetooth Terpasang di HP ({nativeDevices.length}):
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {nativeDevices.map((dev) => {
                        const isSelected = printerForm.printerAddress === dev.address
                        return (
                          <button
                            key={dev.address}
                            type="button"
                            disabled={btConnecting}
                            onClick={() => handleConnectNativePrinter(dev)}
                            className={`text-left p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition ${
                              isSelected
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                                : 'bg-white border-sky-200 hover:bg-sky-50 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-bold truncate">{dev.name}</div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                {dev.address}
                              </div>
                            </div>
                            <span className="px-2 py-1 rounded-lg bg-sky-600 text-white text-[10px] font-bold shrink-0">
                              {btConnecting ? '...' : 'Hubungkan'}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Ukuran Kertas & Jumlah Salinan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Ukuran Kertas Struk">
                <select
                  value={printerForm.paperWidth}
                  onChange={(e) =>
                    setPrinterForm((p) => ({
                      ...p,
                      paperWidth: e.target.value as PrinterSettings['paperWidth'],
                    }))
                  }
                  className={inputCls}
                >
                  <option value="58mm">Thermal 58mm (Printer Mini / Bluetooth)</option>
                  <option value="80mm">Thermal 80mm (Printer Kasir Meja)</option>
                  <option value="a4">Kertas Standar (A4 / Printer Biasa)</option>
                </select>
              </Field>

              <Field label="Jumlah Salinan Cetak (Copies)">
                <select
                  value={printerForm.copies}
                  onChange={(e) =>
                    setPrinterForm((p) => ({ ...p, copies: Number(e.target.value) || 1 }))
                  }
                  className={inputCls}
                >
                  <option value={1}>1 Salinan (Pelanggan saja)</option>
                  <option value={2}>2 Salinan (Pelanggan + Arsip/Dapur)</option>
                </select>
              </Field>
            </div>

            <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={printerForm.autoPrint}
                onChange={(e) => setPrinterForm((p) => ({ ...p, autoPrint: e.target.checked }))}
                className="w-4 h-4 rounded accent-emerald-600"
              />
              <span>
                <strong>Auto-Print</strong> — langsung cetak struk otomatis segera setelah tombol
                Bayar ditekan di Kasir POS
              </span>
            </label>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan Printer</span>
              </button>
              <button
                type="button"
                disabled={testingPrint}
                onClick={handleTestPrint}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Printer className="w-4 h-4" />
                <span>{testingPrint ? 'Mencetak...' : 'Tes Cetak Struk'}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-2.5 text-xs text-emerald-950">
            <h4 className="font-bold text-sm">Panduan Printer Android &amp; iPhone</h4>
            <ul className="list-disc list-inside space-y-1.5 text-emerald-900/90 leading-relaxed">
              <li>
                <strong>HP Android + Printer Bluetooth Classic (Eppos, Panda, VSC, Kassen, RPP02N, Xprinter)</strong>:
                gunakan mode <em>RawBT Android</em> agar langsung terhubung tanpa kendala BLE.
              </li>
              <li>
                <strong>HP iPhone / iPad (iOS)</strong>: Safari &amp; Chrome iOS memblokir Web
                Bluetooth. Gunakan mode <em>Dialog Print Browser (AirPrint)</em> atau tombol{' '}
                <strong>Bagikan ke App Printer</strong> pada struk transaksi (kompatibel dengan app
                seperti <em>Thermer</em> / <em>Bluetooth Thermal Printer</em>), atau buka aplikasi di{' '}
                <em>Bluefy Browser</em> untuk printer BLE.
              </li>
              <li>
                <strong>Laptop Windows</strong>: gunakan <em>Dialog Print Browser</em> (matikan
                Header/Footer di dialog print).
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB: IZIN PERANGKAT */}
      {tab === 'permissions' && (
        <div className="max-w-3xl premium-card rounded-3xl p-5">
          <DevicePermissionsPanel />
        </div>
      )}

      {/* TAB 5: GOOGLE SHEETS */}
      {tab === 'sheets' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <div className="premium-card rounded-3xl p-5 space-y-4">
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
                    isCloudSession
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isCloudSession ? 'Terhubung' : 'Mode Lokal'}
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
                    {isCloudSession
                      ? 'Hubungkan Ulang Google'
                      : 'Login & Hubungkan Google Sheets'}
                  </span>
                </button>
                {isCloudSession && (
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
            <div className="premium-card rounded-3xl p-5 space-y-4">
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
                disabled={Boolean(isEditingPrimaryOwner || isEditingSelf)}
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
