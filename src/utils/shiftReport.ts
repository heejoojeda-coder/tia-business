import { Employee, PaymentMethod, PortalUser, PosTransaction } from '../types'
import { formatDate, formatRupiah } from './format'

export interface ShiftSalesSummary {
  date: string
  scope: 'employee' | 'outlet'
  trxCount: number
  itemsSold: number
  totalOmset: number
  totalCost: number
  grossProfit: number
  heejooOmset: number
  heejooQty: number
  jedaOmset: number
  jedaQty: number
  paymentBreakdown: { method: PaymentMethod; count: number; total: number }[]
  topMenus: { name: string; brand: 'HEEJOO' | 'JEDA'; qty: number; omset: number }[]
}

const ALL_PAYMENT_METHODS: PaymentMethod[] = [
  'Tunai',
  'QRIS',
  'Grab',
  'Gojek',
  'E-Wallet',
  'Transfer Bank',
  'Kartu Debit',
]

function norm(v?: string): string {
  return (v || '').trim().toLowerCase()
}

function matchesEmployeeCashier(
  tx: PosTransaction,
  emp: Employee,
  users: PortalUser[]
): boolean {
  const cashier = norm(tx.cashierName)
  if (!cashier) return false
  if (cashier === norm(emp.name)) return true
  const empKey = norm(emp.linkedUserId || emp.email)
  if (empKey) {
    const linked = users.find(
      (u) => norm(u.email) === empKey || (u.username && norm(u.username) === empKey)
    )
    if (linked) {
      if (cashier === norm(linked.name)) return true
      if (linked.username && cashier === norm(linked.username)) return true
      if (cashier === norm(linked.email)) return true
    }
  }
  return false
}

