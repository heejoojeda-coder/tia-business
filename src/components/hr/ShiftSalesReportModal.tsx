import React, { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Clock,
  Copy,
  FileDown,
  FileText,
  MessageCircle,
  Moon,
  RefreshCw,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { Employee } from '../../types'
import { formatDate, formatRupiah, getTodayISO } from '../../utils/format'
import {
  buildShiftWhatsAppText,
  computeShiftSalesSummary,
  detectIsLastShiftOfDay,
} from '../../utils/shiftReport'
import {
  downloadPdfFile,
  generateShiftReportPdfFile,
  shareReportWithPdfToWhatsApp,
} from '../../utils/shiftReportPdf'
import { btnSecondary, Modal } from '../ui'

interface ShiftSalesReportModalProps {
  open: boolean
  employee?: Employee | null
  dateISO?: string
  checkIn?: string
  checkOut?: string
  closeLabel?: string
  onClose: () => void
}

const STORAGE_LAST_WA_KEY = 'yulitiani_hub_last_wa_phone_v1'

function loadSavedWaPhone(fallback: string): string {
  try {
    const saved = localStorage.getItem(STORAGE_LAST_WA_KEY)
    if (saved && saved.trim()) return saved.trim()
  } catch {
    // ignore
  }
  return fallback
}

export const ShiftSalesReportModal: React.FC<ShiftSalesReportModalProps> = ({
  open,
  employee,
  dateISO = getTodayISO(),
  checkIn,
  checkOut,
  closeLabel = 'Selesai',
  onClose,
}) => {
  const { db, session, syncStatus, syncNow } = useApp()
  const [scope, setScope] = useState<'employee' | 'outlet'>('employee')
  const [waPhone, setWaPhone] = useState<string>(() =>
    loadSavedWaPhone(db.settings.businessPhone || '')
  )
  const [copied, setCopied] = useState(false)
  const [includeDailyReport, setIncludeDailyReport] = useState(false)
  const [sendingWa, setSendingWa] = useState(false)
  const [actionFeedback, setActionFeedback] = useState<string | null>(null)
  const isCloudMode = Boolean(
    session && (session.mode === 'google' || session.mode === 'password')
  )

  const empSummary = useMemo(
    () =>
      computeShiftSalesSummary(
        db.posTransactions,
        dateISO,
        'employee',
        employee,
        db.users
      ),
    [db.posTransactions, dateISO, employee, db.users]
  )

  const outletSummary = useMemo(
    () => computeShiftSalesSummary(db.posTransactions, dateISO, 'outlet', null, db.users),
    [db.posTransactions, dateISO, db.users]
  )

  const lastShiftInfo = useMemo(
    () =>
      detectIsLastShiftOfDay({
        employee,
        dateISO,
        checkOut,
        schedules: db.shiftSchedules,
        attendances: db.attendance,
      }),
    [employee, dateISO, checkOut, db.shiftSchedules, db.attendance]
  )

  // Inisialisasi state hanya saat modal dibuka (tidak me-reset pilihan user saat auto-sync selesai)
  useEffect(() => {
    if (!open) return
    setWaPhone(loadSavedWaPhone(db.settings.businessPhone || ''))
    setCopied(false)
    setActionFeedback(null)
    setIncludeDailyReport(lastShiftInfo.isLastShift)
    if (!employee || (empSummary.trxCount === 0 && outletSummary.trxCount > 0)) {
      setScope('outlet')
    } else {
      setScope('employee')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Auto-sync transaksi terbaru dari Google Sheets saat modal laporan shift dibuka
  useEffect(() => {
    if (open && isCloudMode) {
      syncNow().catch(() => {
        // biarkan pakai data lokal terakhir jika offline
      })
    }
  }, [open, isCloudMode])

  const handleWaPhoneChange = (val: string) => {
    setWaPhone(val)
    try {
      const trimmed = val.trim()
      if (trimmed) {
        localStorage.setItem(STORAGE_LAST_WA_KEY, trimmed)
      } else {
        localStorage.removeItem(STORAGE_LAST_WA_KEY)
      }
    } catch {
      // ignore
    }
  }

  const activeSummary = scope === 'employee' ? empSummary : outletSummary
  const displayName = employee?.name || session?.user.name || 'Karyawan'
  const businessName = db.settings.businessName || 'HEEJOO X JEDA'

  // Saat shift terakhir (atau toggle aktif), sertakan Rekap 1 Hari Penuh (hindari duplikasi jika scope sudah 'outlet')
  const effectiveDailySummary =
    includeDailyReport && scope !== 'outlet' ? outletSummary : null

  const waText = useMemo(
    () =>
      buildShiftWhatsAppText({
        businessName,
        employeeName: displayName,
        dateISO,
        checkIn,
        checkOut,
        shiftLabel: lastShiftInfo.shiftLabel,
        summary: activeSummary,
        dailySummary: effectiveDailySummary,
      }),
    [
      businessName,
      displayName,
      dateISO,
      checkIn,
      checkOut,
      lastShiftInfo.shiftLabel,
      activeSummary,
      effectiveDailySummary,
    ]
  )

  const buildPdf = () =>
    generateShiftReportPdfFile({
      businessName,
      businessAddress: db.settings.businessAddress,
      businessPhone: db.settings.businessPhone,
      employeeName: displayName,
      dateISO,
      checkIn,
      checkOut,
      shiftLabel: lastShiftInfo.shiftLabel,
      shiftSummary: activeSummary,
      dailySummary: effectiveDailySummary,
    })

  const handleDownloadPdf = () => {
    const file = buildPdf()
    downloadPdfFile(file)
    setActionFeedback(`File PDF "${file.name}" berhasil diunduh.`)
  }

  const handleSendWhatsAppWithPdf = async () => {
    if (sendingWa) return
    setSendingWa(true)
    setActionFeedback(null)
    try {
      const file = buildPdf()
      const res = await shareReportWithPdfToWhatsApp({
        file,
        text: waText,
        title: includeDailyReport
          ? `Laporan Shift & Harian — ${formatDate(dateISO)}`
          : `Laporan Shift — ${formatDate(dateISO)}`,
        phone: waPhone,
      })
      if (res.method === 'native-share') {
        setActionFeedback(
          `File PDF "${res.fileName}" & teks laporan dibagikan (teks juga tersalin di clipboard jika perlu ditempel).`
        )
      } else if (res.method === 'download-and-wa') {
        setActionFeedback(
          `PDF "${res.fileName}" sudah diunduh otomatis & WhatsApp dibuka. Silakan lampirkan file PDF tersebut di chat.`
        )
      }
    } finally {
      setSendingWa(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(waText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback ignore
    }
  }

  const activePayments = activeSummary.paymentBreakdown.filter((p) => p.count > 0 || p.total > 0)
  const dailyPayments = outletSummary.paymentBreakdown.filter((p) => p.count > 0 || p.total > 0)

  return (
    <Modal open={open} title="Laporan Penjualan Selesai Shift" onClose={onClose} wide>
      <div className="space-y-4">
        {/* Info Shift + Toggle Cakupan */}
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-extrabold text-emerald-950">{displayName}</span>
              <span className="px-2 py-0.5 rounded-full bg-white/85 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                {lastShiftInfo.shiftLabel}
              </span>
            </div>
            <div className="text-xs text-emerald-800 flex items-center gap-1.5 mt-0.5">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {formatDate(dateISO)} • Shift {checkIn || '--:--'} s/d {checkOut || '--:--'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
            {isCloudMode && (
              <button
                type="button"
                onClick={() => syncNow()}
                disabled={syncStatus === 'syncing'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-100/60 border border-emerald-200 text-[11px] font-bold text-emerald-800 cursor-pointer disabled:opacity-60"
                title="Ambil transaksi terbaru dari Google Sheets agar rekap 100% akurat"
              >
                <RefreshCw
                  className={`w-3 h-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                <span>{syncStatus === 'syncing' ? 'Sinkron...' : 'Perbarui Data'}</span>
              </button>
            )}
            {employee && (
              <div className="inline-flex bg-white p-1 rounded-xl border border-emerald-200">
                <button
                  type="button"
                  onClick={() => setScope('employee')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                    scope === 'employee'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <User className="w-3 h-3" />
                  <span>Shift Saya ({empSummary.trxCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScope('outlet')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                    scope === 'outlet'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Store className="w-3 h-3" />
                  <span>Total Outlet ({outletSummary.trxCount})</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Toggle Otomatis Shift Terakhir -> Sertakan Laporan 1 Hari Penuh */}
        <label
          className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${
            includeDailyReport
              ? 'bg-teal-50/90 border-teal-300'
              : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70'
          }`}
        >
          <input
            type="checkbox"
            checked={includeDailyReport}
            onChange={(e) => setIncludeDailyReport(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded accent-[#007D85] shrink-0 cursor-pointer"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Moon className="w-3.5 h-3.5 text-[#007D85] shrink-0" />
              <span className="text-xs font-extrabold text-slate-900">
                Sertakan Laporan Rekap 1 Hari Penuh (Shift Terakhir)
              </span>
              {lastShiftInfo.isLastShift && (
                <span className="px-2 py-0.5 rounded-full bg-[#007D85] text-white text-[9.5px] font-bold">
                  Terdeteksi Shift Terakhir
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
              {lastShiftInfo.reason}. Teks WA dan file PDF akan memuat laporan shift ini ditambah
              total rekap penjualan outlet 1 hari penuh.
            </p>
          </div>
        </label>

        {/* KPI Ringkas Shift */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <div className="col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Total Omzet {scope === 'employee' ? 'Shift' : 'Outlet'}
            </div>
            <div className="mds-numeric text-lg font-extrabold text-emerald-700 mt-0.5">
              {formatRupiah(activeSummary.totalOmset)}
            </div>
            <div className="text-[11px] text-slate-500">
              {activeSummary.trxCount} transaksi • {activeSummary.itemsSold} item
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
            <div className="text-[10px] font-bold uppercase text-emerald-700">Omzet HEEJOO</div>
            <div className="mds-numeric text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 truncate">
              {formatRupiah(activeSummary.heejooOmset)}
            </div>
            <div className="text-[11px] text-emerald-700">{activeSummary.heejooQty} porsi</div>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200">
            <div className="text-[10px] font-bold uppercase text-amber-800">Omzet JEDA</div>
            <div className="mds-numeric text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 truncate">
              {formatRupiah(activeSummary.jedaOmset)}
            </div>
            <div className="text-[11px] text-amber-800">{activeSummary.jedaQty} porsi</div>
          </div>
        </div>

        {/* Rincian Metode Pembayaran & Top Menu Shift */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="text-xs font-bold text-slate-900">Rincian Metode Pembayaran Shift</div>
            {activePayments.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center">
                Belum ada transaksi tercatat.
              </div>
            ) : (
              <div className="space-y-1.5 text-xs">
                {activePayments.map((p) => (
                  <div
                    key={p.method}
                    className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-slate-700 font-medium">
                      {p.method}{' '}
                      <span className="text-[10px] text-slate-400">({p.count} trx)</span>
                    </span>
                    <span className="mds-numeric font-bold text-slate-900">
                      {formatRupiah(p.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
              <span>Menu Terlaris Shift</span>
            </div>
            {activeSummary.topMenus.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center">
                Belum ada menu terjual.
              </div>
            ) : (
              <div className="space-y-1.5 text-xs">
                {activeSummary.topMenus.map((m, idx) => (
                  <div
                    key={m.name}
                    className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-slate-700 truncate">
                      {idx + 1}. <strong>{m.name}</strong> ({m.qty}x)
                    </span>
                    <span className="mds-numeric font-bold text-emerald-700 shrink-0">
                      {formatRupiah(m.omset)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Kartu Tambahan: Rekap Penjualan 1 Hari Penuh (Tampil saat Shift Terakhir aktif) */}
        {includeDailyReport && (
          <div className="p-4 rounded-2xl bg-gradient-to-br from-teal-50/90 to-emerald-50/70 border border-teal-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#007D85]" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#007D85]">
                  Rekap Penjualan 1 Hari Penuh (Total Outlet)
                </span>
              </div>
              <span className="mds-numeric text-xs font-bold text-slate-600">
                {outletSummary.trxCount} trx • {outletSummary.itemsSold} porsi
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 rounded-xl bg-white/90 border border-teal-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Omzet 1 Hari</div>
                <div className="mds-numeric text-xs sm:text-sm font-extrabold text-[#047857] mt-0.5 truncate">
                  {formatRupiah(outletSummary.totalOmset)}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/90 border border-teal-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Laba Kotor</div>
                <div className="mds-numeric text-xs sm:text-sm font-extrabold text-[#007D85] mt-0.5 truncate">
                  {formatRupiah(outletSummary.grossProfit)}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/90 border border-emerald-100">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">HEEJOO</div>
                <div className="mds-numeric text-xs font-extrabold text-slate-800 mt-0.5 truncate">
                  {formatRupiah(outletSummary.heejooOmset)}
                </div>
                <div className="text-[10px] text-emerald-700">{outletSummary.heejooQty} porsi</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/90 border border-amber-100">
                <div className="text-[10px] font-bold text-amber-800 uppercase">JEDA</div>
                <div className="mds-numeric text-xs font-extrabold text-slate-800 mt-0.5 truncate">
                  {formatRupiah(outletSummary.jedaOmset)}
                </div>
                <div className="text-[10px] text-amber-800">{outletSummary.jedaQty} porsi</div>
              </div>
            </div>

            {dailyPayments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {dailyPayments.map((p) => (
                  <span
                    key={p.method}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-teal-200/80 text-[10.5px] font-semibold text-slate-700"
                  >
                    <span>{p.method}:</span>
                    <strong className="mds-numeric text-slate-900">{formatRupiah(p.total)}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Kirim Laporan ke WhatsApp + File PDF */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                <span>Kirim Laporan WA + Lampiran File PDF</span>
              </div>
              <div className="text-[11px] text-slate-500">
                File PDF otomatis dibuat ({includeDailyReport ? 'Laporan Shift + Rekap 1 Hari' : 'Laporan Shift'}).
              </div>
            </div>
            <input
              type="tel"
              value={waPhone}
              onChange={(e) => handleWaPhoneChange(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="px-3 py-2 sm:py-1.5 text-xs bg-white border border-slate-300 rounded-xl w-full sm:w-44 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {actionFeedback && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
              {actionFeedback}
            </div>
          )}

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className={`${btnSecondary} w-full sm:w-auto`}
            >
              <FileDown className="w-3.5 h-3.5 text-rose-600" />
              <span>Unduh PDF</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className={`${btnSecondary} w-full sm:w-auto`}
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Tersalin!' : 'Salin Teks'}</span>
            </button>
            <button
              type="button"
              disabled={sendingWa}
              onClick={handleSendWhatsAppWithPdf}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl bg-[#25D366] hover:bg-[#1fb857] text-white text-xs font-extrabold cursor-pointer shadow-xs disabled:opacity-60"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{sendingWa ? 'Menyiapkan PDF...' : 'Kirim WA + PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              <span>{closeLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
