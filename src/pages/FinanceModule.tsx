import React, { useMemo, useState } from 'react'
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Landmark,
  List,
  PiggyBank,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApp } from '../context/AppContext'
import { FinanceAccount, FinanceTransaction, FinanceTxType, FinanceUnit } from '../types'
import { exportToCsv, formatRupiah, getCurrentMonthISO, getTodayISO } from '../utils/format'
import { BRAND_META, FINANCE_UNITS, normalizeFinanceUnit } from '../utils/brands'
import { btnPrimary, btnSecondary, Field, inputCls, Modal, StatCard, TabBar } from '../components/ui'

type FinTab = 'dashboard' | 'transactions' | 'accounts' | 'budget' | 'report'
type UnitFilter = 'ALL' | FinanceUnit

const INCOME_CATEGORIES = ['Penjualan POS', 'Pendapatan Jasa', 'Investasi / Modal', 'Pendapatan Lain']
const EXPENSE_CATEGORIES = [
  'Pembelian Bahan Baku',
  'Gaji & Tunjangan',
  'Sewa Tempat',
  'Listrik & Internet',
  'Pemasaran & Promosi',
  'Peralatan & Perawatan',
  'Pajak',
  'Biaya Lain-lain',
]

interface FinanceModuleProps {
  activeSubPage?: string
  onNavigateSubPage?: (subKey: string) => void
}

