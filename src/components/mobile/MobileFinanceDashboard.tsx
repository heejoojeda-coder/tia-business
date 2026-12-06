import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  LayoutGrid,
  PiggyBank,
  ShoppingCart,
  Smartphone,
  Wallet,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { formatRupiah, getCurrentMonthISO } from '../../utils/format'

const HIDE_FIN_KEY = 'yulitiani_mobile_hide_fin_v1'

interface MobileFinanceDashboardProps {
  onNavigateSubPage: (subKey: string) => void
  onOpenPos?: () => void
  onBackToHub: () => void
}

export const MobileFinanceDashboard: React.FC<MobileFinanceDashboardProps> = ({
  onNavigateSubPage,
  onOpenPos,
  onBackToHub,
}) => {
  const { db, canAccess } = useApp()
  const [hideAmount, setHideAmount] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_FIN_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(HIDE_FIN_KEY, hideAmount ? '1' : '0')
    } catch {
      // ignore
    }
  }, [hideAmount])

  const currentMonth = getCurrentMonthISO()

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

    const recentTx = [...db.financeTransactions]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 6)

    return {
      accountBalances,
      totalBalance,
      monthIncome,
      monthExpense,
      recentTx,
    }
  }, [db.financeAccounts, db.financeTransactions, currentMonth])

  const masked = (val: number) => (hideAmount ? 'Rp ••••••••' : formatRupiah(val))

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
      onClick: () => onNavigateSubPage('transactions'),
    },
    {
      label: 'Pengeluaran',
      icon: <ArrowUpRight className="w-5 h-5" />,
      bg: 'bg-rose-50 border-rose-100',
      color: 'text-rose-600',
      onClick: () => onNavigateSubPage('transactions'),
    },
    ...(canAccess('pos') && onOpenPos
      ? [
          {
            label: 'Kasir POS',
            icon: <ShoppingCart className="w-5 h-5" />,
            bg: 'bg-cyan-50 border-cyan-100',
            color: 'text-cyan-700',
            onClick: onOpenPos,
          },
        ]
      : []),
    {
      label: 'Portal Hub',
      icon: <LayoutGrid className="w-5 h-5" />,
      bg: 'bg-slate-100 border-slate-200/80',
      color: 'text-slate-700',
      onClick: onBackToHub,
    },
  ]

  return (
    <div className="space-y-4">
      {/* Hero Card Total Saldo (Gaya M-Banking) */}
      <section className="mbank-balance-card rounded-3xl p-4 border border-white/90 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              Total Saldo Kas &amp; Rekening
            </div>
            <div className="mds-numeric text-2xl font-extrabold text-[#0F172A] tracking-tight mt-0.5">
              {masked(summary.totalBalance)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHideAmount((v) => !v)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            aria-label="Toggle saldo"
          >
            {hideAmount ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* Pemasukan vs Pengeluaran Bulan Ini */}
        <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="rounded-2xl bg-emerald-50/75 border border-emerald-100 px-3 py-2">
            <div className="text-[10px] font-semibold text-emerald-800/80 flex items-center gap-1">
              <ArrowDownLeft className="w-3 h-3" />
              <span>Masuk Bulan Ini</span>
            </div>
            <div className="mds-numeric text-xs font-extrabold text-emerald-700 mt-0.5 truncate">
              {masked(summary.monthIncome)}
            </div>
          </div>
          <div className="rounded-2xl bg-rose-50/75 border border-rose-100 px-3 py-2">
            <div className="text-[10px] font-semibold text-rose-800/80 flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3" />
              <span>Keluar Bulan Ini</span>
            </div>
            <div className="mds-numeric text-xs font-extrabold text-rose-600 mt-0.5 truncate">
              {masked(summary.monthExpense)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateSubPage('transactions')}
          className="w-full py-2.5 px-4 rounded-2xl mbank-fab-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Catat &amp; Kelola Mutasi Transaksi</span>
        </button>
      </section>

      {/* Strip Kartu Rekening Horizontal (Gaya Kartu M-Banking) */}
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
                className="min-w-[175px] rounded-2xl p-3.5 text-left bg-gradient-to-br from-[#064E3B] to-[#007D85] text-white shadow-sm shrink-0 active:scale-[0.98] transition cursor-pointer"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                    {acc.type === 'bank' ? 'Bank' : acc.type === 'ewallet' ? 'E-Wallet' : 'Kas Tunai'}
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

      {/* Grid Menu Ikon 4 Kolom */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
          Layanan Keuangan
        </h3>
        <div className="grid grid-cols-4 gap-y-4 gap-x-2">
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

      {/* Mutasi Transaksi Terakhir */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Mutasi Terakhir
          </h3>
          <button
            type="button"
            onClick={() => onNavigateSubPage('transactions')}
            className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {summary.recentTx.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">
            Belum ada mutasi keuangan tercatat.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {summary.recentTx.map((tx) => {
              const isInc = tx.type === 'income'
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onNavigateSubPage('transactions')}
                  className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center gap-3 text-left cursor-pointer"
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
                    <div className="text-[11px] text-slate-400 truncate">
                      {tx.category} • {tx.date}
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
      </section>
    </div>
  )
}
