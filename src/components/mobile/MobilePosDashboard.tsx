import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Banknote,
  Bike,
  Calculator,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Package,
  QrCode,
  Receipt,
  ShoppingCart,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Trophy,
  UtensilsCrossed,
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
import { PaymentMethod, PosTransaction, Product, ProductBrand } from '../../types'
import { getBrandBadgeStyle, inferProductBrand } from '../../utils/fnbHpp'
import { formatDateTime, formatRupiah } from '../../utils/format'
import { PremiumChartTooltip } from '../ui'

const HIDE_POS_KEY = 'yulitiani_mobile_hide_pos_v1'

const PAYMENT_METHODS: PaymentMethod[] = [
  'Tunai',
  'QRIS',
  'Gojek',
  'Grab',
  'E-Wallet',
  'Transfer Bank',
  'Kartu Debit',
]

type BrandFilter = 'ALL' | ProductBrand
type OpsTab = 'pembayaran' | 'terlaris' | 'transaksi'

interface BrandSummary {
  omset: number
  hpp: number
  laba: number
  qty: number
  trxCount: number
}

function computeBrandSummary(
  transactions: PosTransaction[],
  products: Product[],
  targetBrand: BrandFilter
): BrandSummary {
  let omset = 0
  let hpp = 0
  let qty = 0
  let trxCount = 0

  transactions.forEach((tx) => {
    const matchedItems = tx.items.filter((it) => {
      const b = inferProductBrand(it)
      return targetBrand === 'ALL' || b === targetBrand
    })
    if (matchedItems.length === 0) return
    trxCount += 1

    const itemSubSum = matchedItems.reduce((s, it) => s + it.subtotal, 0)
    const txOmset =
      targetBrand === 'ALL'
        ? tx.total
        : tx.subtotal > 0
        ? Math.round(tx.total * (itemSubSum / tx.subtotal))
        : 0
    omset += txOmset

    matchedItems.forEach((it) => {
      qty += it.qty
      const prod = products.find((p) => p.id === it.productId)
      const unitCost = it.buyPrice ?? prod?.buyPrice ?? 0
      hpp += unitCost * it.qty
    })
  })

  return { omset, hpp, laba: omset - hpp, qty, trxCount }
}

function getPaymentMeta(method: PaymentMethod): {
  icon: React.ReactNode
  iconBg: string
  badgeClass: string
  barClass: string
} {
  switch (method) {
    case 'Tunai':
      return {
        icon: <Banknote className="w-4 h-4" />,
        iconBg: 'bg-emerald-50 text-emerald-600',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        barClass: 'bg-emerald-500',
      }
    case 'QRIS':
      return {
        icon: <QrCode className="w-4 h-4" />,
        iconBg: 'bg-teal-50 text-[#007D85]',
        badgeClass: 'bg-teal-50 text-[#007D85] border-teal-200/80',
        barClass: 'bg-[#007D85]',
      }
    case 'Gojek':
      return {
        icon: <Bike className="w-4 h-4" />,
        iconBg: 'bg-green-50 text-green-600',
        badgeClass: 'bg-green-50 text-green-700 border-green-200/80',
        barClass: 'bg-green-500',
      }
    case 'Grab':
      return {
        icon: <Bike className="w-4 h-4" />,
        iconBg: 'bg-lime-50 text-lime-700',
        badgeClass: 'bg-lime-50 text-lime-700 border-lime-200/80',
        barClass: 'bg-lime-600',
      }
    case 'E-Wallet':
      return {
        icon: <Smartphone className="w-4 h-4" />,
        iconBg: 'bg-sky-50 text-sky-600',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/80',
        barClass: 'bg-sky-500',
      }
    case 'Transfer Bank':
      return {
        icon: <Landmark className="w-4 h-4" />,
        iconBg: 'bg-indigo-50 text-indigo-600',
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
        barClass: 'bg-indigo-500',
      }
    case 'Kartu Debit':
    default:
      return {
        icon: <CreditCard className="w-4 h-4" />,
        iconBg: 'bg-amber-50 text-amber-600',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
        barClass: 'bg-amber-500',
      }
  }
}