export const FinanceModule: React.FC<FinanceModuleProps> = ({ activeSubPage, onNavigateSubPage }) => {
  const {
    db,
    session,
    addFinanceTransaction,
    deleteFinanceTransaction,
    addFinanceAccount,
    updateBudget,
    deleteBudget,
  } = useApp()
  const [localTab, setLocalTab] = useState<FinTab>('dashboard')
  const tab: FinTab = (activeSubPage as FinTab) || localTab
  const setTab = (next: FinTab) => {
    setLocalTab(next)
    onNavigateSubPage?.(next)
  }
  const [month, setMonth] = useState(getCurrentMonthISO())
  const [unitFilter, setUnitFilter] = useState<UnitFilter>('ALL')

  // Tx form
  const [txModal, setTxModal] = useState(false)
  const [txForm, setTxForm] = useState({
    date: getTodayISO(),
    type: 'expense' as FinanceTxType,
    brand: 'HEEJOO' as FinanceUnit,
    category: EXPENSE_CATEGORIES[0],
    accountId: db.financeAccounts[0]?.id || '',
    amount: 0,
    description: '',
  })

  // Account form
  const [accModal, setAccModal] = useState(false)
  const [accForm, setAccForm] = useState<Omit<FinanceAccount, 'id'>>({
    name: '',
    type: 'bank',
    accountNumber: '',
    initialBalance: 0,
  })

  // Budget form
  const [bdgCategory, setBdgCategory] = useState(EXPENSE_CATEGORIES[0])
  const [bdgLimit, setBdgLimit] = useState(0)

  // Filters
  const [filterType, setFilterType] = useState<'all' | FinanceTxType>('all')
  const [filterAccount, setFilterAccount] = useState('all')

  const accountBalance = (accId: string) => {
    const acc = db.financeAccounts.find((a) => a.id === accId)
    const delta = db.financeTransactions
      .filter((t) => t.accountId === accId)
      .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0)
    return (acc?.initialBalance || 0) + delta
  }

  const totalBalance = db.financeAccounts.reduce((s, a) => s + accountBalance(a.id), 0)
  const allMonthTx = db.financeTransactions.filter((t) => t.date.startsWith(month))
  const monthTx = allMonthTx.filter(
    (t) => unitFilter === 'ALL' || normalizeFinanceUnit(t.brand) === unitFilter
  )
  const monthIncome = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const monthExpense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

  const unitSummary = FINANCE_UNITS.map((unit) => {
    const txs = allMonthTx.filter((t) => normalizeFinanceUnit(t.brand) === unit)
    const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
    const expense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
    return { unit, income, expense, net: income - expense }
  })

  // 6-month chart
  const chartData = useMemo(() => {
    const [y, m] = month.split('-').map(Number)
    const out: { bulan: string; Pemasukan: number; Pengeluaran: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const txs = db.financeTransactions.filter(
        (t) =>
          t.date.startsWith(key) &&
          (unitFilter === 'ALL' || normalizeFinanceUnit(t.brand) === unitFilter)
      )
      out.push({
        bulan: d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
        Pemasukan: txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
        Pengeluaran: txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
      })
    }
    return out
  }, [db.financeTransactions, month, unitFilter])

  const groupByCategory = (type: FinanceTxType) => {
    const map = new Map<string, number>()
    monthTx
      .filter((t) => t.type === type)
      .forEach((t) => map.set(t.category, (map.get(t.category) || 0) + t.amount))
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }

  const filteredTx = monthTx.filter(
    (t) =>
      (filterType === 'all' || t.type === filterType) &&
      (filterAccount === 'all' || t.accountId === filterAccount)
  )

  const accountName = (id: string) => db.financeAccounts.find((a) => a.id === id)?.name || '-'

  const saveTx = (e: React.FormEvent) => {
    e.preventDefault()
    if (txForm.amount <= 0 || !txForm.accountId) return
    const tx: Omit<FinanceTransaction, 'id'> = {
      ...txForm,
      source: 'manual',
      createdBy: session?.user.name || '-',
    }
    addFinanceTransaction(tx)
    setTxModal(false)
    setTxForm({ ...txForm, amount: 0, description: '' })
  }

  const saveAccount = (e: React.FormEvent) => {
    e.preventDefault()
    addFinanceAccount(accForm)
    setAccModal(false)
    setAccForm({ name: '', type: 'bank', accountNumber: '', initialBalance: 0 })
  }

  const saveBudget = (e: React.FormEvent) => {
    e.preventDefault()
    const existing = db.budgets.find((b) => b.category === bdgCategory)
    updateBudget({ category: bdgCategory, monthlyLimit: bdgLimit }, existing?.id)
    setBdgLimit(0)
  }

  const MonthPicker = (
    <input
      type="month"
      value={month}
      onChange={(e) => setMonth(e.target.value)}
      className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
    />
  )

  return (
    <div className="space-y-5">
      <TabBar
        tabs={[
          { key: 'dashboard', label: 'Ringkasan', icon: <BarChart3 className="w-4 h-4" /> },
          { key: 'transactions', label: 'Arus Kas', icon: <List className="w-4 h-4" /> },
          { key: 'accounts', label: 'Akun Kas & Bank', icon: <Landmark className="w-4 h-4" /> },
          { key: 'budget', label: 'Anggaran', icon: <PiggyBank className="w-4 h-4" /> },
          { key: 'report', label: 'Laporan Laba Rugi', icon: <Wallet className="w-4 h-4" /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Periode:</span>
          {MonthPicker}
          <div className="flex flex-wrap items-center gap-1.5 ml-1">
            {(['ALL', ...FINANCE_UNITS] as UnitFilter[]).map((u) => {
              const active = unitFilter === u
              const activeCls =
                u === 'ALL' ? 'bg-slate-900 text-white border-slate-900' : BRAND_META[u].pillActiveCls
              return (
                <button
                  key={u}
                  onClick={() => setUnitFilter(u)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    active ? activeCls : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {u === 'ALL' ? 'Semua Unit' : u === 'OUTLET' ? 'OUTLET (Bersama)' : u}
                </button>
              )
            })}
          </div>
        </div>
        <button onClick={() => setTxModal(true)} className={btnPrimary}>
          <Plus className="w-4 h-4" /> Catat Transaksi
        </button>
      </div>

      {/* ===== DASHBOARD ===== */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard label="Total Saldo Rekening Outlet" value={formatRupiah(totalBalance)} icon={<Wallet className="w-4 h-4 text-indigo-600" />} />
            <StatCard
              label={`Pemasukan (${unitFilter === 'ALL' ? 'Semua' : unitFilter})`}
              value={formatRupiah(monthIncome)}
              tone="text-emerald-600"
              icon={<ArrowDownCircle className="w-4 h-4 text-emerald-600" />}
            />
            <StatCard
              label={`Pengeluaran (${unitFilter === 'ALL' ? 'Semua' : unitFilter})`}
              value={formatRupiah(monthExpense)}
              tone="text-rose-600"
              icon={<ArrowUpCircle className="w-4 h-4 text-rose-600" />}
            />
            <StatCard
              label={`Laba / Rugi (${unitFilter === 'ALL' ? 'Semua' : unitFilter})`}
              value={formatRupiah(monthIncome - monthExpense)}
              tone={monthIncome - monthExpense >= 0 ? 'text-emerald-600' : 'text-rose-600'}
            />
          </div>

          {/* Performa per Unit / Brand */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {unitSummary.map((u) => {
              const meta = BRAND_META[u.unit]
              const isSelected = unitFilter === u.unit
              return (
                <button
                  key={u.unit}
                  onClick={() => setUnitFilter(isSelected ? 'ALL' : u.unit)}
                  className={`text-left bg-white rounded-2xl border p-4 transition cursor-pointer ${
                    isSelected ? 'border-slate-900 ring-1 ring-slate-900/10' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${meta.badgeCls}`}>
                      {meta.label}
                    </span>
                    <span className="text-[11px] text-slate-400">{meta.shortDesc}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-slate-400 text-[11px]">Pemasukan</div>
                      <div className="font-bold text-emerald-600">{formatRupiah(u.income)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[11px]">Pengeluaran</div>
                      <div className="font-bold text-rose-600">{formatRupiah(u.expense)}</div>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">
                      {u.unit === 'OUTLET' ? 'Beban Bersama' : 'Kontribusi Bersih'}
                    </span>
                    <span className={`font-extrabold ${u.net >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {formatRupiah(u.net)}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-bold text-slate-900 text-sm mb-4">Tren 6 Bulan Terakhir</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="bulan" fontSize={11} />
                    <YAxis fontSize={11} tickFormatter={(v) => `${Math.round(Number(v) / 1000000)}jt`} />
                    <Tooltip formatter={(v) => formatRupiah(Number(v))} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Pengeluaran" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-bold text-slate-900 text-sm mb-4">Saldo per Akun</h3>
              <div className="space-y-3">
                {db.financeAccounts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{a.name}</div>
                      <div className="text-[11px] text-slate-500 uppercase">{a.type}</div>
                    </div>
                    <div className="text-sm font-bold">{formatRupiah(accountBalance(a.id))}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== TRANSACTIONS ===== */}
      {tab === 'transactions' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="font-bold text-slate-900">Arus Kas</h3>
            <div className="flex flex-wrap gap-2">
              <select value={filterType} onChange={(e) => setFilterType(e.target.value as 'all' | FinanceTxType)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl">
                <option value="all">Semua Jenis</option>
                <option value="income">Pemasukan</option>
                <option value="expense">Pengeluaran</option>
              </select>
              <select value={filterAccount} onChange={(e) => setFilterAccount(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl">
                <option value="all">Semua Akun</option>
                {db.financeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <button
                className={btnSecondary}
                onClick={() =>
                  exportToCsv(
                    `arus-kas-${month}-${unitFilter.toLowerCase()}.csv`,
                    ['Tanggal', 'Unit / Brand', 'Jenis', 'Kategori', 'Akun', 'Keterangan', 'Sumber', 'Jumlah'],
                    filteredTx.map((t) => [
                      t.date,
                      normalizeFinanceUnit(t.brand),
                      t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
                      t.category,
                      accountName(t.accountId),
                      t.description,
                      t.source,
                      t.type === 'income' ? t.amount : -t.amount,
                    ])
                  )
                }
              >
                Export CSV
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2.5 pr-3">Tanggal</th>
                  <th className="py-2.5 px-3">Unit / Brand</th>
                  <th className="py-2.5 px-3">Keterangan</th>
                  <th className="py-2.5 px-3">Kategori</th>
                  <th className="py-2.5 px-3">Akun</th>
                  <th className="py-2.5 px-3">Sumber</th>
                  <th className="py-2.5 px-3 text-right">Jumlah</th>
                  <th className="py-2.5 pl-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTx.map((t) => {
                  const unit = normalizeFinanceUnit(t.brand)
                  return (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">{t.date}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BRAND_META[unit].badgeCls}`}>
                          {unit}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{t.description}</td>
                      <td className="py-2.5 px-3">{t.category}</td>
                      <td className="py-2.5 px-3">{accountName(t.accountId)}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          t.source === 'pos' ? 'bg-emerald-50 text-emerald-700' : t.source === 'hr' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {t.source === 'pos' ? 'Kasir' : t.source === 'hr' ? 'HRD' : 'Manual'}
                        </span>
                      </td>
                      <td className={`py-2.5 px-3 text-right font-bold whitespace-nowrap ${t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {t.type === 'income' ? '+' : '-'}{formatRupiah(t.amount)}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        {t.source === 'manual' && (
                          <button
                            onClick={() => window.confirm('Hapus transaksi ini?') && deleteFinanceTransaction(t.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {filteredTx.length === 0 && (
                  <tr><td colSpan={8} className="text-center text-slate-400 py-8">Tidak ada transaksi pada periode ini.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===== ACCOUNTS ===== */}
      {tab === 'accounts' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setAccModal(true)} className={btnSecondary}>
              <Plus className="w-4 h-4" /> Tambah Akun
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {db.financeAccounts.map((a) => {
              const txs = db.financeTransactions.filter((t) => t.accountId === a.id)
              return (
                <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <Landmark className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{a.name}</div>
                      <div className="text-[11px] text-slate-500">{a.accountNumber || a.type.toUpperCase()}</div>
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold">{formatRupiah(accountBalance(a.id))}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Saldo awal {formatRupiah(a.initialBalance)} • {txs.length} mutasi
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ===== BUDGET ===== */}
      {tab === 'budget' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">Realisasi Anggaran Bulanan</h3>
            {db.budgets.map((b) => {
              const used = monthTx
                .filter((t) => t.type === 'expense' && t.category === b.category)
                .reduce((s, t) => s + t.amount, 0)
              const pct = b.monthlyLimit > 0 ? Math.round((used / b.monthlyLimit) * 100) : 0
              return (
                <div key={b.id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800">{b.category}</span>
                    <span className="text-slate-500">
                      {formatRupiah(used)} / {formatRupiah(b.monthlyLimit)} ({pct}%)
                      <button onClick={() => deleteBudget(b.id)} className="ml-2 text-rose-500 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              )
            })}
            {db.budgets.length === 0 && <p className="text-xs text-slate-400">Belum ada anggaran.</p>}
          </div>
          <form onSubmit={saveBudget} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="font-bold text-slate-900 text-sm">Atur Anggaran</h3>
            <Field label="Kategori Pengeluaran">
              <select value={bdgCategory} onChange={(e) => setBdgCategory(e.target.value)} className={inputCls}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Batas per Bulan (Rp)">
              <input type="number" min={0} required value={bdgLimit || ''} onChange={(e) => setBdgLimit(Number(e.target.value))} className={inputCls} />
            </Field>
            <button type="submit" className={`${btnPrimary} w-full`}>Simpan Anggaran</button>
          </form>
        </div>
      )}

      {/* ===== REPORT ===== */}
      {tab === 'report' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-3xl">
          <div className="text-center mb-6">
            <div className="font-extrabold text-lg">{db.settings.businessName}</div>
            <div className="text-sm font-semibold text-slate-700">
              Laporan Laba Rugi —{' '}
              {unitFilter === 'ALL'
                ? 'Gabungan Outlet (HEEJOO & JEDA)'
                : unitFilter === 'OUTLET'
                ? 'Operasional Bersama Outlet'
                : `Unit ${unitFilter}`}
            </div>
            <div className="text-xs text-slate-500">
              Periode {new Date(`${month}-01`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            </div>
          </div>

          {unitFilter === 'ALL' && (
            <div className="mb-6 rounded-xl border border-slate-200 overflow-hidden text-xs">
              <div className="bg-slate-50 px-4 py-2 font-bold text-slate-700 border-b border-slate-200">
                Ringkasan per Brand & Biaya Bersama
              </div>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500 text-left">
                    <th className="py-2 px-4">Unit</th>
                    <th className="py-2 px-4 text-right">Pendapatan</th>
                    <th className="py-2 px-4 text-right">Beban</th>
                    <th className="py-2 px-4 text-right">Kontribusi Bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unitSummary.map((u) => (
                    <tr key={u.unit}>
                      <td className="py-2 px-4 font-semibold">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BRAND_META[u.unit].badgeCls}`}>
                          {u.unit}
                        </span>
                      </td>
                      <td className="py-2 px-4 text-right text-emerald-700 font-medium">{formatRupiah(u.income)}</td>
                      <td className="py-2 px-4 text-right text-rose-600 font-medium">{formatRupiah(u.expense)}</td>
                      <td className={`py-2 px-4 text-right font-bold ${u.net >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {formatRupiah(u.net)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="space-y-5 text-sm">
            <div>
              <div className="font-bold text-emerald-700 mb-2">PENDAPATAN</div>
              {groupByCategory('income').map(([cat, amt]) => (
                <div key={cat} className="flex justify-between py-1 pl-4 text-slate-700">
                  <span>{cat}</span><span>{formatRupiah(amt)}</span>
                </div>
              ))}
              <div className="flex justify-between py-2 border-t border-slate-200 font-bold">
                <span>Total Pendapatan</span><span>{formatRupiah(monthIncome)}</span>
              </div>
            </div>
            <div>
              <div className="font-bold text-rose-700 mb-2">BEBAN / PENGELUARAN</div>
              {groupByCategory('expense').map(([cat, amt]) => (
                <div key={cat} className="flex justify-between py-1 pl-4 text-slate-700">
                  <span>{cat}</span><span>{formatRupiah(amt)}</span>
                </div>
              ))}
              <div className="flex justify-between py-2 border-t border-slate-200 font-bold">
                <span>Total Beban</span><span>{formatRupiah(monthExpense)}</span>
              </div>
            </div>
            <div className={`flex justify-between p-3 rounded-xl font-extrabold text-base ${monthIncome - monthExpense >= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
              <span>{monthIncome - monthExpense >= 0 ? 'LABA BERSIH' : 'RUGI BERSIH'}</span>
              <span>{formatRupiah(monthIncome - monthExpense)}</span>
            </div>
          </div>
          <div className="mt-6 flex justify-end no-print">
            <button onClick={() => window.print()} className={btnSecondary}>Cetak Laporan</button>
          </div>
        </div>
      )}

      {/* Tx Modal */}
      <Modal open={txModal} title="Catat Transaksi Keuangan" onClose={() => setTxModal(false)}>
        <form onSubmit={saveTx} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['income', 'expense'] as FinanceTxType[]).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() =>
                  setTxForm({ ...txForm, type: t, category: t === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0] })
                }
                className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  txForm.type === t
                    ? t === 'income' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {t === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </button>
            ))}
          </div>
          <Field label="Unit / Brand">
            <div className="grid grid-cols-3 gap-2">
              {FINANCE_UNITS.map((u) => (
                <button
                  type="button"
                  key={u}
                  onClick={() => setTxForm({ ...txForm, brand: u })}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    txForm.brand === u
                      ? BRAND_META[u].pillActiveCls
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {u === 'OUTLET' ? 'OUTLET (Bersama)' : u}
                </button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal">
              <input type="date" required value={txForm.date} onChange={(e) => setTxForm({ ...txForm, date: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Jumlah (Rp)">
              <input type="number" min={1} required value={txForm.amount || ''} onChange={(e) => setTxForm({ ...txForm, amount: Number(e.target.value) })} className={inputCls} />
            </Field>
            <Field label="Kategori">
              <select value={txForm.category} onChange={(e) => setTxForm({ ...txForm, category: e.target.value })} className={inputCls}>
                {(txForm.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Akun">
              <select required value={txForm.accountId} onChange={(e) => setTxForm({ ...txForm, accountId: e.target.value })} className={inputCls}>
                {db.financeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Keterangan">
            <input required value={txForm.description} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} className={inputCls} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTxModal(false)} className={btnSecondary}>Batal</button>
            <button type="submit" className={btnPrimary}>Simpan</button>
          </div>
        </form>
      </Modal>

      {/* Account Modal */}
      <Modal open={accModal} title="Tambah Akun Kas / Bank" onClose={() => setAccModal(false)}>
        <form onSubmit={saveAccount} className="space-y-3">
          <Field label="Nama Akun">
            <input required value={accForm.name} onChange={(e) => setAccForm({ ...accForm, name: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Unit / Brand">
            <div className="grid grid-cols-3 gap-2">
              {FINANCE_UNITS.map((u) => (
                <button
                  type="button"
                  key={u}
                  onClick={() => setTxForm({ ...txForm, brand: u })}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    txForm.brand === u
                      ? BRAND_META[u].pillActiveCls
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {u === 'OUTLET' ? 'OUTLET (Bersama)' : u}
                </button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Jenis">
              <select value={accForm.type} onChange={(e) => setAccForm({ ...accForm, type: e.target.value as FinanceAccount['type'] })} className={inputCls}>
                <option value="cash">Kas Tunai</option>
                <option value="bank">Bank</option>
                <option value="ewallet">E-Wallet / QRIS</option>
              </select>
            </Field>
            <Field label="No. Rekening">
              <input value={accForm.accountNumber} onChange={(e) => setAccForm({ ...accForm, accountNumber: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Saldo Awal (Rp)">
            <input type="number" min={0} value={accForm.initialBalance} onChange={(e) => setAccForm({ ...accForm, initialBalance: Number(e.target.value) })} className={inputCls} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAccModal(false)} className={btnSecondary}>Batal</button>
            <button type="submit" className={btnPrimary}>Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
