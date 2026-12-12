import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  PieChart,
  PiggyBank,
  Receipt,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApp } from '../../context/AppContext'
import { FinanceTransaction } from '../../types'
import { formatDate, formatRupiah, getCurrentMonthISO, getTodayISO } from '../../utils/format'
import { requestFinanceAddTx } from '../../utils/mobileActions'
import { PremiumChartTooltip } from '../ui'

const HIDE_FIN_KEY = 'yulitiani_mobile_hide_fin_v1'

type FinInsightTab = 'pengeluaran' | 'anggaran' | 'mutasi'

function formatRelativeDate(ymd: string, todayISO: string): string {
  if (!ymd) return '-'
  if (ymd === todayISO) return 'Hari ini'
  const t = new Date(`${todayISO}T00:00:00`)
  const y = new Date(t)
  y.setDate(t.getDate() - 1)
  const yISO = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(
    y.getDate()
  ).padStart(2, '0')}`
  if (ymd === yISO) return 'Kemarin'
  const parsed = new Date(`${ymd}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return ymd
  return parsed.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}

function getSourceBadge(source: FinanceTransaction['source']): {
  label: string
  className: string
} {
  switch (source) {
    case 'pos':
      return {
        label: 'POS',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      }
    case 'hr':
      return {
        label: 'HR/Gaji',
        className: 'bg-amber-50 text-amber-700 border-amber-200/80',
      }
    default:
      return {
        label: 'Manual',
        className: 'bg-slate-100 text-slate-600 border-slate-200/80',
      }
  }
}

interface MobileFinanceDashboardProps {
  onNavigateSubPage: (subKey: string) => void
}

