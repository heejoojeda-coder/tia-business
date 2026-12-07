import { jsPDF } from 'jspdf'
import { formatDate, formatDateTime, formatRupiah } from './format'
import { buildWhatsAppUrl, ShiftSalesSummary } from './shiftReport'

export interface ShiftPdfParams {
  businessName: string
  businessAddress?: string
  businessPhone?: string
  employeeName: string
  dateISO: string
  checkIn?: string
  checkOut?: string
  shiftLabel?: string
  shiftSummary: ShiftSalesSummary
  dailySummary?: ShiftSalesSummary | null
}

export interface DailyPosPdfParams {
  businessName: string
  businessAddress?: string
  businessPhone?: string
  periodLabel: string
  periodSlug: string
  brandLabel: string
  preparedBy: string
  summary: { omset: number; hpp: number; laba: number; qty: number; trxCount: number }
  heejooSummary: { omset: number; qty: number; trxCount: number }
  jedaSummary: { omset: number; qty: number; trxCount: number }
  heejooShare: number
  jedaShare: number
  paymentBreakdown: { method: string; count: number; total: number }[]
  bestSellers: { name: string; brand: string; qty: number; omset: number }[]
}

function drawHeaderBanner(
  doc: jsPDF,
  title: string,
  subtitle: string,
  rightBadge: string,
  metaLine: string
): number {
  const pageW = doc.internal.pageSize.getWidth()

  // Deep forest emerald header
  doc.setFillColor(4, 40, 25)
  doc.rect(0, 0, pageW, 34, 'F')
  // Teal accent hairline
  doc.setFillColor(0, 125, 133)
  doc.rect(0, 34, pageW, 1.8, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(title, 14, 14)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(209, 250, 229)
  doc.text(subtitle, 14, 21)
  doc.text(metaLine, 14, 27.5)

  // Badge kanan atas
  doc.setFillColor(5, 150, 105)
  const badgeW = Math.min(72, Math.max(42, doc.getTextWidth(rightBadge) + 10))
  doc.roundedRect(pageW - 14 - badgeW, 9, badgeW, 7.5, 2.5, 2.5, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text(rightBadge, pageW - 14 - badgeW / 2, 14, { align: 'center' })

  return 42
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  const pageH = doc.internal.pageSize.getHeight()
  if (y + needed > pageH - 18) {
    doc.addPage()
    return 18
  }
  return y
}

function drawSectionHeading(doc: jsPDF, y: number, label: string, accentRgb: [number, number, number]): number {
  y = ensureSpace(doc, y, 12)
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2])
  doc.rect(14, y - 3.5, 2.2, 5.5, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(15, 23, 42)
  doc.text(label, 18.5, y + 0.5)
  return y + 6.5
}

function drawSummaryBlock(
  doc: jsPDF,
  startY: number,
  summary: ShiftSalesSummary,
  blockTitle: string,
  accentRgb: [number, number, number],
  showProfit = false
): number {
  const pageW = doc.internal.pageSize.getWidth()
  const contentW = pageW - 28
  let y = drawSectionHeading(doc, startY, blockTitle, accentRgb)

  // 3 KPI boxes
  y = ensureSpace(doc, y, 22)
  const gap = 3.5
  const boxW = (contentW - gap * 2) / 3

  // Box 1: Total Omzet
  doc.setFillColor(236, 253, 245)
  doc.setDrawColor(167, 243, 208)
  doc.roundedRect(14, y, boxW, 18, 2.5, 2.5, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(4, 120, 87)
  doc.text('TOTAL OMZET', 17, y + 5.5)
  doc.setFontSize(11)
  doc.setTextColor(15, 23, 42)
  doc.text(formatRupiah(summary.totalOmset), 17, y + 11.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(71, 85, 105)
  doc.text(`${summary.trxCount} transaksi • ${summary.itemsSold} porsi`, 17, y + 15.8)

  // Box 2: HEEJOO
  const x2 = 14 + boxW + gap
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.roundedRect(x2, y, boxW, 18, 2.5, 2.5, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(4, 120, 87)
  doc.text('OMZET HEEJOO', x2 + 3, y + 5.5)
  doc.setFontSize(10.5)
  doc.setTextColor(15, 23, 42)
  doc.text(formatRupiah(summary.heejooOmset), x2 + 3, y + 11.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(71, 85, 105)
  doc.text(`${summary.heejooQty} porsi terjual`, x2 + 3, y + 15.8)

  // Box 3: JEDA
  const x3 = x2 + boxW + gap
  doc.setFillColor(255, 251, 235)
  doc.setDrawColor(253, 230, 138)
  doc.roundedRect(x3, y, boxW, 18, 2.5, 2.5, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(180, 83, 9)
  doc.text('OMZET JEDA', x3 + 3, y + 5.5)
  doc.setFontSize(10.5)
  doc.setTextColor(15, 23, 42)
  doc.text(formatRupiah(summary.jedaOmset), x3 + 3, y + 11.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(146, 64, 14)
  doc.text(`${summary.jedaQty} porsi terjual`, x3 + 3, y + 15.8)

  y += 22

  if (showProfit) {
    y = ensureSpace(doc, y, 10)
    doc.setFillColor(248, 250, 252)
    doc.setDrawColor(226, 232, 240)
    doc.roundedRect(14, y, contentW, 8.5, 2, 2, 'FD')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.2)
    doc.setTextColor(71, 85, 105)
    doc.text(`Total HPP: ${formatRupiah(summary.totalCost)}`, 17, y + 5.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(4, 120, 87)
    doc.text(
      `Laba Kotor: ${formatRupiah(summary.grossProfit)}`,
      pageW - 17,
      y + 5.5,
      { align: 'right' }
    )
    y += 12
  }

  // Rincian Metode Pembayaran
  const activePayments = summary.paymentBreakdown.filter((p) => p.count > 0 || p.total > 0)
  y = ensureSpace(doc, y, 14 + Math.max(1, activePayments.length) * 6.5)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(51, 65, 85)
  doc.text('Rincian Metode Pembayaran', 14, y)
  y += 3.5

  // Table header
  doc.setFillColor(15, 23, 42)
  doc.rect(14, y, contentW, 6.5, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(7.8)
  doc.text('Metode Pembayaran', 17, y + 4.4)
  doc.text('Transaksi', pageW / 2 + 12, y + 4.4, { align: 'center' })
  doc.text('Nominal', pageW - 17, y + 4.4, { align: 'right' })
  y += 6.5

  if (activePayments.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8)
    doc.setTextColor(148, 163, 184)
    doc.text('Belum ada transaksi tercatat.', 17, y + 4.8)
    y += 7
  } else {
    activePayments.forEach((p, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252)
        doc.rect(14, y, contentW, 6.2, 'F')
      }
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.2)
      doc.setTextColor(15, 23, 42)
      doc.text(p.method, 17, y + 4.3)
      doc.setTextColor(71, 85, 105)
      doc.text(`${p.count} trx`, pageW / 2 + 12, y + 4.3, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(15, 23, 42)
      doc.text(formatRupiah(p.total), pageW - 17, y + 4.3, { align: 'right' })
      y += 6.2
    })
  }

  // Total row
  doc.setFillColor(236, 253, 245)
  doc.rect(14, y, contentW, 6.8, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.2)
  doc.setTextColor(4, 120, 87)
  doc.text('TOTAL', 17, y + 4.6)
  doc.text(`${summary.trxCount} trx`, pageW / 2 + 12, y + 4.6, { align: 'center' })
  doc.text(formatRupiah(summary.totalOmset), pageW - 17, y + 4.6, { align: 'right' })
  y += 11

  // Top 5 Menu Terlaris
  if (summary.topMenus.length > 0) {
    y = ensureSpace(doc, y, 12 + summary.topMenus.length * 6.2)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(51, 65, 85)
    doc.text('Top Menu Terlaris', 14, y)
    y += 3.5

    doc.setFillColor(15, 23, 42)
    doc.rect(14, y, contentW, 6.5, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(7.8)
    doc.text('#', 17, y + 4.4)
    doc.text('Menu & Brand', 24, y + 4.4)
    doc.text('Qty', pageW - 56, y + 4.4, { align: 'center' })
    doc.text('Omzet', pageW - 17, y + 4.4, { align: 'right' })
    y += 6.5

    summary.topMenus.forEach((m, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252)
        doc.rect(14, y, contentW, 6.2, 'F')
      }
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.2)
      doc.setTextColor(71, 85, 105)
      doc.text(`${idx + 1}`, 17, y + 4.3)
      doc.setTextColor(15, 23, 42)
      doc.text(`[${m.brand}] ${m.name}`.slice(0, 48), 24, y + 4.3)
      doc.setFont('helvetica', 'normal')
      doc.text(`${m.qty}x`, pageW - 56, y + 4.3, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(4, 120, 87)
      doc.text(formatRupiah(m.omset), pageW - 17, y + 4.3, { align: 'right' })
      y += 6.2
    })
    y += 6
  }

  return y
}

function drawFooter(doc: jsPDF, preparedBy: string) {
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const pageCount = doc.getNumberOfPages()
  const printedAt = formatDateTime(new Date().toISOString())

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setDrawColor(226, 232, 240)
    doc.line(14, pageH - 13, pageW - 14, pageH - 13)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    doc.text(`TIA BUSINESS HUB • Disiapkan oleh: ${preparedBy}`, 14, pageH - 8)
    doc.text(`Dicetak: ${printedAt} • Hal ${i}/${pageCount}`, pageW - 14, pageH - 8, {
      align: 'right',
    })
  }
}

/**
 * Menghasilkan File PDF (.pdf) Laporan Shift (dan otomatis menyertakan Rekap 1 Hari Penuh
 * jika dailySummary diberikan saat shift terakhir).
 */
export function generateShiftReportPdfFile(params: ShiftPdfParams): File {
  const {
    businessName,
    businessAddress,
    businessPhone,
    employeeName,
    dateISO,
    checkIn,
    checkOut,
    shiftLabel,
    shiftSummary,
    dailySummary,
  } = params

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const hasDaily = Boolean(dailySummary)

  const headerSubtitle = [businessAddress, businessPhone].filter(Boolean).join(' • ') || 'Laporan Penjualan Resmi'
  const metaLine = `Tanggal: ${formatDate(dateISO)}  |  Karyawan: ${employeeName}  |  Shift: ${
    shiftLabel || 'Harian'
  } (${checkIn || '--:--'} - ${checkOut || '--:--'})`

  let y = drawHeaderBanner(
    doc,
    businessName.toUpperCase(),
    headerSubtitle,
    hasDaily ? 'SHIFT + REKAP 1 HARI' : 'LAPORAN SHIFT',
    metaLine
  )

  // Bagian 1: Laporan Shift Ini
  y = drawSummaryBlock(
    doc,
    y,
    shiftSummary,
    shiftSummary.scope === 'employee'
      ? `LAPORAN PENJUALAN SHIFT (${employeeName.toUpperCase()})`
      : 'LAPORAN PENJUALAN SHIFT (OUTLET)',
    [5, 150, 105],
    false
  )

  // Bagian 2 (jika shift terakhir): Laporan Rekap 1 Hari Penuh
  if (dailySummary) {
    y += 2
    y = drawSummaryBlock(
      doc,
      y,
      dailySummary,
      `REKAP PENJUALAN 1 HARI PENUH — ${formatDate(dateISO).toUpperCase()}`,
      [0, 125, 133],
      true
    )
  }

  drawFooter(doc, employeeName)

  const safeEmp = employeeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kasir'
  const fileName = hasDaily
    ? `laporan-shift-dan-harian-${dateISO}-${safeEmp}.pdf`
    : `laporan-shift-${dateISO}-${safeEmp}.pdf`

  const blob = doc.output('blob')
  return new File([blob], fileName, { type: 'application/pdf' })
}

/**
 * Menghasilkan File PDF (.pdf) Daily / Periodic Report dari halaman Laporan POS.
 */
export function generatePosDailyReportPdfFile(params: DailyPosPdfParams): File {
  const {
    businessName,
    businessAddress,
    businessPhone,
    periodLabel,
    periodSlug,
    brandLabel,
    preparedBy,
    summary,
    heejooSummary,
    jedaSummary,
    paymentBreakdown,
    bestSellers,
  } = params

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const headerSubtitle = [businessAddress, businessPhone].filter(Boolean).join(' • ') || 'Laporan Penjualan Resmi'
  const metaLine = `Periode: ${periodLabel}  |  Brand: ${brandLabel}  |  Oleh: ${preparedBy}`

  const y = drawHeaderBanner(
    doc,
    businessName.toUpperCase(),
    headerSubtitle,
    'DAILY REPORT PDF',
    metaLine
  )

  const normalizedSummary: ShiftSalesSummary = {
    date: periodLabel,
    scope: 'outlet',
    trxCount: summary.trxCount,
    itemsSold: summary.qty,
    totalOmset: summary.omset,
    totalCost: summary.hpp,
    grossProfit: summary.laba,
    heejooOmset: heejooSummary.omset,
    heejooQty: heejooSummary.qty,
    jedaOmset: jedaSummary.omset,
    jedaQty: jedaSummary.qty,
    paymentBreakdown: paymentBreakdown.map((p) => ({
      method: p.method as ShiftSalesSummary['paymentBreakdown'][number]['method'],
      count: p.count,
      total: p.total,
    })),
    topMenus: bestSellers.map((b) => ({
      name: b.name,
      brand: b.brand === 'JEDA' ? 'JEDA' : 'HEEJOO',
      qty: b.qty,
      omset: b.omset,
    })),
  }

  drawSummaryBlock(
    doc,
    y,
    normalizedSummary,
    `RINGKASAN PENJUALAN — ${periodLabel.toUpperCase()}`,
    [0, 125, 133],
    true
  )

  drawFooter(doc, preparedBy)

  const fileName = `daily-report-${periodSlug}.pdf`
  const blob = doc.output('blob')
  return new File([blob], fileName, { type: 'application/pdf' })
}

export function downloadPdfFile(file: File): void {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export interface WhatsAppPdfShareResult {
  method: 'native-share' | 'download-and-wa' | 'cancelled'
  fileName: string
}

/**
 * Mengirim laporan WA beserta file PDF:
 * - Di HP/browser yang mendukung Web Share API file: langsung membuka share sheet (bisa pilih WhatsApp + lampiran PDF otomatis).
 * - Di Desktop / browser lain: otomatis mengunduh file PDF, menyalin teks, dan membuka WhatsApp (wa.me) agar tinggal melampirkan PDF yang baru diunduh.
 */
export async function shareReportWithPdfToWhatsApp(params: {
  file: File
  text: string
  title: string
  phone?: string
}): Promise<WhatsAppPdfShareResult> {
  const { file, text, title, phone } = params

  // Salin teks ke clipboard sebagai cadangan (berguna jika WhatsApp mobile tidak ikut menyisipkan text saat share file)
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // ignore clipboard errors
  }

  // 1. Coba Web Share API dengan File (mendukung lampiran PDF langsung di Android / iOS)
  try {
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean
    }
    if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
      await nav.share({
        title,
        text,
        files: [file],
      })
      return { method: 'native-share', fileName: file.name }
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { method: 'cancelled', fileName: file.name }
    }
    // fallback ke download + wa.me
  }

  // 2. Fallback universal (Desktop & WebView): Unduh PDF + Buka WhatsApp
  downloadPdfFile(file)
  const waUrl = buildWhatsAppUrl(phone || '', text)
  window.open(waUrl, '_blank', 'noopener,noreferrer')
  return { method: 'download-and-wa', fileName: file.name }
}
