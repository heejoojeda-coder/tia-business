import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Calculator,
  Calendar,
  CheckCircle2,
  Coffee,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  MessageCircle,
  Minus,
  Package,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Sandwich,
  Search,
  Share2,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  TrendingUp,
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
import { PremiumChartTooltip, StatCard } from '../components/ui'
import { useApp } from '../context/AppContext'
import {
  MasterIngredient,
  OrderType,
  PaymentMethod,
  PosCartItem,
  PosTransaction,
  Product,
  ProductBrand,
} from '../types'
import {
  DEFAULT_MASTER_INGREDIENTS,
  getBrandBadgeStyle,
  getProductEmoji,
  hitungMarginAktual,
  inferProductBrand,
} from '../utils/fnbHpp'
import { formatDate, formatDateTime, formatRupiah, getTodayISO } from '../utils/format'
import { exportPosReportExcel, exportPosReportPdfA4 } from '../utils/posReportExport'
import {
  getEffectivePrinterSettings,
  getEffectiveReceiptSettings,
  printReceipt,
  shareReceiptToApp,
} from '../utils/printer'
import { MasterBahanTab } from '../components/pos/MasterBahanTab'
import { SimulasiHppTab } from '../components/pos/SimulasiHppTab'
import { ShiftSalesReportModal } from '../components/hr/ShiftSalesReportModal'
import { getShiftClosingQuote } from '../utils/shiftReport'
import {
  generatePosDailyReportPdfFile,
  shareReportWithPdfToWhatsApp,
} from '../utils/shiftReportPdf'
import { MenuHppModal } from '../components/pos/MenuHppModal'
import { PosTransactionManageModal } from '../components/pos/PosTransactionManageModal'
import { ResepDetailModal } from '../components/pos/ResepDetailModal'

const isTxVoided = (tx: PosTransaction) =>
  tx.status === 'cancelled' || tx.status === 'refunded'

const renderTxStatusBadge = (tx: PosTransaction) => {
  if (tx.status === 'cancelled') {
    return (
      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-extrabold uppercase border border-rose-200">
        Batal
      </span>
    )
  }
  if (tx.status === 'refunded') {
    return (
      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-extrabold uppercase border border-rose-200">
        Refund
      </span>
    )
  }
  if (tx.status === 'partial_refund') {
    return (
      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold uppercase border border-amber-200">
        Refund Sebagian
      </span>
    )
  }
  if (tx.adjustmentLogs && tx.adjustmentLogs.length > 0) {
    return (
      <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-extrabold uppercase border border-sky-200">
        Diedit
      </span>
    )
  }
  return null
}

type PosMainTab = 'dashboard' | 'pos' | 'menu' | 'reports'
type MenuSubTab = 'daftar' | 'bahan' | 'simulasi'
type BrandFilter = 'ALL' | ProductBrand
type ReportPeriod = 'hari_ini' | 'tanggal' | '7_hari' | 'bulan_ini' | 'semua'

const PAYMENT_METHODS: PaymentMethod[] = [
  'Tunai',
  'QRIS',
  'Grab',
  'Gojek',
  'E-Wallet',
  'Transfer Bank',
  'Kartu Debit',
]
const STORAGE_INGREDIENTS_KEY = 'heejoo_master_ingredients_v1'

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
    if (isTxVoided(tx)) return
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

interface PosModuleProps {
  activeSubPage?: string
  onNavigateSubPage?: (subKey: string) => void
}

