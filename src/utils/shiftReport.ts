import {
  AttendanceRecord,
  Employee,
  PaymentMethod,
  PortalUser,
  PosTransaction,
  ShiftCode,
  ShiftScheduleRecord,
} from '../types'
import { formatDate, formatRupiah } from './format'
import { SHIFT_DEFINITIONS } from './shifts'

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
    if (tx.status === 'cancelled' || tx.status === 'refunded') return false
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

const SHIFT_ORDER_RANK: Record<ShiftCode, number> = {
  LIBUR: 0,
  PAGI: 1,
  MIDDLE: 2,
  SORE: 3,
}

export interface LastShiftDetectionResult {
  isLastShift: boolean
  shiftLabel: string
  reason: string
}

/**
 * Mendeteksi apakah shift karyawan yang sedang clock out adalah shift terakhir di hari tersebut.
 * Prioritas 1: Berdasarkan jadwal shift hari ini (PAGI < MIDDLE < SORE).
 * Prioritas 2 (fallback jika belum ada jadwal): jam clock out >= 19:00 atau seluruh kasir yang masuk hari ini sudah clock out.
 */
export function detectIsLastShiftOfDay(params: {
  employee?: Employee | null
  dateISO: string
  checkOut?: string
  schedules?: ShiftScheduleRecord[]
  attendances?: AttendanceRecord[]
}): LastShiftDetectionResult {
  const { employee, dateISO, checkOut, schedules = [], attendances = [] } = params

  const todayWorkSchedules = schedules.filter(
    (s) => s.date === dateISO && s.shift !== 'LIBUR'
  )

  if (employee && todayWorkSchedules.length > 0) {
    const mySchedule = todayWorkSchedules.find((s) => s.employeeId === employee.id)
    if (mySchedule) {
      const maxRankToday = Math.max(
        ...todayWorkSchedules.map((s) => SHIFT_ORDER_RANK[s.shift] || 0)
      )
      const myRank = SHIFT_ORDER_RANK[mySchedule.shift] || 0
      const def = SHIFT_DEFINITIONS[mySchedule.shift]
      const isLast = myRank >= maxRankToday && myRank > 0
      return {
        isLastShift: isLast,
        shiftLabel: def ? `${def.label} (${def.timeRange})` : mySchedule.shift,
        reason: isLast
          ? `Terdeteksi sebagai shift terakhir hari ini (${def?.label || mySchedule.shift})`
          : `Jadwal hari ini: ${def?.label || mySchedule.shift}`,
      }
    }
  }

  // Fallback berdasarkan jam clock out (>= 19:00 = jam tutup toko)
  const outHour = checkOut ? Number(checkOut.split(':')[0]) : NaN
  if (!Number.isNaN(outHour) && outHour >= 19) {
    return {
      isLastShift: true,
      shiftLabel: 'Shift Sore / Penutupan',
      reason: `Clock Out pukul ${checkOut} (jam penutupan outlet)`,
    }
  }

  // Fallback jika tidak ada pegawai lain yang masih aktif (belum clock out) hari ini
  const todayAtt = attendances.filter((a) => a.date === dateISO && Boolean(a.checkIn))
  if (todayAtt.length > 0) {
    const stillWorkingOthers = todayAtt.some(
      (a) => a.employeeId !== employee?.id && !a.checkOut
    )
    if (!stillWorkingOthers) {
      return {
        isLastShift: true,
        shiftLabel: 'Shift Terakhir Hari Ini',
        reason: 'Seluruh tim yang masuk hari ini telah selesai bertugas',
      }
    }
  }

  return {
    isLastShift: false,
    shiftLabel: 'Shift Harian',
    reason: 'Shift operasional harian',
  }
}

