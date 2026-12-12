import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CreditCard,
  History,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import {
  FinanceAccount,
  PaymentMethod,
  PosCartItem,
  PosEditTransactionInput,
  PosRefundCancelInput,
  PosTransaction,
  Product,
} from '../../types'
import { formatDateTime, formatRupiah } from '../../utils/format'

const PAYMENT_METHODS: PaymentMethod[] = [
  'Tunai',
  'QRIS',
  'Grab',
  'Gojek',
  'E-Wallet',
  'Transfer Bank',
  'Kartu Debit',
]

const EDIT_QUICK_REASONS = [
  'Salah pilih metode pembayaran',
  'Salah input jumlah/item',
  'Pelanggan ubah pesanan',
]

const PARTIAL_QUICK_REASONS = [
  'Pelanggan batal sebagian menu',
  'Menu/bahan habis',
  'Pesanan salah buat',
]

const FULL_QUICK_REASONS = [
  'Pelanggan membatalkan pesanan',
  'Double input kasir',
  'Pembayaran gagal / tidak masuk',
  'Komplain / refund penuh',
]

interface PosTransactionManageModalProps {
  transaction: PosTransaction | null
  products: Product[]
  financeAccounts: FinanceAccount[]
  canManage: boolean
  onClose: () => void
  onRefundOrCancel: (input: PosRefundCancelInput) => Promise<PosTransaction>
  onEditTransaction: (input: PosEditTransactionInput) => Promise<PosTransaction>
  onUpdated?: (updatedTx: PosTransaction) => void
}

type ManageTab = 'edit' | 'partial' | 'full'

