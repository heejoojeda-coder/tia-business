import * as XLSX from 'xlsx'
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

/**
 * Export Laporan Penjualan ke file Excel (.xlsx) multi-sheet:
 * 1. Ringkasan  2. Menu Terlaris  3. Detail Transaksi
 */
export function exportPosReportExcel(params: PosReportExportParams) {
  const {
    settings,
    periodLabel,
    periodSlug,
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
    products,
  } = params

  const wb = XLSX.utils.book_new()
  const marginPct = summary.omset > 0 ? Math.round((summary.laba / summary.omset) * 100) : 0

  // === SHEET 1: RINGKASAN ===
  const ringkasanRows: (string | number)[][] = [
    ['LAPORAN PENJUALAN — HEEJOO JEDA'],
    ['Alamat', settings.businessAddress || 'KOMPLEK KOMODO GYM'],
    ['Telepon', settings.businessPhone || '085236266156'],
    ['Periode', periodLabel],
    ['Filter Brand', brandFilter === 'ALL' ? 'Gabungan (HEEJOO + JEDA)' : brandFilter],
    ['Dicetak Oleh', preparedBy],
    ['Waktu Export', formatDateTime(new Date().toISOString())],
    [],
    ['RINGKASAN UTAMA', 'NILAI'],
    ['Total Transaksi (Nota)', summary.trxCount],
    ['Total Item Terjual (Porsi)', summary.qty],
    ['Total Omzet (Rp)', summary.omset],
    ['Total HPP (Rp)', summary.hpp],
    ['Laba Kotor (Rp)', summary.laba],
    ['Margin Laba Kotor (%)', `${marginPct}%`],
    [],
    ['PERBANDINGAN BRAND', 'TRANSAKSI', 'PORSI', 'OMZET (Rp)', 'HPP (Rp)', 'LABA KOTOR (Rp)', 'KONTRIBUSI'],
    [
      'HEEJOO',
      heejooSummary.trxCount,
      heejooSummary.qty,
      heejooSummary.omset,
      heejooSummary.hpp,
      heejooSummary.laba,
      `${heejooShare}%`,
    ],
    [
      'JEDA',
      jedaSummary.trxCount,
      jedaSummary.qty,
      jedaSummary.omset,
      jedaSummary.hpp,
      jedaSummary.laba,
      `${jedaShare}%`,
    ],
    [],
    ['REKAP METODE PEMBAYARAN (TUTUP KASIR)', 'JUMLAH TRANSAKSI', 'TOTAL NOMINAL (Rp)'],
    ...paymentBreakdown.map((pm) => [pm.method, pm.count, pm.total]),
  ]

  const wsSummary = XLSX.utils.aoa_to_sheet(ringkasanRows)
  wsSummary['!cols'] = [
    { wch: 36 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 14 },
  ]
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan')

  // === SHEET 2: MENU TERLARIS ===
  const topRows: (string | number)[][] = [
    ['Peringkat', 'Brand', 'Nama Menu', 'Qty Terjual', 'Total Omzet (Rp)'],
    ...bestSellers.map((b, idx) => [idx + 1, b.brand, b.name, b.qty, b.omset]),
  ]
  const wsTop = XLSX.utils.aoa_to_sheet(topRows)
  wsTop['!cols'] = [{ wch: 12 }, { wch: 12 }, { wch: 32 }, { wch: 14 }, { wch: 20 }]
  XLSX.utils.book_append_sheet(wb, wsTop, 'Menu Terlaris')

  // === SHEET 3: DETAIL TRANSAKSI ===
  const detailRows: (string | number)[][] = [
    [
      'No Nota',
      'Waktu',
      'Brand',
      'Menu',
      'Qty',
      'Harga Satuan (Rp)',
      'Subtotal (Rp)',
      'Total HPP (Rp)',
      'Laba Kotor (Rp)',
      'Tipe Pesanan',
      'Meja',
      'Metode Bayar',
      'Kasir',
      'Pelanggan',
    ],
  ]

  transactions.forEach((tx) => {
    tx.items.forEach((it) => {
      const b = inferProductBrand(it)
      if (brandFilter !== 'ALL' && b !== brandFilter) return
      const prod = products.find((p) => p.id === it.productId)
      const unitCost = it.buyPrice ?? prod?.buyPrice ?? 0
      const totalHpp = unitCost * it.qty
      detailRows.push([
        tx.invoiceNo,
        formatDateTime(tx.date),
        b,
        it.name,
        it.qty,
        it.price,
        it.subtotal,
        totalHpp,
        it.subtotal - totalHpp,
        tx.orderType || 'Dine In',
        tx.tableNumber || '-',
        tx.paymentMethod,
        tx.cashierName,
        tx.customerName,
      ])
    })
  })

  const wsDetail = XLSX.utils.aoa_to_sheet(detailRows)
  wsDetail['!cols'] = [
    { wch: 16 },
    { wch: 20 },
    { wch: 10 },
    { wch: 28 },
    { wch: 8 },
    { wch: 16 },
    { wch: 16 },
    { wch: 15 },
    { wch: 16 },
    { wch: 13 },
    { wch: 8 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
  ]
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Detail Transaksi')

  const brandSlug = brandFilter === 'ALL' ? 'semua' : brandFilter.toLowerCase()
  XLSX.writeFile(wb, `laporan-penjualan-heejoo-jeda-${brandSlug}-${periodSlug}.xlsx`)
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
