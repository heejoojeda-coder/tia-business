import React, { useEffect, useMemo, useState } from 'react'
import { Check, Clock, Copy, MessageCircle, ShoppingBag, Store, User } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { Employee } from '../../types'
import { formatDate, formatRupiah, getTodayISO } from '../../utils/format'
import {
  buildShiftWhatsAppText,
  buildWhatsAppUrl,
  computeShiftSalesSummary,
} from '../../utils/shiftReport'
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

export const ShiftSalesReportModal: React.FC<ShiftSalesReportModalProps> = ({
  open,
  employee,
  dateISO = getTodayISO(),
  checkIn,
  checkOut,
  closeLabel = 'Selesai',
  onClose,
}) => {
  const { db, session } = useApp()
  const [scope, setScope] = useState<'employee' | 'outlet'>('employee')
  const [waPhone, setWaPhone] = useState<string>(db.settings.businessPhone || '')
  const [copied, setCopied] = useState(false)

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

  // Jika karyawan yang clock out tidak punya transaksi atas namanya sendiri tapi outlet ada transaksi, tetap mudah switch
  useEffect(() => {
    if (open) {
      setWaPhone(db.settings.businessPhone || '')
      setCopied(false)
      if (!employee || (empSummary.trxCount === 0 && outletSummary.trxCount > 0)) {
        setScope('outlet')
      } else {
        setScope('employee')
      }
    }
  }, [open, employee, empSummary.trxCount, outletSummary.trxCount, db.settings.businessPhone])

  const activeSummary = scope === 'employee' ? empSummary : outletSummary
  const displayName = employee?.name || session?.user.name || 'Karyawan'

  const waText = useMemo(
    () =>
      buildShiftWhatsAppText({
        businessName: db.settings.businessName || 'HEEJOO X JEDA',
        employeeName: displayName,
        dateISO,
        checkIn,
        checkOut,
        summary: activeSummary,
      }),
    [db.settings.businessName, displayName, dateISO, checkIn, checkOut, activeSummary]
  )

  const handleSendWhatsApp = () => {
    const url = buildWhatsAppUrl(waPhone, waText)
    window.open(url, '_blank', 'noopener,noreferrer')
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

  return (
    <Modal open={open} title="Laporan Penjualan Selesai Shift" onClose={onClose} wide>
      <div className="space-y-4">
        {/* Info Shift + Toggle Cakupan */}
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-extrabold text-emerald-950">{displayName}</div>
            <div className="text-xs text-emerald-800 flex items-center gap-1.5 mt-0.5">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {formatDate(dateISO)} • Shift {checkIn || '--:--'} s/d {checkOut || '--:--'}
              </span>
            </div>
          </div>

          {employee && (
            <div className="inline-flex bg-white p-1 rounded-xl border border-emerald-200 self-start">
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

        {/* KPI Ringkas */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-400">Total Omzet</div>
            <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
              {formatRupiah(activeSummary.totalOmset)}
            </div>
            <div className="text-[11px] text-slate-500">
              {activeSummary.trxCount} transaksi • {activeSummary.itemsSold} item
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
            <div className="text-[10px] font-bold uppercase text-emerald-700">Omzet HEEJOO</div>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              {formatRupiah(activeSummary.heejooOmset)}
            </div>
            <div className="text-[11px] text-emerald-700">{activeSummary.heejooQty} porsi terjual</div>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200">
            <div className="text-[10px] font-bold uppercase text-amber-800">Omzet JEDA</div>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              {formatRupiah(activeSummary.jedaOmset)}
            </div>
            <div className="text-[11px] text-amber-800">{activeSummary.jedaQty} porsi terjual</div>
          </div>
        </div>

        {/* Rincian Metode Pembayaran & Top Menu */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
            <div className="text-xs font-bold text-slate-900">Rincian Metode Pembayaran</div>
            {activePayments.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center">
                Belum ada transaksi tercatat.
              </div>
            ) : (
              <div className="space-y-1.5 text-xs">
                {activePayments.map((p) => (
                  <div
                    key={p.method}
                    className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-slate-700 font-medium">
                      {p.method}{' '}
                      <span className="text-[10px] text-slate-400">({p.count} trx)</span>
                    </span>
                    <span className="font-bold text-slate-900">{formatRupiah(p.total)}</span>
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
                    <span className="font-bold text-emerald-700 shrink-0">
                      {formatRupiah(m.omset)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Kirim Laporan ke WhatsApp */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900">
                Kirim Laporan Penjualan via WhatsApp
              </div>
              <div className="text-[11px] text-slate-500">
                Nomor tujuan default diambil dari nomor telepon bisnis/Owner (bisa diubah).
              </div>
            </div>
            <input
              type="tel"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl w-full sm:w-44 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={handleCopy} className={btnSecondary}>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin!' : 'Salin Teks'}</span>
            </button>
            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1fb857] text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kirim Laporan ke WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              <span>{closeLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
