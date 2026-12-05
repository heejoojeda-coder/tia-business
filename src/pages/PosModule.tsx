import React, { useMemo, useState } from 'react'
import {
  Minus,
  Package,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { PaymentMethod, PosCartItem, PosTransaction, Product, ProductBrand } from '../types'
import { exportToCsv, formatDateTime, formatRupiah, getTodayISO } from '../utils/format'
import {
  BRAND_META,
  computeBrandBreakdown,
  getTransactionBrandTotals,
  normalizeProductBrand,
  PRODUCT_BRANDS,
  resolveItemBrand,
} from '../utils/brands'
import { btnPrimary, btnSecondary, Field, inputCls, Modal, StatCard, TabBar } from '../components/ui'

type PosTab = 'cashier' | 'products' | 'history'
type BrandFilter = 'Semua' | ProductBrand

const PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer Bank', 'Kartu Debit']

const emptyProduct: Omit<Product, 'id'> = {
  sku: '',
  name: '',
  brand: 'HEEJOO',
  category: 'Sandwich',
  buyPrice: 0,
  sellPrice: 0,
  stock: 0,
  minStock: 5,
  unit: 'Pcs',
  active: true,
}

export const PosModule: React.FC = () => {
  const { db, session, createPosTransaction, addProduct, updateProduct, deleteProduct } = useApp()
  const [tab, setTab] = useState<PosTab>('cashier')

  // Cashier state
  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState<BrandFilter>('Semua')
  const [category, setCategory] = useState('Semua')
  const [cart, setCart] = useState<PosCartItem[]>([])
  const [customerName, setCustomerName] = useState('')
  const [discount, setDiscount] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai')
  const [paidAmount, setPaidAmount] = useState(0)
  const [receipt, setReceipt] = useState<PosTransaction | null>(null)
  const [checkingOut, setCheckingOut] = useState(false)

  // Product form & filter
  const [productBrandFilter, setProductBrandFilter] = useState<BrandFilter>('Semua')
  const [productModal, setProductModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<Omit<Product, 'id'>>(emptyProduct)

  // History filter
  const [historyDate, setHistoryDate] = useState('')
  const [historyBrand, setHistoryBrand] = useState<BrandFilter>('Semua')

  const categories = useMemo(() => {
    const scoped =
      brandFilter === 'Semua'
        ? db.products
        : db.products.filter((p) => normalizeProductBrand(p.brand, p.category) === brandFilter)
    return ['Semua', ...Array.from(new Set(scoped.map((p) => p.category)))]
  }, [db.products, brandFilter])

  const allCategories = useMemo(
    () => Array.from(new Set(db.products.map((p) => p.category))),
    [db.products]
  )

  const filteredProducts = db.products.filter((p) => {
    const pBrand = normalizeProductBrand(p.brand, p.category)
    return (
      p.active &&
      (brandFilter === 'Semua' || pBrand === brandFilter) &&
      (category === 'Semua' || p.category === category) &&
      (p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase()))
    )
  })

  const managedProducts = db.products.filter(
    (p) => productBrandFilter === 'Semua' || normalizeProductBrand(p.brand, p.category) === productBrandFilter
  )

  const subtotal = cart.reduce((s, i) => s + i.subtotal, 0)
  const afterDiscount = Math.max(0, subtotal - discount)
  const tax = Math.round((afterDiscount * db.settings.taxRate) / 100)
  const total = afterDiscount + tax
  const effectivePaid = paymentMethod === 'Tunai' ? paidAmount : total
  const change = Math.max(0, effectivePaid - total)

  const cartBreakdown = useMemo(
    () => computeBrandBreakdown(cart, discount, tax, total, db.products),
    [cart, discount, tax, total, db.products]
  )

  const addToCart = (p: Product) => {
    const pBrand = normalizeProductBrand(p.brand, p.category)
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === p.id)
      const currentQty = existing?.qty ?? 0
      if (currentQty + 1 > p.stock) return prev
      if (existing) {
        return prev.map((i) =>
          i.productId === p.id
            ? { ...i, brand: pBrand, qty: i.qty + 1, subtotal: (i.qty + 1) * i.price }
            : i
        )
      }
      return [
        ...prev,
        {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          brand: pBrand,
          price: p.sellPrice,
          qty: 1,
          subtotal: p.sellPrice,
        },
      ]
    })
  }

  const changeQty = (productId: string, delta: number) => {
    const product = db.products.find((p) => p.id === productId)
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i
          const qty = Math.min(product?.stock ?? i.qty, i.qty + delta)
          return { ...i, qty, subtotal: qty * i.price }
        })
        .filter((i) => i.qty > 0)
    )
  }

  const resetCart = () => {
    setCart([])
    setCustomerName('')
    setDiscount(0)
    setPaidAmount(0)
    setPaymentMethod('Tunai')
  }

  const handleCheckout = async () => {
    if (cart.length === 0 || checkingOut) return
    if (paymentMethod === 'Tunai' && paidAmount < total) {
      alert('Jumlah uang dibayar kurang dari total belanja.')
      return
    }
    setCheckingOut(true)
    try {
      const tx = await createPosTransaction({
        cashierName: session?.user.name || 'Kasir',
        customerName: customerName.trim() || 'Pelanggan Umum',
        items: cart,
        subtotal,
        discount,
        tax,
        total,
        paidAmount: effectivePaid,
        changeAmount: change,
        paymentMethod,
      })
      setReceipt(tx)
      resetCart()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.')
    } finally {
      setCheckingOut(false)
    }
  }

  const suggestSku = (brand: ProductBrand) => {
    const prefix = BRAND_META[brand].skuPrefix
    const count = db.products.filter((p) => normalizeProductBrand(p.brand, p.category) === brand).length + 1
    return `${prefix}-${String(count).padStart(3, '0')}`
  }

  const openProductForm = (p?: Product) => {
    if (p) {
      const { id, ...rest } = p
      setEditingId(id)
      setForm({ ...rest, brand: normalizeProductBrand(p.brand, p.category) })
    } else {
      const defaultBrand: ProductBrand = productBrandFilter === 'JEDA' ? 'JEDA' : 'HEEJOO'
      setEditingId(null)
      setForm({
        ...emptyProduct,
        brand: defaultBrand,
        category: defaultBrand === 'HEEJOO' ? 'Sandwich' : 'Coffee',
        sku: suggestSku(defaultBrand),
      })
    }
    setProductModal(true)
  }

  const saveProduct = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingId) updateProduct(editingId, form)
    else addProduct(form)
    setProductModal(false)
  }

  const history = useMemo(() => {
    return db.posTransactions.filter((t) => {
      if (historyDate && !t.date.startsWith(historyDate)) return false
      if (historyBrand !== 'Semua') {
        const totals = getTransactionBrandTotals(t, db.products)
        if (totals[historyBrand] <= 0) return false
      }
      return true
    })
  }, [db.posTransactions, db.products, historyDate, historyBrand])

  const todayTx = db.posTransactions.filter((t) => t.date.startsWith(getTodayISO()))
  const todayBrandTotals = useMemo(() => {
    return todayTx.reduce(
      (acc, t) => {
        const b = getTransactionBrandTotals(t, db.products)
        acc.HEEJOO += b.HEEJOO
        acc.JEDA += b.JEDA
        return acc
      },
      { HEEJOO: 0, JEDA: 0 }
    )
  }, [todayTx, db.products])

  const receiptGroupedItems = useMemo(() => {
    if (!receipt) return []
    return PRODUCT_BRANDS.map((brand) => ({
      brand,
      items: receipt.items.filter((i) => resolveItemBrand(i, db.products) === brand),
    })).filter((g) => g.items.length > 0)
  }, [receipt, db.products])

  return (
    <div className="space-y-5">
      <TabBar
        tabs={[
          { key: 'cashier', label: 'Kasir', icon: <ShoppingCart className="w-4 h-4" /> },
          { key: 'products', label: 'Produk & Stok', icon: <Package className="w-4 h-4" /> },
          { key: 'history', label: 'Riwayat Transaksi', icon: <Receipt className="w-4 h-4" /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {/* ===== CASHIER ===== */}
      {tab === 'cashier' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 space-y-4">
            {/* Brand Quick Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              {(['Semua', ...PRODUCT_BRANDS] as BrandFilter[]).map((b) => {
                const active = brandFilter === b
                const activeCls =
                  b === 'Semua' ? 'bg-slate-900 text-white border-slate-900' : BRAND_META[b].pillActiveCls
                return (
                  <button
                    key={b}
                    onClick={() => {
                      setBrandFilter(b)
                      setCategory('Semua')
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      active ? activeCls : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {b === 'Semua' ? 'Semua Brand' : `${BRAND_META[b].label} • ${BRAND_META[b].shortDesc}`}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama produk atau SKU..."
                  className={`${inputCls} pl-9`}
                />
              </div>
              <div className="flex gap-2 overflow-x-auto">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      category === c
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-4 gap-3">
              {filteredProducts.map((p) => {
                const out = p.stock <= 0
                const pBrand = normalizeProductBrand(p.brand, p.category)
                const meta = BRAND_META[pBrand]
                return (
                  <button
                    key={p.id}
                    disabled={out}
                    onClick={() => addToCart(p)}
                    className="text-left bg-white rounded-2xl border border-slate-200 p-4 hover:border-emerald-400 hover:shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${meta.avatarCls}`}
                      >
                        {p.name.charAt(0)}
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.badgeCls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 leading-tight line-clamp-2">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {p.sku} • {p.category}
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm font-bold text-emerald-600">
                        {formatRupiah(p.sellPrice)}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          p.stock <= p.minStock
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {out ? 'Habis' : `Stok ${p.stock}`}
                      </span>
                    </div>
                  </button>
                )
              })}
              {filteredProducts.length === 0 && (
                <p className="col-span-full text-center text-xs text-slate-400 py-10">
                  Produk tidak ditemukan.
                </p>
              )}
            </div>
          </div>

          {/* Cart */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 h-fit xl:sticky xl:top-20 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-600" /> Keranjang
              </h3>
              {cart.length > 0 && (
                <button onClick={resetCart} className="text-xs text-rose-600 hover:underline cursor-pointer">
                  Kosongkan
                </button>
              )}
            </div>

            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Nama pelanggan (opsional)"
              className={inputCls}
            />

            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {cart.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-8">
                  Klik produk HEEJOO atau JEDA untuk menambahkan ke keranjang.
                </p>
              )}
              {cart.map((i) => {
                const iBrand = resolveItemBrand(i, db.products)
                return (
                  <div key={i.productId} className="py-2.5 flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${BRAND_META[iBrand].badgeCls}`}
                        >
                          {iBrand}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 truncate">{i.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{formatRupiah(i.price)}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => changeQty(i.productId, -1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold">{i.qty}</span>
                      <button
                        onClick={() => changeQty(i.productId, 1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="w-20 text-right text-xs font-bold">{formatRupiah(i.subtotal)}</div>
                  </div>
                )
              })}
            </div>

            {cartBreakdown.length > 0 && (
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Auto-Split Pembukuan
                </div>
                <div className="flex flex-wrap gap-2">
                  {cartBreakdown.map((part) => (
                    <div
                      key={part.brand}
                      className={`flex-1 min-w-[110px] rounded-lg px-2.5 py-1.5 text-[11px] ${BRAND_META[part.brand].badgeCls}`}
                    >
                      <div className="font-bold">{part.brand}</div>
                      <div className="font-extrabold">{formatRupiah(part.netTotal)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 text-xs border-t border-slate-100 pt-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-semibold">{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Diskon (Rp)</span>
                <input
                  type="number"
                  min={0}
                  value={discount || ''}
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                  className="w-28 px-2 py-1 text-right border border-slate-300 rounded-lg"
                />
              </div>
              {db.settings.taxRate > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Pajak ({db.settings.taxRate}%)</span>
                  <span className="font-semibold">{formatRupiah(tax)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold pt-1">
                <span>Total</span>
                <span className="text-emerald-600">{formatRupiah(total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    paymentMethod === m
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {paymentMethod === 'Tunai' && (
              <div className="space-y-2">
                <Field label="Uang Diterima">
                  <input
                    type="number"
                    min={0}
                    value={paidAmount || ''}
                    onChange={(e) => setPaidAmount(Math.max(0, Number(e.target.value)))}
                    className={inputCls}
                  />
                </Field>
                <div className="flex gap-1.5 flex-wrap">
                  {[total, 50000, 100000, 200000].map((v, idx) => (
                    <button
                      key={idx}
                      onClick={() => setPaidAmount(v)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-[11px] font-semibold cursor-pointer"
                    >
                      {idx === 0 ? 'Uang Pas' : formatRupiah(v)}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Kembalian</span>
                  <span className="font-bold">{formatRupiah(change)}</span>
                </div>
              </div>
            )}

            <button
              onClick={handleCheckout}
              disabled={cart.length === 0 || checkingOut}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm disabled:opacity-50 cursor-pointer"
            >
              {checkingOut ? 'Menyimpan...' : `Bayar ${formatRupiah(total)}`}
            </button>
          </div>
        </div>
      )}

      {/* ===== PRODUCTS ===== */}
      {tab === 'products' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Total Produk"
              value={`${db.products.length} (${db.products.filter((p) => normalizeProductBrand(p.brand, p.category) === 'HEEJOO').length} HEEJOO • ${db.products.filter((p) => normalizeProductBrand(p.brand, p.category) === 'JEDA').length} JEDA)`}
            />
            <StatCard
              label="Nilai Stok (Harga Beli)"
              value={formatRupiah(managedProducts.reduce((s, p) => s + p.buyPrice * p.stock, 0))}
            />
            <StatCard
              label="Stok Menipis"
              value={`${managedProducts.filter((p) => p.stock <= p.minStock).length} Produk`}
              tone="text-amber-600"
            />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-slate-900 mr-2">Daftar Produk</h3>
                {(['Semua', ...PRODUCT_BRANDS] as BrandFilter[]).map((b) => (
                  <button
                    key={b}
                    onClick={() => setProductBrandFilter(b)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      productBrandFilter === b
                        ? b === 'Semua'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : BRAND_META[b].pillActiveCls
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
              <button onClick={() => openProductForm()} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Tambah Produk
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2.5 pr-3">SKU</th>
                    <th className="py-2.5 px-3">Brand</th>
                    <th className="py-2.5 px-3">Nama</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3 text-right">Harga Beli</th>
                    <th className="py-2.5 px-3 text-right">Harga Jual</th>
                    <th className="py-2.5 px-3 text-right">Stok</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {managedProducts.map((p) => {
                    const pBrand = normalizeProductBrand(p.brand, p.category)
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 text-slate-500">{p.sku}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BRAND_META[pBrand].badgeCls}`}>
                            {pBrand}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {p.name}
                          {!p.active && <span className="ml-2 text-[10px] text-slate-400">(nonaktif)</span>}
                        </td>
                        <td className="py-2.5 px-3">{p.category}</td>
                        <td className="py-2.5 px-3 text-right">{formatRupiah(p.buyPrice)}</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{formatRupiah(p.sellPrice)}</td>
                        <td className="py-2.5 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              p.stock <= p.minStock ? 'bg-amber-50 text-amber-700' : 'bg-slate-100'
                            }`}
                          >
                            {p.stock} {p.unit}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => openProductForm(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => window.confirm(`Hapus produk ${p.name}?`) && deleteProduct(p.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                          >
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

      {/* ===== HISTORY ===== */}
      {tab === 'history' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard label="Transaksi Hari Ini" value={`${todayTx.length} Struk`} />
            <StatCard
              label="Total Omzet Hari Ini"
              value={formatRupiah(todayTx.reduce((s, t) => s + t.total, 0))}
              tone="text-slate-900"
            />
            <StatCard
              label="Omzet HEEJOO Hari Ini"
              value={formatRupiah(todayBrandTotals.HEEJOO)}
              tone="text-emerald-600"
            />
            <StatCard
              label="Omzet JEDA Hari Ini"
              value={formatRupiah(todayBrandTotals.JEDA)}
              tone="text-amber-600"
            />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="font-bold text-slate-900">Riwayat Transaksi</h3>
              <div className="flex flex-wrap gap-2">
                <select
                  value={historyBrand}
                  onChange={(e) => setHistoryBrand(e.target.value as BrandFilter)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="Semua">Semua Brand</option>
                  <option value="HEEJOO">Memuat HEEJOO</option>
                  <option value="JEDA">Memuat JEDA</option>
                </select>
                <input
                  type="date"
                  value={historyDate}
                  onChange={(e) => setHistoryDate(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
                />
                <button
                  className={btnSecondary}
                  onClick={() =>
                    exportToCsv(
                      `penjualan-${historyDate || 'semua'}.csv`,
                      [
                        'Invoice',
                        'Tanggal',
                        'Kasir',
                        'Pelanggan',
                        'Metode',
                        'Omzet HEEJOO',
                        'Omzet JEDA',
                        'Subtotal',
                        'Diskon',
                        'Pajak',
                        'Total',
                      ],
                      history.map((t) => {
                        const bt = getTransactionBrandTotals(t, db.products)
                        return [
                          t.invoiceNo,
                          formatDateTime(t.date),
                          t.cashierName,
                          t.customerName,
                          t.paymentMethod,
                          bt.HEEJOO,
                          bt.JEDA,
                          t.subtotal,
                          t.discount,
                          t.tax,
                          t.total,
                        ]
                      })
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
                    <th className="py-2.5 pr-3">Invoice</th>
                    <th className="py-2.5 px-3">Waktu</th>
                    <th className="py-2.5 px-3">Pelanggan</th>
                    <th className="py-2.5 px-3">Rincian Brand</th>
                    <th className="py-2.5 px-3">Metode</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 pl-3 text-right">Struk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((t) => {
                    const bt = getTransactionBrandTotals(t, db.products)
                    return (
                      <tr key={t.id}>
                        <td className="py-2.5 pr-3 font-semibold">{t.invoiceNo}</td>
                        <td className="py-2.5 px-3 text-slate-500">{formatDateTime(t.date)}</td>
                        <td className="py-2.5 px-3">{t.customerName}</td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap gap-1.5">
                            {bt.HEEJOO > 0 && (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${BRAND_META.HEEJOO.badgeCls}`}>
                                HEEJOO {formatRupiah(bt.HEEJOO)}
                              </span>
                            )}
                            {bt.JEDA > 0 && (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${BRAND_META.JEDA.badgeCls}`}>
                                JEDA {formatRupiah(bt.JEDA)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">{t.paymentMethod}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                          {formatRupiah(t.total)}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            onClick={() => setReceipt(t)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                  {history.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center text-slate-400 py-8">
                        Tidak ada transaksi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Product Modal */}
      <Modal
        open={productModal}
        title={editingId ? 'Edit Produk' : 'Tambah Produk'}
        onClose={() => setProductModal(false)}
      >
        <form onSubmit={saveProduct} className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Field label="Brand / Unit Usaha">
              <div className="grid grid-cols-2 gap-2">
                {PRODUCT_BRANDS.map((b) => (
                  <button
                    type="button"
                    key={b}
                    onClick={() => {
                      setForm((prev) => ({
                        ...prev,
                        brand: b,
                        sku: editingId ? prev.sku : suggestSku(b),
                      }))
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      form.brand === b
                        ? BRAND_META[b].pillActiveCls
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {BRAND_META[b].label} • {BRAND_META[b].shortDesc}
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <Field label="SKU">
            <input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Kategori">
            <input
              required
              list="pos-categories"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className={inputCls}
            />
            <datalist id="pos-categories">
              {allCategories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <div className="col-span-2">
            <Field label="Nama Produk">
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Harga Beli">
            <input type="number" min={0} value={form.buyPrice} onChange={(e) => setForm({ ...form, buyPrice: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Harga Jual">
            <input type="number" min={0} required value={form.sellPrice} onChange={(e) => setForm({ ...form, sellPrice: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Stok">
            <input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Stok Minimum">
            <input type="number" min={0} value={form.minStock} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Satuan">
            <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={inputCls} />
          </Field>
          <label className="flex items-center gap-2 text-xs font-medium mt-6">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
            Tampilkan di kasir
          </label>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setProductModal(false)} className={btnSecondary}>
              Batal
            </button>
            <button type="submit" className={btnPrimary}>
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* Receipt */}
      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 no-print" onClick={() => setReceipt(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-xs p-5 receipt-print">
            <div className="text-center mb-3">
              <div className="font-extrabold text-sm">{db.settings.businessName}</div>
              <div className="text-[10px] text-slate-500">{db.settings.businessAddress}</div>
              <div className="text-[10px] text-slate-500">{db.settings.businessPhone}</div>
            </div>
            <div className="border-t border-dashed border-slate-300 py-2 text-[10px] text-slate-600 space-y-0.5">
              <div className="flex justify-between"><span>No</span><span>{receipt.invoiceNo}</span></div>
              <div className="flex justify-between"><span>Waktu</span><span>{formatDateTime(receipt.date)}</span></div>
              <div className="flex justify-between"><span>Kasir</span><span>{receipt.cashierName}</span></div>
              <div className="flex justify-between"><span>Pelanggan</span><span>{receipt.customerName}</span></div>
            </div>
            <div className="border-t border-dashed border-slate-300 py-2 space-y-2">
              {receiptGroupedItems.map((group) => (
                <div key={group.brand} className="space-y-1">
                  <div className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
                    — {group.brand} ({BRAND_META[group.brand].shortDesc}) —
                  </div>
                  {group.items.map((i) => (
                    <div key={i.productId} className="text-[11px]">
                      <div className="font-semibold">{i.name}</div>
                      <div className="flex justify-between text-slate-600">
                        <span>
                          {i.qty} x {formatRupiah(i.price)}
                        </span>
                        <span>{formatRupiah(i.subtotal)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="border-t border-dashed border-slate-300 pt-2 text-[11px] space-y-0.5">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatRupiah(receipt.subtotal)}</span></div>
              {receipt.discount > 0 && (
                <div className="flex justify-between"><span>Diskon</span><span>-{formatRupiah(receipt.discount)}</span></div>
              )}
              {receipt.tax > 0 && (
                <div className="flex justify-between"><span>Pajak</span><span>{formatRupiah(receipt.tax)}</span></div>
              )}
              <div className="flex justify-between font-extrabold text-sm"><span>TOTAL</span><span>{formatRupiah(receipt.total)}</span></div>
              <div className="flex justify-between"><span>{receipt.paymentMethod}</span><span>{formatRupiah(receipt.paidAmount)}</span></div>
              <div className="flex justify-between"><span>Kembali</span><span>{formatRupiah(receipt.changeAmount)}</span></div>
            </div>
            <div className="text-center text-[10px] text-slate-500 mt-3">Terima kasih atas kunjungan Anda!</div>
            <div className="flex gap-2 mt-4 no-print">
              <button onClick={() => window.print()} className={`${btnPrimary} flex-1`}>
                <Printer className="w-4 h-4" /> Cetak
              </button>
              <button onClick={() => setReceipt(null)} className={`${btnSecondary} flex-1`}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