export function buildShiftWhatsAppText(params: {
  businessName: string
  employeeName: string
  dateISO: string
  checkIn?: string
  checkOut?: string
  shiftLabel?: string
  summary: ShiftSalesSummary
  dailySummary?: ShiftSalesSummary | null
}): string {
  const {
    businessName,
    employeeName,
    dateISO,
    checkIn,
    checkOut,
    shiftLabel,
    summary,
    dailySummary,
  } = params

  const isClosingWithDaily = Boolean(dailySummary)
  const titleText = isClosingWithDaily
    ? `📊 *LAPORAN SHIFT TERAKHIR & HARIAN — ${businessName.toUpperCase()}*`
    : `📊 *LAPORAN PENJUALAN SHIFT — ${businessName.toUpperCase()}*`

  const lines: string[] = [
    titleText,
    `📅 Tanggal: ${formatDate(dateISO)}`,
    `👤 Karyawan: ${employeeName}`,
    ...(shiftLabel ? [`🏷️ Shift: ${shiftLabel}`] : []),
    `🕒 Jam Shift: ${checkIn || '--:--'} s/d ${checkOut || '--:--'}`,
    `📌 Cakupan: ${summary.scope === 'employee' ? 'Penjualan Shift Kasir Ini' : 'Total Penjualan Outlet Hari Ini'}`,
    '--------------------------------',
    `💰 *RINGKASAN PENJUALAN SHIFT*`,
    `• Total Transaksi: ${summary.trxCount} trx (${summary.itemsSold} item)`,
    `• Total Omzet: *${formatRupiah(summary.totalOmset)}*`,
    `• 🥗 HEEJOO: ${formatRupiah(summary.heejooOmset)} (${summary.heejooQty} porsi)`,
    `• ☕ JEDA: ${formatRupiah(summary.jedaOmset)} (${summary.jedaQty} porsi)`,
    '--------------------------------',
    `💳 *RINCIAN METODE PEMBAYARAN SHIFT*`,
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

  // Tambahan Rekap 1 Hari Penuh saat shift terakhir (tutup toko)
  if (dailySummary) {
    lines.push('================================')
    lines.push(`🏪 *REKAP PENJUALAN 1 HARI PENUH (TOTAL OUTLET)*`)
    lines.push(`• Total Transaksi 1 Hari: ${dailySummary.trxCount} trx (${dailySummary.itemsSold} item)`)
    lines.push(`• Total Omzet 1 Hari: *${formatRupiah(dailySummary.totalOmset)}*`)
    lines.push(`• Total HPP: ${formatRupiah(dailySummary.totalCost)}`)
    lines.push(`• Laba Kotor 1 Hari: *${formatRupiah(dailySummary.grossProfit)}*`)
    lines.push(`• 🥗 HEEJOO (1 Hari): ${formatRupiah(dailySummary.heejooOmset)} (${dailySummary.heejooQty} porsi)`)
    lines.push(`• ☕ JEDA (1 Hari): ${formatRupiah(dailySummary.jedaOmset)} (${dailySummary.jedaQty} porsi)`)

    const dailyPayments = dailySummary.paymentBreakdown.filter((p) => p.count > 0 || p.total > 0)
    if (dailyPayments.length > 0) {
      lines.push('💳 *METODE PEMBAYARAN 1 HARI*')
      dailyPayments.forEach((p) => {
        lines.push(`• ${p.method}: ${formatRupiah(p.total)} (${p.count} trx)`)
      })
    }

    if (dailySummary.topMenus.length > 0) {
      lines.push('🏆 *MENU TERLARIS 1 HARI*')
      dailySummary.topMenus.forEach((m, i) => {
        lines.push(`${i + 1}. ${m.name} (${m.qty}x) — ${formatRupiah(m.omset)}`)
      })
    }
  }

  const quoteIndex =
    (dateISO.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) +
      employeeName.length) %
    SHIFT_CLOSING_QUOTES.length

  lines.push('--------------------------------')
  lines.push('📎 _Lampiran: File PDF Laporan Penjualan_')
  lines.push('🙏 *Terima Kasih*')
  lines.push(`_"${SHIFT_CLOSING_QUOTES[quoteIndex]}"_ ✨`)
  return lines.join('\n')
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const normalized = normalizeWhatsAppPhone(phone)
  const encoded = encodeURIComponent(text)
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}
