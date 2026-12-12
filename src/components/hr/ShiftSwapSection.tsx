import React, { useMemo, useState } from 'react'
import { ArrowLeftRight, Check, Plus, ShieldCheck, Trash2, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { ApprovalStatus, Employee, ShiftCode, ShiftSwapRequest } from '../../types'
import { formatDate, getTodayISO } from '../../utils/format'
import { ALL_SHIFT_CODES, getEmployeeShiftForDate, SHIFT_DEFINITIONS } from '../../utils/shifts'
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from '../ui'

interface ShiftSwapSectionProps {
  onlyEmployee?: Employee | null
  onNotice?: (msg: string) => void
}

const STATUS_BADGE: Record<ApprovalStatus, string> = {
  Menunggu: 'bg-amber-50 text-amber-700 border border-amber-200',
  Disetujui: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Ditolak: 'bg-rose-50 text-rose-700 border border-rose-200',
}

export const ShiftSwapSection: React.FC<ShiftSwapSectionProps> = ({ onlyEmployee, onNotice }) => {
  const {
    db,
    session,
    createShiftSwapRequest,
    reviewShiftSwapRequest,
    deleteShiftSwapRequest,
  } = useApp()

  const isOwner = session?.user.role === 'owner'
  const activeEmployees = useMemo(
    () => db.employees.filter((e) => e.status !== 'Nonaktif'),
    [db.employees]
  )
  const schedules = db.shiftSchedules || []
  const allSwaps = db.shiftSwapRequests || []

  const visibleSwaps = useMemo(() => {
    const list = onlyEmployee
      ? allSwaps.filter(
          (s) =>
            s.requesterEmployeeId === onlyEmployee.id || s.targetEmployeeId === onlyEmployee.id
        )
      : allSwaps
    return [...list].sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''))
  }, [allSwaps, onlyEmployee])

  const pendingCount = visibleSwaps.filter((s) => s.status === 'Menunggu').length

  // Create Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [reqEmpId, setReqEmpId] = useState(onlyEmployee?.id || activeEmployees[0]?.id || '')
  const [reqDate, setReqDate] = useState(getTodayISO())
  const [reqShift, setReqShift] = useState<ShiftCode>('PAGI')
  const [targetEmpId, setTargetEmpId] = useState('')
  const [targetDate, setTargetDate] = useState(getTodayISO())
  const [targetShift, setTargetShift] = useState<ShiftCode>('MIDDLE')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Owner Review Modal state
  const [reviewTarget, setReviewTarget] = useState<{
    req: ShiftSwapRequest
    decision: 'Disetujui' | 'Ditolak'
  } | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [reviewing, setReviewing] = useState(false)

  const empName = (id: string) => db.employees.find((e) => e.id === id)?.name || '-'

  const syncShiftFromSchedule = (
    empId: string,
    dateISO: string,
    setter: (s: ShiftCode) => void,
    fallback: ShiftCode
  ) => {
    const found = getEmployeeShiftForDate(schedules, empId, dateISO)
    setter(found ? found.code : fallback)
  }

  const openCreateModal = () => {
    const defaultReq = onlyEmployee?.id || activeEmployees[0]?.id || ''
    const defaultTarget = activeEmployees.find((e) => e.id !== defaultReq)?.id || ''
    const today = getTodayISO()
    setReqEmpId(defaultReq)
    setReqDate(today)
    setTargetEmpId(defaultTarget)
    setTargetDate(today)
    syncShiftFromSchedule(defaultReq, today, setReqShift, 'PAGI')
    syncShiftFromSchedule(defaultTarget, today, setTargetShift, 'MIDDLE')
    setReason('')
    setModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reqEmpId || !targetEmpId) {
      onNotice?.('Pilih pemohon dan rekan kerja yang akan ditukar shift-nya.')
      return
    }
    setSubmitting(true)
    try {
      await createShiftSwapRequest({
        requesterEmployeeId: reqEmpId,
        requesterDate: reqDate,
        requesterShift: reqShift,
        targetEmployeeId: targetEmpId,
        targetDate,
        targetShift,
        reason: reason.trim(),
      })
      setModalOpen(false)
      onNotice?.('Pengajuan pertukaran shift berhasil dikirim. Menunggu persetujuan Owner.')
    } catch (err) {
      onNotice?.(err instanceof Error ? err.message : 'Gagal mengirim pengajuan tukar shift.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewTarget) return
    setReviewing(true)
    try {
      await reviewShiftSwapRequest(reviewTarget.req.id, reviewTarget.decision, reviewNote)
      setReviewTarget(null)
      setReviewNote('')
      onNotice?.(
        reviewTarget.decision === 'Disetujui'
          ? 'Pertukaran shift disetujui Owner & jadwal kedua karyawan otomatis ditukar.'
          : 'Pengajuan pertukaran shift ditolak oleh Owner.'
      )
    } catch (err) {
      onNotice?.(err instanceof Error ? err.message : 'Gagal memproses persetujuan.')
    } finally {
      setReviewing(false)
    }
  }

  const targetCandidates = activeEmployees.filter((e) => e.id !== reqEmpId)

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center flex-wrap gap-2">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Pengajuan Pertukaran Shift</span>
            </h3>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-extrabold">
                {pendingCount} Menunggu Owner
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
            Karyawan dapat mengajukan tukar shift dengan rekan kerja; jadwal otomatis bertukar saat
            disetujui Owner.
          </p>
        </div>

        <button
          type="button"
          disabled={activeEmployees.length < 2}
          onClick={openCreateModal}
          className={`${btnPrimary} w-full sm:w-auto justify-center shrink-0`}
          title={
            activeEmployees.length < 2
              ? 'Minimal dibutuhkan 2 karyawan aktif untuk tukar shift'
              : 'Ajukan pertukaran shift'
          }
        >
          <Plus className="w-4 h-4" />
          <span>Ajukan Tukar Shift</span>
        </button>
      </div>

      {!isOwner && pendingCount > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Pengajuan pertukaran shift yang berstatus <strong>Menunggu Owner</strong> akan otomatis
            memperbarui jadwal kedua karyawan setelah disetujui Owner.
          </span>
        </div>
      )}

      {visibleSwaps.length === 0 ? (
        <div className="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          Belum ada pengajuan pertukaran shift.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {visibleSwaps.map((sw) => {
            const reqDef = SHIFT_DEFINITIONS[sw.requesterShift] || SHIFT_DEFINITIONS.PAGI
            const tgtDef = SHIFT_DEFINITIONS[sw.targetShift] || SHIFT_DEFINITIONS.MIDDLE
            return (
              <div
                key={sw.id}
                className="p-3.5 bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-extrabold text-slate-900">
                      {empName(sw.requesterEmployeeId)}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${reqDef.badgeCls}`}>
                      {reqDef.shortLabel} • {formatDate(sw.requesterDate)}
                    </span>
                    <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-extrabold text-slate-900">
                      {empName(sw.targetEmployeeId)}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${tgtDef.badgeCls}`}>
                      {tgtDef.shortLabel} • {formatDate(sw.targetDate)}
                    </span>
                  </div>
                  <div className="text-slate-600">Alasan: {sw.reason || '-'}</div>
                  {sw.reviewNote && (
                    <div className="text-[11px] text-indigo-700">
                      Catatan Owner: {sw.reviewNote}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="text-right">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE[sw.status]}`}
                    >
                      {sw.status === 'Menunggu' ? 'Menunggu Owner' : sw.status}
                    </span>
                    {sw.reviewedBy && (
                      <div className="text-[10px] text-slate-400 mt-0.5">oleh {sw.reviewedBy}</div>
                    )}
                  </div>

                  {isOwner && sw.status === 'Menunggu' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewTarget({ req: sw, decision: 'Disetujui' })
                          setReviewNote('')
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewTarget({ req: sw, decision: 'Ditolak' })
                          setReviewNote('')
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Tolak
                      </button>
                    </>
                  )}

                  {(isOwner ||
                    (sw.status === 'Menunggu' &&
                      (!onlyEmployee || sw.requesterEmployeeId === onlyEmployee.id))) && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm('Hapus pengajuan pertukaran shift ini?')) {
                          try {
                            await deleteShiftSwapRequest(sw.id)
                            onNotice?.('Pengajuan pertukaran shift dihapus.')
                          } catch (err) {
                            onNotice?.(err instanceof Error ? err.message : 'Gagal menghapus.')
                          }
                        }
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                      title="Hapus pengajuan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Ajukan Tukar Shift */}
      <Modal
        open={modalOpen}
        title="Form Pengajuan Pertukaran Shift"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Pihak 1: Pemohon */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="text-[11px] font-extrabold text-slate-700 uppercase">
              1. Jadwal Anda (Pemohon)
            </div>
            {!onlyEmployee && (
              <Field label="Karyawan Pemohon">
                <select
                  required
                  value={reqEmpId}
                  onChange={(e) => {
                    const nextEmp = e.target.value
                    setReqEmpId(nextEmp)
                    syncShiftFromSchedule(nextEmp, reqDate, setReqShift, 'PAGI')
                    if (nextEmp === targetEmpId) {
                      const alt = activeEmployees.find((x) => x.id !== nextEmp)?.id || ''
                      setTargetEmpId(alt)
                      syncShiftFromSchedule(alt, targetDate, setTargetShift, 'MIDDLE')
                    }
                  }}
                  className={inputCls}
                >
                  {activeEmployees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Tanggal Shift Anda">
                <input
                  type="date"
                  required
                  value={reqDate}
                  onChange={(e) => {
                    setReqDate(e.target.value)
                    setTargetDate(e.target.value)
                    syncShiftFromSchedule(reqEmpId, e.target.value, setReqShift, 'PAGI')
                    syncShiftFromSchedule(targetEmpId, e.target.value, setTargetShift, 'MIDDLE')
                  }}
                  className={inputCls}
                />
              </Field>
              <Field label="Shift Anda Saat Ini">
                <select
                  value={reqShift}
                  onChange={(e) => setReqShift(e.target.value as ShiftCode)}
                  className={inputCls}
                >
                  {ALL_SHIFT_CODES.map((c) => (
                    <option key={c} value={c}>
                      {SHIFT_DEFINITIONS[c].label} ({SHIFT_DEFINITIONS[c].timeRange})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>

          {/* Pihak 2: Rekan Kerja */}
          <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
            <div className="text-[11px] font-extrabold text-emerald-800 uppercase">
              2. Ditukar Dengan Rekan Kerja
            </div>
            <Field label="Pilih Rekan Kerja">
              <select
                required
                value={targetEmpId}
                onChange={(e) => {
                  setTargetEmpId(e.target.value)
                  syncShiftFromSchedule(e.target.value, targetDate, setTargetShift, 'MIDDLE')
                }}
                className={inputCls}
              >
                <option value="">-- Pilih rekan kerja --</option>
                {targetCandidates.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {e.position}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Tanggal Shift Rekan">
                <input
                  type="date"
                  required
                  value={targetDate}
                  onChange={(e) => {
                    setTargetDate(e.target.value)
                    syncShiftFromSchedule(targetEmpId, e.target.value, setTargetShift, 'MIDDLE')
                  }}
                  className={inputCls}
                />
              </Field>
              <Field label="Shift Rekan Saat Ini">
                <select
                  value={targetShift}
                  onChange={(e) => setTargetShift(e.target.value as ShiftCode)}
                  className={inputCls}
                >
                  {ALL_SHIFT_CODES.map((c) => (
                    <option key={c} value={c}>
                      {SHIFT_DEFINITIONS[c].label} ({SHIFT_DEFINITIONS[c].timeRange})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>

          <Field label="Alasan Pertukaran Shift">
            <textarea
              required
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Ada keperluan keluarga pagi hari, sudah konfirmasi dengan rekan..."
              className={inputCls}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              Batal
            </button>
            <button type="submit" disabled={submitting} className={btnPrimary}>
              {submitting ? 'Mengirim...' : 'Kirim Pengajuan Tukar Shift'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Approval Owner */}
      <Modal
        open={Boolean(reviewTarget)}
        title={
          reviewTarget?.decision === 'Disetujui'
            ? 'Setujui Pertukaran Shift'
            : 'Tolak Pertukaran Shift'
        }
        onClose={() => setReviewTarget(null)}
      >
        {reviewTarget && (
          <form onSubmit={handleConfirmReview} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-900">
                {empName(reviewTarget.req.requesterEmployeeId)} (
                {(SHIFT_DEFINITIONS[reviewTarget.req.requesterShift] || SHIFT_DEFINITIONS.PAGI).shortLabel} •{' '}
                {formatDate(reviewTarget.req.requesterDate)}) ⇄{' '}
                {empName(reviewTarget.req.targetEmployeeId)} (
                {(SHIFT_DEFINITIONS[reviewTarget.req.targetShift] || SHIFT_DEFINITIONS.MIDDLE).shortLabel} •{' '}
                {formatDate(reviewTarget.req.targetDate)})
              </div>
              <div className="text-slate-600">Alasan: {reviewTarget.req.reason}</div>
            </div>

            {reviewTarget.decision === 'Disetujui' && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                Jika disetujui, jadwal shift kedua karyawan akan <strong>otomatis ditukar</strong>{' '}
                di tabel Jadwal Shift dan langsung berlaku untuk validasi jam Clock In/Out.
              </div>
            )}

            <Field label="Catatan Owner (Opsional)">
              <textarea
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Tambahkan catatan persetujuan atau alasan penolakan..."
                className={inputCls}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setReviewTarget(null)} className={btnSecondary}>
                Batal
              </button>
              <button
                type="submit"
                disabled={reviewing}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  reviewTarget.decision === 'Disetujui'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {reviewing
                  ? 'Memproses...'
                  : reviewTarget.decision === 'Disetujui'
                  ? 'Ya, Setujui & Tukar Shift'
                  : 'Ya, Tolak Pengajuan'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
