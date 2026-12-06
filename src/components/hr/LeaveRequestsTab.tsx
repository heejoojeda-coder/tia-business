import React, { useMemo, useState } from 'react'
import { CalendarOff, Check, Plus, ShieldCheck, Trash2, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { ApprovalStatus, Employee, LeaveRequest, LeaveType } from '../../types'
import { formatDate, getTodayISO } from '../../utils/format'
import { btnPrimary, btnSecondary, Field, inputCls, Modal, StatCard } from '../ui'

interface LeaveRequestsTabProps {
  activeEmployees: Employee[]
  onNotice: (msg: string) => void
}

const LEAVE_TYPES: LeaveType[] = ['Izin', 'Cuti Tahunan', 'Sakit', 'Cuti Khusus']

const STATUS_BADGE: Record<ApprovalStatus, string> = {
  Menunggu: 'bg-amber-50 text-amber-700 border border-amber-200',
  Disetujui: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Ditolak: 'bg-rose-50 text-rose-700 border border-rose-200',
}

function calcDays(start: string, end: string): number {
  if (!start || !end) return 0
  const s = new Date(`${start}T00:00:00Z`)
  const e = new Date(`${end}T00:00:00Z`)
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0
  return Math.round((e.getTime() - s.getTime()) / (24 * 3600 * 1000)) + 1
}

export const LeaveRequestsTab: React.FC<LeaveRequestsTabProps> = ({
  activeEmployees,
  onNotice,
}) => {
  const { db, session, createLeaveRequest, reviewLeaveRequest, deleteLeaveRequest } = useApp()
  const isOwner = session?.user.role === 'owner'
  const requests = db.leaveRequests || []

  const [filterStatus, setFilterStatus] = useState<'Semua' | ApprovalStatus>('Semua')
  const [modalOpen, setModalOpen] = useState(false)
  const [employeeId, setEmployeeId] = useState(activeEmployees[0]?.id || '')
  const [type, setType] = useState<LeaveType>('Izin')
  const [startDate, setStartDate] = useState(getTodayISO())
  const [endDate, setEndDate] = useState(getTodayISO())
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Review Modal (Owner)
  const [reviewTarget, setReviewTarget] = useState<{
    req: LeaveRequest
    decision: 'Disetujui' | 'Ditolak'
  } | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [reviewing, setReviewing] = useState(false)

  const empName = (id: string) => db.employees.find((e) => e.id === id)?.name || '-'
  const empPos = (id: string) => db.employees.find((e) => e.id === id)?.position || ''

  const filtered = useMemo(() => {
    return requests
      .filter((r) => (filterStatus === 'Semua' ? true : r.status === filterStatus))
      .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''))
  }, [requests, filterStatus])

  const counts = useMemo(
    () => ({
      total: requests.length,
      pending: requests.filter((r) => r.status === 'Menunggu').length,
      approved: requests.filter((r) => r.status === 'Disetujui').length,
      rejected: requests.filter((r) => r.status === 'Ditolak').length,
    }),
    [requests]
  )

  const previewDays = calcDays(startDate, endDate)

  const openCreateModal = () => {
    setEmployeeId(activeEmployees[0]?.id || '')
    setType('Izin')
    setStartDate(getTodayISO())
    setEndDate(getTodayISO())
    setReason('')
    setModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!employeeId) {
      onNotice('Pilih pegawai terlebih dahulu.')
      return
    }
    if (previewDays <= 0) {
      onNotice('Tanggal selesai harus sama atau setelah tanggal mulai.')
      return
    }
    setSubmitting(true)
    try {
      await createLeaveRequest({
        employeeId,
        type,
        startDate,
        endDate,
        reason: reason.trim(),
      })
      setModalOpen(false)
      onNotice('Pengajuan izin/cuti berhasil dikirim. Menunggu persetujuan Owner.')
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Gagal mengirim pengajuan izin/cuti.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewTarget) return
    setReviewing(true)
    try {
      await reviewLeaveRequest(reviewTarget.req.id, reviewTarget.decision, reviewNote)
      setReviewTarget(null)
      setReviewNote('')
      onNotice(
        reviewTarget.decision === 'Disetujui'
          ? 'Pengajuan disetujui Owner & data absensi pegawai otomatis diperbarui.'
          : 'Pengajuan izin/cuti ditolak oleh Owner.'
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
        <StatCard label="Total Pengajuan" value={`${counts.total}`} />
        <StatCard label="Menunggu Approval Owner" value={`${counts.pending}`} tone="text-amber-600" />
        <StatCard label="Disetujui" value={`${counts.approved}`} tone="text-emerald-600" />
        <StatCard label="Ditolak" value={`${counts.rejected}`} tone="text-rose-600" />
      </div>

      {!isOwner && counts.pending > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Terdapat <strong>{counts.pending}</strong> pengajuan menunggu persetujuan. Hanya akun{' '}
            <strong>Owner</strong> yang dapat menyetujui atau menolak pengajuan izin/cuti.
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
            <span>Ajukan Izin / Cuti</span>
          </button>
        </div>

        {/* Mobile Card List (< md) */}
        <div className="md:hidden space-y-2.5">
          {filtered.length === 0 ? (
            <div className="text-center text-slate-400 text-xs py-8">
              Belum ada pengajuan izin atau cuti.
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
                      {empPos(req.employeeId)}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${STATUS_BADGE[req.status]}`}
                  >
                    {req.status === 'Menunggu' ? 'Menunggu Owner' : req.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold">
                    <CalendarOff className="w-3 h-3 text-amber-600" />
                    {req.type}
                  </span>
                  <span className="font-semibold text-slate-700">
                    {formatDate(req.startDate)}
                    {req.endDate !== req.startDate ? ` – ${formatDate(req.endDate)}` : ''} (
                    {req.totalDays} hari)
                  </span>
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
                          if (window.confirm('Hapus pengajuan izin/cuti ini?')) {
                            try {
                              await deleteLeaveRequest(req.id)
                              onNotice('Pengajuan izin/cuti dihapus.')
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
                <th className="py-2.5 pr-3">Pegawai</th>
                <th className="py-2.5 px-3">Jenis</th>
                <th className="py-2.5 px-3">Tanggal &amp; Durasi</th>
                <th className="py-2.5 px-3">Alasan</th>
                <th className="py-2.5 px-3">Status Approval</th>
                <th className="py-2.5 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((req) => (
                <tr key={req.id}>
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-slate-900">{empName(req.employeeId)}</div>
                    <div className="text-[11px] text-slate-500">{empPos(req.employeeId)}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px]">
                      <CalendarOff className="w-3 h-3" />
                      {req.type}
                    </span>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-medium text-slate-800">
                      {formatDate(req.startDate)}
                      {req.endDate !== req.startDate ? ` – ${formatDate(req.endDate)}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-500">{req.totalDays} hari</div>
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
                            if (window.confirm('Hapus pengajuan izin/cuti ini?')) {
                              try {
                                await deleteLeaveRequest(req.id)
                                onNotice('Pengajuan izin/cuti dihapus.')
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
                  <td colSpan={6} className="text-center text-slate-400 py-8">
                    Belum ada pengajuan izin atau cuti.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Ajukan Izin / Cuti */}
      <Modal
        open={modalOpen}
        title="Form Pengajuan Izin / Cuti"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Field label="Pegawai">
            <select
              required
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className={inputCls}
            >
              {activeEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} — {e.position}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Jenis Pengajuan">
            <select
              value={type}
              onChange={(e) => setType(e.target.value as LeaveType)}
              className={inputCls}
            >
              {LEAVE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Tanggal Mulai">
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value)
                  if (e.target.value > endDate) setEndDate(e.target.value)
                }}
                className={inputCls}
              />
            </Field>
            <Field label="Tanggal Selesai">
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>

          <div className="text-xs font-semibold text-[#007D85] bg-teal-50 px-3 py-2 rounded-xl border border-indigo-100">
            Durasi pengajuan: {previewDays > 0 ? `${previewDays} hari` : 'Rentang tanggal tidak valid'}
          </div>

          <Field label="Alasan / Keterangan">
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan alasan pengajuan izin/cuti..."
              className={inputCls}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              Batal
            </button>
            <button type="submit" disabled={submitting || previewDays <= 0} className={btnPrimary}>
              {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Approval Owner */}
      <Modal
        open={Boolean(reviewTarget)}
        title={
          reviewTarget?.decision === 'Disetujui'
            ? 'Setujui Pengajuan Izin / Cuti'
            : 'Tolak Pengajuan Izin / Cuti'
        }
        onClose={() => setReviewTarget(null)}
      >
        {reviewTarget && (
          <form onSubmit={handleConfirmReview} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-900">
                {empName(reviewTarget.req.employeeId)} • {reviewTarget.req.type}
              </div>
              <div className="text-slate-600">
                Tanggal: {formatDate(reviewTarget.req.startDate)}
                {reviewTarget.req.endDate !== reviewTarget.req.startDate
                  ? ` – ${formatDate(reviewTarget.req.endDate)}`
                  : ''}{' '}
                ({reviewTarget.req.totalDays} hari)
              </div>
              <div className="text-slate-600">Alasan: {reviewTarget.req.reason}</div>
            </div>

            {reviewTarget.decision === 'Disetujui' && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                Jika disetujui, status absensi pegawai pada rentang tanggal tersebut akan otomatis
                tercatat sebagai{' '}
                <strong>
                  {reviewTarget.req.type === 'Sakit'
                    ? 'Sakit'
                    : reviewTarget.req.type === 'Izin'
                    ? 'Izin'
                    : 'Cuti'}
                </strong>
                .
              </div>
            )}

            <Field label="Catatan Owner (Opsional)">
              <textarea
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder={
                  reviewTarget.decision === 'Disetujui'
                    ? 'Contoh: Disetujui, pastikan serah terima tugas selesai.'
                    : 'Contoh: Ditolak karena jadwal shift sedang penuh.'
                }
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
                  ? 'Ya, Setujui Pengajuan'
                  : 'Ya, Tolak Pengajuan'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