export const MobileFinanceDashboard: React.FC<MobileFinanceDashboardProps> = ({
  onNavigateSubPage,
}) => {
  const { db } = useApp()
  const [hideAmount, setHideAmount] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_FIN_KEY) === '1'
    } catch {
      return false
    }
  })

  const [chartMode, setChartMode] = useState<'curve' | 'net'>('curve')
  const [insightTab, setInsightTab] = useState<FinInsightTab>('pengeluaran')
  const [selectedTx, setSelectedTx] = useState<FinanceTransaction | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(HIDE_FIN_KEY, hideAmount ? '1' : '0')
    } catch {
      // ignore
    }
  }, [hideAmount])

  const currentMonth = getCurrentMonthISO()
  const todayISO = getTodayISO()

  const monthLabel = useMemo(() => {
    const [y, m] = currentMonth.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
      month: 'short',
      year: 'numeric',
    })
  }, [currentMonth])

  const accountNameMap = useMemo(() => {
    const map = new Map<string, string>()
    db.financeAccounts.forEach((a) => map.set(a.id, a.name))
    return map
  }, [db.financeAccounts])

  const summary = useMemo(() => {
    const accountBalances = db.financeAccounts.map((acc) => {
      const delta = db.financeTransactions
        .filter((tx) => tx.accountId === acc.id)
        .reduce((s, tx) => s + (tx.type === 'income' ? tx.amount : -tx.amount), 0)
      return {
        ...acc,
        balance: (acc.initialBalance || 0) + delta,
      }
    })

    const totalBalance = accountBalances.reduce((s, a) => s + a.balance, 0)

    const monthTx = db.financeTransactions.filter((tx) =>
      (tx.date || '').startsWith(currentMonth)
    )
    const monthIncome = monthTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0)
    const monthExpense = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0)
    const monthNet = monthIncome - monthExpense
    const netMarginPct =
      monthIncome > 0
        ? Math.round((monthNet / monthIncome) * 100)
        : monthExpense > 0
        ? -100
        : 0

    // Bulan sebelumnya untuk perbandingan delta
    const [y, m] = currentMonth.split('-').map(Number)
    const prevDate = new Date(y, m - 2, 1)
    const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(
      2,
      '0'
    )}`
    const prevMonthTx = db.financeTransactions.filter((tx) =>
      (tx.date || '').startsWith(prevMonthKey)
    )
    const prevMonthIncome = prevMonthTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0)
    const prevMonthExpense = prevMonthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0)

    const incomeDeltaPct =
      prevMonthIncome > 0
        ? Math.round(((monthIncome - prevMonthIncome) / prevMonthIncome) * 100)
        : null
    const expenseDeltaPct =
      prevMonthExpense > 0
        ? Math.round(((monthExpense - prevMonthExpense) / prevMonthExpense) * 100)
        : null

    // Arus kas hari ini & gaji belum dibayar
    const todayTx = db.financeTransactions.filter((t) => t.date === todayISO)
    const todayIncome = todayTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0)
    const todayExpense = todayTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0)

    const unpaidPayrollTotal = db.payrolls
      .filter((p) => p.period === currentMonth && p.status === 'Draft')
      .reduce((s, p) => s + p.netSalary, 0)

    // Top 5 Pos Pengeluaran
    const expMap = new Map<string, number>()
    monthTx
      .filter((t) => t.type === 'expense')
      .forEach((t) => expMap.set(t.category, (expMap.get(t.category) || 0) + t.amount))
    const topExpenseCategories = Array.from(expMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)

    // Kontrol Anggaran (Budget Watch)
    const budgetAlerts = db.budgets
      .map((b) => {
        const spent = monthTx
          .filter((t) => t.type === 'expense' && t.category === b.category)
          .reduce((s, t) => s + t.amount, 0)
        const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0
        return { ...b, spent, pct }
      })
      .sort((a, b) => b.pct - a.pct)

    const overBudgetCount = budgetAlerts.filter((b) => b.pct > 100).length

    // 5 Mutasi Terakhir Bulan Ini
    const recentMonthTx = [...monthTx]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 5)

    // Data kurva 6 bulan terakhir
    const chartSeries: {
      bulan: string
      Pemasukan: number
      Pengeluaran: number
      LabaBersih: number
    }[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const txs = db.financeTransactions.filter((t) => (t.date || '').startsWith(key))
      const inc = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
      const exp = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
      chartSeries.push({
        bulan: d.toLocaleDateString('id-ID', { month: 'short' }),
        Pemasukan: inc,
        Pengeluaran: exp,
        LabaBersih: inc - exp,
      })
    }

    const total6mIncome = chartSeries.reduce((s, d) => s + d.Pemasukan, 0)
    const total6mExpense = chartSeries.reduce((s, d) => s + d.Pengeluaran, 0)

    return {
      accountBalances,
      totalBalance,
      monthIncome,
      monthExpense,
      monthNet,
      netMarginPct,
      incomeDeltaPct,
      expenseDeltaPct,
      todayIncome,
      todayExpense,
      unpaidPayrollTotal,
      topExpenseCategories,
      budgetAlerts,
      overBudgetCount,
      recentMonthTx,
      chartSeries,
      total6mIncome,
      total6mExpense,
    }
  }, [db.financeAccounts, db.financeTransactions, db.budgets, db.payrolls, currentMonth, todayISO])

  const masked = (val: number) => (hideAmount ? 'Rp ••••••' : formatRupiah(val))

  const menuIcons = [
    {
      label: 'Mutasi Kas',
      icon: <ArrowLeftRight className="w-5 h-5" />,
      bg: 'bg-teal-50 border-teal-100',
      color: 'text-[#007D85]',
      onClick: () => onNavigateSubPage('transactions'),
    },
    {
      label: 'Rekening',
      icon: <Landmark className="w-5 h-5" />,
      bg: 'bg-emerald-50 border-emerald-100',
      color: 'text-emerald-600',
      onClick: () => onNavigateSubPage('accounts'),
    },
    {
      label: 'Anggaran',
      icon: <PiggyBank className="w-5 h-5" />,
      bg: 'bg-amber-50 border-amber-100',
      color: 'text-amber-600',
      onClick: () => onNavigateSubPage('budget'),
    },
    {
      label: 'Laba Rugi',
      icon: <BarChart3 className="w-5 h-5" />,
      bg: 'bg-indigo-50 border-indigo-100',
      color: 'text-indigo-600',
      onClick: () => onNavigateSubPage('report'),
    },
    {
      label: 'Pemasukan',
      icon: <ArrowDownLeft className="w-5 h-5" />,
      bg: 'bg-emerald-50 border-emerald-100',
      color: 'text-emerald-700',
      onClick: () => {
        requestFinanceAddTx('income')
        onNavigateSubPage('transactions')
      },
    },
    {
      label: 'Pengeluaran',
      icon: <ArrowUpRight className="w-5 h-5" />,
      bg: 'bg-rose-50 border-rose-100',
      color: 'text-rose-600',
      onClick: () => {
        requestFinanceAddTx('expense')
        onNavigateSubPage('transactions')
      },
    },
  ]

  return (
    <div className="space-y-4">
      {/* 1. Hero Card Total Saldo & Arus Kas Bulan Ini */}
      <section className="mbank-balance-card rounded-3xl p-4 border border-white/90 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center flex-wrap gap-1.5">
              <span>Total Saldo Kas &amp; Rekening</span>
              <span className="px-1.5 py-0.5 rounded-full bg-teal-50 text-[#007D85] text-[10px] font-bold">
                {monthLabel}
              </span>
            </div>
            <div className="mds-numeric text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight mt-0.5 truncate">
              {masked(summary.totalBalance)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHideAmount((v) => !v)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
            aria-label="Toggle saldo"
          >
            {hideAmount ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* Pemasukan vs Pengeluaran Bulan Ini */}
        <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="rounded-2xl bg-emerald-50/75 border border-emerald-100 px-3 py-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-emerald-800/80 flex items-center gap-0.5">
                <ArrowDownLeft className="w-3 h-3" />
                Masuk
              </span>
              {summary.incomeDeltaPct !== null && (
                <span className="text-[9.5px] font-extrabold text-emerald-700 bg-white/80 px-1.5 py-0.2 rounded-full">
                  {summary.incomeDeltaPct >= 0 ? '+' : ''}
                  {summary.incomeDeltaPct}%
                </span>
              )}
            </div>
            <div className="mds-numeric text-xs font-extrabold text-emerald-700 mt-0.5 truncate">
              {masked(summary.monthIncome)}
            </div>
          </div>

          <div className="rounded-2xl bg-rose-50/75 border border-rose-100 px-3 py-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-rose-800/80 flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />
                Keluar
              </span>
              {summary.expenseDeltaPct !== null && (
                <span className="text-[9.5px] font-extrabold text-rose-600 bg-white/80 px-1.5 py-0.2 rounded-full">
                  {summary.expenseDeltaPct >= 0 ? '+' : ''}
                  {summary.expenseDeltaPct}%
                </span>
              )}
            </div>
            <div className="mds-numeric text-xs font-extrabold text-rose-600 mt-0.5 truncate">
              {masked(summary.monthExpense)}
            </div>
          </div>
        </div>

        {/* Strip Laba/Rugi Bersih + Arus Kas Hari Ini */}
        <div className="rounded-2xl bg-slate-50/90 border border-slate-100 px-3 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold text-slate-600 flex items-center gap-1">
              {summary.monthNet >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
              )}
              <span>{summary.monthNet >= 0 ? 'Laba Bersih' : 'Rugi Bersih'}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                  summary.monthNet >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-600'
                }`}
              >
                {summary.netMarginPct}%
              </span>
            </span>
            <span
              className={`mds-numeric text-xs font-extrabold ${
                summary.monthNet >= 0 ? 'text-[#047857]' : 'text-rose-600'
              }`}
            >
              {masked(summary.monthNet)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 pt-1 border-t border-slate-200/70">
            <span>Arus kas hari ini</span>
            <span className="mds-numeric flex items-center gap-2">
              <span className="text-emerald-700">
                +{hideAmount ? '•••' : formatRupiah(summary.todayIncome)}
              </span>
              <span className="text-rose-600">
                -{hideAmount ? '•••' : formatRupiah(summary.todayExpense)}
              </span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            requestFinanceAddTx('expense')
            onNavigateSubPage('transactions')
          }}
          className="w-full py-2.5 px-4 rounded-2xl mbank-fab-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Catat Transaksi Baru</span>
        </button>
      </section>

      {/* Banner Peringatan Gaji Draft / Anggaran Melebihi Batas */}
      {(summary.unpaidPayrollTotal > 0 || summary.overBudgetCount > 0) && (
        <div className="space-y-2">
          {summary.unpaidPayrollTotal > 0 && (
            <button
              type="button"
              onClick={() => onNavigateSubPage('report')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-left active:scale-[0.99] transition cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-white text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-extrabold text-amber-900">
                  Gaji Belum Dibayar ({monthLabel})
                </span>
                <span className="block text-[11px] font-bold text-amber-700 mds-numeric">
                  {masked(summary.unpaidPayrollTotal)} masih berstatus Draft
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-amber-400 shrink-0" />
            </button>
          )}
          {summary.overBudgetCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigateSubPage('budget')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-rose-50 border border-rose-100 text-left active:scale-[0.99] transition cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-white text-rose-600 flex items-center justify-center shrink-0">
                <PiggyBank className="w-4 h-4" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-extrabold text-rose-800">
                  {summary.overBudgetCount} pos anggaran melebihi batas
                </span>
                <span className="block text-[11px] text-rose-700/80">
                  Ketuk untuk tinjau serapan anggaran
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* 2. Strip Kartu Rekening Horizontal (Gaya M-Banking) */}
      {summary.accountBalances.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Rekening &amp; Dompet Kas
            </h3>
            <button
              type="button"
              onClick={() => onNavigateSubPage('accounts')}
              className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
            >
              <span>Kelola</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {summary.accountBalances.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => onNavigateSubPage('accounts')}
                className="min-w-[170px] max-w-[200px] rounded-2xl p-3.5 text-left bg-gradient-to-br from-[#064E3B] to-[#007D85] text-white shadow-sm shrink-0 active:scale-[0.98] transition cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                    {acc.type === 'bank'
                      ? 'Bank'
                      : acc.type === 'ewallet'
                      ? 'E-Wallet'
                      : 'Kas Tunai'}
                  </span>
                  {acc.type === 'bank' ? (
                    <CreditCard className="w-4 h-4 text-emerald-200" />
                  ) : acc.type === 'ewallet' ? (
                    <Smartphone className="w-4 h-4 text-emerald-200" />
                  ) : (
                    <Wallet className="w-4 h-4 text-emerald-200" />
                  )}
                </div>
                <div className="text-xs font-bold text-white/95 truncate">{acc.name}</div>
                <div className="mds-numeric text-sm font-extrabold text-white mt-0.5 truncate">
                  {masked(acc.balance)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. Grid Menu Ikon 3 Kolom */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
          Layanan Keuangan
        </h3>
        <div className="grid grid-cols-3 gap-y-4 gap-x-2">
          {menuIcons.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
            >
              <div
                className={`w-12 h-12 rounded-2xl border flex items-center justify-center shadow-2xs ${item.bg} ${item.color}`}
              >
                {item.icon}
              </div>
              <span className="text-[11px] font-semibold text-slate-700 leading-tight text-center">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Kurva Arus Kas 6 Bulan (Versi Ringkas Mobile) */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Arus Kas 6 Bulan
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              {chartMode === 'curve' ? 'Pemasukan vs Pengeluaran' : 'Tren Laba Bersih Bulanan'}
            </p>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200/70 shrink-0">
            {(
              [
                { key: 'curve', label: 'Arus Kas' },
                { key: 'net', label: 'Laba' },
              ] as const
            ).map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setChartMode(m.key)}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition cursor-pointer ${
                  chartMode === m.key
                    ? 'bg-gradient-to-r from-[#047857] to-[#007D85] text-white shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mini Totals 6 Bulan */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-50/90 border border-slate-100 px-3 py-2">
          <div className="min-w-0">
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
              Masuk (6 Bln)
            </span>
            <span className="mds-numeric text-xs font-extrabold text-[#047857] truncate block">
              {masked(summary.total6mIncome)}
            </span>
          </div>
          <div className="min-w-0 border-l border-slate-200/80 pl-2.5">
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
              Keluar (6 Bln)
            </span>
            <span className="mds-numeric text-xs font-extrabold text-rose-600 truncate block">
              {masked(summary.total6mExpense)}
            </span>
          </div>
        </div>

        <div className="h-44 w-full -mx-1">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'curve' ? (
              <AreaChart
                data={summary.chartSeries}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="mobFinIncGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="mobFinExpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E11D48" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#E11D48" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="bulan"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#64748B', fontWeight: 600 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  width={46}
                  tickFormatter={(v) =>
                    hideAmount
                      ? '••'
                      : Math.abs(v) >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}jt`
                      : Math.abs(v) >= 1000
                      ? `${Math.round(v / 1000)}rb`
                      : `${v}`
                  }
                />
                <Tooltip
                  content={
                    <PremiumChartTooltip
                      valueFormatter={(v) => (hideAmount ? 'Rp ••••••' : formatRupiah(v))}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="Pemasukan"
                  name="Pemasukan"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#mobFinIncGrad)"
                  activeDot={{ r: 4.5, strokeWidth: 2, stroke: '#ffffff', fill: '#059669' }}
                />
                <Area
                  type="monotone"
                  dataKey="Pengeluaran"
                  name="Pengeluaran"
                  stroke="#E11D48"
                  strokeWidth={2}
                  fill="url(#mobFinExpGrad)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: '#E11D48' }}
                />
              </AreaChart>
            ) : (
              <AreaChart
                data={summary.chartSeries}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="mobFinNetGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#007D85" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#007D85" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="bulan"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#64748B', fontWeight: 600 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  width={46}
                  tickFormatter={(v) =>
                    hideAmount
                      ? '••'
                      : Math.abs(v) >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}jt`
                      : Math.abs(v) >= 1000
                      ? `${Math.round(v / 1000)}rb`
                      : `${v}`
                  }
                />
                <Tooltip
                  content={
                    <PremiumChartTooltip
                      valueFormatter={(v) => (hideAmount ? 'Rp ••••••' : formatRupiah(v))}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="LabaBersih"
                  name="Laba Bersih"
                  stroke="#007D85"
                  strokeWidth={2.5}
                  fill="url(#mobFinNetGrad)"
                  activeDot={{ r: 4.5, strokeWidth: 2, stroke: '#ffffff', fill: '#007D85' }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        <div className="flex items-center justify-center gap-4 text-[10.5px] font-semibold text-slate-500">
          {chartMode === 'curve' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E11D48]" />
                Pengeluaran
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#007D85]" />
              Laba Bersih Bulanan
            </span>
          )}
        </div>
      </section>

      {/* 5. Ringkasan Keuangan Bulan Ini (1 Kartu dengan 3 Tab Pill) */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Ringkasan {monthLabel}
          </h3>
          <button
            type="button"
            onClick={() =>
              onNavigateSubPage(insightTab === 'anggaran' ? 'budget' : 'transactions')
            }
            className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
          >
            <span>{insightTab === 'anggaran' ? 'Atur' : 'Lihat Semua'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3 Tab Pill */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/70">
          {(
            [
              {
                key: 'pengeluaran',
                label: 'Pos Biaya',
                icon: <PieChart className="w-3 h-3" />,
                count: summary.topExpenseCategories.length,
              },
              {
                key: 'anggaran',
                label: 'Anggaran',
                icon: <PiggyBank className="w-3 h-3" />,
                count: summary.budgetAlerts.length,
              },
              {
                key: 'mutasi',
                label: 'Mutasi',
                icon: <Receipt className="w-3 h-3" />,
                count: summary.recentMonthTx.length,
              },
            ] as const
          ).map((tab) => {
            const active = insightTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setInsightTab(tab.key)}
                className={`py-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                      active ? 'bg-teal-50 text-[#007D85]' : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* TAB 1: Top 5 Pos Pengeluaran */}
        {insightTab === 'pengeluaran' && (
          <>
            {summary.topExpenseCategories.length === 0 ? (
              <div className="rounded-2xl bg-slate-50/90 border border-dashed border-slate-200 px-4 py-6 text-center space-y-1.5">
                <p className="text-xs font-semibold text-slate-500">
                  Belum ada pengeluaran pada {monthLabel}.
                </p>
                <p className="text-[11px] text-slate-400">
                  5 pos biaya terbesar akan tampil otomatis saat ada transaksi keluar.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.topExpenseCategories.map(([cat, amt]) => {
                  const pct =
                    summary.monthExpense > 0 ? Math.round((amt / summary.monthExpense) * 100) : 0
                  return (
                    <div
                      key={cat}
                      className="p-2.5 rounded-2xl bg-slate-50/90 border border-slate-100 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0F172A] truncate">{cat}</span>
                        <span className="mds-numeric font-extrabold text-rose-600 shrink-0">
                          {masked(amt)}{' '}
                          <span className="text-[10px] font-bold text-slate-400">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* TAB 2: Kontrol Anggaran */}
        {insightTab === 'anggaran' && (
          <>
            {summary.budgetAlerts.length === 0 ? (
              <div className="rounded-2xl bg-slate-50/90 border border-dashed border-slate-200 px-4 py-6 text-center space-y-2.5">
                <p className="text-xs font-semibold text-slate-500">
                  Belum ada anggaran bulanan diatur.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateSubPage('budget')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-[#007D85] active:scale-95 transition cursor-pointer"
                >
                  <span>Atur Anggaran</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.budgetAlerts.slice(0, 5).map((b) => {
                  const over = b.pct > 100
                  const warn = b.pct >= 75 && b.pct <= 100
                  return (
                    <div
                      key={b.id}
                      className="p-2.5 rounded-2xl bg-slate-50/90 border border-slate-100 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0F172A] truncate">{b.category}</span>
                        <span
                          className={`mds-numeric font-extrabold shrink-0 ${
                            over ? 'text-rose-600' : warn ? 'text-amber-600' : 'text-[#047857]'
                          }`}
                        >
                          {b.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            over
                              ? 'bg-gradient-to-r from-rose-500 to-red-600'
                              : warn
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                              : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                          }`}
                          style={{ width: `${Math.min(100, b.pct)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 mds-numeric">
                        <span>Terpakai {masked(b.spent)}</span>
                        <span>Batas {masked(b.monthlyLimit)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* TAB 3: Mutasi Terbaru Bulan Ini */}
        {insightTab === 'mutasi' && (
          <>
            {summary.recentMonthTx.length === 0 ? (
              <div className="rounded-2xl bg-slate-50/90 border border-dashed border-slate-200 px-4 py-6 text-center space-y-2.5">
                <p className="text-xs font-semibold text-slate-500">
                  Belum ada mutasi kas pada {monthLabel}.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateSubPage('transactions')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-[#007D85] active:scale-95 transition cursor-pointer"
                >
                  <span>Buka Riwayat Mutasi</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.recentMonthTx.map((tx) => {
                  const isInc = tx.type === 'income'
                  const src = getSourceBadge(tx.source)
                  const accName = accountNameMap.get(tx.accountId) || 'Kas'
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => setSelectedTx(tx)}
                      className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center gap-2.5 text-left active:bg-slate-50 rounded-xl transition cursor-pointer"
                    >
                      <div
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                          isInc ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        {isInc ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-[#0F172A] truncate">
                          {tx.description || tx.category}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.2 rounded-md border text-[9.5px] font-bold ${src.className}`}
                          >
                            {src.label}
                          </span>
                          <span className="text-[10.5px] text-slate-400 truncate max-w-[110px]">
                            {accName}
                          </span>
                          <span className="text-[10.5px] text-slate-400">
                            • {formatRelativeDate(tx.date, todayISO)}
                          </span>
                        </div>
                      </div>
                      <div
                        className={`mds-numeric text-xs font-extrabold shrink-0 ${
                          isInc ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {hideAmount
                          ? '••••••'
                          : `${isInc ? '+' : '-'}${formatRupiah(tx.amount)}`}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* Bottom Sheet Quick Detail Mutasi */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end justify-center p-0 sm:p-4"
          onClick={() => setSelectedTx(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-4 pb-6 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto" />

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                      selectedTx.type === 'income'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {selectedTx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                      getSourceBadge(selectedTx.source).className
                    }`}
                  >
                    {getSourceBadge(selectedTx.source).label}
                  </span>
                </div>
                <h4 className="text-sm font-extrabold text-[#0F172A] mt-1">
                  {selectedTx.category}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Tutup detail mutasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Nominal</span>
                <span
                  className={`mds-numeric text-sm font-extrabold ${
                    selectedTx.type === 'income' ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {selectedTx.type === 'income' ? '+' : '-'}
                  {masked(selectedTx.amount)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Tanggal</span>
                <span className="font-bold text-[#0F172A]">{formatDate(selectedTx.date)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Rekening / Kas</span>
                <span className="font-bold text-[#0F172A]">
                  {accountNameMap.get(selectedTx.accountId) || '-'}
                </span>
              </div>
              {selectedTx.description && (
                <div className="pt-2 border-t border-slate-200/80">
                  <span className="block text-[10.5px] text-slate-400 mb-0.5">Keterangan</span>
                  <p className="font-semibold text-slate-700">{selectedTx.description}</p>
                </div>
              )}
              {selectedTx.createdBy && (
                <div className="flex justify-between gap-2 text-[11px] text-slate-400 pt-1">
                  <span>Dicatat oleh</span>
                  <span className="font-semibold text-slate-500">{selectedTx.createdBy}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedTx(null)
                  onNavigateSubPage('transactions')
                }}
                className="py-2.5 rounded-2xl mbank-fab-gradient text-white text-xs font-extrabold cursor-pointer"
              >
                Buka Mutasi Kas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