export function computeShiftSalesSummary(
  transactions: PosTransaction[],
  dateISO: string,
  scope: 'employee' | 'outlet',
  employee?: Employee | null,
  users: PortalUser[] = []
): ShiftSalesSummary {
  const dayTx = transactions.filter((tx) => {
    const d = new Date(tx.date)
    if (Number.isNaN(d.getTime())) return false
    const txDateISO = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`
    if (txDateISO !== dateISO) return false
    if (scope === 'employee' && employee) {
      return matchesEmployeeCashier(tx, employee, users)
    }
    return true
  })

  let itemsSold = 0
  let totalOmset = 0
  let totalCost = 0
  let grossProfit = 0
  let heejooOmset = 0
  let heejooQty = 0
  let jedaOmset = 0
  let jedaQty = 0

  const menuMap: Record<string, { name: string; brand: 'HEEJOO' | 'JEDA'; qty: number; omset: number }> =
    {}

  dayTx.forEach((tx) => {
    totalOmset += tx.total
    totalCost += tx.totalCost ?? 0
    grossProfit += tx.grossProfit ?? tx.total - (tx.totalCost ?? 0)
    tx.items.forEach((it) => {
      const brand: 'HEEJOO' | 'JEDA' = it.brand === 'JEDA' ? 'JEDA' : 'HEEJOO'
      itemsSold += it.qty
      if (brand === 'JEDA') {
        jedaOmset += it.subtotal
        jedaQty += it.qty
      } else {
        heejooOmset += it.subtotal
        heejooQty += it.qty
      }
      if (!menuMap[it.name]) {
        menuMap[it.name] = { name: it.name, brand, qty: 0, omset: 0 }
      }
      menuMap[it.name].qty += it.qty
      menuMap[it.name].omset += it.subtotal
    })
  })

  const paymentBreakdown = ALL_PAYMENT_METHODS.map((method) => {
    const list = dayTx.filter((t) => t.paymentMethod === method)
    return {
      method,
      count: list.length,
      total: list.reduce((s, t) => s + t.total, 0),
    }
  })

  const topMenus = Object.values(menuMap)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5)

  return {
    date: dateISO,
    scope,
    trxCount: dayTx.length,
    itemsSold,
    totalOmset,
    totalCost,
    grossProfit,
    heejooOmset,
    heejooQty,
    jedaOmset,
    jedaQty,
    paymentBreakdown,
    topMenus,
  }
}

export function normalizeWhatsAppPhone(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  if (digits.startsWith('8')) return `62${digits}`
  return digits
}

const SHIFT_CLOSING_QUOTES = [
  'Kerja keras hari ini adalah langkah kecil menuju hasil besar esok hari. Selamat beristirahat!',
  'Setiap senyum dan pelayanan tulus hari ini membawa berkah untuk kita semua. Selamat pulang!',
  'Terima kasih atas dedikasi dan semangatnya hari ini. Istirahat yang cukup untuk hari esok yang lebih baik!',
  'Hasil terbaik selalu lahir dari kerja tim yang solid dan penuh ketulusan. Sampai jumpa di shift berikutnya!',
  'Satu hari hebat telah tuntas dengan baik. Tetap jaga kesehatan dan semangat!',
]

export function getShiftClosingQuote(seedText: string): string {
  const idx =
    seedText.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
    SHIFT_CLOSING_QUOTES.length
  return SHIFT_CLOSING_QUOTES[idx]
}

export function buildShiftWhatsAppText(params: {
  businessName: string
  employeeName: string
  dateISO: string
  checkIn?: string
  checkOut?: string
  summary: ShiftSalesSummary
}): string {
  const { businessName, employeeName, dateISO, checkIn, checkOut, summary } = params
  const lines: string[] = [
    `📊 *LAPORAN PENJUALAN SHIFT — ${businessName.toUpperCase()}*`,
    `📅 Tanggal: ${formatDate(dateISO)}`,
    `👤 Karyawan: ${employeeName}`,
    `🕒 Jam Shift: ${checkIn || '--:--'} s/d ${checkOut || '--:--'}`,
    `📌 Cakupan: ${summary.scope === 'employee' ? 'Penjualan Kasir Ini' : 'Total Penjualan Outlet Hari Ini'}`,
    '--------------------------------',
    `💰 *RINGKASAN PENJUALAN*`,
    `• Total Transaksi: ${summary.trxCount} trx (${summary.itemsSold} item)`,
    `• Total Omzet: *${formatRupiah(summary.totalOmset)}*`,
    `• 🥗 HEEJOO: ${formatRupiah(summary.heejooOmset)} (${summary.heejooQty} porsi)`,
    `• ☕ JEDA: ${formatRupiah(summary.jedaOmset)} (${summary.jedaQty} porsi)`,
    '--------------------------------',
    `💳 *RINCIAN METODE PEMBAYARAN*`,
  ]

  const activePayments = summary.paymentBreakdown.filter((p) => p.count > 0 || p.total > 0)
  if (activePayments.length === 0) {
    lines.push('• Belum ada transaksi pada shift ini.')
  } else {
    activePayments.forEach((p) => {
      lines.push(`• ${p.method}: ${formatRupiah(p.total)} (${p.count} trx)`)
    })
  }

  if (summary.topMenus.length > 0) {
    lines.push('--------------------------------')
    lines.push('🏆 *MENU TERLARIS SHIFT*')
    summary.topMenus.forEach((m, i) => {
      lines.push(`${i + 1}. ${m.name} (${m.qty}x) — ${formatRupiah(m.omset)}`)
    })
  }

  const quoteIndex =
    (dateISO.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) +
      employeeName.length) %
    SHIFT_CLOSING_QUOTES.length

  lines.push('--------------------------------')
  lines.push('🙏 *Terima Kasih*')
  lines.push(`_"${SHIFT_CLOSING_QUOTES[quoteIndex]}"_ ✨`)
  return lines.join('\n')
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const normalized = normalizeWhatsAppPhone(phone)
  const encoded = encodeURIComponent(text)
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}