export const PosTransactionManageModal: React.FC<PosTransactionManageModalProps> = ({
  transaction,
  products,
  financeAccounts,
  canManage,
  onClose,
  onRefundOrCancel,
  onEditTransaction,
  onUpdated,
}) => {
  const [tab, setTab] = useState<ManageTab>('edit')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Shared reason & stock option
  const [reason, setReason] = useState('')
  const [restock, setRestock] = useState(true)

  // Edit state
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>('Tunai')
  const [editAccountId, setEditAccountId] = useState<string>('')
  const [editItems, setEditItems] = useState<PosCartItem[]>([])
  const [editNotes, setEditNotes] = useState<string>('')
  const [addMenuSearch, setAddMenuSearch] = useState('')
  const [showAddMenu, setShowAddMenu] = useState(false)

  // Partial refund state: productId -> qty to refund
  const [partialQtyMap, setPartialQtyMap] = useState<Record<string, number>>({})

  // Full cancel/refund mode
  const [fullMode, setFullMode] = useState<'cancel' | 'refund'>('refund')

  const resolveDefaultAccount = (method: PaymentMethod, preferredId?: string) => {
    if (preferredId && financeAccounts.some((a) => a.id === preferredId)) return preferredId
    const autoAcc =
      method === 'Tunai'
        ? financeAccounts.find((a) => a.type === 'cash')?.id
        : ['QRIS', 'Grab', 'Gojek', 'E-Wallet'].includes(method)
        ? financeAccounts.find((a) => a.type === 'ewallet')?.id
        : financeAccounts.find((a) => a.type === 'bank')?.id
    return autoAcc || financeAccounts[0]?.id || ''
  }

  useEffect(() => {
    if (!transaction) return
    const initMethod = transaction.paymentMethod || 'Tunai'
    setTab('edit')
    setErrorMsg(null)
    setReason('')
    setRestock(true)
    setEditPaymentMethod(initMethod)
    setEditAccountId(resolveDefaultAccount(initMethod, transaction.financeAccountId))
    setEditItems(transaction.items.map((i) => ({ ...i })))
    setEditNotes(transaction.notes || '')
    setAddMenuSearch('')
    setShowAddMenu(false)
    setPartialQtyMap({})
    setFullMode('refund')
  }, [transaction, financeAccounts])

  const isVoided =
    transaction?.status === 'cancelled' || transaction?.status === 'refunded'

  const effectiveTaxRate = useMemo(() => {
    if (!transaction) return 0
    const oldTaxable = Math.max(0, transaction.subtotal - transaction.discount)
    return oldTaxable > 0 && transaction.tax > 0 ? transaction.tax / oldTaxable : 0
  }, [transaction])

  // Live preview for Edit
  const editPreview = useMemo(() => {
    if (!transaction) return { subtotal: 0, discount: 0, tax: 0, total: 0, delta: 0 }
    const subtotal = editItems.reduce((s, i) => s + i.price * i.qty, 0)
    const discPct = transaction.discountPercent || 0
    const discount =
      discPct > 0
        ? Math.round((subtotal * discPct) / 100)
        : Math.min(transaction.discount || 0, subtotal)
    const tax = effectiveTaxRate > 0 ? Math.round((subtotal - discount) * effectiveTaxRate) : 0
    const total = Math.max(0, subtotal - discount + tax)
    return {
      subtotal,
      discount,
      tax,
      total,
      delta: total - transaction.total,
    }
  }, [transaction, editItems, effectiveTaxRate])

  // Live preview for Partial Refund
  const partialPreview = useMemo(() => {
    if (!transaction) {
      return { selectedCount: 0, refundAmount: 0, remainingTotal: 0, allSelected: false }
    }
    let selectedCount = 0
    let allSelected = true
    const remaining: PosCartItem[] = []
    for (const it of transaction.items) {
      const rq = Math.min(it.qty, Math.max(0, partialQtyMap[it.productId] || 0))
      selectedCount += rq
      const rem = it.qty - rq
      if (rem > 0) {
        allSelected = false
        remaining.push({ ...it, qty: rem, subtotal: it.price * rem })
      }
    }
    const newSubtotal = remaining.reduce((s, i) => s + i.subtotal, 0)
    const discPct = transaction.discountPercent || 0
    const newDiscount =
      discPct > 0
        ? Math.round((newSubtotal * discPct) / 100)
        : Math.min(transaction.discount || 0, newSubtotal)
    const newTax =
      effectiveTaxRate > 0 ? Math.round((newSubtotal - newDiscount) * effectiveTaxRate) : 0
    const remainingTotal = allSelected ? 0 : Math.max(0, newSubtotal - newDiscount + newTax)
    const refundAmount = Math.max(0, transaction.total - remainingTotal)
    return { selectedCount, refundAmount, remainingTotal, allSelected }
  }, [transaction, partialQtyMap, effectiveTaxRate])

  const filteredAddProducts = useMemo(() => {
    const q = addMenuSearch.trim().toLowerCase()
    return products
      .filter((p) => p.active)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 12)
  }, [products, addMenuSearch])

  if (!transaction) return null

  const handlePaymentMethodChange = (method: PaymentMethod) => {
    setEditPaymentMethod(method)
    setEditAccountId(resolveDefaultAccount(method))
  }

  const updateEditItemQty = (productId: string, delta: number) => {
    setEditItems((prev) =>
      prev
        .map((it) => {
          if (it.productId !== productId) return it
          const nextQty = it.qty + delta
          if (nextQty <= 0) return null
          return { ...it, qty: nextQty, subtotal: it.price * nextQty }
        })
        .filter((x): x is PosCartItem => x !== null)
    )
  }

  const addProductToEdit = (prod: Product) => {
    setEditItems((prev) => {
      const exists = prev.find((i) => i.productId === prod.id)
      if (exists) {
        return prev.map((i) =>
          i.productId === prod.id
            ? { ...i, qty: i.qty + 1, subtotal: i.price * (i.qty + 1) }
            : i
        )
      }
      return [
        ...prev,
        {
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          brand: prod.brand,
          price: prod.sellPrice,
          buyPrice: prod.buyPrice,
          qty: 1,
          subtotal: prod.sellPrice,
        },
      ]
    })
    setShowAddMenu(false)
    setAddMenuSearch('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canManage || isVoided) return
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setErrorMsg('Alasan wajib diisi sebelum menyimpan perubahan.')
      return
    }

    setSubmitting(true)
    setErrorMsg(null)
    try {
      let updated: PosTransaction
      if (tab === 'edit') {
        if (editItems.length === 0) {
          throw new Error('Minimal harus ada 1 item. Gunakan tab Cancel/Refund Penuh untuk membatalkan seluruh order.')
        }
        updated = await onEditTransaction({
          transactionId: transaction.id,
          paymentMethod: editPaymentMethod,
          financeAccountId: editAccountId || undefined,
          items: editItems,
          notes: editNotes,
          reason: trimmedReason,
          adjustStock: restock,
        })
      } else if (tab === 'partial') {
        const refundItems = Object.entries(partialQtyMap)
          .filter(([, q]) => q > 0)
          .map(([productId, qty]) => ({ productId, qty }))
        if (refundItems.length === 0) {
          throw new Error('Pilih minimal 1 item untuk dibatalkan/direfund.')
        }
        updated = await onRefundOrCancel({
          transactionId: transaction.id,
          mode: 'partial_refund',
          reason: trimmedReason,
          restock,
          refundItems,
        })
      } else {
        updated = await onRefundOrCancel({
          transactionId: transaction.id,
          mode: fullMode,
          reason: trimmedReason,
          restock,
        })
      }
      onUpdated?.(updated)
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses perubahan transaksi.')
    } finally {
      setSubmitting(false)
    }
  }

  const quickReasons =
    tab === 'edit'
      ? EDIT_QUICK_REASONS
      : tab === 'partial'
      ? PARTIAL_QUICK_REASONS
      : FULL_QUICK_REASONS

  const logs = transaction.adjustmentLogs || []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white text-slate-900 w-full max-w-2xl max-h-[92dvh] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                Kelola Transaksi {transaction.invoiceNo}
              </h3>
              {transaction.status === 'cancelled' && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold uppercase">
                  Dibatalkan
                </span>
              )}
              {transaction.status === 'refunded' && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold uppercase">
                  Refund Penuh
                </span>
              )}
              {transaction.status === 'partial_refund' && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold uppercase">
                  Refund Sebagian
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {formatDateTime(transaction.date)} • {transaction.customerName || 'Pelanggan Umum'} •{' '}
              {transaction.paymentMethod} • Total: <strong>{formatRupiah(transaction.total)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal kelola transaksi"
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!canManage && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>Akses Terbatas:</strong> Hanya akun <strong>Owner</strong> atau{' '}
                <strong>Kasir</strong> yang dapat mengedit, membatalkan, atau melakukan refund
                transaksi.
              </div>
            </div>
          )}

          {isVoided ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <Ban className="w-4 h-4 text-rose-600" />
                <span>
                  Transaksi ini sudah{' '}
                  {transaction.status === 'cancelled' ? 'dibatalkan (Cancel/Void)' : 'di-refund penuh'}
                </span>
              </div>
              {transaction.cancelReason && (
                <p>
                  Alasan: <strong>{transaction.cancelReason}</strong>
                </p>
              )}
              {transaction.cancelledBy && (
                <p className="text-[11px] text-rose-700">
                  Diproses oleh {transaction.cancelledBy}
                  {transaction.cancelledAt ? ` pada ${formatDateTime(transaction.cancelledAt)}` : ''}
                </p>
              )}
            </div>
          ) : canManage ? (
            <form id="pos-manage-tx-form" onSubmit={handleSubmit} className="space-y-4">
              {/* Tab Switcher */}
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setTab('edit')
                    setErrorMsg(null)
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    tab === 'edit'
                      ? 'bg-white text-[#0F172A] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Transaksi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('partial')
                    setErrorMsg(null)
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    tab === 'partial'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Cancel Sebagian</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('full')
                    setErrorMsg(null)
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    tab === 'full'
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel / Refund Penuh</span>
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* TAB 1: EDIT TRANSAKSI */}
              {tab === 'edit' && (
                <div className="space-y-4">
                  {/* Metode Pembayaran & Akun Keuangan */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        <CreditCard className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                        Metode Pembayaran
                      </label>
                      <select
                        value={editPaymentMethod}
                        onChange={(e) => handlePaymentMethodChange(e.target.value as PaymentMethod)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#007D85]"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Akun Keuangan Tujuan
                      </label>
                      <select
                        value={editAccountId}
                        onChange={(e) => setEditAccountId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#007D85]"
                      >
                        {financeAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Daftar Item & Qty */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-600">
                        Item Pesanan &amp; Kuantitas
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowAddMenu((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#047857] text-[11px] font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Menu</span>
                      </button>
                    </div>

                    {showAddMenu && (
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={addMenuSearch}
                            onChange={(e) => setAddMenuSearch(e.target.value)}
                            placeholder="Cari nama menu untuk ditambahkan..."
                            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#007D85]"
                          />
                        </div>
                        <div className="max-h-36 overflow-y-auto divide-y divide-slate-100">
                          {filteredAddProducts.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => addProductToEdit(p)}
                              className="w-full py-1.5 px-2 flex items-center justify-between text-left hover:bg-white rounded-lg text-xs cursor-pointer"
                            >
                              <span className="font-semibold text-slate-800 truncate">
                                {p.name}{' '}
                                <span className="text-[10px] text-slate-400">(Stok: {p.stock})</span>
                              </span>
                              <span className="mds-numeric font-bold text-[#047857] shrink-0 ml-2">
                                {formatRupiah(p.sellPrice)}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100">
                      {editItems.map((item) => (
                        <div
                          key={item.productId}
                          className="p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0F172A] truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-500 mds-numeric">
                              {formatRupiah(item.price)} × {item.qty} ={' '}
                              <strong className="text-slate-800">
                                {formatRupiah(item.price * item.qty)}
                              </strong>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateEditItemQty(item.productId, -1)}
                              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                              aria-label={`Kurangi ${item.name}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-extrabold mds-numeric">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateEditItemQty(item.productId, 1)}
                              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                              aria-label={`Tambah ${item.name}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            {editItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditItems((prev) =>
                                    prev.filter((x) => x.productId !== item.productId)
                                  )
                                }
                                className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer ml-1"
                                title="Hapus item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Ringkasan Perubahan Total */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <div className="text-slate-500">Total Lama → Total Baru</div>
                      <div className="font-extrabold text-[#0F172A] mds-numeric mt-0.5">
                        {formatRupiah(transaction.total)} →{' '}
                        <span className="text-[#047857]">{formatRupiah(editPreview.total)}</span>
                      </div>
                    </div>
                    <div
                      className={`px-2.5 py-1 rounded-xl font-extrabold mds-numeric text-xs ${
                        editPreview.delta > 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : editPreview.delta < 0
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {editPreview.delta === 0
                        ? 'Nominal Tetap'
                        : `${editPreview.delta > 0 ? '+' : ''}${formatRupiah(editPreview.delta)}`}
                    </div>
                  </div>

                  {/* Catatan Nota */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Catatan Transaksi (opsional)
                    </label>
                    <input
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Catatan tambahan pada nota..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#007D85]"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: CANCEL / REFUND SEBAGIAN PER ITEM */}
              {tab === 'partial' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">
                    Pilih jumlah item yang ingin dibatalkan atau di-refund dari nota ini:
                  </p>
                  <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100">
                    {transaction.items.map((item) => {
                      const selQty = partialQtyMap[item.productId] || 0
                      return (
                        <div
                          key={item.productId}
                          className={`p-3 flex items-center justify-between gap-2 ${
                            selQty > 0 ? 'bg-amber-50/60' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0F172A] truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-500 mds-numeric">
                              Dibeli: {item.qty} × {formatRupiah(item.price)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-bold text-slate-500 mr-1">
                              Batal:
                            </span>
                            <button
                              type="button"
                              disabled={selQty <= 0}
                              onClick={() =>
                                setPartialQtyMap((prev) => ({
                                  ...prev,
                                  [item.productId]: Math.max(0, (prev[item.productId] || 0) - 1),
                                }))
                              }
                              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-extrabold mds-numeric text-amber-700">
                              {selQty}
                            </span>
                            <button
                              type="button"
                              disabled={selQty >= item.qty}
                              onClick={() =>
                                setPartialQtyMap((prev) => ({
                                  ...prev,
                                  [item.productId]: Math.min(
                                    item.qty,
                                    (prev[item.productId] || 0) + 1
                                  ),
                                }))
                              }
                              className="w-7 h-7 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-amber-900">Estimasi Nominal Refund:</span>
                      <strong className="mds-numeric text-rose-700 text-sm">
                        -{formatRupiah(partialPreview.refundAmount)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-amber-800">
                      <span>Sisa Total Transaksi:</span>
                      <strong className="mds-numeric">
                        {formatRupiah(partialPreview.remainingTotal)}
                      </strong>
                    </div>
                    {partialPreview.allSelected && partialPreview.selectedCount > 0 && (
                      <div className="text-[11px] font-bold text-rose-700 pt-1">
                        Semua item dipilih — transaksi akan diproses sebagai Refund Penuh.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: CANCEL / REFUND PENUH */}
              {tab === 'full' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFullMode('refund')}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        fullMode === 'refund'
                          ? 'border-rose-500 bg-rose-50 text-rose-900'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="text-xs font-extrabold">Refund Penuh</div>
                      <div className="text-[10.5px] opacity-80 mt-0.5">
                        Uang dikembalikan ke pelanggan &amp; tercatat di Keuangan
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFullMode('cancel')}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        fullMode === 'cancel'
                          ? 'border-rose-500 bg-rose-50 text-rose-900'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="text-xs font-extrabold">Batal Order (Void)</div>
                      <div className="text-[10.5px] opacity-80 mt-0.5">
                        Transaksi dibatalkan penuh &amp; dikeluarkan dari omzet
                      </div>
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1.5">
                    <div className="font-extrabold text-rose-900">
                      Seluruh {transaction.items.reduce((s, i) => s + i.qty, 0)} item akan{' '}
                      {fullMode === 'cancel' ? 'dibatalkan' : 'di-refund penuh'}:
                    </div>
                    <ul className="text-[11px] text-rose-800 space-y-0.5 list-disc list-inside">
                      {transaction.items.map((it) => (
                        <li key={it.productId}>
                          {it.qty}× {it.name} ({formatRupiah(it.subtotal)})
                        </li>
                      ))}
                    </ul>
                    <div className="pt-1.5 border-t border-rose-200 flex items-center justify-between font-extrabold text-rose-900">
                      <span>Total Dibatalkan / Direfund</span>
                      <span className="mds-numeric text-sm">
                        -{formatRupiah(transaction.total)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Opsi Stok */}
              <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restock}
                  onChange={(e) => setRestock(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#047857] rounded cursor-pointer"
                />
                <div className="text-xs">
                  <div className="font-bold text-[#0F172A]">
                    {tab === 'edit'
                      ? 'Sesuaikan stok produk otomatis'
                      : 'Kembalikan stok produk (Restock)'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {tab === 'edit'
                      ? 'Stok akan otomatis bertambah/berkurang sesuai selisih kuantitas item.'
                      : 'Hapus centang jika makanan/minuman sudah terlanjur dibuat dan tidak bisa dijual kembali.'}
                  </div>
                </div>
              </label>

              {/* Alasan Wajib */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#0F172A]">
                  Alasan {tab === 'edit' ? 'Edit Transaksi' : 'Cancel / Refund'}{' '}
                  <span className="text-rose-600">*Wajib</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {quickReasons.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => setReason(qr)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                        reason === qr
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {qr}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Tuliskan alasan perubahan/pembatalan transaksi ini..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#007D85]"
                />
              </div>
            </form>
          ) : null}

          {/* Audit Trail / Riwayat Perubahan */}
          {logs.length > 0 && (
            <div className="pt-2 border-t border-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>Riwayat Perubahan &amp; Refund ({logs.length})</span>
              </div>
              <div className="space-y-1.5">
                {logs
                  .slice()
                  .reverse()
                  .map((log, idx) => (
                    <div
                      key={`${log.at}-${idx}`}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-800">{log.summary}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {formatDateTime(log.at)}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Alasan: <span className="font-semibold text-slate-800">{log.reason}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Oleh: <strong>{log.by}</strong> ({log.role.toUpperCase()})
                        {log.restocked !== undefined &&
                          ` • Stok ${log.restocked ? 'disesuaikan' : 'tidak diubah'}`}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Tutup
          </button>
          {canManage && !isVoided && (
            <button
              type="submit"
              form="pos-manage-tx-form"
              disabled={
                submitting ||
                !reason.trim() ||
                (tab === 'partial' && partialPreview.selectedCount === 0) ||
                (tab === 'edit' && editItems.length === 0)
              }
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer disabled:opacity-50 ${
                tab === 'full'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : tab === 'partial'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-[#047857] hover:bg-emerald-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {submitting
                  ? 'Memproses...'
                  : tab === 'edit'
                  ? 'Simpan Perubahan'
                  : tab === 'partial'
                  ? 'Proses Cancel/Refund Sebagian'
                  : fullMode === 'cancel'
                  ? 'Konfirmasi Batal Order'
                  : 'Konfirmasi Refund Penuh'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
