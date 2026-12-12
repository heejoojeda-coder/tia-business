import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Landmark,
  List,
  PiggyBank,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApp } from '../context/AppContext'
import { FinanceAccount, FinanceTransaction, FinanceTxType } from '../types'
import { exportToCsv, formatRupiah, getCurrentMonthISO, getTodayISO } from '../utils/format'
import {
  clearPendingFinanceAdd,
  FINANCE_ADD_EVENT,
  peekPendingFinanceAdd,
} from '../utils/mobileActions'
import {
  btnPrimary,
  btnSecondary,
  Field,
  inputCls,
  Modal,
  PremiumChartTooltip,
  StatCard,
  TabBar,
} from '../components/ui'

type FinTab = 'dashboard' | 'transactions' | 'accounts' | 'budget' | 'report'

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

  // Tx form (bisa dibuka dari tombol tengah "Catat" di bottom bar mobile)
  const [pendingAddType] = useState<FinanceTxType | null>(() => peekPendingFinanceAdd())
  const [txModal, setTxModal] = useState(pendingAddType !== null)
  const [txForm, setTxForm] = useState({
    date: getTodayISO(),
    type: (pendingAddType ?? 'expense') as FinanceTxType,
    category: pendingAddType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
    accountId: db.financeAccounts[0]?.id || '',
    amount: 0,
    description: '',
  })

  const [savingFin, setSavingFin] = useState(false)

  // Pastikan accountId pada form transaksi selalu sinkron dengan daftar akun yang tersedia (mis. pasca sync Cloud)
  useEffect(() => {
    if (db.financeAccounts.length === 0) return
    setTxForm((prev) => {
      if (prev.accountId && db.financeAccounts.some((a) => a.id === prev.accountId)) return prev
      return { ...prev, accountId: db.financeAccounts[0].id }
    })
  }, [db.financeAccounts])

  useEffect(() => {
    clearPendingFinanceAdd()
    const handler = (ev: Event) => {
      const t = (ev as CustomEvent<{ type?: FinanceTxType }>).detail?.type ?? 'expense'
      clearPendingFinanceAdd()
      setTxForm((f) => ({
        ...f,
        type: t,
        category: t === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
      }))
      setTxModal(true)
    }
    window.addEventListener(FINANCE_ADD_EVENT, handler)
    return () => window.removeEventListener(FINANCE_ADD_EVENT, handler)
  }, [])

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
  const monthTx = db.financeTransactions.filter((t) => (t.date || '').startsWith(month))
  const monthIncome = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const monthExpense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const monthNet = monthIncome - monthExpense
  const netMarginPct =
    monthIncome > 0
      ? Math.round((monthNet / monthIncome) * 100)
      : monthExpense > 0
      ? -100
      : 0

  // Perbandingan bulan sebelumnya
  const prevMonthKey = useMemo(() => {
    const [y, m] = month.split('-').map(Number)
    const d = new Date(y, m - 2, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }, [month])

  const prevMonthTx = db.financeTransactions.filter((t) => (t.date || '').startsWith(prevMonthKey))
  const prevMonthIncome = prevMonthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const prevMonthExpense = prevMonthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

  const incomeDeltaPct =
    prevMonthIncome > 0 ? Math.round(((monthIncome - prevMonthIncome) / prevMonthIncome) * 100) : null
  const expenseDeltaPct =
    prevMonthExpense > 0 ? Math.round(((monthExpense - prevMonthExpense) / prevMonthExpense) * 100) : null

  // Arus kas hari ini & gaji belum dibayar periode ini
  const todayISO = getTodayISO()
  const todayFinTx = db.financeTransactions.filter((t) => t.date === todayISO)
  const todayFinIncome = todayFinTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const todayFinExpense = todayFinTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const unpaidPayrollTotal = db.payrolls
    .filter((p) => p.period === month && p.status === 'Draft')
    .reduce((s, p) => s + p.netSalary, 0)

  const topExpenseCategories = useMemo(() => {
    const map = new Map<string, number>()
    monthTx
      .filter((t) => t.type === 'expense')
      .forEach((t) => map.set(t.category, (map.get(t.category) || 0) + t.amount))
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
  }, [monthTx])

  const budgetAlerts = useMemo(() => {
    return db.budgets
      .map((b) => {
        const spent = monthTx
          .filter((t) => t.type === 'expense' && t.category === b.category)
          .reduce((s, t) => s + t.amount, 0)
        const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0
        return { ...b, spent, pct }
      })
      .sort((a, b) => b.pct - a.pct)
  }, [db.budgets, monthTx])

  const recentFinanceTx = useMemo(
    () =>
      monthTx
        .map((tx, idx) => ({ tx, idx }))
        .sort((a, b) => (b.tx.date || '').localeCompare(a.tx.date || '') || b.idx - a.idx)
        .slice(0, 5)
        .map((x) => x.tx),
    [monthTx]
  )

  // 6-month chart
  const [finChartMode, setFinChartMode] = useState<'curve' | 'net' | 'bar'>('curve')

  const chartData = useMemo(() => {
    const [y, m] = month.split('-').map(Number)
    const out: { bulan: string; Pemasukan: number; Pengeluaran: number; LabaBersih: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const txs = db.financeTransactions.filter((t) => (t.date || '').startsWith(key))
      const inc = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
      const exp = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
      out.push({
        bulan: d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
        Pemasukan: inc,
        Pengeluaran: exp,
        LabaBersih: inc - exp,
      })
    }
    return out
  }, [db.financeTransactions, month])

  const sparkIncome = useMemo(() => chartData.map((d) => d.Pemasukan), [chartData])
  const sparkExpense = useMemo(() => chartData.map((d) => d.Pengeluaran), [chartData])
  const sparkNet = useMemo(() => chartData.map((d) => d.LabaBersih), [chartData])

  const groupByCategory = (type: FinanceTxType) => {
    const map = new Map<string, number>()
    monthTx
      .filter((t) => t.type === type)
      .forEach((t) => map.set(t.category, (map.get(t.category) || 0) + t.amount))
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }

  const filteredTx = monthTx
    .map((tx, idx) => ({ tx, idx }))
    .filter(
      ({ tx: t }) =>
        (filterType === 'all' || t.type === filterType) &&
        (filterAccount === 'all' || t.accountId === filterAccount)
    )
    .sort((a, b) => (b.tx.date || '').localeCompare(a.tx.date || '') || b.idx - a.idx)
    .map((x) => x.tx)

  const accountName = (id: string) => db.financeAccounts.find((a) => a.id === id)?.name || '-'

  const saveTx = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingFin) return
    const effectiveAccId =
      (txForm.accountId && db.financeAccounts.some((a) => a.id === txForm.accountId)
        ? txForm.accountId
        : db.financeAccounts[0]?.id) || ''
    if (txForm.amount <= 0 || !effectiveAccId) {
      alert('Pastikan nominal lebih dari 0 dan akun kas/bank sudah dipilih.')
      return
    }
    const cleanDesc = txForm.description.trim()
    if (!cleanDesc) {
      alert('Keterangan transaksi wajib diisi.')
      return
    }
    setSavingFin(true)
    try {
      const tx: Omit<FinanceTransaction, 'id'> = {
        ...txForm,
        accountId: effectiveAccId,
        description: cleanDesc,
        source: 'manual',
        createdBy: session?.user.name || '-',
      }
      await addFinanceTransaction(tx)
      setTxModal(false)
      setTxForm({ ...txForm, accountId: effectiveAccId, amount: 0, description: '' })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan transaksi keuangan.')
    } finally {
      setSavingFin(false)
    }
  }

  const saveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingFin) return
    const cleanName = accForm.name.trim()
    if (!cleanName) {
      alert('Nama akun kas/bank wajib diisi.')
      return
    }
    setSavingFin(true)
    try {
      await addFinanceAccount({ ...accForm, name: cleanName, accountNumber: (accForm.accountNumber || '').trim() })
      setAccModal(false)
      setAccForm({ name: '', type: 'bank', accountNumber: '', initialBalance: 0 })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menambahkan akun keuangan.')
    } finally {
      setSavingFin(false)
    }
  }

  const saveBudget = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingFin || bdgLimit <= 0) return
    setSavingFin(true)
    try {
      const existing = db.budgets.find((b) => b.category === bdgCategory)
      await updateBudget({ category: bdgCategory, monthlyLimit: bdgLimit }, existing?.id)
      setBdgLimit(0)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan anggaran.')
    } finally {
      setSavingFin(false)
    }
  }

  const handleDeleteTx = async (id: string) => {
    if (!window.confirm('Hapus transaksi ini?')) return
    try {
      await deleteFinanceTransaction(id)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menghapus transaksi.')
    }
  }

  const handleDeleteBudget = async (id: string, category: string) => {
    if (!window.confirm(`Hapus anggaran untuk kategori "${category}"?`)) return
    try {
      await deleteBudget(id)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menghapus anggaran.')
    }
  }

  const MonthPicker = (
    <input
      type="month"
      value={month}
      onChange={(e) => setMonth(e.target.value || getCurrentMonthISO())}
      className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
    />
  )

  return (
    <div className="space-y-5">
      <div className="hidden md:block">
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
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-semibold">Periode:</span>
          {MonthPicker}
        </div>
        <button onClick={() => setTxModal(true)} className={`hidden md:inline-flex ${btnPrimary}`}>
          <Plus className="w-4 h-4" /> Catat Transaksi
        </button>
      </div>

      {/* ===== DASHBOARD ===== */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Total Saldo Likuid"
              value={formatRupiah(totalBalance)}
              hint={`${db.financeAccounts.length} akun kas/bank aktif`}
              accent="teal"
              badge="Likuiditas"
              icon={<Wallet className="w-4 h-4" />}
              sparkline={sparkNet}
            />
            <StatCard
              label="Pemasukan Bulan Ini"
              value={formatRupiah(monthIncome)}
              hint={`Hari ini: ${formatRupiah(todayFinIncome)}`}
              tone="text-[#047857]"
              accent="emerald"
              badge={
                incomeDeltaPct !== null
                  ? `${incomeDeltaPct >= 0 ? '+' : ''}${incomeDeltaPct}% vs bln lalu`
                  : undefined
              }
              icon={<ArrowDownCircle className="w-4 h-4" />}
              sparkline={sparkIncome}
            />
            <StatCard
              label="Pengeluaran Bulan Ini"
              value={formatRupiah(monthExpense)}
              hint={`Hari ini: ${formatRupiah(todayFinExpense)}`}
              tone="text-rose-600"
              accent="rose"
              badge={
                expenseDeltaPct !== null
                  ? `${expenseDeltaPct >= 0 ? '+' : ''}${expenseDeltaPct}% vs bln lalu`
                  : undefined
              }
              icon={<ArrowUpCircle className="w-4 h-4" />}
              sparkline={sparkExpense}
            />
            <StatCard
              label="Laba / Rugi Bersih"
              value={formatRupiah(monthNet)}
              hint={
                unpaidPayrollTotal > 0
                  ? `Gaji Draft: ${formatRupiah(unpaidPayrollTotal)}`
                  : 'Semua kewajiban gaji tercatat'
              }
              tone={monthNet >= 0 ? 'text-[#047857]' : 'text-rose-600'}
              accent={monthNet >= 0 ? 'emerald' : 'rose'}
              badge={`Margin ${netMarginPct}%`}
              icon={<TrendingUp className="w-4 h-4" />}
              sparkline={sparkNet}
            />
          </div>

          {/* Ringkasan Cepat Hari Ini & Kewajiban Gaji */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="premium-card rounded-2xl p-4 flex items-center justify-between text-xs border-l-4 border-l-emerald-500">
              <span className="font-bold text-slate-700">Kas Masuk Hari Ini</span>
              <span className="mds-numeric text-sm font-extrabold text-[#047857]">
                +{formatRupiah(todayFinIncome)}
              </span>
            </div>
            <div className="premium-card rounded-2xl p-4 flex items-center justify-between text-xs border-l-4 border-l-rose-500">
              <span className="font-bold text-slate-700">Kas Keluar Hari Ini</span>
              <span className="mds-numeric text-sm font-extrabold text-rose-600">
                -{formatRupiah(todayFinExpense)}
              </span>
            </div>
            <div className="premium-card rounded-2xl p-4 flex items-center justify-between text-xs border-l-4 border-l-amber-500">
              <span className="font-bold text-slate-700">Gaji Belum Dibayar ({month})</span>
              <span className="mds-numeric text-sm font-extrabold text-amber-700">
                {formatRupiah(unpaidPayrollTotal)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 premium-chart-card rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#007D85] mb-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Analitik Arus Kas 6 Bulan</span>
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-base tracking-tight">
                    {finChartMode === 'curve'
                      ? 'Kurva Pemasukan vs Pengeluaran'
                      : finChartMode === 'net'
                      ? 'Kurva Laba Bersih Bulanan'
                      : 'Perbandingan Batang Arus Kas'}
                  </h3>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/80">
                  {(
                    [
                      { key: 'curve', label: 'Kurva' },
                      { key: 'net', label: 'Laba Bersih' },
                      { key: 'bar', label: 'Batang' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setFinChartMode(m.key)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                        finChartMode === m.key
                          ? 'bg-gradient-to-r from-[#047857] to-[#007D85] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  {finChartMode === 'curve' ? (
                    <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="finIncGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#059669" stopOpacity={0.34} />
                          <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                        </linearGradient>
                        <linearGradient id="finExpGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#F43F5E" stopOpacity={0.26} />
                          <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="bulan"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                        dy={6}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickFormatter={(v) =>
                          Math.abs(v) >= 1_000_000
                            ? `${(v / 1_000_000).toFixed(1)}jt`
                            : `${Math.round(v / 1000)}rb`
                        }
                        width={54}
                      />
                      <Tooltip
                        content={<PremiumChartTooltip valueFormatter={(v) => formatRupiah(v)} />}
                      />
                      <Area
                        type="monotone"
                        dataKey="Pemasukan"
                        name="Pemasukan"
                        stroke="#059669"
                        strokeWidth={3}
                        fill="url(#finIncGrad)"
                        activeDot={{ r: 6, strokeWidth: 2, stroke: '#ffffff', fill: '#059669' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="Pengeluaran"
                        name="Pengeluaran"
                        stroke="#F43F5E"
                        strokeWidth={2.5}
                        fill="url(#finExpGrad)"
                        activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#F43F5E' }}
                      />
                    </AreaChart>
                  ) : finChartMode === 'net' ? (
                    <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="finNetGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#007D85" stopOpacity={0.36} />
                          <stop offset="95%" stopColor="#007D85" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="bulan"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                        dy={6}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickFormatter={(v) =>
                          Math.abs(v) >= 1_000_000
                            ? `${(v / 1_000_000).toFixed(1)}jt`
                            : `${Math.round(v / 1000)}rb`
                        }
                        width={54}
                      />
                      <Tooltip
                        content={<PremiumChartTooltip valueFormatter={(v) => formatRupiah(v)} />}
                      />
                      <Area
                        type="monotone"
                        dataKey="LabaBersih"
                        name="Laba Bersih"
                        stroke="#007D85"
                        strokeWidth={3}
                        fill="url(#finNetGrad)"
                        activeDot={{ r: 6, strokeWidth: 2, stroke: '#ffffff', fill: '#007D85' }}
                      />
                    </AreaChart>
                  ) : (
                    <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="bulan"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickFormatter={(v) =>
                          Math.abs(Number(v)) >= 1_000_000
                            ? `${(Number(v) / 1_000_000).toFixed(1)}jt`
                            : `${Math.round(Number(v) / 1000)}rb`
                        }
                        width={54}
                      />
                      <Tooltip
                        content={<PremiumChartTooltip valueFormatter={(v) => formatRupiah(v)} />}
                      />
                      <Bar dataKey="Pemasukan" fill="#059669" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="Pengeluaran" fill="#F43F5E" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
            <div className="premium-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Saldo per Akun</h3>
                  <p className="text-[11px] text-slate-500">Ringkasan kas & rekening aktif</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('accounts')}
                  className="text-[11px] font-bold text-[#007D85] hover:underline cursor-pointer"
                >
                  Kelola →
                </button>
              </div>
              <div className="space-y-2.5">
                {db.financeAccounts.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/90 border border-slate-100 hover:border-emerald-200 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 text-[#047857] flex items-center justify-center shrink-0">
                        <Landmark className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{a.name}</div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                          {a.type}
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 mds-numeric shrink-0">
                      {formatRupiah(accountBalance(a.id))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Insight Tambahan: Top Pengeluaran, Budget Watch, & Mutasi Terbaru */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Top 5 Kategori Pengeluaran */}
            <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Pos Pengeluaran Terbesar</h3>
                <p className="text-[11px] text-slate-500">Top 5 kategori biaya periode {month}.</p>
              </div>
              {topExpenseCategories.length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Belum ada pengeluaran pada periode ini.
                </div>
              ) : (
                <div className="space-y-3">
                  {topExpenseCategories.map(([cat, amt]) => {
                    const pct = monthExpense > 0 ? Math.round((amt / monthExpense) * 100) : 0
                    return (
                      <div key={cat} className="space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-bold text-slate-800 truncate">{cat}</span>
                          <span className="mds-numeric font-extrabold text-rose-600 shrink-0">
                            {formatRupiah(amt)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-rose-500 to-pink-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Monitoring Anggaran (Budget Watch) */}
            <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span>Kontrol Anggaran</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">Serapan anggaran bulanan per pos biaya.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('budget')}
                  className="text-[11px] font-bold text-[#007D85] hover:underline cursor-pointer"
                >
                  Atur →
                </button>
              </div>
              {budgetAlerts.length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Belum ada anggaran bulanan diatur.
                </div>
              ) : (
                <div className="space-y-3">
                  {budgetAlerts.slice(0, 5).map((b) => {
                    const over = b.pct > 100
                    const warn = b.pct >= 75 && b.pct <= 100
                    return (
                      <div key={b.id} className="space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-bold text-slate-800 truncate">{b.category}</span>
                          <span
                            className={`mds-numeric font-extrabold shrink-0 ${
                              over ? 'text-rose-600' : warn ? 'text-amber-600' : 'text-[#047857]'
                            }`}
                          >
                            {b.pct}% ({formatRupiah(b.spent)})
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              over
                                ? 'bg-gradient-to-r from-rose-500 to-red-600'
                                : warn
                                ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                                : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                            }`}
                            style={{ width: `${Math.min(100, b.pct)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* 5 Mutasi Transaksi Terakhir */}
            <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Mutasi Terbaru</h3>
                  <p className="text-[11px] text-slate-500">5 transaksi kas terakhir bulan ini.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('transactions')}
                  className="text-[11px] font-bold text-[#007D85] hover:underline cursor-pointer"
                >
                  Semua →
                </button>
              </div>
              {recentFinanceTx.length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Belum ada mutasi kas bulan ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {recentFinanceTx.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3 rounded-2xl bg-slate-50/90 border border-slate-100 hover:border-slate-200 transition flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{tx.category}</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {tx.date} • {tx.source.toUpperCase()} • {accountName(tx.accountId)}
                        </div>
                      </div>
                      <span
                        className={`mds-numeric font-extrabold shrink-0 ${
                          tx.type === 'income' ? 'text-[#047857]' : 'text-rose-600'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== TRANSACTIONS ===== */}
      {tab === 'transactions' && (
        <div className="premium-card rounded-3xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">Arus Kas</h3>
              <button
                className={`sm:hidden ${btnSecondary} !px-3 !py-1.5`}
                onClick={() =>
                  exportToCsv(
                    `arus-kas-${month}.csv`,
                    ['Tanggal', 'Jenis', 'Kategori', 'Akun', 'Keterangan', 'Sumber', 'Jumlah'],
                    filteredTx.map((t) => [
                      t.date,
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
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              <select value={filterType} onChange={(e) => setFilterType(e.target.value as 'all' | FinanceTxType)} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                <option value="all">Semua Jenis</option>
                <option value="income">Pemasukan</option>
                <option value="expense">Pengeluaran</option>
              </select>
              <select value={filterAccount} onChange={(e) => setFilterAccount(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                <option value="all">Semua Akun</option>
                {db.financeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <button
                className={`hidden sm:inline-flex ${btnSecondary}`}
                onClick={() =>
                  exportToCsv(
                    `arus-kas-${month}.csv`,
                    ['Tanggal', 'Jenis', 'Kategori', 'Akun', 'Keterangan', 'Sumber', 'Jumlah'],
                    filteredTx.map((t) => [
                      t.date,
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

          {/* Mobile Card List (< md) — gaya mutasi m-banking */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredTx.map((t) => {
              const isInc = t.type === 'income'
              return (
                <div key={t.id} className="py-3 first:pt-1 last:pb-1 flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isInc ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {isInc ? (
                      <ArrowDownCircle className="w-4 h-4" />
                    ) : (
                      <ArrowUpCircle className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                      {t.description || t.category}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500">
                      <span className="mds-numeric">{t.date}</span>
                      <span>•</span>
                      <span className="truncate max-w-[140px]">{accountName(t.accountId)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-slate-100 text-slate-600">
                        {t.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold ${
                          t.source === 'pos'
                            ? 'bg-emerald-50 text-emerald-700'
                            : t.source === 'hr'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {t.source === 'pos' ? 'Kasir' : t.source === 'hr' ? 'HRD' : 'Manual'}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`mds-numeric text-xs font-extrabold whitespace-nowrap ${
                        isInc ? 'text-[#047857]' : 'text-rose-600'
                      }`}
                    >
                      {isInc ? '+' : '-'}
                      {formatRupiah(t.amount)}
                    </span>
                    {t.source === 'manual' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTx(t.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        aria-label="Hapus transaksi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
            {filteredTx.length === 0 && (
              <div className="text-center text-slate-400 text-xs py-8">
                Tidak ada transaksi pada periode ini.
              </div>
            )}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2.5 pr-3">Tanggal</th>
                  <th className="py-2.5 px-3">Keterangan</th>
                  <th className="py-2.5 px-3">Kategori</th>
                  <th className="py-2.5 px-3">Akun</th>
                  <th className="py-2.5 px-3">Sumber</th>
                  <th className="py-2.5 px-3 text-right">Jumlah</th>
                  <th className="py-2.5 pl-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTx.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">{t.date}</td>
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
                    <td className={`py-2.5 px-3 text-right font-extrabold mds-numeric whitespace-nowrap ${t.type === 'income' ? 'text-[#047857]' : 'text-rose-600'}`}>
                      {t.type === 'income' ? '+' : '-'}{formatRupiah(t.amount)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {t.source === 'manual' && (
                        <button
                          onClick={() => handleDeleteTx(t.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredTx.length === 0 && (
                  <tr><td colSpan={7} className="text-center text-slate-400 py-8">Tidak ada transaksi pada periode ini.</td></tr>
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
                <div key={a.id} className="premium-card premium-card-hover relative overflow-hidden rounded-3xl p-5 sm:p-6">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#047857] via-[#059669] to-[#00A3AD]" />
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 text-[#047857] flex items-center justify-center shrink-0">
                        <Landmark className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 text-sm truncate">{a.name}</div>
                        <div className="text-[11px] text-slate-500 mds-numeric truncate">
                          {a.accountNumber || a.type.toUpperCase()}
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-slate-100 text-slate-600">
                      {a.type}
                    </span>
                  </div>
                  <div className="text-2xl font-extrabold text-[#0F172A] mds-numeric">
                    {formatRupiah(accountBalance(a.id))}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1.5 mds-numeric">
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
          <div className="xl:col-span-2 premium-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="font-bold text-slate-900">Realisasi Anggaran Bulanan</h3>
            {db.budgets.map((b) => {
              const used = monthTx
                .filter((t) => t.type === 'expense' && t.category === b.category)
                .reduce((s, t) => s + t.amount, 0)
              const pct = b.monthlyLimit > 0 ? Math.round((used / b.monthlyLimit) * 100) : 0
              return (
                <div key={b.id} className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-800 block truncate">{b.category}</span>
                      <span className="mds-numeric text-[11px] text-slate-500">
                        {formatRupiah(used)} / {formatRupiah(b.monthlyLimit)} ({pct}%)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteBudget(b.id, b.category)}
                      className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                      aria-label={`Hapus anggaran ${b.category}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct > 100 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              )
            })}
            {db.budgets.length === 0 && <p className="text-xs text-slate-400">Belum ada anggaran.</p>}
          </div>
          <form onSubmit={saveBudget} className="premium-card rounded-3xl p-5 sm:p-6 space-y-3 h-fit">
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
        <div className="premium-card rounded-3xl p-4 sm:p-8 max-w-3xl">
          <div className="text-center mb-5 sm:mb-6">
            <div className="font-extrabold text-base sm:text-lg">{db.settings.businessName}</div>
            <div className="text-sm font-semibold text-slate-700">Laporan Laba Rugi</div>
            <div className="text-xs text-slate-500">
              Periode{' '}
              {(() => {
                const [y, m] = month.split('-').map(Number)
                return y && m
                  ? new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
                      month: 'long',
                      year: 'numeric',
                    })
                  : month
              })()}
            </div>
          </div>
          <div className="space-y-5 text-xs sm:text-sm">
            <div>
              <div className="font-bold text-emerald-700 mb-2">PENDAPATAN</div>
              {groupByCategory('income').map(([cat, amt]) => (
                <div key={cat} className="flex justify-between gap-2 py-1 pl-3 sm:pl-4 text-slate-700">
                  <span className="min-w-0 truncate">{cat}</span>
                  <span className="mds-numeric whitespace-nowrap shrink-0">{formatRupiah(amt)}</span>
                </div>
              ))}
              <div className="flex justify-between gap-2 py-2 border-t border-slate-200 font-bold">
                <span>Total Pendapatan</span>
                <span className="mds-numeric whitespace-nowrap">{formatRupiah(monthIncome)}</span>
              </div>
            </div>
            <div>
              <div className="font-bold text-rose-700 mb-2">BEBAN / PENGELUARAN</div>
              {groupByCategory('expense').map(([cat, amt]) => (
                <div key={cat} className="flex justify-between gap-2 py-1 pl-3 sm:pl-4 text-slate-700">
                  <span className="min-w-0 truncate">{cat}</span>
                  <span className="mds-numeric whitespace-nowrap shrink-0">{formatRupiah(amt)}</span>
                </div>
              ))}
              <div className="flex justify-between gap-2 py-2 border-t border-slate-200 font-bold">
                <span>Total Beban</span>
                <span className="mds-numeric whitespace-nowrap">{formatRupiah(monthExpense)}</span>
              </div>
            </div>
            <div className={`flex justify-between gap-2 p-3 rounded-xl font-extrabold text-sm sm:text-base ${monthIncome - monthExpense >= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
              <span>{monthIncome - monthExpense >= 0 ? 'LABA BERSIH' : 'RUGI BERSIH'}</span>
              <span className="mds-numeric whitespace-nowrap">{formatRupiah(monthIncome - monthExpense)}</span>
            </div>
          </div>
          <div className="mt-5 sm:mt-6 flex justify-end no-print">
            <button onClick={() => window.print()} className={`${btnSecondary} w-full sm:w-auto`}>Cetak Laporan</button>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
