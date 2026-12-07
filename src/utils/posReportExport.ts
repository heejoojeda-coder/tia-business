import ExcelJS from 'exceljs'
import { PortalSettings, PosTransaction, Product, ProductBrand } from '../types'
import { inferProductBrand } from './fnbHpp'
import { formatDateTime, formatRupiah } from './format'

export interface PosReportExportParams {
  settings: PortalSettings
  periodLabel: string
  periodSlug: string
  brandFilter: 'ALL' | ProductBrand
  preparedBy: string
  summary: { omset: number; hpp: number; laba: number; qty: number; trxCount: number }
  heejooSummary: { omset: number; hpp: number; laba: number; qty: number; trxCount: number }
  jedaSummary: { omset: number; hpp: number; laba: number; qty: number; trxCount: number }
  heejooShare: number
  jedaShare: number
  paymentBreakdown: { method: string; count: number; total: number }[]
  bestSellers: { name: string; brand: ProductBrand; qty: number; omset: number }[]
  transactions: PosTransaction[]
  products: Product[]
}

function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const CURRENCY_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp "0'
const INT_FMT = '#,##0'
const PCT_FMT = '0.0%'

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
}

const TOTAL_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF047857' } },
  bottom: { style: 'double', color: { argb: 'FF047857' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
}

function applySheetBanner(
  ws: ExcelJS.Worksheet,
  colCount: number,
  title: string,
  subtitle: string
) {
  ws.mergeCells(1, 1, 1, colCount)
  const titleCell = ws.getCell(1, 1)
  titleCell.value = title
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } }
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } }
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  ws.getRow(1).height = 30

  ws.mergeCells(2, 1, 2, colCount)
  const subCell = ws.getCell(2, 1)
  subCell.value = subtitle
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF065F46' } }
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } }
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  subCell.border = { bottom: { style: 'medium', color: { argb: 'FF10B981' } } }
  ws.getRow(2).height = 20
}

function styleSectionHeader(ws: ExcelJS.Worksheet, rowIdx: number, colCount: number, label: string) {
  ws.mergeCells(rowIdx, 1, rowIdx, colCount)
  const cell = ws.getCell(rowIdx, 1)
  cell.value = label
  cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } }
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  ws.getRow(rowIdx).height = 24
}

function styleTableHeader(row: ExcelJS.Row, colCount: number) {
  row.height = 22
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c)
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF334155' } },
      bottom: { style: 'thin', color: { argb: 'FF334155' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    }
  }
}

function styleDataRow(row: ExcelJS.Row, colCount: number, zebra: boolean) {
  row.height = 20
  const fillArgb = zebra ? 'FFF8FAFC' : 'FFFFFFFF'
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c)
    cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } }
    cell.border = THIN_BORDER
    cell.alignment = { vertical: 'middle' }
  }
}

function styleTotalRow(row: ExcelJS.Row, colCount: number) {
  row.height = 23
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c)
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF064E3B' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }
    cell.border = TOTAL_BORDER
    cell.alignment = { vertical: 'middle' }
  }
}

/**
 * Export Laporan Penjualan ke file Excel (.xlsx) profesional bergaya eksekutif (4 sheet):
 * 1. Dashboard (Owner Overview)  2. Ringkasan Per Nota  3. Menu Terlaris  4. Detail Per Transaksi
 */
