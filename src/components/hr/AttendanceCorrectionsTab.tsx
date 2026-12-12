import React, { useMemo, useState } from 'react'
import { ArrowRight, Check, FileEdit, Plus, ShieldCheck, Trash2, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import {
  ApprovalStatus,
  AttendanceCorrectionRequest,
  AttendanceStatus,
  Employee,
} from '../../types'
import { formatDate, getTodayISO } from '../../utils/format'
import { resolveEmployeeSchedule } from '../../utils/workSchedule'
import { btnPrimary, btnSecondary, Field, inputCls, Modal, StatCard } from '../ui'

interface AttendanceCorrectionsTabProps {
  activeEmployees: Employee[]
  onNotice: (msg: string) => void
}

const ATT_STATUSES: AttendanceStatus[] = ['Hadir', 'Terlambat', 'Izin', 'Cuti', 'Sakit', 'Alpha']

const STATUS_BADGE: Record<ApprovalStatus, string> = {
  Menunggu: 'bg-amber-50 text-amber-700 border border-amber-200',
  Disetujui: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Ditolak: 'bg-rose-50 text-rose-700 border border-rose-200',
}

export const AttendanceCorrectionsTab: React.FC<AttendanceCorrectionsTabProps> = ({
  activeEmployees,
  onNotice,
}) => {
  const {
    db,
    session,
    createAttendanceCorrection,
    reviewAttendanceCorrection,
    deleteAttendanceCorrection,
  } = useApp()
  const isOwner = session?.user.role === 'owner'
  const corrections = db.attendanceCorrections || []

  const [filterStatus, setFilterStatus] = useState<'Semua' | ApprovalStatus>('Semua')
  const [modalOpen, setModalOpen] = useState(false)
  const [employeeId, setEmployeeId] = useState(activeEmployees[0]?.id || '')
  const [date, setDate] = useState(getTodayISO())
  const [requestedCheckIn, setRequestedCheckIn] = useState('08:00')
  const [requestedCheckOut, setRequestedCheckOut] = useState('17:00')
  const [requestedStatus, setRequestedStatus] = useState<AttendanceStatus>('Hadir')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Review Modal (Owner)
  const [reviewTarget, setReviewTarget] = useState<{
    req: AttendanceCorrectionRequest
    decision: 'Disetujui' | 'Ditolak'
  } | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [reviewing, setReviewing] = useState(false)

  const empName = (id: string) => db.employees.find((e) => e.id === id)?.name || '-'
  const empPos = (id: string) => db.employees.find((e) => e.id === id)?.position || ''

  const existingAttendance = useMemo(
    () => db.attendance.find((a) => a.employeeId === employeeId && a.date === date),
    [db.attendance, employeeId, date]
  )

  const filtered = useMemo(() => {
    return corrections
      .filter((r) => (filterStatus === 'Semua' ? true : r.status === filterStatus))
      .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''))
  }, [corrections, filterStatus])

  const counts = useMemo(
    () => ({
      total: corrections.length,
      pending: corrections.filter((r) => r.status === 'Menunggu').length,
      approved: corrections.filter((r) => r.status === 'Disetujui').length,
      rejected: corrections.filter((r) => r.status === 'Ditolak').length,
    }),
    [corrections]
  )

  const syncFormWithExisting = (empId: string, d: string) => {
    const rec = db.attendance.find((a) => a.employeeId === empId && a.date === d)
    const emp = db.employees.find((e) => e.id === empId)
    const sch = resolveEmployeeSchedule(emp, db.settings.attendanceSettings, db.shiftSchedules, d)
    setRequestedCheckIn(rec?.checkIn || sch.workStartTime)
    setRequestedCheckOut(rec?.checkOut || sch.workEndTime)
    setRequestedStatus(rec?.status || 'Hadir')
  }

  const openCreateModal = () => {
    const defaultEmp = activeEmployees[0]?.id || ''
    const today = getTodayISO()
    setEmployeeId(defaultEmp)
    setDate(today)
    syncFormWithExisting(defaultEmp, today)
    setReason('')
    setModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!employeeId || !date) {
      onNotice('Pilih pegawai dan tanggal terlebih dahulu.')
      return
    }
    setSubmitting(true)
    try {
      await createAttendanceCorrection({
        employeeId,
        date,
        originalCheckIn: existingAttendance?.checkIn,
        originalCheckOut: existingAttendance?.checkOut,
        originalStatus: existingAttendance?.status,
        requestedCheckIn: requestedCheckIn || undefined,
        requestedCheckOut: requestedCheckOut || undefined,
        requestedStatus,
        reason: reason.trim(),
      })
      setModalOpen(false)
      onNotice('Pengajuan koreksi absen berhasil dikirim. Menunggu persetujuan Owner.')
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Gagal mengirim koreksi absen.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewTarget) return
    setReviewing(true)
    try {
      await reviewAttendanceCorrection(reviewTarget.req.id, reviewTarget.decision, reviewNote)
      setReviewTarget(null)
      setReviewNote('')
      onNotice(
        reviewTarget.decision === 'Disetujui'
          ? 'Koreksi absen disetujui Owner & data absensi otomatis diperbarui.'
          : 'Koreksi absen ditolak oleh Owner.'
      )
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Gagal memproses persetujuan.')
    } finally {
      setReviewing(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Total Koreksi" value={`${counts.total}`} />
        <StatCard label="Menunggu Approval Owner" value={`${counts.pending}`} tone="text-amber-600" />
        <StatCard label="Disetujui" value={`${counts.approved}`} tone="text-emerald-600" />
        <StatCard label="Ditolak" value={`${counts.rejected}`} tone="text-rose-600" />
      </div>

      {!isOwner && counts.pending > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Terdapat <strong>{counts.pending}</strong> pengajuan koreksi absen menunggu persetujuan.
            Hanya akun <strong>Owner</strong> yang dapat menyetujui atau menolak koreksi.
          </span>
        </div>
      )}

      <div className="premium-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['Semua', 'Menunggu', 'Disetujui', 'Ditolak'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                  filterStatus === st
                    ? 'bg-[#007D85] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <button type="button" onClick={openCreateModal} className={`${btnPrimary} w-full sm:w-auto`}>
            <Plus className="w-4 h-4" />
            <span>Ajukan Koreksi Absen</span>
          </button>
        </div>

        {/* Mobile Card List (< md) */}
        <div className="md:hidden space-y-2.5">
          {filtered.length === 0 ? (
            <div className="text-center text-slate-400 text-xs py-8">
              Belum ada pengajuan koreksi absen.
            </div>
          ) : (
            filtered.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-slate-200/85 bg-slate-50/50 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {empName(req.employeeId)}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {formatDate(req.date)} • {empPos(req.employeeId)}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${STATUS_BADGE[req.status]}`}
                  >
                    {req.status === 'Menunggu' ? 'Menunggu Owner' : req.status}
                  </span>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-between gap-2">
                    <span className="font-semibold">Semula: {req.originalStatus || 'Belum Absen'}</span>
                    <span className="mds-numeric text-slate-500">
                      {req.originalCheckIn || '--:--'} – {req.originalCheckOut || '--:--'}
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-xl bg-teal-50 text-teal-900 border border-teal-200 flex items-center justify-between gap-2">
                    <span className="font-bold">Diajukan: {req.requestedStatus}</span>
                    <span className="mds-numeric font-semibold">
                      {req.requestedCheckIn || '--:--'} – {req.requestedCheckOut || '--:--'}
                    </span>
                  </div>
                </div>

                {req.reason && (
                  <div className="text-xs text-slate-700 bg-white rounded-xl border border-slate-100 px-3 py-2">
                    {req.reason}
                  </div>
                )}
                {req.reviewNote && (
                  <div className="text-[11px] text-[#007D85] font-medium">
                    Catatan Owner: {req.reviewNote}
                  </div>
                )}

                {((isOwner && req.status === 'Menunggu') ||
                  req.status === 'Menunggu' ||
                  isOwner) && (
                  <div className="pt-2 border-t border-slate-200/70 flex items-center justify-end gap-1.5">
                    {isOwner && req.status === 'Menunggu' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget({ req, decision: 'Disetujui' })
                            setReviewNote('')
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget({ req, decision: 'Ditolak' })
                            setReviewNote('')
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Tolak
                        </button>
                      </>
                    )}
                    {(req.status === 'Menunggu' || isOwner) && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (window.confirm('Hapus pengajuan koreksi absen ini?')) {
                            try {
                              await deleteAttendanceCorrection(req.id)
                              onNotice('Pengajuan koreksi absen dihapus.')
                            } catch (err) {
                              onNotice(err instanceof Error ? err.message : 'Gagal menghapus.')
                            }
                          }
                        }}
                        className="p-2 rounded-xl text-rose-500 bg-rose-50 cursor-pointer"
                        title="Hapus pengajuan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2.5 pr-3">Pegawai &amp; Tanggal</th>
                <th className="py-2.5 px-3">Perubahan Absensi</th>
                <th className="py-2.5 px-3">Alasan Koreksi</th>
                <th className="py-2.5 px-3">Status Approval</th>
                <th className="py-2.5 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((req) => (
                <tr key={req.id}>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{empName(req.employeeId)}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatDate(req.date)} • {empPos(req.employeeId)}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <div className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600">
                        <span className="font-semibold">{req.originalStatus || 'Belum Absen'}</span>
                        <span className="ml-1.5 text-slate-500">
                          ({req.originalCheckIn || '--:--'} – {req.originalCheckOut || '--:--'})
                        </span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <div className="px-2 py-1 rounded-lg bg-teal-50 text-teal-900 border border-teal-200">
                        <span className="font-bold">{req.requestedStatus}</span>
                        <span className="ml-1.5">
                          ({req.requestedCheckIn || '--:--'} – {req.requestedCheckOut || '--:--'})
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 max-w-xs">
                    <div className="text-slate-700">{req.reason || '-'}</div>
                    {req.reviewNote && (
                      <div className="text-[11px] text-[#007D85] mt-0.5">
                        Catatan Owner: {req.reviewNote}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE[req.status]}`}
                    >
                      {req.status === 'Menunggu' ? 'Menunggu Owner' : req.status}
                    </span>
                    {req.reviewedBy && (
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        oleh {req.reviewedBy}
                      </div>
                    )}
                  </td>
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {isOwner && req.status === 'Menunggu' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewTarget({ req, decision: 'Disetujui' })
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
                              setReviewTarget({ req, decision: 'Ditolak' })
                              setReviewNote('')
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Tolak
                          </button>
                        </>
                      )}
                      {(req.status === 'Menunggu' || isOwner) && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm('Hapus pengajuan koreksi absen ini?')) {
                              try {
                                await deleteAttendanceCorrection(req.id)
                                onNotice('Pengajuan koreksi absen dihapus.')
                              } catch (err) {
                                onNotice(err instanceof Error ? err.message : 'Gagal menghapus.')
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
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-slate-400 py-8">
                    Belum ada pengajuan koreksi absen.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Ajukan Koreksi Absen */}
      <Modal
        open={modalOpen}
        title="Form Pengajuan Koreksi Absen"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Pegawai">
              <select
                required
                value={employeeId}
                onChange={(e) => {
                  setEmployeeId(e.target.value)
                  syncFormWithExisting(e.target.value, date)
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
            <Field label="Tanggal Absensi">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value)
                  syncFormWithExisting(employeeId, e.target.value)
                }}
                className={inputCls}
              />
            </Field>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
              <FileEdit className="w-3.5 h-3.5 text-slate-500" />
              <span>Data Absensi Tercatat Saat Ini ({formatDate(date)}):</span>
            </div>
            {existingAttendance ? (
              <div className="text-slate-600">
                Status: <strong>{existingAttendance.status}</strong> • Masuk:{' '}
                <strong>{existingAttendance.checkIn || '--:--'}</strong> • Pulang:{' '}
                <strong>{existingAttendance.checkOut || '--:--'}</strong>
              </div>
            ) : (
              <div className="text-slate-500 italic">Belum ada data absensi pada tanggal ini.</div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Status Koreksi">
              <select
                value={requestedStatus}
                onChange={(e) => setRequestedStatus(e.target.value as AttendanceStatus)}
                className={inputCls}
              >
                {ATT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Jam Masuk Koreksi">
              <input
                type="time"
                value={requestedCheckIn}
                onChange={(e) => setRequestedCheckIn(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Jam Pulang Koreksi">
              <input
                type="time"
                value={requestedCheckOut}
                onChange={(e) => setRequestedCheckOut(e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>

          <Field label="Alasan Koreksi">
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Lupa melakukan clock out saat tutup shift / GPS error di lokasi..."
              className={inputCls}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              Batal
            </button>
            <button type="submit" disabled={submitting} className={btnPrimary}>
              {submitting ? 'Mengirim...' : 'Kirim Koreksi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Approval Owner */}
      <Modal
        open={Boolean(reviewTarget)}
        title={
          reviewTarget?.decision === 'Disetujui'
            ? 'Setujui Koreksi Absen'
            : 'Tolak Koreksi Absen'
        }
        onClose={() => setReviewTarget(null)}
      >
        {reviewTarget && (
          <form onSubmit={handleConfirmReview} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-900">
                {empName(reviewTarget.req.employeeId)} • {formatDate(reviewTarget.req.date)}
              </div>
              <div className="text-slate-600">
                Sebelumnya: {reviewTarget.req.originalStatus || 'Belum Absen'} (
                {reviewTarget.req.originalCheckIn || '--:--'} –{' '}
                {reviewTarget.req.originalCheckOut || '--:--'})
              </div>
              <div className="text-[#007D85] font-semibold">
                Usulan Koreksi: {reviewTarget.req.requestedStatus} (
                {reviewTarget.req.requestedCheckIn || '--:--'} –{' '}
                {reviewTarget.req.requestedCheckOut || '--:--'})
              </div>
              <div className="text-slate-600">Alasan: {reviewTarget.req.reason}</div>
            </div>

            {reviewTarget.decision === 'Disetujui' && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                Jika disetujui, data absensi pegawai pada tanggal{' '}
                <strong>{formatDate(reviewTarget.req.date)}</strong> akan langsung diperbarui sesuai
                usulan koreksi di atas.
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
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className={btnSecondary}
              >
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
                  ? 'Ya, Setujui Koreksi'
                  : 'Ya, Tolak Koreksi'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