function getShortInvoice(invoiceNo: string): string {
  if (!invoiceNo) return '#-'
  const parts = invoiceNo.split('-')
  if (parts.length >= 2) {
    return `#${parts[parts.length - 1]}`
  }
  return invoiceNo.length > 8 ? `#${invoiceNo.slice(-4)}` : `#${invoiceNo}`
}

function getTxPrimaryTitle(tx: PosTransaction): string {
  if (!tx.items || tx.items.length === 0) {
    return tx.customerName || 'Transaksi POS'
  }
  const first = tx.items[0].name
  const extraCount = tx.items.length - 1
  return extraCount > 0 ? `${first} +${extraCount} menu` : first
}

function toLocalYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`
}

interface MobilePosDashboardProps {
  onNavigateSubPage: (subKey: string) => void
}

export const MobilePosDashboard: React.FC<MobilePosDashboardProps> = ({
  onNavigateSubPage,
}) => {
  const { db } = useApp()
  const [hideAmount, setHideAmount] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_POS_KEY) === '1'
    } catch {
      return false
    }
  })

  const [chartMode, setChartMode] = useState<'trend' | 'brand'>('trend')
  const [chartPeriod, setChartPeriod] = useState<'7d' | 'month'>('7d')
  const [opsTab, setOpsTab] = useState<OpsTab>('pembayaran')
  const [selectedTx, setSelectedTx] = useState<PosTransaction | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(HIDE_POS_KEY, hideAmount ? '1' : '0')
    } catch {
      // ignore
    }
  }, [hideAmount])

  const todayDateStr = new Date().toDateString()

  const summary = useMemo(() => {
    const todayTransactions = db.posTransactions.filter(
      (t) =>
        t.status !== 'cancelled' &&
        t.status !== 'refunded' &&
        new Date(t.date).toDateString() === todayDateStr
    )

    const todayAll = computeBrandSummary(todayTransactions, db.products, 'ALL')
    const todayHeejoo = computeBrandSummary(todayTransactions, db.products, 'HEEJOO')
    const todayJeda = computeBrandSummary(todayTransactions, db.products, 'JEDA')

    const totalBrandOmset = todayHeejoo.omset + todayJeda.omset
    const heejooShare =
      totalBrandOmset > 0 ? Math.round((todayHeejoo.omset / totalBrandOmset) * 100) : 50
    const jedaShare = totalBrandOmset > 0 ? 100 - heejooShare : 50

    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = yesterday.toDateString()
    const yesterdayOmset = db.posTransactions
      .filter(
        (t) =>
          t.status !== 'cancelled' &&
          t.status !== 'refunded' &&
          new Date(t.date).toDateString() === yesterdayStr
      )
      .reduce((s, t) => s + (t.total || 0), 0)

    const omsetDeltaPct =
      yesterdayOmset > 0
        ? Math.round(((todayAll.omset - yesterdayOmset) / yesterdayOmset) * 100)
        : todayAll.omset > 0
        ? 100
        : 0

    const grossMarginPct =
      todayAll.omset > 0 ? Math.round((todayAll.laba / todayAll.omset) * 100) : 0

    let dineIn = 0
    let takeAway = 0
    todayTransactions.forEach((t) => {
      if (t.orderType === 'Take Away') takeAway += 1
      else dineIn += 1
    })

    const lowStockProducts = db.products.filter(
      (p) => p.active && p.stock <= (p.minStock || 5)
    )

    const paymentBreakdown = PAYMENT_METHODS.map((method) => {
      const list = todayTransactions.filter((t) => t.paymentMethod === method)
      return {
        method,
        count: list.length,
        total: list.reduce((s, t) => s + (t.total || 0), 0),
      }
    })
      .filter((pm) => pm.count > 0)
      .sort((a, b) => b.total - a.total)

    const menuMap: Record<
      string,
      { name: string; brand: ProductBrand; qty: number; omset: number }
    > = {}
    todayTransactions.forEach((tx) => {
      tx.items.forEach((it) => {
        const b = inferProductBrand(it)
        if (!menuMap[it.name]) {
          menuMap[it.name] = { name: it.name, brand: b, qty: 0, omset: 0 }
        }
        menuMap[it.name].qty += it.qty
        menuMap[it.name].omset += it.subtotal
      })
    })
    const topMenus = Object.values(menuMap)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)

    const recentTodayTx = [...todayTransactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5)

    return {
      todayAll,
      todayHeejoo,
      todayJeda,
      hasBrandData: totalBrandOmset > 0,
      heejooShare,
      jedaShare,
      yesterdayOmset,
      omsetDeltaPct,
      grossMarginPct,
      dineIn,
      takeAway,
      lowStockProducts,
      paymentBreakdown,
      topMenus,
      recentTodayTx,
    }
  }, [db.posTransactions, db.products, todayDateStr])

  // Data kurva performa kasir (7 Hari Terakhir / Bulan Ini)
  const chartData = useMemo(() => {
    const now = new Date()
    const days: { ymd: string; label: string }[] = []

    if (chartPeriod === '7d') {
      const shortDays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
        days.push({
          ymd: toLocalYmd(d),
          label: i === 0 ? 'Hari Ini' : `${shortDays[d.getDay()]} ${d.getDate()}`,
        })
      }
    } else {
      const year = now.getFullYear()
      const month = now.getMonth()
      const lastDay = now.getDate()
      for (let day = 1; day <= lastDay; day++) {
        const d = new Date(year, month, day)
        days.push({
          ymd: toLocalYmd(d),
          label: `${day}`,
        })
      }
    }

    const txByYmd: Record<string, PosTransaction[]> = {}
    db.posTransactions.forEach((tx) => {
      if (tx.status === 'cancelled' || tx.status === 'refunded') return
      const parsed = new Date(tx.date)
      if (Number.isNaN(parsed.getTime())) return
      const key = toLocalYmd(parsed)
      if (!txByYmd[key]) txByYmd[key] = []
      txByYmd[key].push(tx)
    })

    let totalOmset = 0
    let totalLaba = 0
    let totalTrx = 0

    const series = days.map(({ ymd, label }) => {
      const dayTxs = txByYmd[ymd] || []
      const all = computeBrandSummary(dayTxs, db.products, 'ALL')
      const heejoo = computeBrandSummary(dayTxs, db.products, 'HEEJOO')
      const jeda = computeBrandSummary(dayTxs, db.products, 'JEDA')

      totalOmset += all.omset
      totalLaba += all.laba
      totalTrx += all.trxCount

      return {
        label,
        omset: all.omset,
        laba: all.laba,
        heejoo: heejoo.omset,
        jeda: jeda.omset,
      }
    })

    const marginPct = totalOmset > 0 ? Math.round((totalLaba / totalOmset) * 100) : 0

    return {
      series,
      totalOmset,
      totalLaba,
      totalTrx,
      marginPct,
    }
  }, [db.posTransactions, db.products, chartPeriod])

  const masked = (val: number) => (hideAmount ? 'Rp ••••••' : formatRupiah(val))

  const menuIcons = [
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
  ]

  const showDeltaBadge = summary.yesterdayOmset > 0 || summary.todayAll.omset > 0

  return (
    <div className="space-y-4">
      {/* 1. Hero Card Omzet & Performa Hari Ini */}
      <section className="mbank-balance-card rounded-3xl p-4 border border-white/90 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center flex-wrap gap-1.5">
              <span>Omzet Hari Ini</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                {summary.todayAll.trxCount} Struk
              </span>
              {showDeltaBadge && (
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    summary.omsetDeltaPct >= 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {summary.omsetDeltaPct >= 0 ? (
                    <TrendingUp className="w-2.5 h-2.5" />
                  ) : (
                    <TrendingDown className="w-2.5 h-2.5" />
                  )}
                  {summary.omsetDeltaPct >= 0 ? '+' : ''}
                  {summary.omsetDeltaPct}% vs kemarin
                </span>
              )}
            </div>
            <div className="mds-numeric text-2xl font-extrabold text-[#0F172A] tracking-tight mt-0.5 truncate">
              {masked(summary.todayAll.omset)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHideAmount((v) => !v)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
            aria-label="Toggle nominal"
          >
            {hideAmount ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* Mini KPI 2 Kolom */}
        <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="rounded-2xl bg-emerald-50/75 border border-emerald-100 px-3 py-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-emerald-800/80">Laba Kotor</span>
              <span className="text-[9.5px] font-extrabold text-emerald-700 bg-white/80 px-1.5 py-0.2 rounded-full">
                {summary.grossMarginPct}%
              </span>
            </div>
            <div className="mds-numeric text-xs font-extrabold text-emerald-700 mt-0.5 truncate">
              {masked(summary.todayAll.laba)}
            </div>
          </div>

          <div className="rounded-2xl bg-teal-50/75 border border-teal-100 px-3 py-2">
            <div className="text-[10px] font-semibold text-teal-800/80">Item Terjual</div>
            <div className="mds-numeric text-xs font-extrabold text-[#007D85] mt-0.5 truncate">
              {summary.todayAll.qty} Produk
            </div>
            <div className="text-[9.5px] font-semibold text-teal-700/75 mt-0.5 truncate">
              DI {summary.dineIn} • TA {summary.takeAway}
            </div>
          </div>
        </div>

        {/* Split Brand HEEJOO vs JEDA (Hari Ini) */}
        <div className="rounded-2xl bg-slate-50/90 border border-slate-100 px-3 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold">
            <span className="text-[#047857] flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
              HEEJOO {summary.hasBrandData ? `${summary.heejooShare}%` : '0%'}
            </span>
            <span className="text-[#92400E] flex items-center gap-1">
              JEDA {summary.hasBrandData ? `${summary.jedaShare}%` : '0%'}
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            </span>
          </div>
          <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-200/80">
            {summary.hasBrandData ? (
              <>
                <div
                  style={{ width: `${summary.heejooShare}%` }}
                  className="bg-gradient-to-r from-[#15803D] to-[#059669] transition-all duration-500"
                />
                <div
                  style={{ width: `${summary.jedaShare}%` }}
                  className="bg-gradient-to-r from-[#D97706] to-[#F59E0B] transition-all duration-500"
                />
              </>
            ) : (
              <div className="w-full bg-slate-200" />
            )}
          </div>
          <div className="flex items-center justify-between text-[10.5px] mds-numeric font-bold text-slate-600">
            <span className="truncate">{masked(summary.todayHeejoo.omset)}</span>
            <span className="truncate">{masked(summary.todayJeda.omset)}</span>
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

      {/* Peringatan Stok Menipis */}
      {summary.lowStockProducts.length > 0 && (
        <button
          type="button"
          onClick={() => onNavigateSubPage('menu:daftar')}
          className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl bg-rose-50 border border-rose-100 text-left active:scale-[0.99] transition cursor-pointer"
        >
          <span className="w-9 h-9 rounded-xl bg-white text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-xs font-extrabold text-rose-800">
              {summary.lowStockProducts.length} menu stok menipis
            </span>
            <span className="block text-[11px] text-rose-700/80 truncate">
              {summary.lowStockProducts
                .slice(0, 2)
                .map((p) => `${p.name} (${p.stock})`)
                .join(', ')}
              {summary.lowStockProducts.length > 2 ? '…' : ''}
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
        </button>
      )}

      {/* 2. Grid Menu Ikon 4 Kolom */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Menu Kasir &amp; Produk
          </h3>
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
              </div>
              <span className="text-[11px] font-semibold text-slate-700 leading-tight text-center">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Kurva Performa Penjualan (Versi Ringkas Mobile) */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Kurva Penjualan
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              {chartMode === 'trend' ? 'Tren Omzet & Laba Kotor' : 'Perbandingan HEEJOO vs JEDA'}
            </p>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200/70 shrink-0">
            {(
              [
                { key: 'trend', label: 'Omzet' },
                { key: 'brand', label: 'Brand' },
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

        {/* Filter Rentang Cepat + Mini Totals */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5">
            {(
              [
                { key: '7d', label: '7 Hari' },
                { key: 'month', label: 'Bulan Ini' },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setChartPeriod(p.key)}
                className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold border transition cursor-pointer ${
                  chartPeriod === p.key
                    ? 'bg-emerald-50 border-emerald-300 text-[#047857]'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="text-[10.5px] font-bold text-[#007D85] mds-numeric">
            {chartData.totalTrx} nota
          </span>
        </div>

        {/* Mini Summary Strip Periode */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-50/90 border border-slate-100 px-3 py-2">
          <div className="min-w-0">
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
              Omzet Periode
            </span>
            <span className="mds-numeric text-xs font-extrabold text-[#0F172A] truncate block">
              {masked(chartData.totalOmset)}
            </span>
          </div>
          <div className="min-w-0 border-l border-slate-200/80 pl-2.5">
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
              Laba ({chartData.marginPct}%)
            </span>
            <span className="mds-numeric text-xs font-extrabold text-[#047857] truncate block">
              {masked(chartData.totalLaba)}
            </span>
          </div>
        </div>

        {/* Chart */}
        <div className="h-44 w-full -mx-1">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'trend' ? (
              <AreaChart
                data={chartData.series}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="mobPosOmsetGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="mobPosLabaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#007D85" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#007D85" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  minTickGap={14}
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
                      : v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}jt`
                      : v >= 1000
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
                  dataKey="omset"
                  name="Omzet"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#mobPosOmsetGrad)"
                  activeDot={{ r: 4.5, strokeWidth: 2, stroke: '#ffffff', fill: '#059669' }}
                />
                <Area
                  type="monotone"
                  dataKey="laba"
                  name="Laba Kotor"
                  stroke="#007D85"
                  strokeWidth={2}
                  fill="url(#mobPosLabaGrad)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: '#007D85' }}
                />
              </AreaChart>
            ) : (
              <AreaChart
                data={chartData.series}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="mobPosHeejooGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#047857" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#047857" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="mobPosJedaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D97706" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#D97706" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  minTickGap={14}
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
                      : v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}jt`
                      : v >= 1000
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
                  dataKey="heejoo"
                  name="HEEJOO"
                  stroke="#047857"
                  strokeWidth={2.5}
                  fill="url(#mobPosHeejooGrad)"
                  activeDot={{ r: 4.5, strokeWidth: 2, stroke: '#ffffff', fill: '#047857' }}
                />
                <Area
                  type="monotone"
                  dataKey="jeda"
                  name="JEDA"
                  stroke="#D97706"
                  strokeWidth={2}
                  fill="url(#mobPosJedaGrad)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: '#D97706' }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Legend ringkas */}
        <div className="flex items-center justify-center gap-4 text-[10.5px] font-semibold text-slate-500">
          {chartMode === 'trend' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
                Omzet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#007D85]" />
                Laba Kotor
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#047857]" />
                HEEJOO
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
                JEDA
              </span>
            </>
          )}
        </div>
      </section>

      {/* 4. Ringkasan Operasional Hari Ini (1 Kartu dengan 3 Tab Pill) */}
      <section className="bg-white rounded-3xl p-4 border border-slate-200/75 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Operasional Hari Ini
          </h3>
          <button
            type="button"
            onClick={() => onNavigateSubPage('reports')}
            className="text-[11px] font-bold text-[#007D85] flex items-center gap-0.5 cursor-pointer"
          >
            <span>Laporan</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3 Tab Pill */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/70">
          {(
            [
              {
                key: 'pembayaran',
                label: 'Pembayaran',
                icon: <Wallet className="w-3 h-3" />,
                count: summary.paymentBreakdown.length,
              },
              {
                key: 'terlaris',
                label: 'Terlaris',
                icon: <Trophy className="w-3 h-3" />,
                count: summary.topMenus.length,
              },
              {
                key: 'transaksi',
                label: 'Transaksi',
                icon: <Receipt className="w-3 h-3" />,
                count: summary.recentTodayTx.length,
              },
            ] as const
          ).map((tab) => {
            const active = opsTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setOpsTab(tab.key)}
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
                      active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* TAB 1: Rekap Pembayaran Hari Ini */}
        {opsTab === 'pembayaran' && (
          <>
            {summary.paymentBreakdown.length === 0 ? (
              <div className="rounded-2xl bg-slate-50/90 border border-dashed border-slate-200 px-4 py-6 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-500">
                  Belum ada pembayaran masuk hari ini.
                </p>
                <p className="text-[11px] text-slate-400">
                  Rekap Tunai, QRIS, Gojek, Grab &amp; Transfer akan tampil otomatis di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.paymentBreakdown.map((pm) => {
                  const pct =
                    summary.todayAll.omset > 0
                      ? Math.round((pm.total / summary.todayAll.omset) * 100)
                      : 0
                  const meta = getPaymentMeta(pm.method)
                  return (
                    <div
                      key={pm.method}
                      className="p-2.5 rounded-2xl bg-slate-50/90 border border-slate-100 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${meta.iconBg}`}
                          >
                            {meta.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0F172A] truncate">
                              {pm.method}
                            </div>
                            <div className="text-[10px] font-semibold text-slate-400">
                              {pm.count} trx • {pct}%
                            </div>
                          </div>
                        </div>
                        <div className="mds-numeric text-xs font-extrabold text-[#0F172A] shrink-0">
                          {masked(pm.total)}
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${meta.barClass}`}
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

        {/* TAB 2: Top 5 Menu Terlaris Hari Ini */}
        {opsTab === 'terlaris' && (
          <>
            {summary.topMenus.length === 0 ? (
              <div className="rounded-2xl bg-slate-50/90 border border-dashed border-slate-200 px-4 py-6 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-500">
                  Belum ada menu terjual hari ini.
                </p>
                <p className="text-[11px] text-slate-400">
                  5 menu paling laris hari ini akan tampil otomatis setelah ada transaksi.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.topMenus.map((item, idx) => (
                  <div
                    key={item.name}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-emerald-600 text-white'
                            : idx === 1
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0F172A] truncate">
                          {item.name}
                        </div>
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-extrabold border ${getBrandBadgeStyle(
                            item.brand
                          )}`}
                        >
                          {item.brand}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="mds-numeric text-xs font-extrabold text-[#0F172A]">
                        {item.qty} pcs
                      </div>
                      <div className="mds-numeric text-[10.5px] font-bold text-emerald-700">
                        {masked(item.omset)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* TAB 3: Transaksi Terbaru Hari Ini */}
        {opsTab === 'transaksi' && (
          <>
            {summary.recentTodayTx.length === 0 ? (
              <div className="rounded-2xl bg-slate-50/90 border border-dashed border-slate-200 px-4 py-6 text-center space-y-2.5">
                <p className="text-xs font-semibold text-slate-500">
                  Belum ada transaksi tercatat hari ini.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateSubPage('reports')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-[#007D85] active:scale-95 transition cursor-pointer"
                >
                  <span>Lihat Riwayat Sebelumnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.recentTodayTx.map((tx) => {
                  const meta = getPaymentMeta(tx.paymentMethod)
                  const totalItems = tx.items.reduce((s, i) => s + i.qty, 0)
                  const timeStr = new Date(tx.date).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                  const customCustomer =
                    tx.customerName && tx.customerName !== 'Pelanggan Umum'
                      ? tx.customerName
                      : null

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => setSelectedTx(tx)}
                      className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center gap-2.5 text-left active:bg-slate-50 rounded-xl transition cursor-pointer"
                    >
                      <div
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${meta.iconBg}`}
                      >
                        {meta.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-[#0F172A] truncate">
                          {getTxPrimaryTitle(tx)}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.2 rounded-md border text-[9.5px] font-bold ${meta.badgeClass}`}
                          >
                            {tx.paymentMethod}
                          </span>
                          <span className="text-[10.5px] font-semibold text-slate-400 mds-numeric">
                            {getShortInvoice(tx.invoiceNo)}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[10.5px] text-slate-400">
                            <Clock className="w-2.5 h-2.5" />
                            {timeStr}
                          </span>
                          {customCustomer && (
                            <span className="text-[10px] text-slate-400 truncate max-w-[90px]">
                              • {customCustomer}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="mds-numeric text-xs font-extrabold text-emerald-600">
                          {hideAmount ? '••••••' : `+${formatRupiah(tx.total)}`}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          {totalItems} item
                          {tx.orderType ? ` • ${tx.orderType === 'Take Away' ? 'TA' : 'DI'}` : ''}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* Bottom Sheet Quick Detail Struk */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end justify-center p-0 sm:p-4"
          onClick={() => setSelectedTx(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-4 pb-6 space-y-3.5 shadow-2xl max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto" />

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#007D85] mds-numeric">
                  {selectedTx.invoiceNo}
                </div>
                <h4 className="text-sm font-extrabold text-[#0F172A] truncate">
                  {selectedTx.customerName || 'Pelanggan Umum'}
                </h4>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {formatDateTime(selectedTx.date)} • Kasir: {selectedTx.cashierName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Tutup detail struk"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-lg border text-[10.5px] font-bold ${
                  getPaymentMeta(selectedTx.paymentMethod).badgeClass
                }`}
              >
                {selectedTx.paymentMethod}
              </span>
              {selectedTx.orderType && (
                <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[10.5px] font-bold">
                  {selectedTx.orderType}
                  {selectedTx.tableNumber ? ` • Meja ${selectedTx.tableNumber}` : ''}
                </span>
              )}
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-2">
              {selectedTx.items.map((it, i) => {
                const brand = inferProductBrand(it)
                return (
                  <div
                    key={`${it.productId}-${i}`}
                    className="flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F172A] flex items-center gap-1.5 flex-wrap">
                        <span>{it.name}</span>
                        <span
                          className={`px-1 py-0.2 rounded text-[8.5px] font-extrabold border ${getBrandBadgeStyle(
                            brand
                          )}`}
                        >
                          {brand}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-400 mds-numeric">
                        {it.qty} x {formatRupiah(it.price)}
                      </div>
                    </div>
                    <div className="mds-numeric font-bold text-[#0F172A] shrink-0">
                      {formatRupiah(it.subtotal)}
                    </div>
                  </div>
                )
              })}

              <div className="pt-2 mt-2 border-t border-slate-200/80 space-y-1 text-xs">
                {selectedTx.discount > 0 && (
                  <div className="flex justify-between text-rose-600 font-semibold">
                    <span>Diskon</span>
                    <span className="mds-numeric">-{formatRupiah(selectedTx.discount)}</span>
                  </div>
                )}
                {selectedTx.tax > 0 && (
                  <div className="flex justify-between text-slate-500 font-semibold">
                    <span>Pajak</span>
                    <span className="mds-numeric">{formatRupiah(selectedTx.tax)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-[#0F172A] pt-1">
                  <span>Total Bayar</span>
                  <span className="mds-numeric text-emerald-700">
                    {formatRupiah(selectedTx.total)}
                  </span>
                </div>
              </div>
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
                  onNavigateSubPage('reports')
                }}
                className="py-2.5 rounded-2xl mbank-fab-gradient text-white text-xs font-extrabold cursor-pointer"
              >
                Buka Laporan POS
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