export const PosModule: React.FC<PosModuleProps> = ({ activeSubPage, onNavigateSubPage }) => {
  const {
    db,
    session,
    myEmployee,
    myTodayAttendance,
    createPosTransaction,
    refundOrCancelPosTransaction,
    editPosTransaction,
    addProduct,
    updateProduct,
    deleteProduct,
  } = useApp()

  const canManageTransactions =
    session?.user.role === 'owner' || session?.user.role === 'kasir'
  const [managingTx, setManagingTx] = useState<PosTransaction | null>(null)

  const [localMainTab, setLocalMainTab] = useState<PosMainTab>('dashboard')
  const [localMenuSubTab, setLocalMenuSubTab] = useState<MenuSubTab>('daftar')

  // Sinkronisasi tab dengan sidebar & browser history
  const mainTab: PosMainTab = activeSubPage
    ? activeSubPage.startsWith('menu')
      ? 'menu'
      : (activeSubPage as PosMainTab)
    : localMainTab

  const menuSubTab: MenuSubTab = activeSubPage?.startsWith('menu:')
    ? (activeSubPage.split(':')[1] as MenuSubTab)
    : localMenuSubTab

  const setMainTab = (tab: PosMainTab) => {
    setLocalMainTab(tab)
    if (onNavigateSubPage) {
      onNavigateSubPage(tab === 'menu' ? `menu:${menuSubTab}` : tab)
    }
  }

  const setMenuSubTab = (sub: MenuSubTab) => {
    setLocalMenuSubTab(sub)
    if (onNavigateSubPage) {
      onNavigateSubPage(`menu:${sub}`)
    }
  }

  // Master Bahan Baku (disimpan di localStorage)
  const [masterIngredients, setMasterIngredients] = useState<MasterIngredient[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_INGREDIENTS_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as MasterIngredient[]
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {
      // ignore
    }
    return DEFAULT_MASTER_INGREDIENTS
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INGREDIENTS_KEY, JSON.stringify(masterIngredients))
    } catch {
      // ignore
    }
  }, [masterIngredients])

  // POS Cashier State
  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState<BrandFilter>('ALL')
  const [categoryFilter, setCategoryFilter] = useState('Semua')
  const [cart, setCart] = useState<PosCartItem[]>([])
  const [orderType, setOrderType] = useState<OrderType>('Dine In')
  const [tableNumber, setTableNumber] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [discountPercent, setDiscountPercent] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai')
  const [paidAmount, setPaidAmount] = useState<number>(0)
  const [checkingOut, setCheckingOut] = useState(false)
  const [receipt, setReceipt] = useState<PosTransaction | null>(null)
  const [receiptIsReprint, setReceiptIsReprint] = useState(false)
  const [reprintingId, setReprintingId] = useState<string | null>(null)
  const [reprintModalOpen, setReprintModalOpen] = useState(false)
  const [reprintPeriod, setReprintPeriod] = useState<'hari_ini' | 'kemarin' | 'tanggal' | 'semua'>('hari_ini')
  const [reprintDate, setReprintDate] = useState<string>(() => getTodayISO())
  const [reprintSearch, setReprintSearch] = useState('')
  const [shiftReportOpen, setShiftReportOpen] = useState(false)
  const [mobileCartOpen, setMobileCartOpen] = useState(false)

  // Menu Management State
  const [menuSearch, setMenuSearch] = useState('')
  const [menuBrandFilter, setMenuBrandFilter] = useState<BrandFilter>('ALL')
  const [menuCatFilter, setMenuCatFilter] = useState('Semua')
  const [showMenuModal, setShowMenuModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [viewingRecipeProduct, setViewingRecipeProduct] = useState<Product | null>(null)

  // Reports State
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('hari_ini')
  const [reportDate, setReportDate] = useState<string>(() => getTodayISO())
  const [reportBrandFilter, setReportBrandFilter] = useState<BrandFilter>('ALL')
  const [reportTxSearch, setReportTxSearch] = useState('')

  const openReceiptPreview = (tx: PosTransaction, isReprint = false) => {
    setReceiptIsReprint(isReprint)
    setReceipt(tx)
  }

  const handleDirectReprint = async (tx: PosTransaction) => {
    if (reprintingId) return
    setReprintingId(tx.id)
    try {
      await printReceipt(tx, db.settings, { isReprint: true })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mencetak ulang struk.')
    } finally {
      setReprintingId(null)
    }
  }

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(db.products.map((p) => p.category)))],
    [db.products]
  )

  const filteredPosProducts = useMemo(() => {
    return db.products.filter((p) => {
      if (!p.active) return false
      const b = inferProductBrand(p)
      const matchBrand = brandFilter === 'ALL' || b === brandFilter
      const matchCat = categoryFilter === 'Semua' || p.category === categoryFilter
      const q = search.trim().toLowerCase()
      const matchSearch =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
      return matchBrand && matchCat && matchSearch
    })
  }, [db.products, brandFilter, categoryFilter, search])

  const filteredMenuProducts = useMemo(() => {
    return db.products.filter((p) => {
      const b = inferProductBrand(p)
      const matchBrand = menuBrandFilter === 'ALL' || b === menuBrandFilter
      const matchCat = menuCatFilter === 'Semua' || p.category === menuCatFilter
      const q = menuSearch.trim().toLowerCase()
      const matchSearch =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
      return matchBrand && matchCat && matchSearch
    })
  }, [db.products, menuBrandFilter, menuCatFilter, menuSearch])

  // Cart Calculations
  const cartSubtotal = useMemo(() => cart.reduce((s, i) => s + i.subtotal, 0), [cart])
  const cartHeejooSub = useMemo(
    () => cart.filter((i) => inferProductBrand(i) === 'HEEJOO').reduce((s, i) => s + i.subtotal, 0),
    [cart]
  )
  const cartJedaSub = useMemo(
    () => cart.filter((i) => inferProductBrand(i) === 'JEDA').reduce((s, i) => s + i.subtotal, 0),
    [cart]
  )
  const discountAmount = Math.round((cartSubtotal * Number(discountPercent || 0)) / 100)
  const afterDiscount = Math.max(0, cartSubtotal - discountAmount)
  const tax = Math.round((afterDiscount * db.settings.taxRate) / 100)
  const cartTotal = afterDiscount + tax
  const effectivePaid = paymentMethod === 'Tunai' ? paidAmount : cartTotal
  const changeAmount = Math.max(0, effectivePaid - cartTotal)

  const addToCart = (p: Product) => {
    if (p.stock <= 0) return
    const brand = inferProductBrand(p)
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === p.id)
      const currentQty = existing?.qty ?? 0
      if (currentQty + 1 > p.stock) return prev
      if (existing) {
        return prev.map((i) =>
          i.productId === p.id
            ? { ...i, qty: i.qty + 1, subtotal: (i.qty + 1) * i.price }
            : i
        )
      }
      return [
        ...prev,
        {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          brand,
          price: p.sellPrice,
          buyPrice: p.buyPrice,
          qty: 1,
          subtotal: p.sellPrice,
          note: '',
        },
      ]
    })
  }

  const updateCartQty = (productId: string, delta: number) => {
    const product = db.products.find((p) => p.id === productId)
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i
          const nextQty = Math.min(product?.stock ?? i.qty, i.qty + delta)
          return { ...i, qty: nextQty, subtotal: nextQty * i.price }
        })
        .filter((i) => i.qty > 0)
    )
  }

  const updateCartNote = (productId: string, note: string) => {
    setCart((prev) => prev.map((i) => (i.productId === productId ? { ...i, note } : i)))
  }

  const clearCart = () => {
    setCart([])
    setTableNumber('')
    setCustomerName('')
    setDiscountPercent(0)
    setPaidAmount(0)
    setPaymentMethod('Tunai')
  }

  const handleCheckout = async () => {
    if (cart.length === 0 || checkingOut) return
    if (paymentMethod === 'Tunai' && paidAmount < cartTotal) {
      alert('Nominal uang tunai yang diterima masih kurang dari total bayar.')
      return
    }
    setCheckingOut(true)
    try {
      const totalCost = cart.reduce((s, i) => s + (i.buyPrice || 0) * i.qty, 0)
      const created = await createPosTransaction({
        cashierName: session?.user.name || 'Kasir',
        customerName: customerName.trim() || 'Pelanggan Umum',
        orderType,
        tableNumber: orderType === 'Dine In' ? tableNumber.trim() || '-' : '-',
        items: cart,
        subtotal: cartSubtotal,
        discount: discountAmount,
        discountPercent: Number(discountPercent || 0),
        tax,
        total: cartTotal,
        totalCost,
        grossProfit: cartTotal - totalCost,
        paidAmount: effectivePaid,
        changeAmount,
        paymentMethod,
      })
      openReceiptPreview(created, false)
      setMobileCartOpen(false)
      clearCart()
      if (getEffectivePrinterSettings(db.settings).autoPrint) {
        printReceipt(created, db.settings).catch(() => {
          // user can still click Cetak Struk manually in receipt modal
        })
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal memproses transaksi. Silakan coba lagi.')
    } finally {
      setCheckingOut(false)
    }
  }

  // Dashboard Metrics (Hari Ini)
  const todayTransactions = useMemo(() => {
    const todayStr = new Date().toDateString()
    return db.posTransactions.filter(
      (t) => !isTxVoided(t) && new Date(t.date).toDateString() === todayStr
    )
  }, [db.posTransactions])

  const todayAll = useMemo(
    () => computeBrandSummary(todayTransactions, db.products, 'ALL'),
    [todayTransactions, db.products]
  )
  const todayHeejoo = useMemo(
    () => computeBrandSummary(todayTransactions, db.products, 'HEEJOO'),
    [todayTransactions, db.products]
  )
  const todayJeda = useMemo(
    () => computeBrandSummary(todayTransactions, db.products, 'JEDA'),
    [todayTransactions, db.products]
  )
  const lowStockProducts = useMemo(
    () => db.products.filter((p) => p.active && p.stock <= p.minStock),
    [db.products]
  )

  const yesterdayTransactions = useMemo(() => {
    const y = new Date()
    y.setDate(y.getDate() - 1)
    const yStr = y.toDateString()
    return db.posTransactions.filter(
      (t) => !isTxVoided(t) && new Date(t.date).toDateString() === yStr
    )
  }, [db.posTransactions])

  const yesterdayOmset = useMemo(
    () => yesterdayTransactions.reduce((s, t) => s + t.total, 0),
    [yesterdayTransactions]
  )

  const omsetDeltaPct =
    yesterdayOmset > 0
      ? Math.round(((todayAll.omset - yesterdayOmset) / yesterdayOmset) * 100)
      : todayAll.omset > 0
      ? 100
      : 0

  const todayAvgOrder = todayAll.trxCount > 0 ? Math.round(todayAll.omset / todayAll.trxCount) : 0
  const todayGrossMarginPct =
    todayAll.omset > 0 ? Math.round((todayAll.laba / todayAll.omset) * 100) : 0

  const todayOrderTypeStats = useMemo(() => {
    let dineIn = 0
    let takeAway = 0
    todayTransactions.forEach((t) => {
      if (t.orderType === 'Take Away') takeAway += 1
      else dineIn += 1
    })
    return { dineIn, takeAway }
  }, [todayTransactions])

  const todayPaymentBreakdown = useMemo(() => {
    return PAYMENT_METHODS.map((m) => {
      const list = todayTransactions.filter((t) => t.paymentMethod === m)
      return {
        method: m,
        count: list.length,
        total: list.reduce((s, t) => s + t.total, 0),
      }
    })
  }, [todayTransactions])

  const todayTopMenus = useMemo(() => {
    const map: Record<string, { name: string; brand: ProductBrand; qty: number; omset: number }> = {}
    todayTransactions.forEach((tx) => {
      tx.items.forEach((it) => {
        const b = inferProductBrand(it)
        if (!map[it.name]) map[it.name] = { name: it.name, brand: b, qty: 0, omset: 0 }
        map[it.name].qty += it.qty
        map[it.name].omset += it.subtotal
      })
    })
    return Object.values(map)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)
  }, [todayTransactions])

  const recentTodayTx = useMemo(
    () =>
      [...todayTransactions]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 5),
    [todayTransactions]
  )

  type PosChartPeriod = 'harian' | 'mingguan' | 'bulanan' | 'tahunan' | 'range_tanggal' | 'range_bulan'
  const [posChartMode, setPosChartMode] = useState<'trend' | 'brand'>('trend')
  const [posChartPeriod, setPosChartPeriod] = useState<PosChartPeriod>('mingguan')

  const nowInit = new Date()
  const initTodayYmd = `${nowInit.getFullYear()}-${String(nowInit.getMonth() + 1).padStart(2, '0')}-${String(nowInit.getDate()).padStart(2, '0')}`
  const initMonthYm = `${nowInit.getFullYear()}-${String(nowInit.getMonth() + 1).padStart(2, '0')}`
  const init14DaysAgo = new Date(nowInit.getFullYear(), nowInit.getMonth(), nowInit.getDate() - 13)
  const init14DaysYmd = `${init14DaysAgo.getFullYear()}-${String(init14DaysAgo.getMonth() + 1).padStart(2, '0')}-${String(init14DaysAgo.getDate()).padStart(2, '0')}`
  const init6MonthsAgo = new Date(nowInit.getFullYear(), nowInit.getMonth() - 5, 1)
  const init6MonthsYm = `${init6MonthsAgo.getFullYear()}-${String(init6MonthsAgo.getMonth() + 1).padStart(2, '0')}`

  const [chartDate, setChartDate] = useState<string>(initTodayYmd)
  const [chartMonth, setChartMonth] = useState<string>(initMonthYm)
  const [chartYear, setChartYear] = useState<number>(nowInit.getFullYear())
  const [chartStartDate, setChartStartDate] = useState<string>(init14DaysYmd)
  const [chartEndDate, setChartEndDate] = useState<string>(initTodayYmd)
  const [chartStartMonth, setChartStartMonth] = useState<string>(init6MonthsYm)
  const [chartEndMonth, setChartEndMonth] = useState<string>(initMonthYm)

  const posLast7DaysSeries = useMemo(() => {
    const days: {
      dateStr: string
      label: string
      omset: number
      laba: number
      heejoo: number
      jeda: number
      trxCount: number
    }[] = []
    const now = new Date()
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const dStr = d.toDateString()
      const dayTxs = db.posTransactions.filter((t) => new Date(t.date).toDateString() === dStr)
      const allS = computeBrandSummary(dayTxs, db.products, 'ALL')
      const hS = computeBrandSummary(dayTxs, db.products, 'HEEJOO')
      const jS = computeBrandSummary(dayTxs, db.products, 'JEDA')
      days.push({
        dateStr: dStr,
        label: i === 0 ? 'Hari Ini' : `${dayNames[d.getDay()]} ${d.getDate()}`,
        omset: allS.omset,
        laba: allS.laba,
        heejoo: hS.omset,
        jeda: jS.omset,
        trxCount: allS.trxCount,
      })
    }
    return days
  }, [db.posTransactions, db.products])

  const availableChartYears = useMemo(() => {
    const years = new Set<number>([new Date().getFullYear(), new Date().getFullYear() - 1])
    db.posTransactions.forEach((t) => {
      const y = new Date(t.date).getFullYear()
      if (!Number.isNaN(y)) years.add(y)
    })
    return Array.from(years).sort((a, b) => b - a)
  }, [db.posTransactions])

  const posChartSeries = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
    const makePoint = (label: string, txs: PosTransaction[]) => {
      const allS = computeBrandSummary(txs, db.products, 'ALL')
      const hS = computeBrandSummary(txs, db.products, 'HEEJOO')
      const jS = computeBrandSummary(txs, db.products, 'JEDA')
      return {
        label,
        omset: allS.omset,
        laba: allS.laba,
        heejoo: hS.omset,
        jeda: jS.omset,
        trxCount: allS.trxCount,
      }
    }

    if (posChartPeriod === 'mingguan') {
      return posLast7DaysSeries
    }

    if (posChartPeriod === 'harian') {
      const targetStr = new Date(`${chartDate}T00:00:00`).toDateString()
      const dayTxs = db.posTransactions.filter((t) => new Date(t.date).toDateString() === targetStr)
      return Array.from({ length: 15 }, (_, idx) => idx + 8).map((h) => {
        const txs = dayTxs.filter((t) => new Date(t.date).getHours() === h)
        return makePoint(`${String(h).padStart(2, '0')}:00`, txs)
      })
    }

    if (posChartPeriod === 'bulanan') {
      const [y, m] = chartMonth.split('-').map(Number)
      if (!y || !m) return []
      const daysInMonth = new Date(y, m, 0).getDate()
      return Array.from({ length: daysInMonth }, (_, idx) => {
        const day = idx + 1
        const dStr = new Date(y, m - 1, day).toDateString()
        const txs = db.posTransactions.filter((t) => new Date(t.date).toDateString() === dStr)
        return makePoint(`${day} ${monthNames[m - 1]}`, txs)
      })
    }

    if (posChartPeriod === 'tahunan') {
      return Array.from({ length: 12 }, (_, mIdx) => {
        const txs = db.posTransactions.filter((t) => {
          const dt = new Date(t.date)
          return dt.getFullYear() === chartYear && dt.getMonth() === mIdx
        })
        return makePoint(monthNames[mIdx], txs)
      })
    }

    if (posChartPeriod === 'range_tanggal') {
      const s = new Date(`${chartStartDate}T00:00:00`)
      const e = new Date(`${chartEndDate}T00:00:00`)
      if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return []
      const start = s <= e ? s : e
      const end = s <= e ? e : s
      const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1

      if (diffDays <= 45) {
        const out = []
        for (let i = 0; i < diffDays; i++) {
          const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
          const dStr = cur.toDateString()
          const txs = db.posTransactions.filter((t) => new Date(t.date).toDateString() === dStr)
          out.push(makePoint(`${cur.getDate()} ${monthNames[cur.getMonth()]}`, txs))
        }
        return out
      } else {
        const out = []
        let curY = start.getFullYear()
        let curM = start.getMonth()
        const endY = end.getFullYear()
        const endM = end.getMonth()
        let guard = 0
        while ((curY < endY || (curY === endY && curM <= endM)) && guard < 36) {
          const yCopy = curY
          const mCopy = curM
          const txs = db.posTransactions.filter((t) => {
            const dt = new Date(t.date)
            return (
              dt >= start &&
              dt <= new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59) &&
              dt.getFullYear() === yCopy &&
              dt.getMonth() === mCopy
            )
          })
          out.push(makePoint(`${monthNames[mCopy]} '${String(yCopy).slice(-2)}`, txs))
          curM += 1
          if (curM > 11) {
            curM = 0
            curY += 1
          }
          guard += 1
        }
        return out
      }
    }

    // range_bulan
    const [sy, sm] = chartStartMonth.split('-').map(Number)
    const [ey, em] = chartEndMonth.split('-').map(Number)
    if (!sy || !sm || !ey || !em) return []
    const startVal = sy * 12 + (sm - 1)
    const endVal = ey * 12 + (em - 1)
    const minVal = Math.min(startVal, endVal)
    const maxVal = Math.min(minVal + 35, Math.max(startVal, endVal))
    const out = []
    for (let v = minVal; v <= maxVal; v++) {
      const curY = Math.floor(v / 12)
      const curM = v % 12
      const txs = db.posTransactions.filter((t) => {
        const dt = new Date(t.date)
        return dt.getFullYear() === curY && dt.getMonth() === curM
      })
      out.push(makePoint(`${monthNames[curM]} '${String(curY).slice(-2)}`, txs))
    }
    return out
  }, [
    posChartPeriod,
    posLast7DaysSeries,
    chartDate,
    chartMonth,
    chartYear,
    chartStartDate,
    chartEndDate,
    chartStartMonth,
    chartEndMonth,
    db.posTransactions,
    db.products,
  ])

  const posChartTotals = useMemo(() => {
    const omset = posChartSeries.reduce((s, d) => s + d.omset, 0)
    const laba = posChartSeries.reduce((s, d) => s + d.laba, 0)
    const trxCount = posChartSeries.reduce((s, d) => s + d.trxCount, 0)
    const marginPct = omset > 0 ? Math.round((laba / omset) * 100) : 0
    return { omset, laba, trxCount, marginPct }
  }, [posChartSeries])

  const posChartPeriodLabel = useMemo(() => {
    if (posChartPeriod === 'harian') return `Harian (${formatDate(chartDate)})`
    if (posChartPeriod === 'mingguan') return '7 Hari Terakhir'
    if (posChartPeriod === 'bulanan') {
      const [y, m] = chartMonth.split('-').map(Number)
      const label = y && m ? new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : chartMonth
      return `Bulanan (${label})`
    }
    if (posChartPeriod === 'tahunan') return `Tahunan (${chartYear})`
    if (posChartPeriod === 'range_tanggal') return `${formatDate(chartStartDate)} – ${formatDate(chartEndDate)}`
    return `${chartStartMonth} s/d ${chartEndMonth}`
  }, [posChartPeriod, chartDate, chartMonth, chartYear, chartStartDate, chartEndDate, chartStartMonth, chartEndMonth])

  const sparkOmset = useMemo(() => posLast7DaysSeries.map((d) => d.omset), [posLast7DaysSeries])
  const sparkLaba = useMemo(() => posLast7DaysSeries.map((d) => d.laba), [posLast7DaysSeries])
  const sparkHeejoo = useMemo(() => posLast7DaysSeries.map((d) => d.heejoo), [posLast7DaysSeries])
  const sparkJeda = useMemo(() => posLast7DaysSeries.map((d) => d.jeda), [posLast7DaysSeries])

  // Reports Filtering & Split HEEJOO vs JEDA
  const toLocalYmd = (dateInput: string | Date) => {
    const d = new Date(dateInput)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  const periodTransactions = useMemo(() => {
    const now = new Date()
    const todayYmd = toLocalYmd(now)
    return db.posTransactions.filter((t) => {
      const d = new Date(t.date)
      if (reportPeriod === 'hari_ini') return toLocalYmd(d) === todayYmd
      if (reportPeriod === 'tanggal') return toLocalYmd(d) === reportDate
      if (reportPeriod === '7_hari') return (now.getTime() - d.getTime()) / 86400000 <= 7
      if (reportPeriod === 'bulan_ini') {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
      }
      return true
    })
  }, [db.posTransactions, reportPeriod, reportDate])

  const reportPaymentBreakdown = useMemo(() => {
    const activePeriod = periodTransactions.filter((tx) => !isTxVoided(tx))
    const list =
      reportBrandFilter === 'ALL'
        ? activePeriod
        : activePeriod.filter((tx) =>
            tx.items.some((it) => inferProductBrand(it) === reportBrandFilter)
          )
    const map = new Map<string, { method: string; count: number; total: number }>()
    PAYMENT_METHODS.forEach((m) => map.set(m, { method: m, count: 0, total: 0 }))
    list.forEach((tx) => {
      const key = tx.paymentMethod || 'Tunai'
      const cur = map.get(key) || { method: key, count: 0, total: 0 }
      cur.count += 1
      if (reportBrandFilter === 'ALL') {
        cur.total += tx.total
      } else {
        const brandSub = tx.items
          .filter((it) => inferProductBrand(it) === reportBrandFilter)
          .reduce((s, it) => s + it.subtotal, 0)
        cur.total += tx.subtotal > 0 ? Math.round(tx.total * (brandSub / tx.subtotal)) : 0
      }
      map.set(key, cur)
    })
    return Array.from(map.values()).filter(
      (x) => x.count > 0 || x.method === 'Tunai' || x.method === 'QRIS'
    )
  }, [periodTransactions, reportBrandFilter])

  const reportPeriodLabel =
    reportPeriod === 'hari_ini'
      ? `Hari Ini (${formatDate(getTodayISO())})`
      : reportPeriod === 'tanggal'
      ? `Tanggal ${formatDate(reportDate)}`
      : reportPeriod === '7_hari'
      ? '7 Hari Terakhir'
      : reportPeriod === 'bulan_ini'
      ? 'Bulan Ini'
      : 'Semua Periode'

  const copyWhatsAppDailyReport = async () => {
    const pmLines = reportPaymentBreakdown
      .filter((p) => p.count > 0)
      .map((p) => `• ${p.method}: ${formatRupiah(p.total)} (${p.count} nota)`)
    const topLines = bestSellers.map(
      (b, idx) => `${idx + 1}. [${b.brand}] ${b.name} — ${b.qty} porsi (${formatRupiah(b.omset)})`
    )
    const quote = getShiftClosingQuote(`${reportPeriodLabel}-${session?.user.name || ''}`)
    const brandLabel =
      reportBrandFilter === 'ALL' ? 'Gabungan (HEEJOO + JEDA)' : `Khusus ${reportBrandFilter}`
    const text = [
      `📊 *DAILY REPORT PENJUALAN — ${(db.settings.businessName || 'HEEJOO X JEDA').toUpperCase()}*`,
      `📅 Periode: ${reportPeriodLabel}`,
      `📌 Filter Brand: ${brandLabel}`,
      `--------------------------------`,
      `💰 *RINGKASAN PENJUALAN*`,
      `• Total Transaksi: ${activeReportSummary.trxCount} nota (${activeReportSummary.qty} porsi)`,
      `• Total Omzet: *${formatRupiah(activeReportSummary.omset)}*`,
      `• 🥗 HEEJOO: ${formatRupiah(reportHeejoo.omset)} (${heejooShareReport}%)`,
      `• ☕ JEDA: ${formatRupiah(reportJeda.omset)} (${jedaShareReport}%)`,
      `• Total HPP: ${formatRupiah(activeReportSummary.hpp)}`,
      `• Laba Kotor: *${formatRupiah(activeReportSummary.laba)}*`,
      `--------------------------------`,
      `💳 *RINCIAN METODE PEMBAYARAN*`,
      ...(pmLines.length > 0 ? pmLines : ['• Belum ada transaksi']),
      ...(topLines.length > 0
        ? [`--------------------------------`, `🏆 *MENU TERLARIS*`, ...topLines]
        : []),
      `--------------------------------`,
      `📎 _Lampiran: File PDF Laporan Penjualan_`,
      `🙏 *Terima Kasih*`,
      `_"${quote}"_ ✨`,
    ].join('\n')

    const periodSlug =
      reportPeriod === 'tanggal'
        ? reportDate
        : `${reportPeriod}-${getTodayISO()}`

    const pdfFile = generatePosDailyReportPdfFile({
      businessName: db.settings.businessName || 'HEEJOO X JEDA',
      businessAddress: db.settings.businessAddress,
      businessPhone: db.settings.businessPhone,
      periodLabel: reportPeriodLabel,
      periodSlug,
      brandLabel,
      preparedBy: session?.user.name || 'Kasir / Owner',
      summary: activeReportSummary,
      heejooSummary: reportHeejoo,
      jedaSummary: reportJeda,
      heejooShare: heejooShareReport,
      jedaShare: jedaShareReport,
      paymentBreakdown: reportPaymentBreakdown,
      bestSellers,
    })

    const res = await shareReportWithPdfToWhatsApp({
      file: pdfFile,
      text,
      title: `Daily Report Penjualan — ${reportPeriodLabel}`,
      phone: db.settings.businessPhone || '',
    })

    if (res.method === 'download-and-wa') {
      alert(
        `File PDF "${res.fileName}" sudah diunduh & WhatsApp dibuka. Silakan lampirkan file PDF tersebut di chat.`
      )
    }
  }

  const printDailyReport = () => {
    const pSet = getEffectivePrinterSettings(db.settings)
    const pageWidth = pSet.paperWidth === '80mm' ? '80mm' : pSet.paperWidth === 'a4' ? '210mm' : '58mm'
    const bodyWidth = pSet.paperWidth === '80mm' ? '72mm' : pSet.paperWidth === 'a4' ? '120mm' : '50mm'
    const pmRows = reportPaymentBreakdown
      .filter((p) => p.count > 0)
      .map(
        (p) =>
          `<div class="row"><span>${p.method} (${p.count})</span><strong>${formatRupiah(p.total)}</strong></div>`
      )
      .join('')
    const topRows = bestSellers
      .map(
        (b, i) =>
          `<div class="row"><span>${i + 1}. ${b.name} (${b.qty}x)</span><span>${formatRupiah(b.omset)}</span></div>`
      )
      .join('')

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Daily Report — ${reportPeriodLabel}</title>
  <style>
    @page { size: ${pageWidth} auto; margin: 3mm; }
    body { font-family: 'Courier New', monospace; font-size: 11px; color: #000; width: ${bodyWidth}; margin: 0 auto; padding: 4px; }
    .center { text-align: center; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; }
    .dash { border-top: 1px dashed #000; margin: 6px 0; }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:14px;font-weight:800;">Heejoo Jeda</div>
    <div style="font-weight:700;">DAILY REPORT PENJUALAN</div>
    <div style="font-size:10px;">${reportPeriodLabel}</div>
  </div>
  <div class="dash"></div>
  <div class="row"><span>Transaksi</span><strong>${activeReportSummary.trxCount} nota</strong></div>
  <div class="row"><span>Total Porsi</span><strong>${activeReportSummary.qty} porsi</strong></div>
  <div class="row"><span>HEEJOO (${heejooShareReport}%)</span><span>${formatRupiah(reportHeejoo.omset)}</span></div>
  <div class="row"><span>JEDA (${jedaShareReport}%)</span><span>${formatRupiah(reportJeda.omset)}</span></div>
  <div class="row" style="font-size:13px;font-weight:800;border-top:1px solid #000;padding-top:3px;margin-top:3px;">
    <span>TOTAL OMZET</span><span>${formatRupiah(activeReportSummary.omset)}</span>
  </div>
  <div class="row"><span>Total HPP</span><span>${formatRupiah(activeReportSummary.hpp)}</span></div>
  <div class="row"><strong>Laba Kotor</strong><strong>${formatRupiah(activeReportSummary.laba)}</strong></div>
  <div class="dash"></div>
  <div style="font-weight:700;margin-bottom:3px;">REKAP METODE BAYAR</div>
  ${pmRows || '<div>Belum ada transaksi</div>'}
  ${topRows ? `<div class="dash"></div><div style="font-weight:700;margin-bottom:3px;">MENU TERLARIS</div>${topRows}` : ''}
  <div class="dash"></div>
  <div class="center" style="font-size:10px;">Dicetak: ${formatDateTime(new Date().toISOString())}</div>
  <script>window.onload=function(){setTimeout(function(){window.print();window.close();},250);};</script>
</body>
</html>`
    const win = window.open('', '_blank', 'width=440,height=700')
    if (!win) {
      window.print()
      return
    }
    win.document.open()
    win.document.write(html)
    win.document.close()
  }

  const reportAll = useMemo(
    () => computeBrandSummary(periodTransactions, db.products, 'ALL'),
    [periodTransactions, db.products]
  )
  const reportHeejoo = useMemo(
    () => computeBrandSummary(periodTransactions, db.products, 'HEEJOO'),
    [periodTransactions, db.products]
  )
  const reportJeda = useMemo(
    () => computeBrandSummary(periodTransactions, db.products, 'JEDA'),
    [periodTransactions, db.products]
  )
  const activeReportSummary =
    reportBrandFilter === 'HEEJOO'
      ? reportHeejoo
      : reportBrandFilter === 'JEDA'
      ? reportJeda
      : reportAll

  const visibleReportTransactions = useMemo(() => {
    const q = reportTxSearch.trim().toLowerCase()
    return periodTransactions
      .filter((tx) => {
        if (
          reportBrandFilter !== 'ALL' &&
          !tx.items.some((it) => inferProductBrand(it) === reportBrandFilter)
        ) {
          return false
        }
        if (!q) return true
        return (
          tx.invoiceNo.toLowerCase().includes(q) ||
          (tx.customerName || '').toLowerCase().includes(q) ||
          (tx.cashierName || '').toLowerCase().includes(q) ||
          (tx.paymentMethod || '').toLowerCase().includes(q) ||
          tx.items.some((it) => it.name.toLowerCase().includes(q))
        )
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [periodTransactions, reportBrandFilter, reportTxSearch])

  const reprintTransactions = useMemo(() => {
    const now = new Date()
    const todayYmd = toLocalYmd(now)
    const yesterday = new Date(now)
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayYmd = toLocalYmd(yesterday)
    const q = reprintSearch.trim().toLowerCase()

    return db.posTransactions
      .filter((tx) => {
        const txYmd = toLocalYmd(new Date(tx.date))
        if (reprintPeriod === 'hari_ini' && txYmd !== todayYmd) return false
        if (reprintPeriod === 'kemarin' && txYmd !== yesterdayYmd) return false
        if (reprintPeriod === 'tanggal' && txYmd !== reprintDate) return false
        if (!q) return true
        return (
          tx.invoiceNo.toLowerCase().includes(q) ||
          (tx.customerName || '').toLowerCase().includes(q) ||
          (tx.cashierName || '').toLowerCase().includes(q) ||
          (tx.paymentMethod || '').toLowerCase().includes(q) ||
          tx.items.some((it) => it.name.toLowerCase().includes(q))
        )
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [db.posTransactions, reprintPeriod, reprintDate, reprintSearch])

  const bestSellers = useMemo(() => {
    const map: Record<string, { name: string; brand: ProductBrand; qty: number; omset: number }> = {}
    periodTransactions.forEach((tx) => {
      if (isTxVoided(tx)) return
      tx.items.forEach((it) => {
        const b = inferProductBrand(it)
        if (reportBrandFilter !== 'ALL' && b !== reportBrandFilter) return
        if (!map[it.name]) map[it.name] = { name: it.name, brand: b, qty: 0, omset: 0 }
        map[it.name].qty += it.qty
        map[it.name].omset += it.subtotal
      })
    })
    return Object.values(map)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)
  }, [periodTransactions, reportBrandFilter])

  const buildReportExportParams = () => ({
    settings: db.settings,
    periodLabel: reportPeriodLabel,
    periodSlug: reportPeriod === 'tanggal' ? reportDate : reportPeriod,
    brandFilter: reportBrandFilter,
    preparedBy: session?.user.name || 'Kasir',
    summary: activeReportSummary,
    heejooSummary: reportHeejoo,
    jedaSummary: reportJeda,
    heejooShare: heejooShareReport,
    jedaShare: jedaShareReport,
    paymentBreakdown: reportPaymentBreakdown,
    bestSellers,
    transactions: visibleReportTransactions.filter((t) => !isTxVoided(t)),
    products: db.products,
  })

  const handleExportReportExcel = () => {
    exportPosReportExcel(buildReportExportParams())
  }

  const handleExportReportPdf = () => {
    exportPosReportPdfA4(buildReportExportParams())
  }

  const copyWhatsAppReceipt = async (tx: PosTransaction) => {
    const storeName = db.settings.businessName || 'Heejoo Jeda'
    const lines = tx.items.map(
      (i) =>
        `• [${inferProductBrand(i)}] ${i.name} (${i.qty}x) = ${formatRupiah(i.subtotal)}${
          i.note ? ` _(${i.note})_` : ''
        }`
    )
    const text = [
      `*${storeName}*`,
      `Nota: ${tx.invoiceNo}`,
      `Waktu: ${formatDateTime(tx.date)}`,
      `Pesanan: ${tx.orderType || 'Dine In'}${
        tx.tableNumber && tx.tableNumber !== '-' ? ` (Meja ${tx.tableNumber})` : ''
      }`,
      `Pelanggan: ${tx.customerName}`,
      `------------------------`,
      ...lines,
      `------------------------`,
      `Subtotal: ${formatRupiah(tx.subtotal)}`,
      ...(tx.discount > 0 ? [`Diskon: -${formatRupiah(tx.discount)}`] : []),
      ...(tx.tax > 0 ? [`Pajak: ${formatRupiah(tx.tax)}`] : []),
      `*TOTAL: ${formatRupiah(tx.total)}* (${tx.paymentMethod})`,
      `Terima kasih telah berkunjung!`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      alert('Ringkasan struk berhasil disalin! Siap ditempel ke WhatsApp.')
    } catch {
      alert('Gagal menyalin struk ke clipboard. Pastikan izin clipboard browser aktif.')
    }
  }

  const heejooShareToday =
    todayAll.omset > 0 ? Math.round((todayHeejoo.omset / todayAll.omset) * 100) : 50
  const jedaShareToday = todayAll.omset > 0 ? 100 - heejooShareToday : 50

  const heejooShareReport =
    reportAll.omset > 0 ? Math.round((reportHeejoo.omset / reportAll.omset) * 100) : 50
  const jedaShareReport = reportAll.omset > 0 ? 100 - heejooShareReport : 50

  return (
    <div className="space-y-5">
      {/* Top Navigation Bar Modul Kasir — Desktop Only (di Mobile sudah ada Header + Pill Bar + Bottom Nav) */}
      <div className="hidden md:flex bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-2xs flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src="/icon-kasir.png"
            alt="Kasir Heejoo Jeda"
            className="w-10 h-10 object-contain shrink-0"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-[#0F172A]">HEEJOO JEDA — Kasir POS</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0]">
                HEEJOO
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                JEDA
              </span>
            </div>
            <p className="text-[11px] text-[#475569]">
              Kasir F&amp;B, Kalkulator HPP Resep, &amp; Pelaporan Terpisah HEEJOO vs JEDA
            </p>
          </div>
        </div>

        {/* 4 Main Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto">
          {(
            [
              { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { key: 'pos', label: 'Kasir POS', icon: ShoppingCart },
              { key: 'menu', label: 'Menu & HPP', icon: UtensilsCrossed },
              { key: 'reports', label: 'Laporan', icon: TrendingUp },
            ] as const
          ).map((t) => {
            const Icon = t.icon
            const active = mainTab === t.key
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setMainTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#059669] to-[#007D85] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-white/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.key === 'pos' && cart.length > 0 && (
                  <span className="mds-numeric px-1.5 py-0.2 rounded-full bg-white/25 text-[10px]">
                    {cart.reduce((s, i) => s + i.qty, 0)}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: DASHBOARD UTAMA KASIR (SPLIT HEEJOO vs JEDA) */}
      {/* ========================================================= */}
      {mainTab === 'dashboard' && (
        <div className="space-y-5">
          {/* KPI Strip Hari Ini — Ultra Premium Cards dengan Sparkline 7 Hari */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Omzet Hari Ini"
              value={formatRupiah(todayAll.omset)}
              hint={`${todayAll.trxCount} transaksi • ${todayAll.qty} item • Avg ${formatRupiah(todayAvgOrder)}`}
              accent={omsetDeltaPct >= 0 ? 'emerald' : 'rose'}
              badge={
                yesterdayOmset > 0 || todayAll.omset > 0
                  ? `${omsetDeltaPct >= 0 ? '+' : ''}${omsetDeltaPct}% vs kemarin`
                  : undefined
              }
              icon={<Wallet className="w-4 h-4" />}
              sparkline={sparkOmset}
            />

            <StatCard
              label="Laba Kotor Hari Ini"
              value={formatRupiah(todayAll.laba)}
              hint={`HPP ${formatRupiah(todayAll.hpp)} • Dine In ${todayOrderTypeStats.dineIn} / TA ${todayOrderTypeStats.takeAway}`}
              tone="text-[#047857]"
              accent="teal"
              badge={`Margin ${todayGrossMarginPct}%`}
              icon={<TrendingUp className="w-4 h-4" />}
              sparkline={sparkLaba}
            />

            <StatCard
              label="Omzet HEEJOO"
              value={formatRupiah(todayHeejoo.omset)}
              hint={`Laba ${formatRupiah(todayHeejoo.laba)} • ${todayHeejoo.qty} porsi terjual`}
              tone="text-[#0F172A]"
              accent="emerald"
              badge={`Share ${heejooShareToday}%`}
              icon={<Sandwich className="w-4 h-4" />}
              sparkline={sparkHeejoo}
            />

            <StatCard
              label="Omzet JEDA"
              value={formatRupiah(todayJeda.omset)}
              hint={`Laba ${formatRupiah(todayJeda.laba)} • ${todayJeda.qty} porsi terjual`}
              tone="text-[#0F172A]"
              accent="amber"
              badge={`Share ${jedaShareToday}%`}
              icon={<Coffee className="w-4 h-4" />}
              sparkline={sparkJeda}
            />
          </div>

          {/* Kurva Performa Penjualan Kasir (Smooth Gradient AreaChart) */}
          <div className="premium-chart-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#007D85] mb-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Analitik Kurva Kasir</span>
                </div>
                <h3 className="text-base font-extrabold text-[#0F172A] tracking-tight">
                  {posChartMode === 'trend'
                    ? `Kurva Omzet & Laba Kotor — ${posChartPeriodLabel}`
                    : `Perbandingan HEEJOO vs JEDA — ${posChartPeriodLabel}`}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {posChartMode === 'trend'
                    ? 'Pantau tren pendapatan dan margin laba kotor sesuai periode pilihan Anda.'
                    : 'Bandingkan kontribusi omzet HEEJOO dan JEDA pada periode terpilih.'}
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/80">
                {(
                  [
                    { key: 'trend', label: 'Omzet & Laba' },
                    { key: 'brand', label: 'HEEJOO vs JEDA' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setPosChartMode(m.key)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                      posChartMode === m.key
                        ? 'bg-gradient-to-r from-[#047857] to-[#007D85] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Periode Kurva: Harian, Mingguan, Bulanan, Tahunan, Range Tanggal, Range Bulan */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-2 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'harian', label: 'Harian' },
                    { key: 'mingguan', label: 'Mingguan' },
                    { key: 'bulanan', label: 'Bulanan' },
                    { key: 'tahunan', label: 'Tahunan' },
                    { key: 'range_tanggal', label: 'Rentang Tanggal' },
                    { key: 'range_bulan', label: 'Rentang Bulan' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setPosChartPeriod(p.key)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer border ${
                      posChartPeriod === p.key
                        ? 'bg-emerald-50 border-emerald-300 text-[#047857] shadow-2xs'
                        : 'bg-white border-slate-200/90 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Dynamic Date / Month / Year Pickers */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {posChartPeriod === 'harian' && (
                  <input
                    type="date"
                    value={chartDate}
                    onChange={(e) => setChartDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 mds-numeric focus:outline-none focus:border-[#007D85]"
                  />
                )}
                {posChartPeriod === 'bulanan' && (
                  <input
                    type="month"
                    value={chartMonth}
                    onChange={(e) => setChartMonth(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 mds-numeric focus:outline-none focus:border-[#007D85]"
                  />
                )}
                {posChartPeriod === 'tahunan' && (
                  <select
                    value={chartYear}
                    onChange={(e) => setChartYear(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 mds-numeric focus:outline-none focus:border-[#007D85] cursor-pointer"
                  >
                    {availableChartYears.map((y) => (
                      <option key={y} value={y}>
                        Tahun {y}
                      </option>
                    ))}
                  </select>
                )}
                {posChartPeriod === 'range_tanggal' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="date"
                      value={chartStartDate}
                      onChange={(e) => setChartStartDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 mds-numeric focus:outline-none focus:border-[#007D85]"
                    />
                    <span className="text-[11px] font-bold text-slate-400">s/d</span>
                    <input
                      type="date"
                      value={chartEndDate}
                      onChange={(e) => setChartEndDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 mds-numeric focus:outline-none focus:border-[#007D85]"
                    />
                  </div>
                )}
                {posChartPeriod === 'range_bulan' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="month"
                      value={chartStartMonth}
                      onChange={(e) => setChartStartMonth(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 mds-numeric focus:outline-none focus:border-[#007D85]"
                    />
                    <span className="text-[11px] font-bold text-slate-400">s/d</span>
                    <input
                      type="month"
                      value={chartEndMonth}
                      onChange={(e) => setChartEndMonth(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 mds-numeric focus:outline-none focus:border-[#007D85]"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Mini Summary Strip untuk Periode Terpilih */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs bg-slate-50/80 border border-slate-100 rounded-2xl px-4 py-2.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Total Omzet Periode
                </span>
                <span className="mds-numeric font-extrabold text-sm text-[#0F172A]">
                  {formatRupiah(posChartTotals.omset)}
                </span>
              </div>
              <div className="h-6 w-px bg-slate-200 hidden sm:block" />
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Laba Kotor
                </span>
                <span className="mds-numeric font-extrabold text-sm text-[#047857]">
                  {formatRupiah(posChartTotals.laba)}{' '}
                  <span className="text-[10px] font-bold text-emerald-600">
                    ({posChartTotals.marginPct}%)
                  </span>
                </span>
              </div>
              <div className="h-6 w-px bg-slate-200 hidden sm:block" />
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Total Transaksi
                </span>
                <span className="mds-numeric font-extrabold text-sm text-[#007D85]">
                  {posChartTotals.trxCount} nota
                </span>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {posChartMode === 'trend' ? (
                  <AreaChart
                    data={posChartSeries}
                    margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="posOmsetGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#059669" stopOpacity={0.34} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                      </linearGradient>
                      <linearGradient id="posLabaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#007D85" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#007D85" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      minTickGap={16}
                      tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                      dy={6}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      tickFormatter={(v) =>
                        v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}jt` : v >= 1000 ? `${Math.round(v / 1000)}rb` : `${v}`
                      }
                      width={52}
                    />
                    <Tooltip
                      content={
                        <PremiumChartTooltip valueFormatter={(v) => formatRupiah(v)} />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="omset"
                      name="Total Omzet"
                      stroke="#059669"
                      strokeWidth={3}
                      fill="url(#posOmsetGrad)"
                      activeDot={{ r: 6, strokeWidth: 2, stroke: '#ffffff', fill: '#059669' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="laba"
                      name="Laba Kotor"
                      stroke="#007D85"
                      strokeWidth={2.5}
                      fill="url(#posLabaGrad)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#007D85' }}
                    />
                  </AreaChart>
                ) : (
                  <AreaChart
                    data={posChartSeries}
                    margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="posHeejooGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#047857" stopOpacity={0.34} />
                        <stop offset="95%" stopColor="#047857" stopOpacity={0.01} />
                      </linearGradient>
                      <linearGradient id="posJedaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#D97706" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#D97706" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      minTickGap={16}
                      tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                      dy={6}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      tickFormatter={(v) =>
                        v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}jt` : v >= 1000 ? `${Math.round(v / 1000)}rb` : `${v}`
                      }
                      width={52}
                    />
                    <Tooltip
                      content={
                        <PremiumChartTooltip valueFormatter={(v) => formatRupiah(v)} />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="heejoo"
                      name="Omzet HEEJOO"
                      stroke="#047857"
                      strokeWidth={3}
                      fill="url(#posHeejooGrad)"
                      activeDot={{ r: 6, strokeWidth: 2, stroke: '#ffffff', fill: '#047857' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="jeda"
                      name="Omzet JEDA"
                      stroke="#D97706"
                      strokeWidth={2.5}
                      fill="url(#posJedaGrad)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#D97706' }}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Visual Split Bar HEEJOO vs JEDA + Quick Action */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 premium-card rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A]">
                    Proporsi Penjualan HEEJOO vs JEDA (Hari Ini)
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Pemisahan otomatis berdasarkan label brand setiap produk.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMainTab('reports')}
                  className="text-xs font-bold text-[#007D85] hover:underline cursor-pointer"
                >
                  Lihat Laporan Lengkap →
                </button>
              </div>

              {/* Split Progress Bar */}
              <div className="space-y-2">
                <div className="h-4 w-full rounded-full overflow-hidden flex bg-slate-100">
                  <div
                    style={{ width: `${heejooShareToday}%` }}
                    className="bg-gradient-to-r from-[#15803D] to-[#059669] transition-all duration-500"
                    title={`HEEJOO ${heejooShareToday}%`}
                  />
                  <div
                    style={{ width: `${jedaShareToday}%` }}
                    className="bg-gradient-to-r from-[#D97706] to-[#F59E0B] transition-all duration-500"
                    title={`JEDA ${jedaShareToday}%`}
                  />
                </div>
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#047857]">
                    HEEJOO ({heejooShareToday}%) • {formatRupiah(todayHeejoo.omset)}
                  </span>
                  <span className="text-[#92400E]">
                    JEDA ({jedaShareToday}%) • {formatRupiah(todayJeda.omset)}
                  </span>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="pt-2 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setMainTab('pos')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Mulai Transaksi Kasir</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMainTab('menu')
                    setMenuSubTab('simulasi')
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold text-xs cursor-pointer"
                >
                  <Calculator className="w-4 h-4 text-[#007D85]" />
                  <span>Buka Simulator HPP</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShiftReportOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1fb857] text-white font-bold text-xs shadow-xs cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Laporan Shift WA</span>
                </button>
              </div>
            </div>

            {/* Peringatan Stok Menipis */}
            <div className="premium-card rounded-3xl p-5 sm:p-6">
              <h3 className="text-sm font-extrabold text-[#0F172A] flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                <span>Peringatan Stok ({lowStockProducts.length})</span>
              </h3>
              {lowStockProducts.length === 0 ? (
                <p className="text-xs text-[#047857] bg-emerald-50 border border-emerald-200 rounded-xl p-3 font-semibold">
                  Semua stok produk HEEJOO &amp; JEDA dalam kondisi aman.
                </p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {lowStockProducts.map((p) => {
                    const b = inferProductBrand(p)
                    return (
                      <div
                        key={p.id}
                        className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#0F172A] truncate">{p.name}</div>
                          <span
                            className={`inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-extrabold border ${getBrandBadgeStyle(
                              b
                            )}`}
                          >
                            {b}
                          </span>
                        </div>
                        <span className="mds-numeric font-extrabold text-[#B91C1C] shrink-0">
                          Sisa {p.stock} {p.unit}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Baris Informasi Operasional Kasir: Metode Pembayaran, Top 5 Menu, Transaksi Terbaru */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Rekap Metode Pembayaran (Tutup Kasir) */}
            <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F172A]">
                  Rekap Pembayaran Hari Ini
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Acuan cepat rekonsiliasi laci kas &amp; settlement QRIS/Bank.
                </p>
              </div>
              <div className="space-y-2">
                {todayPaymentBreakdown.map((pm) => {
                  const pct = todayAll.omset > 0 ? Math.round((pm.total / todayAll.omset) * 100) : 0
                  return (
                    <div
                      key={pm.method}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">
                          {pm.method}{' '}
                          <span className="text-[10px] font-medium text-slate-500">
                            ({pm.count} trx)
                          </span>
                        </span>
                        <span className="mds-numeric font-extrabold text-slate-900">
                          {formatRupiah(pm.total)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Top 5 Menu Terlaris Hari Ini */}
            <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F172A]">
                  Menu Terlaris Hari Ini
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  5 menu dengan penjualan terbanyak sepanjang hari ini.
                </p>
              </div>
              {todayTopMenus.length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Belum ada penjualan hari ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {todayTopMenus.map((item, idx) => (
                    <div
                      key={item.name}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">{item.name}</div>
                          <span
                            className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-extrabold border ${getBrandBadgeStyle(
                              item.brand
                            )}`}
                          >
                            {item.brand}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="mds-numeric font-extrabold text-slate-900">
                          {item.qty} pcs
                        </div>
                        <div className="mds-numeric text-[10px] text-emerald-700 font-semibold">
                          {formatRupiah(item.omset)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5 Transaksi Terbaru Hari Ini */}
            <div className="premium-card rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A]">
                    Transaksi Terbaru
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Klik nota untuk melihat / cetak ulang struk.
                  </p>
                </div>
              </div>
              {recentTodayTx.length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Belum ada transaksi tercatat hari ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {recentTodayTx.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => openReceiptPreview(tx, true)}
                      className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/60 border border-slate-100 hover:border-emerald-200 flex items-center justify-between gap-2 text-xs transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {tx.invoiceNo} • {tx.customerName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {new Date(tx.date).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          • {tx.paymentMethod} • Kasir: {tx.cashierName}
                        </div>
                      </div>
                      <div className="mds-numeric font-extrabold text-emerald-700 shrink-0">
                        {formatRupiah(tx.total)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: KASIR POS (DINE IN / TAKE AWAY + SPLIT HEEJOO/JEDA) */}
      {/* ========================================================= */}
      {mainTab === 'pos' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Kiri: Katalog Produk (8 Kolom) */}
          <div className="xl:col-span-8 space-y-4">
            {/* Search & Brand Filter Bar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama menu atau SKU..."
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#00A3AD]"
                  />
                </div>

                {/* Brand Segmented Filter: Semua | HEEJOO | JEDA */}
                <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
                  {(
                    [
                      { key: 'ALL', label: 'Semua Brand', shortLabel: 'Semua' },
                      { key: 'HEEJOO', label: 'HEEJOO', shortLabel: 'HEEJOO' },
                      { key: 'JEDA', label: 'JEDA', shortLabel: 'JEDA' },
                    ] as const
                  ).map((b) => (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setBrandFilter(b.key)}
                      className={`px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-extrabold text-center transition cursor-pointer ${
                        brandFilter === b.key
                          ? b.key === 'HEEJOO'
                            ? 'bg-[#059669] text-white shadow-xs'
                            : b.key === 'JEDA'
                            ? 'bg-[#D97706] text-white shadow-xs'
                            : 'bg-[#0F172A] text-white shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="sm:hidden">{b.shortLabel}</span>
                      <span className="hidden sm:inline">{b.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Pills + Tombol Cepat Cetak Ulang Struk */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition whitespace-nowrap cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-[#007D85] text-white border-[#007D85]'
                          : 'bg-slate-50 text-[#475569] border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setReprintModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition"
                  title="Lihat riwayat & cetak ulang struk transaksi selesai"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Cetak Ulang Struk</span>
                </button>
              </div>
            </div>

            {/* Product Grid */}
            <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${cart.length > 0 ? 'pb-32 xl:pb-0' : ''}`}>
              {filteredPosProducts.map((p) => {
                const b = inferProductBrand(p)
                const inCart = cart.find((i) => i.productId === p.id)
                const outOfStock = p.stock <= 0
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(p)}
                    className={`text-left bg-white rounded-2xl border p-3.5 transition relative flex flex-col justify-between shadow-2xs ${
                      outOfStock
                        ? 'opacity-50 border-slate-200 cursor-not-allowed'
                        : inCart
                        ? 'border-[#059669] ring-1 ring-[#059669]/40 cursor-pointer'
                        : 'border-slate-200 hover:border-[#00A3AD] hover:shadow-md cursor-pointer active:scale-[0.98]'
                    }`}
                  >
                    <div>
                      {p.imageUrl ? (
                        <div className="relative h-28 sm:h-32 w-full rounded-xl overflow-hidden bg-slate-100 mb-2.5 border border-slate-100">
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <span
                            className={`absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold border shadow-2xs ${getBrandBadgeStyle(
                              b
                            )}`}
                          >
                            {b}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className="text-2xl leading-none">{getProductEmoji(p)}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${getBrandBadgeStyle(
                              b
                            )}`}
                          >
                            {b}
                          </span>
                        </div>
                      )}
                      <div className="text-xs sm:text-sm font-extrabold text-[#0F172A] leading-snug line-clamp-2">
                        {p.name}
                      </div>
                      <div className="text-[10.5px] text-[#64748B] mt-0.5">{p.category}</div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-end justify-between gap-2">
                      <div>
                        <div className="mds-numeric text-sm font-extrabold text-[#007D85]">
                          {formatRupiah(p.sellPrice)}
                        </div>
                        <div
                          className={`mds-numeric text-[10px] font-semibold ${
                            p.stock <= p.minStock ? 'text-[#D97706]' : 'text-[#64748B]'
                          }`}
                        >
                          Stok: {p.stock} {p.unit}
                        </div>
                      </div>
                      {inCart && (
                        <span className="mds-numeric px-2 py-0.5 rounded-full bg-[#059669] text-white text-[11px] font-extrabold">
                          {inCart.qty}x
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Kanan: Keranjang & Pembayaran (4 Kolom di Desktop, Bottom Sheet di Mobile/Tablet) */}
          <div
            className={
              mobileCartOpen
                ? 'fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4 xl:static xl:z-auto xl:block xl:bg-transparent xl:backdrop-blur-none xl:p-0 xl:col-span-4'
                : 'hidden xl:block xl:col-span-4'
            }
            onClick={(e) => {
              if (mobileCartOpen && e.target === e.currentTarget) setMobileCartOpen(false)
            }}
          >
          <div className="w-full max-w-lg xl:max-w-none max-h-[88vh] xl:max-h-none overflow-y-auto bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl xl:shadow-sm space-y-3.5 xl:sticky xl:top-20">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#D1FAE5] text-[#047857] flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A]">Pesanan Pelanggan</h3>
                  <span className="text-[11px] text-[#64748B]">
                    {cart.reduce((s, i) => s + i.qty, 0)} porsi dipilih
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  className="xl:hidden p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                  aria-label="Tutup keranjang"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Dine In vs Take Away */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
              {(['Dine In', 'Take Away'] as OrderType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOrderType(type)}
                  className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    orderType === type
                      ? 'bg-[#007D85] text-white shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {type === 'Dine In' ? '🍽️ Dine In' : '🛍️ Take Away'}
                </button>
              ))}
            </div>

            {/* No Meja & Nama Pelanggan */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {orderType === 'Dine In' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                    No. Meja
                  </label>
                  <input
                    type="text"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="05"
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl font-bold focus:outline-none focus:border-[#00A3AD]"
                  />
                </div>
              )}
              <div className={orderType === 'Take Away' ? 'col-span-2' : ''}>
                <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                  Pelanggan
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Pelanggan Umum"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl focus:outline-none focus:border-[#00A3AD]"
                />
              </div>
            </div>

            {/* Daftar Item di Keranjang */}
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {cart.length === 0 ? (
                <div className="text-center py-8 px-4 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 text-xs text-[#64748B]">
                  Klik produk di sebelah kiri untuk menambahkan ke pesanan.
                </div>
              ) : (
                cart.map((item) => {
                  const b = inferProductBrand(item)
                  return (
                    <div
                      key={item.productId}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold border shrink-0 ${getBrandBadgeStyle(
                                b
                              )}`}
                            >
                              {b}
                            </span>
                            <span className="text-xs font-bold text-[#0F172A] truncate">
                              {item.name}
                            </span>
                          </div>
                          <div className="mds-numeric text-[11px] font-bold text-[#007D85] mt-0.5">
                            {formatRupiah(item.subtotal)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, -1)}
                            aria-label="Kurangi jumlah"
                            className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="mds-numeric text-xs font-extrabold min-w-[20px] text-center">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, 1)}
                            aria-label="Tambah jumlah"
                            className="w-8 h-8 rounded-xl bg-[#059669] text-white flex items-center justify-center hover:bg-[#047857] active:scale-95 transition cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={item.note || ''}
                        onChange={(e) => updateCartNote(item.productId, e.target.value)}
                        placeholder="Catatan: less ice / manis / pedas..."
                        className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-[10.5px] text-[#334155] focus:outline-none focus:border-[#00A3AD]"
                      />
                    </div>
                  )
                })
              )}
            </div>

            {/* Ringkasan & Pembayaran */}
            {cart.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2.5 text-xs">
                {/* Split Brand Preview */}
                <div className="flex items-center justify-between gap-2 text-[11px] bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
                  <span className="font-bold text-[#047857]">
                    HEEJOO: <span className="mds-numeric">{formatRupiah(cartHeejooSub)}</span>
                  </span>
                  <span className="font-bold text-[#92400E]">
                    JEDA: <span className="mds-numeric">{formatRupiah(cartJedaSub)}</span>
                  </span>
                </div>

                <div className="flex justify-between text-[#475569]">
                  <span>Subtotal</span>
                  <span className="mds-numeric font-bold">{formatRupiah(cartSubtotal)}</span>
                </div>

                <div className="flex items-center justify-between text-[#475569]">
                  <span>Diskon (%)</span>
                  <div className="flex items-center gap-1 w-20">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={discountPercent}
                      onChange={(e) => {
                        const raw = Number(e.target.value)
                        setDiscountPercent(Number.isNaN(raw) ? 0 : Math.min(100, Math.max(0, raw)))
                      }}
                      className="w-full text-right px-2 py-1 border border-slate-200 rounded-lg mds-numeric font-bold text-[#0F172A]"
                    />
                    <span className="font-bold">%</span>
                  </div>
                </div>

                {tax > 0 && (
                  <div className="flex justify-between text-[#475569]">
                    <span>Pajak ({db.settings.taxRate}%)</span>
                    <span className="mds-numeric font-bold">{formatRupiah(tax)}</span>
                  </div>
                )}

                <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                  <span className="font-extrabold text-sm text-[#0F172A]">Total Bayar</span>
                  <span className="mds-numeric text-lg font-extrabold text-[#047857]">
                    {formatRupiah(cartTotal)}
                  </span>
                </div>

                {/* Metode Pembayaran */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        paymentMethod === m
                          ? 'bg-[#007D85] text-white border-[#007D85]'
                          : 'bg-white text-[#475569] border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {/* Uang Tunai + Quick Chips */}
                {paymentMethod === 'Tunai' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#475569]">Uang Diterima</span>
                      <input
                        type="number"
                        min={0}
                        value={paidAmount || ''}
                        onChange={(e) => setPaidAmount(Number(e.target.value) || 0)}
                        placeholder="Nominal Rp"
                        className="w-32 text-right px-2.5 py-1.5 border border-slate-300 rounded-xl mds-numeric font-bold text-[#0F172A]"
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-1 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setPaidAmount(cartTotal)}
                        className="py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#047857] hover:bg-emerald-100 cursor-pointer"
                      >
                        Pas
                      </button>
                      {[20000, 50000, 100000].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setPaidAmount(val)}
                          className="py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#334155] mds-numeric cursor-pointer"
                        >
                          {val / 1000}k
                        </button>
                      ))}
                    </div>
                    {paidAmount > 0 && (
                      <div className="flex justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200 font-bold">
                        <span className="text-[#475569]">Kembalian</span>
                        <span className="mds-numeric text-[#047857]">
                          {formatRupiah(changeAmount)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={checkingOut}
                  onClick={handleCheckout}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] hover:opacity-95 text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{checkingOut ? 'Memproses...' : `Bayar ${formatRupiah(cartTotal)}`}</span>
                </button>
              </div>
            )}
          </div>
          </div>

          {/* Floating Cart Bar khusus Mobile & Tablet (< xl) */}
          {cart.length > 0 && !mobileCartOpen && (
            <div className="xl:hidden fixed bottom-[calc(92px+env(safe-area-inset-bottom))] lg:bottom-4 inset-x-3 sm:inset-x-6 z-30 no-print">
              <button
                type="button"
                onClick={() => setMobileCartOpen(true)}
                className="w-full max-w-xl mx-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] text-white shadow-xl shadow-emerald-900/25 active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-xs font-extrabold leading-tight">
                      {cart.reduce((s, i) => s + i.qty, 0)} porsi di keranjang
                    </div>
                    <div className="mds-numeric text-sm font-extrabold text-emerald-100 leading-tight mt-0.5">
                      {formatRupiah(cartTotal)}
                    </div>
                  </div>
                </div>
                <span className="px-3.5 py-2 rounded-xl bg-white text-[#047857] text-xs font-extrabold shrink-0">
                  Bayar →
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: KELOLA MENU & HPP (3 SUB-TAB SEPERTI LE MANIS) */}
      {/* ========================================================= */}
      {mainTab === 'menu' && (
        <div className="space-y-4">
          {/* Sub-Tab Selector — Desktop Only (di Mobile sudah ada di Horizontal Pill Bar) */}
          <div className="hidden md:flex items-center gap-2 flex-wrap">
            {(
              [
                { key: 'daftar', label: 'Daftar Menu & HPP', icon: UtensilsCrossed },
                { key: 'bahan', label: 'Master Bahan Baku', icon: Package },
                { key: 'simulasi', label: 'Simulator HPP & Harga Jual', icon: Calculator },
              ] as const
            ).map((st) => {
              const Icon = st.icon
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setMenuSubTab(st.key)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    menuSubTab === st.key
                      ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                      : 'bg-white text-[#475569] border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{st.label}</span>
                </button>
              )
            })}
          </div>

          {menuSubTab === 'daftar' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Cari menu HEEJOO / JEDA..."
                      className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#00A3AD]"
                    />
                  </div>
                  <select
                    value={menuBrandFilter}
                    onChange={(e) => setMenuBrandFilter(e.target.value as BrandFilter)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-[#0F172A]"
                  >
                    <option value="ALL">Semua Brand</option>
                    <option value="HEEJOO">Khusus HEEJOO</option>
                    <option value="JEDA">Khusus JEDA</option>
                  </select>
                  <select
                    value={menuCatFilter}
                    onChange={(e) => setMenuCatFilter(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-[#475569]"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null)
                    setShowMenuModal(true)
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-xs shadow-xs cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Menu &amp; HPP</span>
                </button>
              </div>

              {/* Mobile Card List — Daftar Menu & HPP (< md) */}
              <div className="md:hidden space-y-2.5">
                {filteredMenuProducts.map((p) => {
                  const b = inferProductBrand(p)
                  const m = hitungMarginAktual(p.sellPrice, p.buyPrice)
                  const isLowStock = p.stock <= (p.minStock || 5)
                  return (
                    <div
                      key={p.id}
                      className="bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-2xs space-y-2.5"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xl leading-none">{getProductEmoji(p)}</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#0F172A] truncate">
                              {p.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border shrink-0 ${getBrandBadgeStyle(
                                b
                              )}`}
                            >
                              {b}
                            </span>
                          </div>
                          <div className="mds-numeric text-[10.5px] text-slate-400 truncate mt-0.5">
                            {p.sku} • {p.category}
                          </div>
                          <div className="flex items-baseline justify-between gap-2 mt-1.5">
                            <span className="mds-numeric text-sm font-extrabold text-[#007D85]">
                              {formatRupiah(p.sellPrice)}
                            </span>
                            <span
                              className={`mds-numeric text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                                isLowStock
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              Stok: {p.stock} {p.unit}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 text-[11px]">
                          <div>
                            <span className="text-slate-400">HPP </span>
                            <span className="mds-numeric font-bold text-slate-700">
                              {formatRupiah(p.buyPrice)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">Laba </span>
                            <span className="mds-numeric font-extrabold text-emerald-700">
                              +{formatRupiah(m.labaRp)} ({m.marginPersen}%)
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setViewingRecipeProduct(p)}
                            className="p-2 rounded-xl bg-emerald-50 text-[#047857] cursor-pointer"
                            title="Lihat Rincian Resep & HPP"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p)
                              setShowMenuModal(true)
                            }}
                            className="p-2 rounded-xl bg-slate-100 text-[#475569] cursor-pointer"
                            title="Edit Menu & HPP"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Hapus menu "${p.name}"?`)) {
                                void deleteProduct(p.id)
                              }
                            }}
                            className="p-2 rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                            title="Hapus Menu"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
                {filteredMenuProducts.length === 0 && (
                  <div className="bg-white border border-slate-200 rounded-2xl py-8 text-center text-xs text-slate-400">
                    Tidak ada menu yang cocok dengan filter.
                  </div>
                )}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[#475569] uppercase text-[11px] border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 font-bold">Menu &amp; SKU</th>
                        <th className="px-4 py-3 font-bold">Brand</th>
                        <th className="px-4 py-3 font-bold">HPP / Modal</th>
                        <th className="px-4 py-3 font-bold">Harga Jual</th>
                        <th className="px-4 py-3 font-bold">Laba &amp; Margin</th>
                        <th className="px-4 py-3 font-bold">Stok</th>
                        <th className="px-4 py-3 text-right font-bold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMenuProducts.map((p) => {
                        const b = inferProductBrand(p)
                        const m = hitungMarginAktual(p.sellPrice, p.buyPrice)
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                                  {p.imageUrl ? (
                                    <img
                                      src={p.imageUrl}
                                      alt={p.name}
                                      loading="lazy"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-lg leading-none">
                                      {getProductEmoji(p)}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-[#0F172A]">{p.name}</div>
                                  <div className="mds-numeric text-[10px] text-[#64748B]">
                                    {p.sku} • {p.category}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${getBrandBadgeStyle(
                                  b
                                )}`}
                              >
                                {b}
                              </span>
                            </td>
                            <td className="px-4 py-3 mds-numeric font-semibold text-[#475569]">
                              {formatRupiah(p.buyPrice)}
                            </td>
                            <td className="px-4 py-3 mds-numeric font-extrabold text-[#007D85]">
                              {formatRupiah(p.sellPrice)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="mds-numeric font-extrabold text-[#047857]">
                                +{formatRupiah(m.labaRp)}
                              </div>
                              <div className="mds-numeric text-[10px] text-[#64748B]">
                                Margin {m.marginPersen}%
                              </div>
                            </td>
                            <td className="px-4 py-3 mds-numeric font-bold text-[#0F172A]">
                              {p.stock} {p.unit}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setViewingRecipeProduct(p)}
                                  className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#047857] cursor-pointer"
                                  title="Lihat Rincian Resep & HPP"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(p)
                                    setShowMenuModal(true)
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#475569] cursor-pointer"
                                  title="Edit Menu & HPP"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm(`Hapus menu "${p.name}"?`)) {
                                      void deleteProduct(p.id)
                                    }
                                  }}
                                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                                  title="Hapus Menu"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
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

          {menuSubTab === 'bahan' && (
            <MasterBahanTab
              ingredients={masterIngredients}
              onAddIngredient={(item) => setMasterIngredients((prev) => [item, ...prev])}
              onUpdateIngredient={(id, data) =>
                setMasterIngredients((prev) =>
                  prev.map((m) => (m.id === id ? { ...m, ...data } : m))
                )
              }
              onDeleteIngredient={(id) =>
                setMasterIngredients((prev) => prev.filter((m) => m.id !== id))
              }
            />
          )}

          {menuSubTab === 'simulasi' && (
            <SimulasiHppTab
              masterIngredients={masterIngredients}
              onSaveAsProduct={async (prod) => {
                await addProduct(prod)
                setMenuSubTab('daftar')
              }}
            />
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: LAPORAN & RIWAYAT (TERPISAH HEEJOO vs JEDA) */}
      {/* ========================================================= */}
      {mainTab === 'reports' && (
        <div className="space-y-5">
          {/* Filter Bar Periode & Brand */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full xl:w-auto">
              {/* Periode: 1 baris 5 kolom rapi di mobile */}
              <div className="grid grid-cols-5 sm:inline-flex w-full sm:w-auto items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(
                  [
                    { key: 'hari_ini', label: 'Hari Ini', shortLabel: 'Hari Ini' },
                    { key: 'tanggal', label: 'Pilih Tanggal', shortLabel: 'Tanggal' },
                    { key: '7_hari', label: '7 Hari', shortLabel: '7 Hari' },
                    { key: 'bulan_ini', label: 'Bulan Ini', shortLabel: 'Bulan' },
                    { key: 'semua', label: 'Semua', shortLabel: 'Semua' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setReportPeriod(p.key)}
                    className={`px-1.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold text-center whitespace-nowrap transition cursor-pointer ${
                      reportPeriod === p.key
                        ? 'bg-[#0F172A] text-white shadow-2xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <span className="sm:hidden">{p.shortLabel}</span>
                    <span className="hidden sm:inline">{p.label}</span>
                  </button>
                ))}
              </div>

              {reportPeriod === 'tanggal' && (
                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value || getTodayISO())}
                    className="flex-1 sm:flex-none px-3 py-2 sm:py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#007D85]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const y = new Date()
                      y.setDate(y.getDate() - 1)
                      setReportDate(toLocalYmd(y))
                    }}
                    className="px-3 py-2 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#334155] cursor-pointer shrink-0"
                  >
                    Kemarin
                  </button>
                </div>
              )}

              {/* Filter Laporan Terpisah: Gabungan | HEEJOO | JEDA */}
              <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(
                  [
                    { key: 'ALL', label: 'Gabungan', shortLabel: 'Gabungan' },
                    { key: 'HEEJOO', label: 'Khusus HEEJOO', shortLabel: 'HEEJOO' },
                    { key: 'JEDA', label: 'Khusus JEDA', shortLabel: 'JEDA' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setReportBrandFilter(b.key)}
                    className={`px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-extrabold text-center whitespace-nowrap transition cursor-pointer ${
                      reportBrandFilter === b.key
                        ? b.key === 'HEEJOO'
                          ? 'bg-[#059669] text-white shadow-2xs'
                          : b.key === 'JEDA'
                          ? 'bg-[#D97706] text-white shadow-2xs'
                          : 'bg-[#007D85] text-white shadow-2xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <span className="sm:hidden">{b.shortLabel}</span>
                    <span className="hidden sm:inline">{b.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={copyWhatsAppDailyReport}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl bg-[#25D366] hover:bg-[#1fb857] text-white font-bold text-xs shadow-xs cursor-pointer"
                title="Kirim Daily Report ke WhatsApp beserta file PDF"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>WA + PDF</span>
              </button>
              <button
                type="button"
                onClick={printDailyReport}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Cetak Report</span>
              </button>
              <button
                type="button"
                onClick={handleExportReportPdf}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs cursor-pointer"
                title="Export Laporan Penjualan PDF Format A4 Profesional"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Export PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExportReportExcel}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-xs shadow-xs cursor-pointer"
                title="Export Laporan Penjualan Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          {/* Rekap Tutup Kasir per Metode Pembayaran */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
                  Rekap Metode Pembayaran (Tutup Kasir)
                </h4>
                <p className="text-[11px] text-[#64748B]">{reportPeriodLabel}</p>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block">
                  Total Omzet ({activeReportSummary.trxCount} Nota)
                </span>
                <span className="mds-numeric text-base font-extrabold text-[#047857]">
                  {formatRupiah(activeReportSummary.omset)}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {reportPaymentBreakdown.map((pm) => (
                <div
                  key={pm.method}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                >
                  <div className="text-[11px] font-bold text-[#475569]">{pm.method}</div>
                  <div className="mds-numeric text-sm font-extrabold text-[#0F172A] mt-1">
                    {formatRupiah(pm.total)}
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5">{pm.count} transaksi</div>
                </div>
              ))}
            </div>
          </div>

          {/* Kartu Pelaporan Terpisah HEEJOO vs JEDA */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-full text-[11px] sm:text-xs font-extrabold bg-[#059669] text-white">
                  LAPORAN BRAND HEEJOO
                </span>
                <span className="mds-numeric text-xs font-extrabold text-[#047857]">
                  Kontribusi {heejooShareReport}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold text-[#475569]">Omzet</div>
                  <div className="mds-numeric text-xs sm:text-base font-extrabold text-[#0F172A] truncate">
                    {formatRupiah(reportHeejoo.omset)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold text-[#475569]">Total HPP</div>
                  <div className="mds-numeric text-xs sm:text-base font-bold text-[#475569] truncate">
                    {formatRupiah(reportHeejoo.hpp)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold text-[#047857]">Laba Kotor</div>
                  <div className="mds-numeric text-xs sm:text-base font-extrabold text-[#047857] truncate">
                    {formatRupiah(reportHeejoo.laba)}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-[#047857] font-semibold">
                {reportHeejoo.qty} porsi terjual dalam {reportHeejoo.trxCount} transaksi
              </div>
            </div>

            <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-full text-[11px] sm:text-xs font-extrabold bg-[#D97706] text-white">
                  LAPORAN BRAND JEDA
                </span>
                <span className="mds-numeric text-xs font-extrabold text-[#92400E]">
                  Kontribusi {jedaShareReport}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold text-[#475569]">Omzet</div>
                  <div className="mds-numeric text-xs sm:text-base font-extrabold text-[#0F172A] truncate">
                    {formatRupiah(reportJeda.omset)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold text-[#475569]">Total HPP</div>
                  <div className="mds-numeric text-xs sm:text-base font-bold text-[#475569] truncate">
                    {formatRupiah(reportJeda.hpp)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold text-[#92400E]">Laba Kotor</div>
                  <div className="mds-numeric text-xs sm:text-base font-extrabold text-[#92400E] truncate">
                    {formatRupiah(reportJeda.laba)}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-[#92400E] font-semibold">
                {reportJeda.qty} porsi terjual dalam {reportJeda.trxCount} transaksi
              </div>
            </div>
          </div>

          {/* Top 5 Menu Terlaris & Riwayat Transaksi */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
              <h4 className="text-sm font-extrabold text-[#0F172A]">
                Top 5 Terlaris ({reportBrandFilter === 'ALL' ? 'Semua' : reportBrandFilter})
              </h4>
              {bestSellers.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">Belum ada data penjualan.</p>
              ) : (
                <div className="space-y-2">
                  {bestSellers.map((item, idx) => (
                    <div
                      key={item.name}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="mds-numeric w-6 h-6 rounded-lg bg-[#0F172A] text-white font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-[#0F172A] truncate">{item.name}</div>
                          <span
                            className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-extrabold border ${getBrandBadgeStyle(
                              item.brand
                            )}`}
                          >
                            {item.brand}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="mds-numeric font-extrabold text-[#047857]">
                          {item.qty} pcs
                        </div>
                        <div className="mds-numeric text-[10px] text-[#64748B]">
                          {formatRupiah(item.omset)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center justify-between sm:justify-start gap-2.5">
                  <h4 className="text-sm font-extrabold text-[#0F172A]">
                    Riwayat Transaksi ({visibleReportTransactions.length})
                  </h4>
                  <span className="mds-numeric text-xs font-extrabold text-[#047857]">
                    Total: {formatRupiah(activeReportSummary.omset)}
                  </span>
                </div>
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={reportTxSearch}
                    onChange={(e) => setReportTxSearch(e.target.value)}
                    placeholder="Cari nota, pelanggan, menu..."
                    className="w-full pl-8 pr-2.5 py-1.5 border border-slate-200 rounded-xl text-[11px] focus:outline-none focus:border-[#007D85]"
                  />
                </div>
              </div>

              {/* Mobile Card List — Riwayat Transaksi (< md) */}
              <div className="md:hidden divide-y divide-slate-100 px-3.5">
                {visibleReportTransactions.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-400">
                    Belum ada transaksi pada periode &amp; brand ini.
                  </div>
                ) : (
                  visibleReportTransactions.map((tx) => {
                    const brandsInTx = Array.from(
                      new Set(tx.items.map((it) => inferProductBrand(it)))
                    )
                    const itemCount = tx.items.reduce((s, it) => s + it.qty, 0)
                    const voided = isTxVoided(tx)
                    return (
                      <div key={tx.id} className={`py-3 space-y-2 ${voided ? 'opacity-70' : ''}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="mds-numeric text-xs font-extrabold text-[#0F172A]">
                                {tx.invoiceNo}
                              </span>
                              {renderTxStatusBadge(tx)}
                              {brandsInTx.map((b) => (
                                <span
                                  key={b}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${getBrandBadgeStyle(
                                    b
                                  )}`}
                                >
                                  {b}
                                </span>
                              ))}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {tx.customerName || 'Pelanggan Umum'} • {itemCount} item
                            </div>
                            <div className="text-[10.5px] text-slate-400">
                              {formatDateTime(tx.date)} • {tx.paymentMethod}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <span
                              className={`mds-numeric text-xs font-extrabold ${
                                voided ? 'line-through text-rose-500' : 'text-[#047857]'
                              }`}
                            >
                              {formatRupiah(tx.total)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {canManageTransactions && (
                                <button
                                  type="button"
                                  onClick={() => setManagingTx(tx)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] cursor-pointer"
                                  title="Edit, cancel sebagian, atau refund transaksi"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>{voided ? 'Log' : 'Kelola'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openReceiptPreview(tx, true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#047857] font-bold text-[11px] cursor-pointer"
                              >
                                <Receipt className="w-3 h-3" />
                                <span>Struk</span>
                              </button>
                              <button
                                type="button"
                                disabled={reprintingId === tx.id}
                                onClick={() => handleDirectReprint(tx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                                title="Cetak ulang langsung ke printer"
                              >
                                <Printer className="w-3 h-3" />
                                <span>{reprintingId === tx.id ? '...' : 'Cetak'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[#475569] uppercase text-[10px] border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Nota &amp; Waktu</th>
                      <th className="px-4 py-2.5">Brand</th>
                      <th className="px-4 py-2.5">Metode</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                      <th className="px-4 py-2.5 text-right">Struk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleReportTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-8 text-slate-400">
                          Belum ada transaksi pada periode &amp; brand ini.
                        </td>
                      </tr>
                    ) : (
                      visibleReportTransactions.map((tx) => {
                        const brandsInTx = Array.from(
                          new Set(tx.items.map((it) => inferProductBrand(it)))
                        )
                        const voided = isTxVoided(tx)
                        return (
                          <tr
                            key={tx.id}
                            className={`hover:bg-slate-50/70 ${voided ? 'bg-rose-50/30 opacity-75' : ''}`}
                          >
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="mds-numeric font-bold text-[#0F172A]">
                                  {tx.invoiceNo}
                                </span>
                                {renderTxStatusBadge(tx)}
                              </div>
                              <div className="text-[10px] text-[#64748B]">
                                {formatDateTime(tx.date)} • {tx.customerName}
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-1 flex-wrap">
                                {brandsInTx.map((b) => (
                                  <span
                                    key={b}
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${getBrandBadgeStyle(
                                      b
                                    )}`}
                                  >
                                    {b}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-[#475569] font-semibold">
                              {tx.paymentMethod}
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right mds-numeric font-extrabold ${
                                voided ? 'line-through text-rose-500' : 'text-[#047857]'
                              }`}
                            >
                              {formatRupiah(tx.total)}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {canManageTransactions && (
                                  <button
                                    type="button"
                                    onClick={() => setManagingTx(tx)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] cursor-pointer"
                                    title="Edit, cancel sebagian, atau refund transaksi"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>{voided ? 'Log' : 'Kelola'}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openReceiptPreview(tx, true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-[#0F172A] hover:text-[#047857] font-bold text-[11px] cursor-pointer"
                                >
                                  <Receipt className="w-3 h-3" />
                                  <span>Nota</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={reprintingId === tx.id}
                                  onClick={() => handleDirectReprint(tx)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                                  title="Cetak ulang langsung ke printer"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>{reprintingId === tx.id ? '...' : 'Cetak'}</span>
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
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL STRUK PEMBAYARAN + CETAK + SALIN WHATSAPP */}
      {/* ========================================================= */}
      {receipt && (() => {
        const rSet = getEffectiveReceiptSettings(db.settings)
        return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white text-slate-900 w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl relative text-xs receipt-print">
            <button
              type="button"
              onClick={() => setReceipt(null)}
              aria-label="Tutup struk"
              className="absolute top-3.5 right-3.5 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 no-print cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-1 mds-numeric">
              {rSet.showLogo && (
                <img
                  src="/icon-heejoo-jeda.png"
                  alt="Logo"
                  className="w-11 h-11 object-contain mx-auto mb-1"
                />
              )}
              <h3 className="text-base font-extrabold tracking-tight px-6">
                Heejoo Jeda
              </h3>
              {receiptIsReprint && (
                <div className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold tracking-wider">
                  CETAK ULANG / COPY
                </div>
              )}
              {rSet.headerText && (
                <p className="text-[10.5px] text-slate-500">{rSet.headerText}</p>
              )}
              <p className="text-[10px] text-slate-500">
                {db.settings.businessAddress} • {db.settings.businessPhone}
              </p>
              <div className="border-b border-dashed border-slate-300 my-2" />

              <div className="text-left text-[11px] text-slate-700 space-y-0.5">
                <div className="flex justify-between">
                  <span>No. Nota:</span>
                  <span className="font-bold">{receipt.invoiceNo}</span>
                </div>
                <div className="flex justify-between">
                  <span>Waktu:</span>
                  <span>{formatDateTime(receipt.date)}</span>
                </div>
                {rSet.showCashier && (
                  <div className="flex justify-between">
                    <span>Kasir:</span>
                    <span>{receipt.cashierName}</span>
                  </div>
                )}
                {rSet.showOrderInfo && (
                  <div className="flex justify-between">
                    <span>Tipe / Meja:</span>
                    <span>
                      {receipt.orderType || 'Dine In'}{' '}
                      {receipt.tableNumber && receipt.tableNumber !== '-'
                        ? `(Meja ${receipt.tableNumber})`
                        : ''}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Pelanggan:</span>
                  <span>{receipt.customerName}</span>
                </div>
              </div>

              <div className="border-b border-dashed border-slate-300 my-2" />

              <div className="space-y-1.5 text-left text-[11px]">
                {receipt.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <div>
                      <span className="font-bold block">
                        [{inferProductBrand(item)}] {item.name}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {item.qty} x {formatRupiah(item.price)}
                        {rSet.showItemNotes && item.note ? ` (${item.note})` : ''}
                      </span>
                    </div>
                    <span className="font-bold shrink-0">{formatRupiah(item.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div className="border-b border-dashed border-slate-300 my-2" />

              <div className="space-y-0.5 text-left text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatRupiah(receipt.subtotal)}</span>
                </div>
                {receipt.discount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Diskon:</span>
                    <span>-{formatRupiah(receipt.discount)}</span>
                  </div>
                )}
                {receipt.tax > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Pajak:</span>
                    <span>{formatRupiah(receipt.tax)}</span>
                  </div>
                )}
                <div className="flex justify-between font-extrabold text-sm pt-1 border-t border-slate-200">
                  <span>TOTAL:</span>
                  <span>{formatRupiah(receipt.total)}</span>
                </div>
                <div className="flex justify-between pt-1">
                  <span>Metode Bayar:</span>
                  <span>{receipt.paymentMethod}</span>
                </div>
                {receipt.paymentMethod === 'Tunai' && (
                  <>
                    <div className="flex justify-between">
                      <span>Tunai:</span>
                      <span>{formatRupiah(receipt.paidAmount)}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Kembalian:</span>
                      <span>{formatRupiah(receipt.changeAmount)}</span>
                    </div>
                  </>
                )}
              </div>

              <div className="border-b border-dashed border-slate-300 my-3" />
              {rSet.footerText && <p className="text-[10px] text-slate-500">{rSet.footerText}</p>}
              {rSet.extraInfo && (
                <p className="text-[10px] text-slate-500 whitespace-pre-line">{rSet.extraInfo}</p>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 no-print">
              <button
                type="button"
                onClick={() =>
                  printReceipt(receipt, db.settings, { isReprint: receiptIsReprint }).catch((err) =>
                    alert(err instanceof Error ? err.message : 'Gagal mencetak struk.')
                  )
                }
                className="py-2.5 px-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{receiptIsReprint ? 'Cetak Ulang' : 'Cetak Struk'}</span>
              </button>
              <button
                type="button"
                onClick={() => copyWhatsAppReceipt(receipt)}
                className="py-2.5 px-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Salin WA</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  shareReceiptToApp(receipt, db.settings, { isReprint: receiptIsReprint })
                    .then((res) => {
                      if (res === 'copied') alert('Teks struk tersalin! Tempel di aplikasi printer thermal Anda.')
                    })
                    .catch(() => {
                      // dibatalkan oleh user
                    })
                }
                className="col-span-2 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan ke App Printer (iOS / Android)</span>
              </button>
            </div>
          </div>
        </div>
        )
      })()}

      {/* ========================================================= */}
      {/* MODAL RIWAYAT & CETAK ULANG STRUK (HARI INI / KEMARIN / TANGGAL) */}
      {/* ========================================================= */}
      {reprintModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs">
          <div className="bg-white text-slate-900 w-full max-w-2xl max-h-[90dvh] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            {/* Header Modal */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-[#047857] flex items-center justify-center shrink-0">
                  <History className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A] truncate">
                    Riwayat &amp; Cetak Ulang Struk
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Pilih hari ini, kemarin, atau tanggal tertentu untuk mencetak ulang struk transaksi selesai
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReprintModalOpen(false)}
                aria-label="Tutup riwayat cetak ulang"
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Periode, Tanggal & Pencarian */}
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-xl">
                  {(
                    [
                      { key: 'hari_ini', label: 'Hari Ini' },
                      { key: 'kemarin', label: 'Kemarin' },
                      { key: 'tanggal', label: 'Tanggal' },
                      { key: 'semua', label: 'Semua' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setReprintPeriod(p.key)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                        reprintPeriod === p.key
                          ? 'bg-[#0F172A] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {reprintPeriod === 'tanggal' && (
                  <div className="flex items-center gap-1.5 flex-1 sm:flex-none">
                    <div className="relative flex-1 sm:flex-none">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="date"
                        value={reprintDate}
                        onChange={(e) => setReprintDate(e.target.value || getTodayISO())}
                        className="w-full sm:w-auto pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#007D85]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={reprintSearch}
                  onChange={(e) => setReprintSearch(e.target.value)}
                  placeholder="Cari No. Nota, nama pelanggan, kasir, metode bayar, atau nama menu..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#007D85]"
                />
              </div>
            </div>

            {/* Daftar Transaksi */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5">
              {reprintTransactions.length === 0 ? (
                <div className="py-12 text-center space-y-1">
                  <Receipt className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-slate-500">
                    Tidak ada transaksi selesai pada filter ini
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Coba pilih tanggal lain atau ubah kata kunci pencarian.
                  </p>
                </div>
              ) : (
                reprintTransactions.map((tx) => {
                  const brandsInTx = Array.from(
                    new Set(tx.items.map((it) => inferProductBrand(it)))
                  )
                  const totalQty = tx.items.reduce((s, it) => s + it.qty, 0)
                  const voided = isTxVoided(tx)
                  return (
                    <div
                      key={tx.id}
                      className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        voided ? 'opacity-70' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="mds-numeric text-xs font-extrabold text-[#0F172A]">
                            {tx.invoiceNo}
                          </span>
                          {renderTxStatusBadge(tx)}
                          {brandsInTx.map((b) => (
                            <span
                              key={b}
                              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${getBrandBadgeStyle(
                                b
                              )}`}
                            >
                              {b}
                            </span>
                          ))}
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                            {tx.paymentMethod}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          {tx.customerName || 'Pelanggan Umum'} • {totalQty} item • Kasir:{' '}
                          {tx.cashierName || '-'}
                        </div>
                        <div className="text-[10.5px] text-slate-400">
                          {formatDateTime(tx.date)}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <span
                          className={`mds-numeric text-xs font-extrabold mr-1 ${
                            voided ? 'line-through text-rose-500' : 'text-[#047857]'
                          }`}
                        >
                          {formatRupiah(tx.total)}
                        </span>
                        {canManageTransactions && (
                          <button
                            type="button"
                            onClick={() => setManagingTx(tx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] cursor-pointer"
                            title="Edit, cancel sebagian, atau refund transaksi"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{voided ? 'Log' : 'Kelola'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openReceiptPreview(tx, true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#047857] font-bold text-[11px] cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                        <button
                          type="button"
                          disabled={reprintingId === tx.id}
                          onClick={() => handleDirectReprint(tx)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{reprintingId === tx.id ? 'Mencetak...' : 'Cetak Ulang'}</span>
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            {/* Footer Info */}
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-[11px] text-slate-500">
              <span>
                Menampilkan <strong className="text-slate-800">{reprintTransactions.length}</strong>{' '}
                transaksi selesai
              </span>
              <span className="mds-numeric font-extrabold text-[#047857]">
                Total Aktif:{' '}
                {formatRupiah(
                  reprintTransactions
                    .filter((tx) => !isTxVoided(tx))
                    .reduce((sum, tx) => sum + tx.total, 0)
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Modals Menu & Resep */}
      {showMenuModal && (
        <MenuHppModal
          editingProduct={editingProduct}
          masterIngredients={masterIngredients}
          onClose={() => setShowMenuModal(false)}
          onSave={async (data) => {
            if (editingProduct) {
              await updateProduct(editingProduct.id, data)
            } else {
              await addProduct(data)
            }
          }}
        />
      )}

      {viewingRecipeProduct && (
        <ResepDetailModal
          product={viewingRecipeProduct}
          onClose={() => setViewingRecipeProduct(null)}
          onEdit={(prod) => {
            setViewingRecipeProduct(null)
            setEditingProduct(prod)
            setShowMenuModal(true)
          }}
        />
      )}

      <ShiftSalesReportModal
        open={shiftReportOpen}
        employee={myEmployee}
        checkIn={myTodayAttendance?.checkIn}
        checkOut={myTodayAttendance?.checkOut}
        onClose={() => setShiftReportOpen(false)}
      />

      <PosTransactionManageModal
        transaction={managingTx}
        products={db.products}
        financeAccounts={db.financeAccounts}
        canManage={canManageTransactions}
        onClose={() => setManagingTx(null)}
        onRefundOrCancel={refundOrCancelPosTransaction}
        onEditTransaction={editPosTransaction}
      />
    </div>
  )
}
