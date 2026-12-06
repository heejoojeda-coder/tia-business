import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Calculator,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  LayoutGrid,
  Package,
  Printer,
  Receipt,
  ShoppingCart,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { formatRupiah, getTodayISO } from '../../utils/format'

const HIDE_POS_KEY = 'yulitiani_mobile_hide_pos_v1'

interface MobilePosDashboardProps {
  onNavigateSubPage: (subKey: string) => void
  onOpenSettings: () => void
  onBackToHub: () => void
}

export const MobilePosDashboard: React.FC<MobilePosDashboardProps> = ({
  onNavigateSubPage,
  onOpenSettings,
  onBackToHub,
}) => {
  const { db, session } = useApp()
  const [hideAmount, setHideAmount] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_POS_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(HIDE_POS_KEY, hideAmount ? '1' : '0')
    } catch {
      // ignore
    }
  }, [hideAmount])

  const todayISO = getTodayISO()

  const summary = useMemo(() => {
    const todayTx = db.posTransactions.filter((t) => (t.date || '').slice(0, 10) === todayISO)
    const todayRevenue = todayTx.reduce((s, t) => s + (t.total || 0), 0)
    const todayProfit = todayTx.reduce((s, t) => s + (t.grossProfit || 0), 0)
    const totalItemsSold = todayTx.reduce(
      (s, t) => s + t.items.reduce((isum, i) => isum + i.qty, 0),
      0
    )
    const lowStockProducts = db.products.filter(
      (p) => p.active && p.stock <= (p.minStock || 5)
    )
    const recentTx = [...db.posTransactions]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 6)

    return {
      todayRevenue,
      todayProfit,
      todayCount: todayTx.length,
      totalItemsSold,
      lowStockCount: lowStockProducts.length,
      recentTx,
    }
  }, [db.posTransactions, db.products, todayISO])

  const masked = (val: number) => (hideAmount ? 'Rp ••••••••' : formatRupiah(val))

  const menuIcons = [
    {
      label: 'Kasir POS',
      icon: <ShoppingCart className="w-5 h-5" />,
      bg: 'bg-emerald-50 border-emerald-100',
      color: 'text-emerald-600',
      onClick: () => onNavigateSubPage('pos'),
    },
    {
      label: 'Daftar Menu',
      icon: <UtensilsCrossed className="w-5 h-5" />,
      bg: 'bg-amber-50 border-amber-100',
      color: 'text-amber-600',
      onClick: () => onNavigateSubPage('menu:daftar'),
    },
    {
      label: 'Bahan Baku',
      icon: <Package className="w-5 h-5" />,
      bg: 'bg-teal-50 border-teal-100',
      color: 'text-[#007D85]',
      onClick: () => onNavigateSubPage('menu:bahan'),
    },
    {
      label: 'Simulasi HPP',
      icon: <Calculator className="w-5 h-5" />,
      bg: 'bg-cyan-50 border-cyan-100',
      color: 'text-cyan-700',
      onClick: () => onNavigateSubPage('menu:simulasi'),
    },
    {
      label: 'Laporan POS',
      icon: <TrendingUp className="w-5 h-5" />,
      bg: 'bg-indigo-50 border-indigo-100',
      color: 'text-indigo-600',
      onClick: () => onNavigateSubPage('reports'),
    },
    {
      label: 'Stok Menipis',
      icon: <AlertTriangle className="w-5 h-5" />,
      bg: summary.lowStockCount > 0 ? 'bg-rose-50 border-rose-100' : 'bg-slate-50 border-slate-200/80',
      color: summary.lowStockCount > 0 ? 'text-rose-600' : 'text-slate-500',
      badge: summary.lowStockCount > 0 ? summary.lowStockCount : undefined,
      onClick: () => onNavigateSubPage('menu:daftar'),
    },
    {
      label: 'Printer',
      icon: <Printer className="w-5 h-5" />,
      bg: 'bg-violet-50 border-violet-100',
      color: 'text-violet-600',
      onClick: onOpenSettings,
    },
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
      {/* Hero Card Omzet Hari Ini (Gaya Kartu Saldo M-Banking) */}
      <section className="mbank-balance-card rounded-3xl p-4 border border-white/90 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
              <span>Omzet Penjualan Hari Ini</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                {summary.todayCount} Struk
              </span>
            </div>
            <div className="mds-numeric text-2xl font-extrabold text-[#0F172A] tracking-tight mt-0.5">
              {masked(summary.todayRevenue)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHideAmount((v) => !v)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            aria-label="Toggle nominal"
          >
            {hideAmount ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* Mini KPI Strip */}
        <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="rounded-2xl bg-emerald-50/75 border border-emerald-100 px-3 py-2">
            <div className="text-[10px] font-semibold text-emerald-800/80">Laba Kotor Hari Ini</div>
            <div className="mds-numeric text-xs font-extrabold text-emerald-700 mt-0.5 truncate">
              {masked(summary.todayProfit)}
            </div>
          </div>
          <div className="rounded-2xl bg-teal-50/75 border border-teal-100 px-3 py-2">
            <div className="text-[10px] font-semibold text-teal-800/80">Item Terjual</div>
            <div className="mds-numeric text-xs font-extrabold text-[#007D85] mt-0.5 truncate">
              {summary.totalItemsSold} Produk
            </div>
          </div>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={() => onNavigateSubPage('pos')}
          className="w-full py-2.5 px-4 rounded-2xl mbank-fab-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Mulai Transaksi Kasir POS</span>
        </button>
      </section>

      {/* Grid Menu Ikon 4 Kolom */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Menu Kasir &amp; Produk
          </h3>
          <span className="text-[11px] font-semibold text-slate-400">
            {session?.user.name}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-y-4 gap-x-2">
          {menuIcons.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
            >
              <div
                className={`relative w-12 h-12 rounded-2xl border flex items-center justify-center shadow-2xs ${item.bg} ${item.color}`}
              >
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-semibold text-slate-700 leading-tight text-center">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Transaksi Terakhir (Gaya Mutasi M-Banking) */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Transaksi Terbaru
          </h3>
          <button
            type="button"
            onClick={() => onNavigateSubPage('reports')}
            className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {summary.recentTx.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">
            Belum ada transaksi penjualan tercatat.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {summary.recentTx.map((tx) => {
              const timeStr = tx.date?.includes('T')
                ? new Date(tx.date).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : tx.date?.slice(0, 10) || '-'
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onNavigateSubPage('reports')}
                  className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center gap-3 text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-[#0F172A] truncate">
                      {tx.customerName || tx.invoiceNo}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5 truncate">
                      <span>{tx.paymentMethod}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="w-3 h-3" />
                        {timeStr}
                      </span>
                    </div>
                  </div>
                  <div className="mds-numeric text-xs font-extrabold text-emerald-600 shrink-0">
                    {hideAmount ? '••••••' : `+${formatRupiah(tx.total)}`}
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