export async function exportPosReportExcel(params: PosReportExportParams): Promise<void> {
  const {
    settings,
    periodLabel,
    periodSlug,
    brandFilter,
    preparedBy,
    summary,
    heejooSummary,
    jedaSummary,
    paymentBreakdown,
    bestSellers,
    transactions,
    products,
  } = params

  const wb = new ExcelJS.Workbook()
  wb.creator = 'TIA BUSINESS HUB'
  wb.created = new Date()

  const bizName = (settings.businessName || 'HEEJOO X JEDA').toUpperCase()
  const bizAddress = settings.businessAddress || 'KOMPLEK KOMODO GYM'
  const bizPhone = settings.businessPhone || '085236266156'
  const brandLabel = brandFilter === 'ALL' ? 'Gabungan (HEEJOO + JEDA)' : `Khusus ${brandFilter}`
  const exportedAt = formatDateTime(new Date().toISOString())
  const marginRatio = summary.omset > 0 ? summary.laba / summary.omset : 0
  const avgOrder = summary.trxCount > 0 ? Math.round(summary.omset / summary.trxCount) : 0

  // =========================================================================
  // SHEET 1: DASHBOARD (OWNER EXECUTIVE OVERVIEW — SIAP BACA TANPA OLAH DATA)
  // =========================================================================
  const ws1 = wb.addWorksheet('Dashboard', {
    views: [{ showGridLines: true }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws1.columns = [
    { width: 28 },
    { width: 15 },
    { width: 14 },
    { width: 20 },
    { width: 18 },
    { width: 20 },
    { width: 16 },
  ]

  applySheetBanner(
    ws1,
    7,
    `DASHBOARD LAPORAN PENJUALAN — ${bizName}`,
    `${bizAddress}  •  Telp: ${bizPhone}  •  Periode: ${periodLabel}  •  Brand: ${brandLabel}`
  )

  // Metadata Box (Baris 4-5)
  const metaPairs: [string, string, string, string][] = [
    ['Periode Laporan', periodLabel, 'Filter Brand', brandLabel],
    ['Dicetak Oleh', preparedBy, 'Waktu Export', exportedAt],
  ]
  metaPairs.forEach((m, idx) => {
    const r = ws1.getRow(4 + idx)
    r.height = 19
    ws1.getCell(4 + idx, 1).value = m[0]
    ws1.mergeCells(4 + idx, 2, 4 + idx, 3)
    ws1.getCell(4 + idx, 2).value = m[1]
    ws1.getCell(4 + idx, 4).value = m[2]
    ws1.mergeCells(4 + idx, 5, 4 + idx, 7)
    ws1.getCell(4 + idx, 5).value = m[3]

    for (let c = 1; c <= 7; c++) {
      const cell = r.getCell(c)
      const isLabel = c === 1 || c === 4
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: isLabel,
        color: { argb: isLabel ? 'FF475569' : 'FF0F172A' },
      }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isLabel ? 'FFF1F5F9' : 'FFFFFFFF' },
      }
      cell.border = THIN_BORDER
      cell.alignment = { vertical: 'middle', horizontal: 'left' }
    }
  })

  // --- KARTU KPI EKSEKUTIF (BARIS 7-9, 4 KARTU BERDAMPINGAN) ---
  const kpiCards: {
    startCol: number
    endCol: number
    title: string
    value: number
    fmt: string
    sub: string
    bg: string
    accent: string
  }[] = [
    {
      startCol: 1,
      endCol: 1,
      title: 'TOTAL OMZET PENJUALAN',
      value: summary.omset,
      fmt: CURRENCY_FMT,
      sub: `Rata-rata ${formatRupiah(avgOrder)} / nota`,
      bg: 'FFECFDF5',
      accent: 'FF047857',
    },
    {
      startCol: 2,
      endCol: 3,
      title: 'LABA KOTOR (PROFIT)',
      value: summary.laba,
      fmt: CURRENCY_FMT,
      sub: `Margin ${Math.round(marginRatio * 100)}% • HPP ${formatRupiah(summary.hpp)}`,
      bg: 'FFF0FDFA',
      accent: 'FF0F766E',
    },
    {
      startCol: 4,
      endCol: 5,
      title: 'TOTAL TRANSAKSI',
      value: summary.trxCount,
      fmt: '#,##0" Nota"',
      sub: `${summary.qty} porsi terjual`,
      bg: 'FFF8FAFC',
      accent: 'FF1E293B',
    },
    {
      startCol: 6,
      endCol: 7,
      title: 'PERFORMA BRAND UTAMA',
      value: heejooSummary.omset >= jedaSummary.omset ? heejooSummary.omset : jedaSummary.omset,
      fmt: CURRENCY_FMT,
      sub:
        heejooSummary.omset >= jedaSummary.omset
          ? `HEEJOO memimpin (${heejooSummary.qty} porsi)`
          : `JEDA memimpin (${jedaSummary.qty} porsi)`,
      bg: 'FFFFFBEB',
      accent: 'FF92400E',
    },
  ]

  ws1.getRow(7).height = 18
  ws1.getRow(8).height = 28
  ws1.getRow(9).height = 18

  kpiCards.forEach((card) => {
    if (card.endCol > card.startCol) {
      ws1.mergeCells(7, card.startCol, 7, card.endCol)
      ws1.mergeCells(8, card.startCol, 8, card.endCol)
      ws1.mergeCells(9, card.startCol, 9, card.endCol)
    }
    const cTitle = ws1.getCell(7, card.startCol)
    const cVal = ws1.getCell(8, card.startCol)
    const cSub = ws1.getCell(9, card.startCol)

    cTitle.value = card.title
    cTitle.font = { name: 'Calibri', size: 9, bold: true, color: { argb: card.accent } }
    cTitle.alignment = { vertical: 'middle', horizontal: 'center' }

    cVal.value = card.value
    cVal.numFmt = card.fmt
    cVal.font = { name: 'Calibri', size: 15, bold: true, color: { argb: card.accent } }
    cVal.alignment = { vertical: 'middle', horizontal: 'center' }

    cSub.value = card.sub
    cSub.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF475569' } }
    cSub.alignment = { vertical: 'middle', horizontal: 'center' }

    for (let r = 7; r <= 9; r++) {
      for (let c = card.startCol; c <= card.endCol; c++) {
        const cell = ws1.getCell(r, c)
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: card.bg } }
        cell.border = {
          top: r === 7 ? { style: 'medium', color: { argb: card.accent } } : undefined,
          bottom: r === 9 ? { style: 'thin', color: { argb: 'FFCBD5E1' } } : undefined,
          left: c === card.startCol ? { style: 'thin', color: { argb: 'FFCBD5E1' } } : undefined,
          right: c === card.endCol ? { style: 'thin', color: { argb: 'FFCBD5E1' } } : undefined,
        }
      }
    }
  })

  // --- SEKSI 1: PERBANDINGAN BRAND (HEEJOO vs JEDA) ---
  let curRow = 11
  styleSectionHeader(ws1, curRow, 7, '1. PERBANDINGAN PERFORMA BRAND (HEEJOO vs JEDA)')
  curRow++

  const brandHead = ws1.getRow(curRow)
  brandHead.values = ['Brand', 'Transaksi', 'Porsi', 'Omzet (Rp)', 'HPP (Rp)', 'Laba Kotor (Rp)', 'Kontribusi']
  styleTableHeader(brandHead, 7)
  curRow++

  const totalBrandOmset = heejooSummary.omset + jedaSummary.omset
  const brandData = [
    {
      name: 'HEEJOO',
      s: heejooSummary,
      share: totalBrandOmset > 0 ? heejooSummary.omset / totalBrandOmset : 0,
      fill: 'FFECFDF5',
      text: 'FF047857',
    },
    {
      name: 'JEDA',
      s: jedaSummary,
      share: totalBrandOmset > 0 ? jedaSummary.omset / totalBrandOmset : 0,
      fill: 'FFFFFBEB',
      text: 'FF92400E',
    },
  ]

  brandData.forEach((b) => {
    const r = ws1.getRow(curRow)
    r.values = [b.name, b.s.trxCount, b.s.qty, b.s.omset, b.s.hpp, b.s.laba, b.share]
    styleDataRow(r, 7, false)
    r.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: b.text } }
    r.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: b.fill } }
    r.getCell(2).numFmt = INT_FMT
    r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(3).numFmt = INT_FMT
    r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(4).numFmt = CURRENCY_FMT
    r.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' }
    r.getCell(5).numFmt = CURRENCY_FMT
    r.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' }
    r.getCell(6).numFmt = CURRENCY_FMT
    r.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' }
    r.getCell(7).numFmt = PCT_FMT
    r.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' }
    curRow++
  })

  const brandTotalRow = ws1.getRow(curRow)
  brandTotalRow.values = [
    'TOTAL GABUNGAN',
    summary.trxCount,
    summary.qty,
    summary.omset,
    summary.hpp,
    summary.laba,
    totalBrandOmset > 0 ? 1 : 0,
  ]
  styleTotalRow(brandTotalRow, 7)
  brandTotalRow.getCell(2).numFmt = INT_FMT
  brandTotalRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
  brandTotalRow.getCell(3).numFmt = INT_FMT
  brandTotalRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' }
  brandTotalRow.getCell(4).numFmt = CURRENCY_FMT
  brandTotalRow.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' }
  brandTotalRow.getCell(5).numFmt = CURRENCY_FMT
  brandTotalRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' }
  brandTotalRow.getCell(6).numFmt = CURRENCY_FMT
  brandTotalRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' }
  brandTotalRow.getCell(7).numFmt = PCT_FMT
  brandTotalRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' }
  curRow++

  // --- SEKSI 2: PENJUALAN PER KATEGORI PRODUK ---
  const catMap = new Map<string, { category: string; qty: number; omset: number; hpp: number; laba: number }>()
  transactions.forEach((tx) => {
    tx.items.forEach((it) => {
      const b = inferProductBrand(it)
      if (brandFilter !== 'ALL' && b !== brandFilter) return
      const prod = products.find((p) => p.id === it.productId)
      const cat = (prod?.category || 'Lainnya').toUpperCase()
      const unitCost = it.buyPrice ?? prod?.buyPrice ?? 0
      const itemHpp = unitCost * it.qty
      const entry = catMap.get(cat) || { category: cat, qty: 0, omset: 0, hpp: 0, laba: 0 }
      entry.qty += it.qty
      entry.omset += it.subtotal
      entry.hpp += itemHpp
      entry.laba += it.subtotal - itemHpp
      catMap.set(cat, entry)
    })
  })
  const categoryList = Array.from(catMap.values()).sort((a, b) => b.omset - a.omset)
  const catTotalOmset = categoryList.reduce((s, c) => s + c.omset, 0)
  const catTotalQty = categoryList.reduce((s, c) => s + c.qty, 0)
  const catTotalHpp = categoryList.reduce((s, c) => s + c.hpp, 0)
  const catTotalLaba = categoryList.reduce((s, c) => s + c.laba, 0)

  curRow++
  styleSectionHeader(ws1, curRow, 7, '2. PENJUALAN PER KATEGORI PRODUK')
  curRow++

  const catHead = ws1.getRow(curRow)
  catHead.getCell(1).value = 'Kategori Produk'
  ws1.mergeCells(curRow, 2, curRow, 3)
  catHead.getCell(2).value = 'Qty Terjual'
  catHead.getCell(4).value = 'Omzet (Rp)'
  catHead.getCell(5).value = 'HPP (Rp)'
  catHead.getCell(6).value = 'Profit (Rp)'
  catHead.getCell(7).value = 'Kontribusi'
  styleTableHeader(catHead, 7)
  curRow++

  if (categoryList.length === 0) {
    ws1.mergeCells(curRow, 1, curRow, 7)
    const emptyR = ws1.getRow(curRow)
    emptyR.getCell(1).value = 'Belum ada penjualan kategori pada periode ini.'
    styleDataRow(emptyR, 7, false)
    emptyR.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
    curRow++
  } else {
    categoryList.forEach((c, idx) => {
      const r = ws1.getRow(curRow)
      r.getCell(1).value = c.category
      ws1.mergeCells(curRow, 2, curRow, 3)
      r.getCell(2).value = c.qty
      r.getCell(4).value = c.omset
      r.getCell(5).value = c.hpp
      r.getCell(6).value = c.laba
      r.getCell(7).value = catTotalOmset > 0 ? c.omset / catTotalOmset : 0
      styleDataRow(r, 7, idx % 2 === 1)
      r.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }
      r.getCell(2).numFmt = '#,##0" porsi"'
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
      ;[4, 5, 6].forEach((col) => {
        r.getCell(col).numFmt = CURRENCY_FMT
        r.getCell(col).alignment = { vertical: 'middle', horizontal: 'right' }
      })
      r.getCell(7).numFmt = PCT_FMT
      r.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' }
      curRow++
    })

    const catTotRow = ws1.getRow(curRow)
    catTotRow.getCell(1).value = 'TOTAL KATEGORI'
    ws1.mergeCells(curRow, 2, curRow, 3)
    catTotRow.getCell(2).value = catTotalQty
    catTotRow.getCell(4).value = catTotalOmset
    catTotRow.getCell(5).value = catTotalHpp
    catTotRow.getCell(6).value = catTotalLaba
    catTotRow.getCell(7).value = catTotalOmset > 0 ? 1 : 0
    styleTotalRow(catTotRow, 7)
    catTotRow.getCell(2).numFmt = '#,##0" porsi"'
    catTotRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
    ;[4, 5, 6].forEach((col) => {
      catTotRow.getCell(col).numFmt = CURRENCY_FMT
      catTotRow.getCell(col).alignment = { vertical: 'middle', horizontal: 'right' }
    })
    catTotRow.getCell(7).numFmt = PCT_FMT
    catTotRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' }
    curRow++
  }

  // --- SEKSI 3: REKAP METODE PEMBAYARAN (TUTUP KASIR) ---
  curRow++
  styleSectionHeader(ws1, curRow, 7, '3. REKAP METODE PEMBAYARAN (REKONSILIASI TUTUP KASIR)')
  curRow++

  const pmHead = ws1.getRow(curRow)
  pmHead.getCell(1).value = 'Metode Pembayaran'
  pmHead.getCell(2).value = 'Jumlah Nota'
  ws1.mergeCells(curRow, 3, curRow, 5)
  pmHead.getCell(3).value = 'Total Nominal (Rp)'
  ws1.mergeCells(curRow, 6, curRow, 7)
  pmHead.getCell(6).value = 'Proporsi (%)'
  styleTableHeader(pmHead, 7)
  curRow++

  const pmTotalTrx = paymentBreakdown.reduce((s, p) => s + p.count, 0)
  const pmTotalAmt = paymentBreakdown.reduce((s, p) => s + p.total, 0)

  paymentBreakdown.forEach((pm, idx) => {
    const r = ws1.getRow(curRow)
    r.getCell(1).value = pm.method
    r.getCell(2).value = pm.count
    ws1.mergeCells(curRow, 3, curRow, 5)
    r.getCell(3).value = pm.total
    ws1.mergeCells(curRow, 6, curRow, 7)
    r.getCell(6).value = pmTotalAmt > 0 ? pm.total / pmTotalAmt : 0
    styleDataRow(r, 7, idx % 2 === 1)
    r.getCell(1).font = { name: 'Calibri', size: 10, bold: pm.count > 0, color: { argb: pm.count > 0 ? 'FF0F172A' : 'FF94A3B8' } }
    r.getCell(2).numFmt = INT_FMT
    r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(3).numFmt = CURRENCY_FMT
    r.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' }
    r.getCell(6).numFmt = PCT_FMT
    r.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' }
    curRow++
  })

  const pmTotalRow = ws1.getRow(curRow)
  pmTotalRow.getCell(1).value = 'TOTAL PENERIMAAN'
  pmTotalRow.getCell(2).value = pmTotalTrx
  ws1.mergeCells(curRow, 3, curRow, 5)
  pmTotalRow.getCell(3).value = pmTotalAmt
  ws1.mergeCells(curRow, 6, curRow, 7)
  pmTotalRow.getCell(6).value = pmTotalAmt > 0 ? 1 : 0
  styleTotalRow(pmTotalRow, 7)
  pmTotalRow.getCell(2).numFmt = INT_FMT
  pmTotalRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
  pmTotalRow.getCell(3).numFmt = CURRENCY_FMT
  pmTotalRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' }
  pmTotalRow.getCell(6).numFmt = PCT_FMT
  pmTotalRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' }
  curRow++

  // --- SEKSI 4: REKAP PENJUALAN PER KASIR / KARYAWAN ---
  const cashierMap = new Map<string, { name: string; trx: number; qty: number; omset: number }>()
  transactions.forEach((tx) => {
    const key = (tx.cashierName || 'Kasir').trim()
    const entry = cashierMap.get(key) || { name: key, trx: 0, qty: 0, omset: 0 }
    entry.trx += 1
    entry.qty += tx.items.reduce((s, it) => s + it.qty, 0)
    entry.omset += tx.total
    cashierMap.set(key, entry)
  })
  const cashierList = Array.from(cashierMap.values()).sort((a, b) => b.omset - a.omset)

  curRow++
  styleSectionHeader(ws1, curRow, 7, '4. REKAP PENJUALAN PER KASIR / KARYAWAN')
  curRow++

  const csHead = ws1.getRow(curRow)
  csHead.getCell(1).value = 'Nama Kasir / Karyawan'
  csHead.getCell(2).value = 'Jumlah Nota'
  csHead.getCell(3).value = 'Total Porsi'
  ws1.mergeCells(curRow, 4, curRow, 5)
  csHead.getCell(4).value = 'Total Omzet (Rp)'
  csHead.getCell(6).value = 'Rata-rata / Nota'
  csHead.getCell(7).value = 'Kontribusi'
  styleTableHeader(csHead, 7)
  curRow++

  const cashierTotalOmset = cashierList.reduce((s, c) => s + c.omset, 0)
  if (cashierList.length === 0) {
    ws1.mergeCells(curRow, 1, curRow, 7)
    const emptyR = ws1.getRow(curRow)
    emptyR.getCell(1).value = 'Belum ada data transaksi kasir pada periode ini.'
    styleDataRow(emptyR, 7, false)
    emptyR.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
    emptyR.getCell(1).font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF94A3B8' } }
    curRow++
  } else {
    cashierList.forEach((c, idx) => {
      const r = ws1.getRow(curRow)
      r.getCell(1).value = c.name
      r.getCell(2).value = c.trx
      r.getCell(3).value = c.qty
      ws1.mergeCells(curRow, 4, curRow, 5)
      r.getCell(4).value = c.omset
      r.getCell(6).value = c.trx > 0 ? Math.round(c.omset / c.trx) : 0
      r.getCell(7).value = cashierTotalOmset > 0 ? c.omset / cashierTotalOmset : 0
      styleDataRow(r, 7, idx % 2 === 1)
      r.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }
      r.getCell(2).numFmt = INT_FMT
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
      r.getCell(3).numFmt = INT_FMT
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' }
      r.getCell(4).numFmt = CURRENCY_FMT
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' }
      r.getCell(6).numFmt = CURRENCY_FMT
      r.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' }
      r.getCell(7).numFmt = PCT_FMT
      r.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' }
      curRow++
    })
  }

  // --- SEKSI 5: DISTRIBUSI JAM RAMAI (ANALISA SHIFT) ---
  const shiftSlots = [
    { label: 'Pagi (08:00 – 12:00)', minH: 0, maxH: 12, trx: 0, qty: 0, omset: 0 },
    { label: 'Siang (12:00 – 16:00)', minH: 12, maxH: 16, trx: 0, qty: 0, omset: 0 },
    { label: 'Sore (16:00 – 20:00)', minH: 16, maxH: 20, trx: 0, qty: 0, omset: 0 },
    { label: 'Malam (20:00 – 24:00)', minH: 20, maxH: 24, trx: 0, qty: 0, omset: 0 },
  ]
  transactions.forEach((tx) => {
    const h = new Date(tx.date).getHours()
    const slot = shiftSlots.find((s) => h >= s.minH && h < s.maxH) || shiftSlots[0]
    slot.trx += 1
    slot.qty += tx.items.reduce((acc, it) => acc + it.qty, 0)
    slot.omset += tx.total
  })
  const slotTotalOmset = shiftSlots.reduce((s, sl) => s + sl.omset, 0)

  curRow++
  styleSectionHeader(ws1, curRow, 7, '5. DISTRIBUSI JAM RAMAI (ANALISA WAKTU PENJUALAN)')
  curRow++

  const slHead = ws1.getRow(curRow)
  slHead.getCell(1).value = 'Rentang Waktu'
  slHead.getCell(2).value = 'Jumlah Nota'
  slHead.getCell(3).value = 'Total Porsi'
  ws1.mergeCells(curRow, 4, curRow, 6)
  slHead.getCell(4).value = 'Total Omzet (Rp)'
  slHead.getCell(7).value = 'Proporsi'
  styleTableHeader(slHead, 7)
  curRow++

  shiftSlots.forEach((sl, idx) => {
    const r = ws1.getRow(curRow)
    r.getCell(1).value = sl.label
    r.getCell(2).value = sl.trx
    r.getCell(3).value = sl.qty
    ws1.mergeCells(curRow, 4, curRow, 6)
    r.getCell(4).value = sl.omset
    r.getCell(7).value = slotTotalOmset > 0 ? sl.omset / slotTotalOmset : 0
    styleDataRow(r, 7, idx % 2 === 1)
    r.getCell(2).numFmt = INT_FMT
    r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(3).numFmt = INT_FMT
    r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(4).numFmt = CURRENCY_FMT
    r.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' }
    r.getCell(7).numFmt = PCT_FMT
    r.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' }
    curRow++
  })

  // --- SEKSI 6: TOP 5 MENU TERLARIS ---
  if (bestSellers.length > 0) {
    curRow++
    styleSectionHeader(ws1, curRow, 7, '6. TOP 5 MENU TERLARIS')
    curRow++

    const t5Head = ws1.getRow(curRow)
    t5Head.getCell(1).value = 'Nama Menu'
    t5Head.getCell(2).value = 'Brand'
    t5Head.getCell(3).value = 'Qty Terjual'
    ws1.mergeCells(curRow, 4, curRow, 6)
    t5Head.getCell(4).value = 'Total Omzet (Rp)'
    t5Head.getCell(7).value = 'Kontribusi'
    styleTableHeader(t5Head, 7)
    curRow++

    const top5List = bestSellers.slice(0, 5)
    top5List.forEach((m, idx) => {
      const r = ws1.getRow(curRow)
      r.getCell(1).value = `${idx + 1}. ${m.name}`
      r.getCell(2).value = m.brand
      r.getCell(3).value = m.qty
      ws1.mergeCells(curRow, 4, curRow, 6)
      r.getCell(4).value = m.omset
      r.getCell(7).value = summary.omset > 0 ? m.omset / summary.omset : 0
      styleDataRow(r, 7, idx % 2 === 1)
      r.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
      r.getCell(2).font = {
        name: 'Calibri',
        size: 10,
        bold: true,
        color: { argb: m.brand === 'JEDA' ? 'FF92400E' : 'FF047857' },
      }
      r.getCell(3).numFmt = '#,##0" porsi"'
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' }
      r.getCell(4).numFmt = CURRENCY_FMT
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' }
      r.getCell(7).numFmt = PCT_FMT
      r.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' }
      curRow++
    })
  }

  // Blok Tanda Tangan
  curRow += 2
  ws1.mergeCells(curRow, 1, curRow, 2)
  ws1.getCell(curRow, 1).value = 'Disiapkan Oleh (Kasir / Staf),'
  ws1.getCell(curRow, 1).alignment = { horizontal: 'center' }
  ws1.getCell(curRow, 1).font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } }

  ws1.mergeCells(curRow, 5, curRow, 7)
  ws1.getCell(curRow, 5).value = 'Mengetahui / Menyetujui (Owner),'
  ws1.getCell(curRow, 5).alignment = { horizontal: 'center' }
  ws1.getCell(curRow, 5).font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } }

  curRow += 3
  ws1.mergeCells(curRow, 1, curRow, 2)
  ws1.getCell(curRow, 1).value = `( ${preparedBy} )`
  ws1.getCell(curRow, 1).alignment = { horizontal: 'center' }
  ws1.getCell(curRow, 1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }

  ws1.mergeCells(curRow, 5, curRow, 7)
  ws1.getCell(curRow, 5).value = `( Owner — ${bizName} )`
  ws1.getCell(curRow, 5).alignment = { horizontal: 'center' }
  ws1.getCell(curRow, 5).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }

  // =========================================================================
  // SHEET 2: RINGKASAN PER NOTA
  // =========================================================================
  const wsNota = wb.addWorksheet('Ringkasan Per Nota', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  wsNota.columns = [
    { width: 6 },
    { width: 18 },
    { width: 20 },
    { width: 20 },
    { width: 20 },
    { width: 13 },
    { width: 16 },
    { width: 11 },
    { width: 17 },
    { width: 14 },
    { width: 17 },
    { width: 17 },
  ]
  applySheetBanner(
    wsNota,
    12,
    `RINGKASAN PER NOTA — ${bizName}`,
    `Periode: ${periodLabel}  •  Total ${transactions.length} nota  •  Diekspor: ${exportedAt}`
  )

  const notaHead = wsNota.getRow(4)
  notaHead.values = [
    'No',
    'No. Nota',
    'Tanggal & Waktu',
    'Kasir',
    'Pelanggan',
    'Tipe Pesanan',
    'Metode Bayar',
    'Total Porsi',
    'Subtotal (Rp)',
    'Diskon (Rp)',
    'Total Bayar (Rp)',
    'Laba Kotor (Rp)',
  ]
  styleTableHeader(notaHead, 12)
  wsNota.autoFilter = { from: 'A4', to: 'L4' }

  let sumNotaQty = 0
  let sumNotaSub = 0
  let sumNotaDisc = 0
  let sumNotaTot = 0
  let sumNotaLaba = 0

  transactions.forEach((tx, i) => {
    const qty = tx.items.reduce((s, it) => s + it.qty, 0)
    const laba = tx.grossProfit ?? tx.total - (tx.totalCost ?? 0)
    sumNotaQty += qty
    sumNotaSub += tx.subtotal
    sumNotaDisc += tx.discount
    sumNotaTot += tx.total
    sumNotaLaba += laba

    const r = wsNota.addRow([
      i + 1,
      tx.invoiceNo,
      formatDateTime(tx.date),
      tx.cashierName || '-',
      tx.customerName || 'Umum',
      tx.orderType || 'Dine In',
      tx.paymentMethod,
      qty,
      tx.subtotal,
      tx.discount,
      tx.total,
      laba,
    ])
    styleDataRow(r, 12, i % 2 === 1)
    r.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }
    r.getCell(6).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(8).numFmt = INT_FMT
    r.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' }
    ;[9, 10, 11, 12].forEach((c) => {
      r.getCell(c).numFmt = CURRENCY_FMT
      r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' }
    })
    r.getCell(11).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF047857' } }
  })

  const notaTotRow = wsNota.addRow([
    '',
    'TOTAL',
    `${transactions.length} Nota`,
    '',
    '',
    '',
    '',
    sumNotaQty,
    sumNotaSub,
    sumNotaDisc,
    sumNotaTot,
    sumNotaLaba,
  ])
  styleTotalRow(notaTotRow, 12)
  notaTotRow.getCell(8).numFmt = INT_FMT
  notaTotRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' }
  ;[9, 10, 11, 12].forEach((c) => {
    notaTotRow.getCell(c).numFmt = CURRENCY_FMT
    notaTotRow.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' }
  })

  // =========================================================================
  // SHEET 3: MENU TERLARIS
  // =========================================================================
  const wsTop = wb.addWorksheet('Menu Terlaris', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  wsTop.columns = [
    { width: 12 },
    { width: 14 },
    { width: 34 },
    { width: 16 },
    { width: 20 },
    { width: 15 },
  ]
  applySheetBanner(
    wsTop,
    6,
    `PERINGKAT MENU TERLARIS — ${bizName}`,
    `Periode: ${periodLabel}  •  Brand: ${brandLabel}  •  Diekspor: ${exportedAt}`
  )

  const topHead = wsTop.getRow(4)
  topHead.values = ['Peringkat', 'Brand', 'Nama Menu', 'Qty Terjual', 'Total Omzet (Rp)', 'Kontribusi']
  styleTableHeader(topHead, 6)
  wsTop.autoFilter = { from: 'A4', to: 'F4' }

  const topTotalQty = bestSellers.reduce((s, b) => s + b.qty, 0)
  const topTotalOmset = bestSellers.reduce((s, b) => s + b.omset, 0)

  bestSellers.forEach((b, idx) => {
    const r = wsTop.addRow([
      `#${idx + 1}`,
      b.brand,
      b.name,
      b.qty,
      b.omset,
      topTotalOmset > 0 ? b.omset / topTotalOmset : 0,
    ])
    styleDataRow(r, 6, idx % 2 === 1)
    r.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF047857' } }
    r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(2).font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: b.brand === 'JEDA' ? 'FF92400E' : 'FF047857' },
    }
    r.getCell(2).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: b.brand === 'JEDA' ? 'FFFEF3C7' : 'FFD1FAE5' },
    }
    r.getCell(3).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }
    r.getCell(4).numFmt = '#,##0" porsi"'
    r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(5).numFmt = CURRENCY_FMT
    r.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' }
    r.getCell(6).numFmt = PCT_FMT
    r.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' }
  })

  const topTotRow = wsTop.addRow([
    'TOTAL',
    '',
    `${bestSellers.length} Menu`,
    topTotalQty,
    topTotalOmset,
    topTotalOmset > 0 ? 1 : 0,
  ])
  styleTotalRow(topTotRow, 6)
  topTotRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
  topTotRow.getCell(4).numFmt = '#,##0" porsi"'
  topTotRow.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' }
  topTotRow.getCell(5).numFmt = CURRENCY_FMT
  topTotRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' }
  topTotRow.getCell(6).numFmt = PCT_FMT
  topTotRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' }

  // =========================================================================
  // SHEET 4: DETAIL PER TRANSAKSI (RAPI, ANGKA NUMERIK ASLI, KOLOM KATEGORI)
  // =========================================================================
  const wsDetail = wb.addWorksheet('Detail Per Transaksi', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  wsDetail.columns = [
    { width: 6 },
    { width: 19 },
    { width: 17 },
    { width: 11 },
    { width: 18 },
    { width: 32 },
    { width: 8 },
    { width: 10 },
    { width: 16 },
    { width: 17 },
    { width: 16 },
    { width: 17 },
    { width: 13 },
    { width: 15 },
    { width: 18 },
    { width: 18 },
  ]
  applySheetBanner(
    wsDetail,
    16,
    `LAPORAN PENJUALAN DETAIL PER TRANSAKSI — ${bizName}`,
    `Periode: ${periodLabel}  •  Brand: ${brandLabel}  •  Diekspor: ${exportedAt}`
  )

  const detHead = wsDetail.getRow(4)
  detHead.values = [
    'No',
    'Tanggal & Waktu',
    'No. Transaksi',
    'Brand',
    'Kategori',
    'Nama Produk',
    'Qty',
    'Satuan',
    'Harga',
    'Subtotal',
    'HPP',
    'Profit',
    'Tipe',
    'Metode Bayar',
    'Kasir',
    'Pelanggan',
  ]
  styleTableHeader(detHead, 16)
  wsDetail.autoFilter = { from: 'A4', to: 'P4' }

  let detIdx = 0
  let detSumQty = 0
  let detSumSub = 0
  let detSumHpp = 0
  let detSumLaba = 0

  transactions.forEach((tx) => {
    tx.items.forEach((it) => {
      const b = inferProductBrand(it)
      if (brandFilter !== 'ALL' && b !== brandFilter) return
      const prod = products.find((p) => p.id === it.productId)
      const unitCost = it.buyPrice ?? prod?.buyPrice ?? 0
      const totalHpp = unitCost * it.qty
      const laba = it.subtotal - totalHpp

      detSumQty += it.qty
      detSumSub += it.subtotal
      detSumHpp += totalHpp
      detSumLaba += laba

      const r = wsDetail.addRow([
        detIdx + 1,
        formatDateTime(tx.date),
        tx.invoiceNo,
        b,
        (prod?.category || '-').toUpperCase(),
        it.name,
        it.qty,
        prod?.unit || 'Porsi',
        it.price,
        it.subtotal,
        totalHpp,
        laba,
        tx.orderType || 'Dine In',
        tx.paymentMethod,
        tx.cashierName || '-',
        tx.customerName || 'Umum',
      ])
      styleDataRow(r, 16, detIdx % 2 === 1)
      r.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' }
      r.getCell(4).font = {
        name: 'Calibri',
        size: 10,
        bold: true,
        color: { argb: b === 'JEDA' ? 'FF92400E' : 'FF047857' },
      }
      r.getCell(6).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }
      r.getCell(7).numFmt = INT_FMT
      r.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' }
      r.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' }
      ;[9, 10, 11, 12].forEach((c) => {
        r.getCell(c).numFmt = CURRENCY_FMT
        r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' }
      })
      r.getCell(12).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF047857' } }
      r.getCell(13).alignment = { vertical: 'middle', horizontal: 'center' }
      r.getCell(14).alignment = { vertical: 'middle', horizontal: 'center' }
      detIdx++
    })
  })

  const detTotRow = wsDetail.addRow([
    '',
    'TOTAL',
    `${detIdx} Item`,
    '',
    '',
    '',
    detSumQty,
    '',
    '',
    detSumSub,
    detSumHpp,
    detSumLaba,
    '',
    '',
    '',
    '',
  ])
  styleTotalRow(detTotRow, 16)
  detTotRow.getCell(7).numFmt = INT_FMT
  detTotRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' }
  ;[10, 11, 12].forEach((c) => {
    detTotRow.getCell(c).numFmt = CURRENCY_FMT
    detTotRow.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' }
  })

  // Download file .xlsx ke browser
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const brandSlug = brandFilter === 'ALL' ? 'semua' : brandFilter.toLowerCase()
  a.href = url
  a.download = `Laporan-Penjualan-Heejoo-Jeda-${brandSlug}-${periodSlug}.xlsx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}

/**
 * Export Laporan Penjualan PDF Format A4 Profesional lengkap dengan Logo
 */
export function exportPosReportPdfA4(params: PosReportExportParams) {
  const {
    settings,
    periodLabel,
    brandFilter,
    preparedBy,
    summary,
    heejooSummary,
    jedaSummary,
    heejooShare,
    jedaShare,
    paymentBreakdown,
    bestSellers,
    transactions,
  } = params

  const logoUrl = `${window.location.origin}/icon-heejoo-jeda.png`
  const printedAt = formatDateTime(new Date().toISOString())
  const marginPct = summary.omset > 0 ? Math.round((summary.laba / summary.omset) * 100) : 0
  const brandLabel = brandFilter === 'ALL' ? 'Gabungan (HEEJOO + JEDA)' : `Khusus ${brandFilter}`

  const pmRowsHtml = paymentBreakdown
    .map(
      (pm) => `
      <tr>
        <td>${escapeHtml(pm.method)}</td>
        <td class="num center">${pm.count} nota</td>
        <td class="num right bold">${formatRupiah(pm.total)}</td>
      </tr>`
    )
    .join('')

  const topRowsHtml =
    bestSellers.length > 0
      ? bestSellers
          .map(
            (b, i) => `
        <tr>
          <td class="center bold">${i + 1}</td>
          <td>
            <span class="badge ${b.brand === 'HEEJOO' ? 'badge-hj' : 'badge-jd'}">${b.brand}</span>
            <span class="bold">${escapeHtml(b.name)}</span>
          </td>
          <td class="num center">${b.qty}</td>
          <td class="num right bold">${formatRupiah(b.omset)}</td>
        </tr>`
          )
          .join('')
      : `<tr><td colspan="4" class="center muted">Belum ada data penjualan.</td></tr>`

  const txRowsHtml =
    transactions.length > 0
      ? transactions
          .map((tx, idx) => {
            const brands = Array.from(new Set(tx.items.map((it) => inferProductBrand(it))))
            const brandBadges = brands
              .map(
                (b) =>
                  `<span class="badge ${b === 'HEEJOO' ? 'badge-hj' : 'badge-jd'}">${b}</span>`
              )
              .join(' ')
            const itemsSummary = tx.items
              .map((it) => `${escapeHtml(it.name)} (${it.qty}x)`)
              .join(', ')
            return `
        <tr>
          <td class="center muted">${idx + 1}</td>
          <td>
            <div class="bold">${escapeHtml(tx.invoiceNo)}</div>
            <div class="sub">${escapeHtml(formatDateTime(tx.date))}</div>
          </td>
          <td>${brandBadges}</td>
          <td>
            <div class="items-cell">${itemsSummary}</div>
            <div class="sub">${escapeHtml(tx.customerName || 'Pelanggan Umum')} • Kasir: ${escapeHtml(tx.cashierName || '-')}</div>
          </td>
          <td class="center">${escapeHtml(tx.paymentMethod)}</td>
          <td class="num right bold">${formatRupiah(tx.total)}</td>
        </tr>`
          })
          .join('')
      : `<tr><td colspan="6" class="center muted" style="padding:18px;">Tidak ada transaksi pada periode ini.</td></tr>`

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Penjualan A4 — Heejoo Jeda (${escapeHtml(periodLabel)})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 14mm 16mm 14mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #fff;
      margin: 0;
      padding: 0;
      font-size: 10.5px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .page { max-width: 190mm; margin: 0 auto; }

    /* Header Kop Surat */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 12px;
      border-bottom: 2.5px solid #007d85;
      margin-bottom: 16px;
    }
    .header-left { display: flex; align-items: center; gap: 12px; }
    .logo {
      width: 54px;
      height: 54px;
      object-fit: contain;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      padding: 4px;
      background: #f8fafc;
    }
    .brand-title { font-size: 18px; font-weight: 800; color: #0f172a; letter-spacing: -0.3px; }
    .brand-sub { font-size: 10px; color: #475569; margin-top: 2px; }
    .header-right { text-align: right; }
    .doc-badge {
      display: inline-block;
      background: #007d85;
      color: #fff;
      font-weight: 800;
      font-size: 10px;
      letter-spacing: 0.6px;
      padding: 4px 10px;
      border-radius: 999px;
      text-transform: uppercase;
    }
    .doc-meta { font-size: 10px; color: #475569; margin-top: 5px; }
    .doc-meta strong { color: #0f172a; }

    /* KPI Strip */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 14px;
    }
    .kpi-card {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .kpi-card.primary {
      background: #ecfdf5;
      border-color: #a7f3d0;
    }
    .kpi-label { font-size: 9px; text-transform: uppercase; font-weight: 700; color: #64748b; letter-spacing: 0.4px; }
    .kpi-value { font-size: 15px; font-weight: 800; color: #0f172a; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .kpi-card.primary .kpi-value { color: #047857; }
    .kpi-sub { font-size: 9px; color: #64748b; margin-top: 2px; }

    /* Brand Split */
    .brand-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
    }
    .brand-card {
      border-radius: 10px;
      padding: 10px 12px;
      border: 1px solid #e2e8f0;
    }
    .brand-card.hj { background: #ecfdf5; border-color: #a7f3d0; }
    .brand-card.jd { background: #fffbeb; border-color: #fde68a; }
    .brand-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .brand-pill { font-size: 9px; font-weight: 800; padding: 2px 8px; border-radius: 999px; color: #fff; }
    .brand-pill.hj { background: #059669; }
    .brand-pill.jd { background: #d97706; }
    .brand-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .bm-label { font-size: 8.5px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .bm-val { font-size: 11.5px; font-weight: 800; color: #0f172a; margin-top: 2px; font-variant-numeric: tabular-nums; }

    /* Two-column tables */
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 16px;
    }
    .section-title {
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #0f172a;
      margin: 0 0 6px 0;
      padding-left: 8px;
      border-left: 3px solid #007d85;
    }

    /* Tables */
    table { width: 100%; border-collapse: collapse; font-size: 9.8px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th {
      background: #0f172a;
      color: #fff;
      font-weight: 700;
      text-align: left;
      padding: 6px 8px;
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    td {
      padding: 6px 8px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .tfoot-row td {
      background: #ecfdf5 !important;
      font-weight: 800;
      border-top: 1.5px solid #059669;
      border-bottom: 1.5px solid #059669;
      color: #047857;
    }

    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .right { text-align: right; }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .muted { color: #64748b; }
    .sub { font-size: 8.5px; color: #64748b; margin-top: 1px; }
    .items-cell { line-height: 1.35; }

    .badge {
      display: inline-block;
      font-size: 8px;
      font-weight: 800;
      padding: 1px 5px;
      border-radius: 4px;
      margin-right: 3px;
    }
    .badge-hj { background: #d1fae5; color: #047857; border: 1px solid #a7f3d0; }
    .badge-jd { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }

    /* Signature & Footer */
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      margin-top: 24px;
      break-inside: avoid;
    }
    .sig-box { text-align: center; font-size: 10px; color: #334155; }
    .sig-space { height: 52px; }
    .sig-line { border-top: 1px solid #94a3b8; width: 170px; margin: 0 auto 4px; }
    .footer-note {
      margin-top: 18px;
      padding-top: 8px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="page">
    <!-- KOP LAPORAN -->
    <div class="header">
      <div class="header-left">
        <img src="${logoUrl}" alt="Logo Heejoo Jeda" class="logo" />
        <div>
          <div class="brand-title">Heejoo Jeda</div>
          <div class="brand-sub">${escapeHtml(settings.businessAddress || 'KOMPLEK KOMODO GYM')} • ${escapeHtml(settings.businessPhone || '085236266156')}</div>
          <div class="brand-sub">TIA BUSINESS HUB — Laporan Penjualan Resmi</div>
        </div>
      </div>
      <div class="header-right">
        <span class="doc-badge">Laporan Penjualan (A4)</span>
        <div class="doc-meta">Periode: <strong>${escapeHtml(periodLabel)}</strong></div>
        <div class="doc-meta">Brand: <strong>${escapeHtml(brandLabel)}</strong></div>
      </div>
    </div>

    <!-- KPI UTAMA -->
    <div class="kpi-grid">
      <div class="kpi-card primary">
        <div class="kpi-label">Total Omzet</div>
        <div class="kpi-value">${formatRupiah(summary.omset)}</div>
        <div class="kpi-sub">${summary.trxCount} transaksi • ${summary.qty} porsi</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total HPP</div>
        <div class="kpi-value">${formatRupiah(summary.hpp)}</div>
        <div class="kpi-sub">Biaya pokok penjualan</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Laba Kotor</div>
        <div class="kpi-value">${formatRupiah(summary.laba)}</div>
        <div class="kpi-sub">Margin ${marginPct}%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Rata-Rata / Nota</div>
        <div class="kpi-value">${formatRupiah(summary.trxCount > 0 ? Math.round(summary.omset / summary.trxCount) : 0)}</div>
        <div class="kpi-sub">Nilai keranjang rata-rata</div>
      </div>
    </div>

    <!-- PERBANDINGAN BRAND -->
    <div class="brand-grid">
      <div class="brand-card hj">
        <div class="brand-head">
          <span class="brand-pill hj">BRAND HEEJOO</span>
          <span class="bold" style="color:#047857;font-size:10px;">Kontribusi ${heejooShare}%</span>
        </div>
        <div class="brand-metrics">
          <div><div class="bm-label">Omzet</div><div class="bm-val">${formatRupiah(heejooSummary.omset)}</div></div>
          <div><div class="bm-label">Transaksi / Porsi</div><div class="bm-val">${heejooSummary.trxCount} / ${heejooSummary.qty}</div></div>
          <div><div class="bm-label">Laba Kotor</div><div class="bm-val" style="color:#047857;">${formatRupiah(heejooSummary.laba)}</div></div>
        </div>
      </div>
      <div class="brand-card jd">
        <div class="brand-head">
          <span class="brand-pill jd">BRAND JEDA</span>
          <span class="bold" style="color:#b45309;font-size:10px;">Kontribusi ${jedaShare}%</span>
        </div>
        <div class="brand-metrics">
          <div><div class="bm-label">Omzet</div><div class="bm-val">${formatRupiah(jedaSummary.omset)}</div></div>
          <div><div class="bm-label">Transaksi / Porsi</div><div class="bm-val">${jedaSummary.trxCount} / ${jedaSummary.qty}</div></div>
          <div><div class="bm-label">Laba Kotor</div><div class="bm-val" style="color:#b45309;">${formatRupiah(jedaSummary.laba)}</div></div>
        </div>
      </div>
    </div>

    <!-- REKAP PEMBAYARAN & MENU TERLARIS -->
    <div class="two-col">
      <div>
        <h3 class="section-title">Rekap Metode Pembayaran (Tutup Kasir)</h3>
        <table>
          <thead>
            <tr>
              <th>Metode</th>
              <th class="center">Jumlah</th>
              <th class="right">Nominal</th>
            </tr>
          </thead>
          <tbody>
            ${pmRowsHtml}
            <tr class="tfoot-row">
              <td>Total</td>
              <td class="num center">${summary.trxCount} nota</td>
              <td class="num right">${formatRupiah(summary.omset)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div>
        <h3 class="section-title">Top 5 Menu Terlaris</h3>
        <table>
          <thead>
            <tr>
              <th class="center" style="width:24px;">#</th>
              <th>Menu</th>
              <th class="center">Qty</th>
              <th class="right">Omzet</th>
            </tr>
          </thead>
          <tbody>
            ${topRowsHtml}
          </tbody>
        </table>
      </div>
    </div>

    <!-- RINCIAN TRANSAKSI -->
    <h3 class="section-title">Rincian Riwayat Transaksi (${transactions.length} Nota)</h3>
    <table>
      <thead>
        <tr>
          <th class="center" style="width:26px;">No</th>
          <th style="width:105px;">Nota &amp; Waktu</th>
          <th style="width:72px;">Brand</th>
          <th>Detail Pesanan &amp; Pelanggan</th>
          <th class="center" style="width:75px;">Metode</th>
          <th class="right" style="width:88px;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${txRowsHtml}
        <tr class="tfoot-row">
          <td colspan="5" class="right">TOTAL KESELURUHAN</td>
          <td class="num right">${formatRupiah(summary.omset)}</td>
        </tr>
      </tbody>
    </table>

    <!-- TANDA TANGAN -->
    <div class="signatures">
      <div class="sig-box">
        <div>Disiapkan oleh,</div>
        <div class="sig-space"></div>
        <div class="sig-line"></div>
        <div class="bold">${escapeHtml(preparedBy)}</div>
        <div class="muted">Kasir / Staf Operasional</div>
      </div>
      <div class="sig-box">
        <div>Mengetahui / Menyetujui,</div>
        <div class="sig-space"></div>
        <div class="sig-line"></div>
        <div class="bold">Owner — Heejoo Jeda</div>
        <div class="muted">Pimpinan Usaha</div>
      </div>
    </div>

    <div class="footer-note">
      <span>Dokumen dihasilkan otomatis oleh TIA BUSINESS HUB</span>
      <span>Dicetak: ${escapeHtml(printedAt)}</span>
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 350);
    };
  </script>
</body>
</html>`

  const win = window.open('', '_blank', 'width=920,height=1000')
  if (!win) {
    alert('Popup diblokir browser. Izinkan popup untuk menyimpan/mencetak Laporan PDF A4.')
    return
  }
  win.document.open()
  win.document.write(html)
  win.document.close()
}
