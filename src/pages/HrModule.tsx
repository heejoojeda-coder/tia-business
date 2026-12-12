import React, { useEffect, useState } from 'react'
import {
  Award,
  Banknote,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Camera,
  Clock,
  FileEdit,
  LayoutDashboard,
  Link2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ROLE_LABELS } from '../data/seedData'
import { AttendanceStatus, Employee, EmployeeStatus, PayrollRecord } from '../types'
import { exportToCsv, formatDate, formatRupiah, getCurrentMonthISO, getTodayISO } from '../utils/format'
import { formatDistance } from '../utils/geo'
import {
  evaluateClockIn,
  evaluateClockOut,
  formatDurationMinutes,
  formatShortDuration,
  resolveEmployeeSchedule,
  SHIFT_PRESETS,
} from '../utils/workSchedule'
import { btnPrimary, btnSecondary, Field, inputCls, Modal, StatCard, TabBar } from '../components/ui'
import { ClockInOutPanel } from '../components/hr/ClockInOutPanel'
import { LeaveRequestsTab } from '../components/hr/LeaveRequestsTab'
import { AttendanceCorrectionsTab } from '../components/hr/AttendanceCorrectionsTab'
import { HrDashboardTab } from '../components/hr/HrDashboardTab'
import { EmployeePerformanceTab } from '../components/hr/EmployeePerformanceTab'
import { ShiftScheduleTab } from '../components/hr/ShiftScheduleTab'

type HrTab = 'dashboard' | 'employees' | 'shifts' | 'attendance' | 'leaves' | 'corrections' | 'performance' | 'payroll'

const ATT_STATUSES: AttendanceStatus[] = ['Hadir', 'Terlambat', 'Izin', 'Cuti', 'Sakit', 'Alpha']

const ATT_COLORS: Record<AttendanceStatus, string> = {
  Hadir: 'bg-emerald-600 text-white border-emerald-600',
  Terlambat: 'bg-amber-500 text-white border-amber-500',
  Izin: 'bg-sky-500 text-white border-sky-500',
  Cuti: 'bg-teal-600 text-white border-teal-600',
  Sakit: 'bg-violet-500 text-white border-violet-500',
  Alpha: 'bg-rose-600 text-white border-rose-600',
}

const emptyEmployee: Omit<Employee, 'id'> = {
  nip: '',
  nik: '',
  name: '',
  birthPlace: '',
  birthDate: '',
  gender: 'PEREMPUAN',
  address: '',
  religion: '',
  maritalStatus: '',
  email: '',
  linkedUserId: '',
  phone: '',
  department: 'Operasional',
  position: '',
  joinDate: getTodayISO(),
  baseSalary: 0,
  allowance: 0,
  status: 'Aktif',
  workStartTime: '',
  workEndTime: '',
}

const KTP_EMPLOYEES: Omit<Employee, 'id'>[] = [
  {
    nip: 'EMP-001',
    nik: '5315034209010005',
    name: 'INGRIDA SURYANI LUNDAM',
    birthPlace: 'POPO',
    birthDate: '2001-09-02',
    gender: 'PEREMPUAN',
    address: 'TADO RAJONG, RT 022/RW 007, WATU TIRI, LEMBOR SELATAN, KAB. MANGGARAI BARAT, NTT',
    religion: 'KATHOLIK',
    maritalStatus: 'BELUM KAWIN',
    email: '',
    linkedUserId: '',
    phone: '',
    department: 'Operasional',
    position: 'Staf Operasional',
    joinDate: getTodayISO(),
    baseSalary: 0,
    allowance: 0,
    status: 'Aktif',
  },
  {
    nip: 'EMP-002',
    nik: '5310014509000003',
    name: 'AFRIANA SANUR',
    birthPlace: 'MENDO',
    birthDate: '2000-09-05',
    gender: 'PEREMPUAN',
    address: 'MENDO, RT 001/RW 001, GOLO MENDO, WAE RII, KAB. MANGGARAI, NTT',
    religion: 'KATHOLIK',
    maritalStatus: 'BELUM KAWIN',
    email: '',
    linkedUserId: '',
    phone: '',
    department: 'Operasional',
    position: 'Staf Operasional',
    joinDate: getTodayISO(),
    baseSalary: 0,
    allowance: 0,
    status: 'Aktif',
  },
  {
    nip: 'EMP-003',
    nik: '5315055904020001',
    name: 'TRIFONIA EFIT',
    birthPlace: 'KACA',
    birthDate: '2003-04-19',
    gender: 'PEREMPUAN',
    address: 'TONTOL, RT 006/RW 003, SEMANG, WELAK, KAB. MANGGARAI BARAT, NTT',
    religion: 'KATHOLIK',
    maritalStatus: 'KAWIN',
    email: '',
    linkedUserId: '',
    phone: '',
    department: 'Operasional',
    position: 'Staf Operasional',
    joinDate: getTodayISO(),
    baseSalary: 0,
    allowance: 0,
    status: 'Aktif',
  },
  {
    nip: 'EMP-004',
    nik: '5310055112010007',
    name: 'MARIA DELIANA ABUNG',
    birthPlace: 'WOA',
    birthDate: '2000-12-11',
    gender: 'PEREMPUAN',
    address: 'PONG MELENG, RT 007/RW 001, MOCOK, SATAR MESE, KAB. MANGGARAI, NTT',
    religion: 'KATHOLIK',
    maritalStatus: 'KAWIN',
    email: '',
    linkedUserId: '',
    phone: '',
    department: 'Operasional',
    position: 'Staf Operasional',
    joinDate: getTodayISO(),
    baseSalary: 0,
    allowance: 0,
    status: 'Aktif',
  },
]

interface HrModuleProps {
  activeSubPage?: string
  onNavigateSubPage?: (subKey: string) => void
}

