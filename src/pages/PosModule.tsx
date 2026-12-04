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
import { PaymentMethod, PosCartItem, PosTransaction, Product } from '../types'
import { exportToCsv, formatDateTime, formatRupiah, getTodayISO } from '../utils/format'
import { btnPrimary, btnSecondary, Field, inputCls, Modal, StatCard, TabBar } from '../components/ui'

type PosTab = 'cashier' | 'products' | 'history'

const PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer Bank', 'Kartu Debit']

const emptyProduct: Omit<Product, 'id'> = {
  sku: '',
  name: '',
  category: 'Minuman',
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
  const [category, setCategory] = useState('Semua')
  const [cart, setCart] = useState<PosCartItem[]>([])
  const [customerName, setCustomerName] = useState('')
  const [discount, setDiscount] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai')
  const [paidAmount, setPaidAmount] = useState(0)
  const [receipt, setReceipt] = useState<PosTransaction | null>(null)
  const [checkingOut, setCheckingOut] = useState(false)

  // Product form
  const [productModal, setProductModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<Omit<Product, 'id'>>(emptyProduct)

  // History filter
  const [historyDate, setHistoryDate] = useState('')

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(db.products.map((p) => p.category)))],
    [db.products]
  )

  const filteredProducts = db.products.filter(
    (p) =>
      p.active &&
      (category === 'Semua' || p.category === category) &&
      (p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase()))
  )

  const subtotal = cart.reduce((s, i) => s + i.subtotal, 0)
  const afterDiscount = Math.max(0, subtotal - discount)
  const tax = Math.round((afterDiscount * db.settings.taxRate) / 100)
  const total = afterDiscount + tax
  const effectivePaid = paymentMethod === 'Tunai' ? paidAmount : total
  const change = Math.max(0, effectivePaid - total)

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === p.id)
      const currentQty = existing?.qty ?? 0
      if (currentQty + 1 > p.stock) return prev
      if (existing) {
        return prev.map((i) =>
          i.productId === p.id ? { ...i, qty: i.qty + 1, subtotal: (i.qty + 1) * i.price } : i
        )
      }
      return [
        ...prev,
        { productId: p.id, sku: p.sku, name: p.name, price: p.sellPrice, qty: 1, subtotal: p.sellPrice },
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

  const openProductForm = (p?: Product) => {
    if (p) {
      const { id, ...rest } = p
      setEditingId(id)
      setForm(rest)
    } else {
      setEditingId(null)
      setForm({ ...emptyProduct, sku: `PRD-${String(db.products.length + 1).padStart(3, '0')}` })
    }
    setProductModal(true)
  }

  const saveProduct = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingId) updateProduct(editingId, form)
    else addProduct(form)
    setProductModal(false)
  }

  const history = db.posTransactions.filter((t) => !historyDate || t.date.startsWith(historyDate))
  const todayTx = db.posTransactions.filter((t) => t.date.startsWith(getTodayISO()))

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
                return (
                  <button
                    key={p.id}
                    disabled={out}
                    onClick={() => addToCart(p)}
                    className="text-left bg-white rounded-2xl border border-slate-200 p-4 hover:border-emerald-400 hover:shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold mb-3">
                      {p.name.charAt(0)}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 leading-tight line-clamp-2">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{p.sku}</div>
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
                  Klik produk untuk menambahkan ke keranjang.
                </p>
              )}
              {cart.map((i) => (
                <div key={i.productId} className="py-2.5 flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{i.name}</div>
                    <div className="text-[11px] text-slate-500">{formatRupiah(i.price)}</div>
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
              ))}
            </div>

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
            <StatCard label="Total Produk" value={`${db.products.length}`} />
            <StatCard
              label="Nilai Stok (Harga Beli)"
              value={formatRupiah(db.products.reduce((s, p) => s + p.buyPrice * p.stock, 0))}
            />
            <StatCard
              label="Stok Menipis"
              value={`${db.products.filter((p) => p.stock <= p.minStock).length} Produk`}
              tone="text-amber-600"
            />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900">Daftar Produk</h3>
              <button onClick={() => openProductForm()} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Tambah Produk
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2.5 pr-3">SKU</th>
                    <th className="py-2.5 px-3">Nama</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3 text-right">Harga Beli</th>
                    <th className="py-2.5 px-3 text-right">Harga Jual</th>
                    <th className="py-2.5 px-3 text-right">Stok</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 text-slate-500">{p.sku}</td>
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== HISTORY ===== */}
      {tab === 'history' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Transaksi Hari Ini" value={`${todayTx.length}`} />
            <StatCard
              label="Omzet Hari Ini"
              value={formatRupiah(todayTx.reduce((s, t) => s + t.total, 0))}
              tone="text-emerald-600"
            />
            <StatCard
              label="Total Omzet (Semua)"
              value={formatRupiah(db.posTransactions.reduce((s, t) => s + t.total, 0))}
            />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="font-bold text-slate-900">Riwayat Transaksi</h3>
              <div className="flex gap-2">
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
                      ['Invoice', 'Tanggal', 'Kasir', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'Pajak', 'Total'],
                      history.map((t) => [
                        t.invoiceNo,
                        formatDateTime(t.date),
                        t.cashierName,
                        t.customerName,
                        t.paymentMethod,
                        t.subtotal,
                        t.discount,
                        t.tax,
                        t.total,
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
                    <th className="py-2.5 pr-3">Invoice</th>
                    <th className="py-2.5 px-3">Waktu</th>
                    <th className="py-2.5 px-3">Pelanggan</th>
                    <th className="py-2.5 px-3">Metode</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 pl-3 text-right">Struk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-3 font-semibold">{t.invoiceNo}</td>
                      <td className="py-2.5 px-3 text-slate-500">{formatDateTime(t.date)}</td>
                      <td className="py-2.5 px-3">{t.customerName}</td>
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
                  ))}
                  {history.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-slate-400 py-8">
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
              {categories.filter((c) => c !== 'Semua').map((c) => (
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
            <div className="border-t border-dashed border-slate-300 py-2 space-y-1.5">
              {receipt.items.map((i) => (
                <div key={i.productId} className="text-[11px]">
                  <div className="font-semibold">{i.name}</div>
                  <div className="flex justify-between text-slate-600">
                    <span>{i.qty} x {formatRupiah(i.price)}</span>
                    <span>{formatRupiah(i.subtotal)}</span>
                  </div>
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