export const HrModule: React.FC<HrModuleProps> = ({ activeSubPage, onNavigateSubPage }) => {
  const {
    db,
    canAccess,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    addUser,
    upsertAttendance,
    generatePayrollForPeriod,
    updatePayroll,
    markPayrollPaid,
  } = useApp()
  const [localTab, setLocalTab] = useState<HrTab>('dashboard')
  const tab: HrTab = (activeSubPage as HrTab) || localTab
  const setTab = (next: HrTab) => {
    setLocalTab(next)
    onNavigateSubPage?.(next)
  }

  // Employees
  const [search, setSearch] = useState('')
  const [empModal, setEmpModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<Omit<Employee, 'id'>>(emptyEmployee)
  const [importingKtp, setImportingKtp] = useState(false)

  // Attendance
  const [attDate, setAttDate] = useState(getTodayISO())
  const [photoPreview, setPhotoPreview] = useState<{
    title: string
    photo: string
    time?: string
    distance?: number
    lat?: number
    lng?: number
  } | null>(null)

  const pendingLeavesCount = (db.leaveRequests || []).filter((r) => r.status === 'Menunggu').length
  const pendingCorrectionsCount = (db.attendanceCorrections || []).filter(
    (r) => r.status === 'Menunggu'
  ).length
  const pendingSwapsCount = (db.shiftSwapRequests || []).filter((r) => r.status === 'Menunggu').length

  // Payroll
  const [period, setPeriod] = useState(getCurrentMonthISO())
  const [payAccount, setPayAccount] = useState(
    db.financeAccounts.find((a) => a.type === 'bank')?.id || db.financeAccounts[0]?.id || ''
  )
  const [payingId, setPayingId] = useState<string | null>(null)
  const [payrollDrafts, setPayrollDrafts] = useState<
    Record<string, { bonus?: string; deduction?: string }>
  >({})
  const [slip, setSlip] = useState<PayrollRecord | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Sinkronkan payAccount jika daftar akun keuangan dimuat belakangan (pasca sync Cloud)
  useEffect(() => {
    if (db.financeAccounts.length === 0) return
    setPayAccount((prev) => {
      if (prev && db.financeAccounts.some((a) => a.id === prev)) return prev
      return db.financeAccounts.find((a) => a.type === 'bank')?.id || db.financeAccounts[0].id
    })
  }, [db.financeAccounts])

  const commitPayrollField = async (
    p: PayrollRecord,
    field: 'bonus' | 'deduction',
    rawValue: string
  ) => {
    setPayrollDrafts((prev) => {
      const entry = prev[p.id]
      if (!entry) return prev
      const nextEntry = { ...entry }
      delete nextEntry[field]
      const copy = { ...prev }
      if (Object.keys(nextEntry).length === 0) delete copy[p.id]
      else copy[p.id] = nextEntry
      return copy
    })
    const num = Math.max(0, Number(rawValue) || 0)
    if (num === p[field]) return
    try {
      await updatePayroll(p.id, { [field]: num })
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Gagal memperbarui komponen gaji.')
    }
  }

  const handlePayPayroll = async (p: PayrollRecord) => {
    if (payingId === p.id) return
    const effectiveAcc =
      (payAccount && db.financeAccounts.some((a) => a.id === payAccount)
        ? payAccount
        : db.financeAccounts.find((a) => a.type === 'bank')?.id || db.financeAccounts[0]?.id) || ''
    if (!effectiveAcc) {
      flash('Akun kas/bank belum tersedia. Tambahkan akun keuangan terlebih dahulu.')
      return
    }
    if (
      !window.confirm(
        `Bayar gaji ${empName(p.employeeId)} sebesar ${formatRupiah(
          p.netSalary
        )}? Transaksi akan tercatat otomatis di modul Keuangan.`
      )
    ) {
      return
    }
    setPayingId(p.id)
    try {
      await markPayrollPaid(p.id, effectiveAcc)
      flash('Gaji dibayar & tercatat sebagai pengeluaran di modul Keuangan.')
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Gagal memproses pembayaran gaji.')
    } finally {
      setPayingId(null)
    }
  }

  const empName = (id: string) => db.employees.find((e) => e.id === id)?.name || '-'
  const departments = Array.from(new Set(db.employees.map((e) => e.department)))

  const filteredEmployees = db.employees.filter(
    (e) =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.nip.toLowerCase().includes(search.toLowerCase()) ||
      (e.nik || '').toLowerCase().includes(search.toLowerCase()) ||
      (e.linkedUserId || '').toLowerCase().includes(search.toLowerCase()) ||
      e.position.toLowerCase().includes(search.toLowerCase())
  )

  const missingKtpEmployees = KTP_EMPLOYEES.filter(
    (k) =>
      !db.employees.some(
        (e) =>
          (e.nik && e.nik === k.nik) ||
          e.name.trim().toLowerCase() === k.name.trim().toLowerCase()
      )
  )

  const handleImportKtpEmployees = async () => {
    if (importingKtp || missingKtpEmployees.length === 0) return
    setImportingKtp(true)
    try {
      for (const emp of missingKtpEmployees) {
        await addEmployee(emp)
      }
      flash(`${missingKtpEmployees.length} data karyawan dari KTP berhasil disimpan ke database!`)
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Gagal menyimpan data karyawan KTP.')
    } finally {
      setImportingKtp(false)
    }
  }

  const findLinkedPortalUser = (emp: Employee) => {
    const key = (emp.linkedUserId || emp.email || '').trim().toLowerCase()
    if (!key) return null
    return (
      db.users.find(
        (u) =>
          u.email.trim().toLowerCase() === key ||
          (u.username && u.username.trim().toLowerCase() === key)
      ) || null
    )
  }

  const handleActivatePortalAccount = async (emp: Employee) => {
    const email = (emp.linkedUserId || emp.email || '').trim().toLowerCase()
    if (!email || !email.includes('@')) {
      flash('Isi User ID (alamat email) pada data pegawai terlebih dahulu.')
      return
    }
    try {
      await addUser({
        name: emp.name,
        email,
        username: email.split('@')[0],
        role: 'kasir',
        active: true,
      })
      flash(`Akun login untuk ${emp.name} (${email}) berhasil dibuat dengan role Kasir.`)
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Gagal membuat akun login.')
    }
  }

  const openForm = (emp?: Employee) => {
    if (emp) {
      const { id, ...rest } = emp
      setEditingId(id)
      setForm({ ...emptyEmployee, ...rest })
    } else {
      const maxNum = db.employees.reduce((max, item) => {
        const m = /^EMP-(\d+)$/i.exec((item.nip || '').trim())
        return m ? Math.max(max, Number(m[1])) : max
      }, db.employees.length)
      setEditingId(null)
      setForm({ ...emptyEmployee, nip: `EMP-${String(maxNum + 1).padStart(3, '0')}` })
    }
    setEmpModal(true)
  }

  const saveEmployee = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanLinked = (form.linkedUserId || '').trim().toLowerCase()
    const payload: Omit<Employee, 'id'> = {
      ...form,
      linkedUserId: cleanLinked,
      email: (form.email || cleanLinked).trim().toLowerCase(),
      workStartTime: (form.workStartTime || '').trim(),
      workEndTime: (form.workEndTime || '').trim(),
    }
    try {
      if (editingId) await updateEmployee(editingId, payload)
      else await addEmployee(payload)
      setEmpModal(false)
      flash('Data pegawai berhasil disimpan.')
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Gagal menyimpan data pegawai.')
    }
  }

  const activeEmployees = db.employees.filter((e) => e.status !== 'Nonaktif')
  const dayAttendance = db.attendance.filter((a) => a.date === attDate)
  const periodPayroll = db.payrolls.filter((p) => p.period === period)

  const flash = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), 3500)
  }

  const nowTime = () => {
    const d = new Date()
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }

  // Monthly attendance recap
  const monthAtt = db.attendance.filter((a) => a.date.startsWith(attDate.slice(0, 7)))

  return (
    <div className="space-y-5">
      <div className="hidden md:block">
        <TabBar
          tabs={[
            { key: 'dashboard', label: 'Dashboard HRD', icon: <LayoutDashboard className="w-4 h-4" /> },
            { key: 'employees', label: 'Data Pegawai', icon: <Users className="w-4 h-4" /> },
            {
              key: 'shifts',
              label: pendingSwapsCount > 0 ? `Jadwal Shift (${pendingSwapsCount})` : 'Jadwal Shift',
              icon: <CalendarDays className="w-4 h-4" />,
            },
            { key: 'attendance', label: 'Absensi', icon: <CalendarCheck className="w-4 h-4" /> },
            {
              key: 'leaves',
              label: pendingLeavesCount > 0 ? `Izin & Cuti (${pendingLeavesCount})` : 'Izin & Cuti',
              icon: <CalendarOff className="w-4 h-4" />,
            },
            {
              key: 'corrections',
              label:
                pendingCorrectionsCount > 0
                  ? `Koreksi Absen (${pendingCorrectionsCount})`
                  : 'Koreksi Absen',
              icon: <FileEdit className="w-4 h-4" />,
            },
            { key: 'performance', label: 'Performa & Penjualan', icon: <Award className="w-4 h-4" /> },
            { key: 'payroll', label: 'Penggajian', icon: <Banknote className="w-4 h-4" /> },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-medium">
          {notice}
        </div>
      )}

      {/* ===== HR DASHBOARD ===== */}
      {tab === 'dashboard' && (
        <HrDashboardTab activeEmployees={activeEmployees} onNavigateTab={setTab} />
      )}

      {/* ===== EMPLOYEES ===== */}
      {tab === 'employees' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
            <StatCard label="Total Pegawai" value={`${db.employees.length}`} />
            <StatCard label="Aktif" value={`${db.employees.filter((e) => e.status === 'Aktif').length}`} tone="text-emerald-600" />
            <StatCard label="Cuti" value={`${db.employees.filter((e) => e.status === 'Cuti').length}`} tone="text-amber-600" />
            <StatCard
              label="Gaji + Tunjangan"
              value={formatRupiah(activeEmployees.reduce((s, e) => s + e.baseSalary + e.allowance, 0))}
            />
          </div>

          {missingKtpEmployees.length > 0 && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-emerald-900">
                  {missingKtpEmployees.length} Data Karyawan dari KTP Siap Disimpan
                </div>
                <div className="text-[11px] text-emerald-800 mt-0.5">
                  {missingKtpEmployees.map((k) => `${k.name} (NIK ${k.nik})`).join(' • ')}
                </div>
              </div>
              <button
                type="button"
                disabled={importingKtp}
                onClick={handleImportKtpEmployees}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>{importingKtp ? 'Menyimpan...' : 'Simpan ke Database'}</span>
              </button>
            </div>
          )}

          <div className="premium-card rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, NIP, jabatan..." className={`${inputCls} pl-9`} />
              </div>
              <div className="flex gap-2">
                <button
                  className={btnSecondary}
                  onClick={() =>
                    exportToCsv(
                      'data-pegawai.csv',
                      ['NIP', 'Nama', 'Email', 'Telepon', 'Departemen', 'Jabatan', 'Jam Masuk', 'Jam Pulang', 'Tgl Masuk', 'Gaji Pokok', 'Tunjangan', 'Status'],
                      db.employees.map((e) => {
                        const sch = resolveEmployeeSchedule(e, db.settings.attendanceSettings)
                        return [e.nip, e.name, e.email, e.phone, e.department, e.position, sch.workStartTime, sch.workEndTime, e.joinDate, e.baseSalary, e.allowance, e.status]
                      })
                    )
                  }
                >
                  Export CSV
                </button>
                <button onClick={() => openForm()} className={btnPrimary}>
                  <Plus className="w-4 h-4" /> Tambah Pegawai
                </button>
              </div>
            </div>
            {/* Mobile Employee Card List (< md) */}
            <div className="md:hidden space-y-2.5">
              {filteredEmployees.map((e) => {
                const linkedUser = findLinkedPortalUser(e)
                const schedule = resolveEmployeeSchedule(e, db.settings.attendanceSettings)
                return (
                  <div
                    key={e.id}
                    className="rounded-2xl border border-slate-200/85 bg-slate-50/50 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center font-extrabold text-sm shrink-0">
                          {e.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate">
                            {e.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {e.position} • {e.department}
                          </div>
                          <div className="mds-numeric text-[10px] text-slate-400 truncate">
                            {e.nip}
                            {e.nik ? ` • NIK ${e.nik}` : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          e.status === 'Aktif'
                            ? 'bg-emerald-100 text-emerald-800'
                            : e.status === 'Cuti'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {e.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-600">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 font-semibold">
                        <Clock className="w-3 h-3 text-[#00A3AD]" />
                        {schedule.workStartTime}–{schedule.workEndTime}
                      </span>
                      {linkedUser ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                          <Link2 className="w-3 h-3" />
                          {ROLE_LABELS[linkedUser.role]}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 font-semibold">
                          Belum Terhubung Akun
                        </span>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Gaji Pokok</span>
                        <span className="mds-numeric text-xs font-extrabold text-slate-900">
                          {formatRupiah(e.baseSalary)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openForm(e)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            window.confirm(`Hapus pegawai ${e.name}?`) && deleteEmployee(e.id)
                          }
                          className="p-1.5 rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                          aria-label="Hapus pegawai"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
              {filteredEmployees.length === 0 && (
                <div className="text-center text-xs text-slate-400 py-8">
                  Tidak ada data pegawai ditemukan.
                </div>
              )}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2.5 pr-3">Pegawai &amp; NIK</th>
                    <th className="py-2.5 px-3">Departemen / Jabatan</th>
                    <th className="py-2.5 px-3">Jam Kerja</th>
                    <th className="py-2.5 px-3">User ID (Email) &amp; Akun</th>
                    <th className="py-2.5 px-3">Tgl Masuk</th>
                    <th className="py-2.5 px-3 text-right">Gaji Pokok</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEmployees.map((e) => {
                    const linkedUser = findLinkedPortalUser(e)
                    const userEmail = e.linkedUserId || e.email
                    const schedule = resolveEmployeeSchedule(e, db.settings.attendanceSettings)
                    return (
                    <tr key={e.id}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-sky-50 text-sky-700 flex items-center justify-center font-bold shrink-0">
                            {e.name.charAt(0)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{e.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {e.nip}{e.nik ? ` • NIK ${e.nik}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium">{e.position}</div>
                        <div className="text-[11px] text-slate-500">{e.department}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openForm(e)}
                          className="text-left group cursor-pointer"
                          title="Klik untuk ubah jam kerja karyawan"
                        >
                          <div className="inline-flex items-center gap-1 font-bold text-slate-800 group-hover:text-[#007D85]">
                            <Clock className="w-3.5 h-3.5 text-[#00A3AD]" />
                            <span>
                              {schedule.workStartTime} – {schedule.workEndTime}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                schedule.isCustom
                                  ? 'bg-teal-50 text-[#007D85] border border-teal-200'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {schedule.isCustom ? 'Jadwal Khusus' : 'Default Kantor'}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {formatShortDuration(schedule.scheduledDurationMinutes)}
                            </span>
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-3">
                        {userEmail ? (
                          <div className="space-y-1">
                            <div className="font-medium text-slate-800">{userEmail}</div>
                            {linkedUser ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <Link2 className="w-3 h-3" />
                                Terhubung • {ROLE_LABELS[linkedUser.role]}
                              </span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] text-amber-700 font-medium">
                                  Belum terdaftar di Pengguna
                                </span>
                                {canAccess('settings') && (
                                  <button
                                    type="button"
                                    onClick={() => handleActivatePortalAccount(e)}
                                    className="text-[10px] font-bold text-[#007D85] hover:underline cursor-pointer"
                                  >
                                    + Aktifkan Akun
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openForm(e)}
                            className="text-[11px] text-[#007D85] hover:underline font-medium cursor-pointer"
                          >
                            + Isi User ID (Email)
                          </button>
                        )}
                        {e.phone && <div className="text-[11px] text-slate-500 mt-0.5">{e.phone}</div>}
                      </td>
                      <td className="py-2.5 px-3">{formatDate(e.joinDate)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">{formatRupiah(e.baseSalary)}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          e.status === 'Aktif' ? 'bg-emerald-50 text-emerald-700' : e.status === 'Cuti' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {e.status}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <button onClick={() => openForm(e)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => window.confirm(`Hapus pegawai ${e.name}?`) && deleteEmployee(e.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer">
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

      {/* ===== SHIFT SCHEDULE (JADWAL SHIFT MINGGUAN & BULANAN) ===== */}
      {tab === 'shifts' && (
        <ShiftScheduleTab activeEmployees={activeEmployees} onNotice={flash} />
      )}

      {/* ===== ATTENDANCE ===== */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <ClockInOutPanel
            activeEmployees={activeEmployees}
            onNotice={flash}
            onPreviewPhoto={setPhotoPreview}
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {ATT_STATUSES.map((s) => (
              <StatCard key={s} label={s} value={`${dayAttendance.filter((a) => a.status === s).length}`} />
            ))}
          </div>

          {missingKtpEmployees.length > 0 && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-emerald-900">
                  {missingKtpEmployees.length} Data Karyawan dari KTP Siap Disimpan
                </div>
                <div className="text-[11px] text-emerald-800 mt-0.5">
                  {missingKtpEmployees.map((k) => `${k.name} (NIK ${k.nik})`).join(' • ')}
                </div>
              </div>
              <button
                type="button"
                disabled={importingKtp}
                onClick={handleImportKtpEmployees}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>{importingKtp ? 'Menyimpan...' : 'Simpan ke Database'}</span>
              </button>
            </div>
          )}

          <div className="premium-card rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="font-bold text-slate-900">Absensi Harian</h3>
              <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl" />
            </div>
            <div className="divide-y divide-slate-100">
              {activeEmployees.map((emp) => {
                const rec = dayAttendance.find((a) => a.employeeId === emp.id)
                const empSchedule = resolveEmployeeSchedule(
                  emp,
                  db.settings.attendanceSettings,
                  db.shiftSchedules,
                  attDate
                )
                const checkInEval = rec?.checkIn && !empSchedule.isDayOff
                  ? evaluateClockIn(rec.checkIn, empSchedule)
                  : null
                const checkOutEval = rec?.checkOut && !empSchedule.isDayOff
                  ? evaluateClockOut(rec.checkOut, empSchedule, rec.checkIn)
                  : null
                return (
                  <div key={emp.id} className="py-3 flex flex-col lg:flex-row lg:items-center gap-3">
                    <div className="lg:w-60">
                      <div className="text-sm font-semibold text-slate-900">{emp.name}</div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                        <span>{emp.position}</span>
                        <span
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-semibold text-[10px] ${
                            empSchedule.isDayOff
                              ? 'bg-slate-100 text-slate-500 border border-slate-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <Clock className="w-2.5 h-2.5 text-[#00A3AD]" />
                          {empSchedule.isDayOff
                            ? 'Libur / Off'
                            : `${empSchedule.shiftLabel ? `${empSchedule.shiftLabel} • ` : ''}${empSchedule.workStartTime}–${empSchedule.workEndTime}`}
                        </span>
                      </div>
                      {(checkInEval || checkOutEval) && (
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          {checkInEval && checkInEval.isLate && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                              {checkInEval.label}
                            </span>
                          )}
                          {checkOutEval?.isEarlyLeave && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                              {checkOutEval.label}
                            </span>
                          )}
                          {checkOutEval?.isOvertime && (
                            <span className="px-1.5 py-0.5 rounded bg-teal-50 text-[#007D85] border border-teal-200 text-[10px] font-semibold">
                              {checkOutEval.label}
                            </span>
                          )}
                          {checkOutEval?.workedMinutes !== null && checkOutEval?.workedMinutes !== undefined && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                              Kerja {formatShortDuration(checkOutEval.workedMinutes)}
                            </span>
                          )}
                        </div>
                      )}
                      {(rec?.checkInPhoto || rec?.checkOutPhoto || rec?.checkInDistance !== undefined) && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {rec?.checkInPhoto && (
                            <button
                              type="button"
                              onClick={() =>
                                setPhotoPreview({
                                  title: `Selfie Clock In — ${emp.name}`,
                                  photo: rec.checkInPhoto!,
                                  time: `${rec.date} ${rec.checkIn || ''}`,
                                  distance: rec.checkInDistance,
                                  lat: rec.checkInLat,
                                  lng: rec.checkInLng,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold hover:bg-emerald-100 cursor-pointer"
                            >
                              <Camera className="w-3 h-3" />
                              In
                              {rec.checkInDistance !== undefined && ` (${formatDistance(rec.checkInDistance)})`}
                            </button>
                          )}
                          {rec?.checkOutPhoto && (
                            <button
                              type="button"
                              onClick={() =>
                                setPhotoPreview({
                                  title: `Selfie Clock Out — ${emp.name}`,
                                  photo: rec.checkOutPhoto!,
                                  time: `${rec.date} ${rec.checkOut || ''}`,
                                  distance: rec.checkOutDistance,
                                  lat: rec.checkOutLat,
                                  lng: rec.checkOutLng,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-[#007D85] border border-teal-200 text-[10px] font-semibold hover:bg-teal-100 cursor-pointer"
                            >
                              <Camera className="w-3 h-3" />
                              Out
                              {rec.checkOutDistance !== undefined && ` (${formatDistance(rec.checkOutDistance)})`}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 flex-1">
                      {ATT_STATUSES.map((s) => (
                        <button
                          key={s}
                          onClick={() =>
                            upsertAttendance({
                              employeeId: emp.id,
                              date: attDate,
                              status: s,
                              checkIn: rec?.checkIn || (s === 'Hadir' || s === 'Terlambat' ? nowTime() : undefined),
                              checkOut: rec?.checkOut,
                              notes: rec?.notes,
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                            rec?.status === s ? ATT_COLORS[s] : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 text-xs w-full sm:w-auto">
                      <label className="flex items-center justify-between sm:justify-start gap-1.5 bg-slate-50 sm:bg-transparent px-2 py-1 sm:p-0 rounded-lg">
                        <span className="text-slate-500 shrink-0">Masuk</span>
                        <input
                          type="time"
                          value={rec?.checkIn || ''}
                          disabled={!rec}
                          onChange={(e) => {
                            if (!rec) return
                            const nextIn = e.target.value
                            const nextEval = evaluateClockIn(nextIn, empSchedule)
                            const nextStatus: AttendanceStatus =
                              (rec.status === 'Hadir' || rec.status === 'Terlambat') && nextEval
                                ? nextEval.status
                                : rec.status
                            upsertAttendance({ ...rec, checkIn: nextIn, status: nextStatus })
                          }}
                          className="w-24 sm:w-auto px-2 py-1 border border-slate-300 rounded-lg bg-white disabled:opacity-40"
                        />
                      </label>
                      <label className="flex items-center justify-between sm:justify-start gap-1.5 bg-slate-50 sm:bg-transparent px-2 py-1 sm:p-0 rounded-lg">
                        <span className="text-slate-500 shrink-0">Pulang</span>
                        <input
                          type="time"
                          value={rec?.checkOut || ''}
                          disabled={!rec}
                          onChange={(e) => rec && upsertAttendance({ ...rec, checkOut: e.target.value })}
                          className="w-24 sm:w-auto px-2 py-1 border border-slate-300 rounded-lg bg-white disabled:opacity-40"
                        />
                      </label>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="premium-card rounded-3xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-bold text-slate-900">Rekap Bulan {attDate.slice(0, 7)}</h3>
              <button
                className={btnSecondary}
                onClick={() =>
                  exportToCsv(
                    `rekap-absensi-${attDate.slice(0, 7)}.csv`,
                    ['Nama', ...ATT_STATUSES],
                    activeEmployees.map((emp) => [
                      emp.name,
                      ...ATT_STATUSES.map((s) => monthAtt.filter((a) => a.employeeId === emp.id && a.status === s).length),
                    ])
                  )
                }
              >
                Export CSV
              </button>
            </div>
            {/* Mobile Card List — Rekap Absensi Bulanan (< md) */}
            <div className="md:hidden space-y-2.5">
              {activeEmployees.map((emp) => (
                <div
                  key={emp.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-2"
                >
                  <div className="text-xs font-extrabold text-slate-900 truncate">{emp.name}</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ATT_STATUSES.map((s) => {
                      const cnt = monthAtt.filter(
                        (a) => a.employeeId === emp.id && a.status === s
                      ).length
                      return (
                        <div
                          key={s}
                          className="rounded-xl bg-white border border-slate-200/70 px-2 py-1.5 flex items-center justify-between text-[11px]"
                        >
                          <span className="text-slate-500">{s}</span>
                          <span className="mds-numeric font-extrabold text-slate-900">{cnt}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2.5 pr-3">Nama</th>
                    {ATT_STATUSES.map((s) => <th key={s} className="py-2.5 px-3 text-center">{s}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeEmployees.map((emp) => (
                    <tr key={emp.id}>
                      <td className="py-2.5 pr-3 font-semibold">{emp.name}</td>
                      {ATT_STATUSES.map((s) => (
                        <td key={s} className="py-2.5 px-3 text-center">
                          {monthAtt.filter((a) => a.employeeId === emp.id && a.status === s).length}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== LEAVES (IZIN & CUTI) ===== */}
      {tab === 'leaves' && (
        <LeaveRequestsTab activeEmployees={activeEmployees} onNotice={flash} />
      )}

      {/* ===== ATTENDANCE CORRECTIONS (KOREKSI ABSEN) ===== */}
      {tab === 'corrections' && (
        <AttendanceCorrectionsTab activeEmployees={activeEmployees} onNotice={flash} />
      )}

      {/* ===== PERFORMANCE & SALES PER EMPLOYEE ===== */}
      {tab === 'performance' && <EmployeePerformanceTab />}

      {/* ===== PAYROLL ===== */}
      {tab === 'payroll' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
            <div className="col-span-2 sm:col-span-1">
              <StatCard label="Total Gaji Periode" value={formatRupiah(periodPayroll.reduce((s, p) => s + p.netSalary, 0))} />
            </div>
            <StatCard
              label="Sudah Dibayar"
              value={formatRupiah(periodPayroll.filter((p) => p.status === 'Dibayar').reduce((s, p) => s + p.netSalary, 0))}
              tone="text-emerald-600"
            />
            <StatCard
              label="Belum Dibayar"
              value={formatRupiah(periodPayroll.filter((p) => p.status === 'Draft').reduce((s, p) => s + p.netSalary, 0))}
              tone="text-amber-600"
            />
          </div>

          {missingKtpEmployees.length > 0 && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-emerald-900">
                  {missingKtpEmployees.length} Data Karyawan dari KTP Siap Disimpan
                </div>
                <div className="text-[11px] text-emerald-800 mt-0.5">
                  {missingKtpEmployees.map((k) => `${k.name} (NIK ${k.nik})`).join(' • ')}
                </div>
              </div>
              <button
                type="button"
                disabled={importingKtp}
                onClick={handleImportKtpEmployees}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>{importingKtp ? 'Menyimpan...' : 'Simpan ke Database'}</span>
              </button>
            </div>
          )}

          <div className="premium-card rounded-3xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-3 mb-4">
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5 sm:gap-3 sm:items-end w-full sm:w-auto">
                <Field label="Periode">
                  <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="w-full sm:w-auto px-3 py-2 sm:py-1.5 text-xs border border-slate-300 rounded-xl bg-white" />
                </Field>
                <Field label="Dibayar dari Akun">
                  <select value={payAccount} onChange={(e) => setPayAccount(e.target.value)} className="w-full sm:w-auto px-3 py-2 sm:py-1.5 text-xs border border-slate-300 rounded-xl bg-white">
                    {db.financeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </Field>
              </div>
              <button
                onClick={async () => {
                  try {
                    const n = await generatePayrollForPeriod(period)
                    flash(n > 0 ? `${n} slip gaji baru dibuat untuk periode ${period}.` : 'Semua pegawai aktif sudah memiliki slip gaji pada periode ini.')
                  } catch (err) {
                    flash(err instanceof Error ? err.message : 'Gagal generate gaji.')
                  }
                }}
                className={`${btnPrimary} w-full sm:w-auto`}
              >
                <Plus className="w-4 h-4" /> Generate Gaji Periode Ini
              </button>
            </div>

            {/* Mobile Card List — Penggajian (< md) */}
            <div className="md:hidden space-y-3">
              {periodPayroll.length === 0 ? (
                <div className="text-center text-slate-400 text-xs py-8">
                  Belum ada data gaji. Klik &ldquo;Generate Gaji Periode Ini&rdquo;.
                </div>
              ) : (
                periodPayroll.map((p) => {
                  const locked = p.status === 'Dibayar'
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-slate-200/85 bg-slate-50/50 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate">
                            {empName(p.employeeId)}
                          </div>
                          <div className="mds-numeric text-[11px] text-slate-500 mt-0.5">
                            Pokok {formatRupiah(p.baseSalary)} • Tunj {formatRupiah(p.allowance)}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            locked
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <span className="block text-[10px] font-bold text-slate-500 mb-0.5">
                            Bonus (Rp)
                          </span>
                          <input
                            type="number"
                            min={0}
                            disabled={locked}
                            value={payrollDrafts[p.id]?.bonus ?? String(p.bonus)}
                            onChange={(e) =>
                              setPayrollDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...prev[p.id], bonus: e.target.value },
                              }))
                            }
                            onBlur={(e) => commitPayrollField(p, 'bonus', e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                            }}
                            className="w-full px-2.5 py-1.5 text-xs mds-numeric border border-slate-300 rounded-xl bg-white disabled:bg-slate-100"
                          />
                        </label>
                        <label className="block">
                          <span className="block text-[10px] font-bold text-slate-500 mb-0.5">
                            Potongan (Rp)
                          </span>
                          <input
                            type="number"
                            min={0}
                            disabled={locked}
                            value={payrollDrafts[p.id]?.deduction ?? String(p.deduction)}
                            onChange={(e) =>
                              setPayrollDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...prev[p.id], deduction: e.target.value },
                              }))
                            }
                            onBlur={(e) => commitPayrollField(p, 'deduction', e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                            }}
                            className="w-full px-2.5 py-1.5 text-xs mds-numeric border border-slate-300 rounded-xl bg-white disabled:bg-slate-100"
                          />
                        </label>
                      </div>

                      <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                        <div>
                          <span className="block text-[10px] text-slate-400">Gaji Bersih</span>
                          <span className="mds-numeric text-sm font-extrabold text-slate-900">
                            {formatRupiah(p.netSalary)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSlip(p)}
                            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            Slip
                          </button>
                          {!locked && (
                            <button
                              type="button"
                              disabled={payingId === p.id}
                              onClick={() => handlePayPayroll(p)}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {payingId === p.id ? 'Memproses...' : 'Bayar'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2.5 pr-3">Pegawai</th>
                    <th className="py-2.5 px-3 text-right">Gaji Pokok</th>
                    <th className="py-2.5 px-3 text-right">Tunjangan</th>
                    <th className="py-2.5 px-3 text-right">Bonus</th>
                    <th className="py-2.5 px-3 text-right">Potongan</th>
                    <th className="py-2.5 px-3 text-right">Gaji Bersih</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {periodPayroll.map((p) => {
                    const locked = p.status === 'Dibayar'
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-semibold">{empName(p.employeeId)}</td>
                        <td className="py-2.5 px-3 text-right">{formatRupiah(p.baseSalary)}</td>
                        <td className="py-2.5 px-3 text-right">{formatRupiah(p.allowance)}</td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            disabled={locked}
                            value={payrollDrafts[p.id]?.bonus ?? String(p.bonus)}
                            onChange={(e) =>
                              setPayrollDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...prev[p.id], bonus: e.target.value },
                              }))
                            }
                            onBlur={(e) => commitPayrollField(p, 'bonus', e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                            }}
                            className="w-24 px-2 py-1 text-right border border-slate-300 rounded-lg disabled:bg-slate-50"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            disabled={locked}
                            value={payrollDrafts[p.id]?.deduction ?? String(p.deduction)}
                            onChange={(e) =>
                              setPayrollDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...prev[p.id], deduction: e.target.value },
                              }))
                            }
                            onBlur={(e) => commitPayrollField(p, 'deduction', e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                            }}
                            className="w-24 px-2 py-1 text-right border border-slate-300 rounded-lg disabled:bg-slate-50"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(p.netSalary)}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${locked ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right whitespace-nowrap space-x-1">
                          <button onClick={() => setSlip(p)} className="px-2.5 py-1 rounded-lg bg-slate-100 text-[11px] font-semibold cursor-pointer">
                            Slip
                          </button>
                          {!locked && (
                            <button
                              type="button"
                              disabled={payingId === p.id}
                              onClick={() => handlePayPayroll(p)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {payingId === p.id ? 'Proses...' : 'Bayar'}
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {periodPayroll.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center text-slate-400 py-8">
                        Belum ada data gaji. Klik "Generate Gaji Periode Ini".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Employee Modal */}
      <Modal open={empModal} title={editingId ? 'Edit Pegawai' : 'Tambah Pegawai'} onClose={() => setEmpModal(false)} wide>
        <form onSubmit={saveEmployee} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="NIP">
            <input required value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} className={inputCls} />
          </Field>
          <Field label="NIK (KTP)">
            <input value={form.nik || ''} onChange={(e) => setForm({ ...form, nik: e.target.value })} placeholder="16 digit NIK" className={inputCls} />
          </Field>
          <Field label="Nama Lengkap">
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Jenis Kelamin">
            <select value={form.gender || 'PEREMPUAN'} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
              <option value="PEREMPUAN">PEREMPUAN</option>
              <option value="LAKI-LAKI">LAKI-LAKI</option>
            </select>
          </Field>
          <Field label="Tempat Lahir">
            <input value={form.birthPlace || ''} onChange={(e) => setForm({ ...form, birthPlace: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Tanggal Lahir">
            <input type="date" value={form.birthDate || ''} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Alamat (KTP)">
              <input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Agama">
            <input value={form.religion || ''} onChange={(e) => setForm({ ...form, religion: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Status Perkawinan">
            <input value={form.maritalStatus || ''} onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })} className={inputCls} />
          </Field>

          <div className="sm:col-span-2 p-3 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2">
            <Field label="Hubungkan ke User ID / Email Login Portal">
              <input
                type="email"
                list="portal-user-emails"
                value={form.linkedUserId || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    linkedUserId: e.target.value,
                    email: e.target.value || form.email,
                  })
                }
                placeholder="nama.karyawan@gmail.com"
                className={inputCls}
              />
              <datalist id="portal-user-emails">
                {db.users.map((u) => (
                  <option key={u.id} value={u.email}>
                    {u.name} ({ROLE_LABELS[u.role]})
                  </option>
                ))}
              </datalist>
            </Field>
            <p className="text-[11px] text-teal-950/80">
              Masukkan alamat email karyawan untuk menghubungkan data pegawai ini dengan akun login
              aplikasi (bisa pilih dari daftar akun terdaftar atau ketik email baru).
            </p>
          </div>

          <Field label="Telepon / WhatsApp">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Departemen">
            <input required list="hr-departments" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className={inputCls} />
            <datalist id="hr-departments">
              {departments.map((d) => <option key={d} value={d} />)}
            </datalist>
          </Field>
          <Field label="Jabatan">
            <input required value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Tanggal Masuk">
            <input type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Status">
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as EmployeeStatus })} className={inputCls}>
              <option>Aktif</option>
              <option>Cuti</option>
              <option>Nonaktif</option>
            </select>
          </Field>
          <Field label="Gaji Pokok (Rp)">
            <input type="number" min={0} value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Tunjangan (Rp)">
            <input type="number" min={0} value={form.allowance} onChange={(e) => setForm({ ...form, allowance: Number(e.target.value) })} className={inputCls} />
          </Field>

          {/* Jadwal Jam Kerja Khusus Karyawan */}
          {(() => {
            const previewSchedule = resolveEmployeeSchedule(form, db.settings.attendanceSettings)
            const defaultSchedule = resolveEmployeeSchedule(null, db.settings.attendanceSettings)
            return (
              <div className="sm:col-span-2 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                    <Clock className="w-4 h-4 text-emerald-600" />
                    <span>Jadwal Jam Kerja Karyawan (Sinkron Clock In &amp; Out)</span>
                  </div>
                  {(form.workStartTime || form.workEndTime) && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, workStartTime: '', workEndTime: '' })}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Reset ke Default ({defaultSchedule.workStartTime}–{defaultSchedule.workEndTime})
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SHIFT_PRESETS.map((preset) => {
                    const active =
                      form.workStartTime === preset.start && form.workEndTime === preset.end
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setForm({ ...form, workStartTime: preset.start, workEndTime: preset.end })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-100/60'
                        }`}
                      >
                        {preset.label} ({preset.start}–{preset.end})
                      </button>
                    )
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Jam Masuk (Clock In)">
                    <input
                      type="time"
                      value={form.workStartTime || ''}
                      onChange={(e) => setForm({ ...form, workStartTime: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Jam Pulang (Clock Out)">
                    <input
                      type="time"
                      value={form.workEndTime || ''}
                      onChange={(e) => setForm({ ...form, workEndTime: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                </div>

                <p className="text-[11px] text-emerald-900/80">
                  Jadwal aktif:{' '}
                  <strong>
                    {previewSchedule.workStartTime} – {previewSchedule.workEndTime}
                  </strong>{' '}
                  ({formatDurationMinutes(previewSchedule.scheduledDurationMinutes)} • toleransi telat{' '}
                  {previewSchedule.lateToleranceMinutes} mnt).{' '}
                  {previewSchedule.isCustom
                    ? 'Menggunakan jadwal khusus karyawan ini.'
                    : 'Mengikuti jam kerja default kantor (kosongkan untuk default).'}
                </p>
              </div>
            )
          })()}

          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEmpModal(false)} className={btnSecondary}>Batal</button>
            <button type="submit" className={btnPrimary}>Simpan</button>
          </div>
        </form>
      </Modal>

      {/* Selfie Photo & GPS Preview Modal */}
      <Modal
        open={Boolean(photoPreview)}
        title={photoPreview?.title || 'Bukti Selfie Absensi'}
        onClose={() => setPhotoPreview(null)}
      >
        {photoPreview && (
          <div className="space-y-3">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
              <img
                src={photoPreview.photo}
                alt={photoPreview.title}
                className="w-full max-h-[60vh] object-contain mx-auto"
              />
            </div>
            <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
              {photoPreview.time && (
                <div>
                  Waktu Absensi: <strong className="text-slate-900">{photoPreview.time}</strong>
                </div>
              )}
              {photoPreview.distance !== undefined && (
                <div>
                  Jarak dari Lokasi Kantor:{' '}
                  <strong className="text-emerald-700">
                    {formatDistance(photoPreview.distance)}
                  </strong>
                </div>
              )}
              {photoPreview.lat !== undefined && photoPreview.lng !== undefined && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <MapPin className="w-3.5 h-3.5" />
                    {photoPreview.lat}, {photoPreview.lng}
                  </span>
                  <a
                    href={`https://www.google.com/maps?q=${photoPreview.lat},${photoPreview.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#007D85] font-semibold hover:underline"
                  >
                    Buka di Google Maps
                  </a>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setPhotoPreview(null)} className={btnSecondary}>
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Payslip */}
      {slip && (() => {
        const emp = db.employees.find((e) => e.id === slip.employeeId)
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="absolute inset-0 bg-slate-900/50 no-print" onClick={() => setSlip(null)} />
            <div className="relative bg-white rounded-3xl sm:rounded-2xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6 receipt-print">
              <div className="text-center border-b border-slate-200 pb-3 mb-3">
                <div className="font-extrabold">{db.settings.businessName}</div>
                <div className="text-xs text-slate-500">{db.settings.businessAddress}</div>
                <div className="text-sm font-bold mt-2">SLIP GAJI • {slip.period}</div>
              </div>
              <div className="text-xs space-y-1.5 mb-3">
                <div className="flex justify-between gap-2"><span className="text-slate-500 shrink-0">Nama</span><span className="font-semibold text-right">{emp?.name}</span></div>
                <div className="flex justify-between gap-2"><span className="text-slate-500 shrink-0">NIP</span><span className="mds-numeric text-right">{emp?.nip}</span></div>
                <div className="flex justify-between gap-2"><span className="text-slate-500 shrink-0">Jabatan</span><span className="text-right">{emp?.position} • {emp?.department}</span></div>
              </div>
              <div className="text-xs space-y-1.5 border-t border-slate-200 pt-3">
                <div className="flex justify-between gap-2"><span>Gaji Pokok</span><span className="mds-numeric whitespace-nowrap">{formatRupiah(slip.baseSalary)}</span></div>
                <div className="flex justify-between gap-2"><span>Tunjangan</span><span className="mds-numeric whitespace-nowrap">{formatRupiah(slip.allowance)}</span></div>
                <div className="flex justify-between gap-2"><span>Bonus</span><span className="mds-numeric whitespace-nowrap">{formatRupiah(slip.bonus)}</span></div>
                <div className="flex justify-between gap-2 text-rose-600"><span>Potongan</span><span className="mds-numeric whitespace-nowrap">-{formatRupiah(slip.deduction)}</span></div>
                <div className="flex justify-between gap-2 font-extrabold text-sm border-t border-slate-200 pt-2 mt-2">
                  <span>GAJI BERSIH</span><span className="mds-numeric whitespace-nowrap">{formatRupiah(slip.netSalary)}</span>
                </div>
                <div className="text-[11px] text-slate-500 pt-1">
                  Status: {slip.status}{slip.paidDate ? ` • Dibayar ${formatDate(slip.paidDate)}` : ''}
                </div>
              </div>
              <div className="flex gap-2 mt-5 no-print">
                <button onClick={() => window.print()} className={`${btnPrimary} flex-1`}>Cetak</button>
                <button onClick={() => setSlip(null)} className={`${btnSecondary} flex-1`}>Tutup</button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
