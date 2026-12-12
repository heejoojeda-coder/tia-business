import React, { useMemo, useRef, useState } from 'react'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Sparkles,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { Employee, ShiftCode } from '../../types'
import { exportToCsv, formatDate, getCurrentMonthISO, getTodayISO } from '../../utils/format'
import {
  addDaysISO,
  ALL_SHIFT_CODES,
  getMonthDates,
  getShortDayLabel,
  getWeekDates,
  SHIFT_DEFINITIONS,
} from '../../utils/shifts'
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from '../ui'
import { ShiftSwapSection } from './ShiftSwapSection'

interface ShiftScheduleTabProps {
  activeEmployees: Employee[]
  onlyEmployee?: Employee | null
  onNotice?: (msg: string) => void
}

const WEEKDAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
// Mapping JS getDay() (0=Min..6=Sab) ke index 0=Sen..6=Min
function jsDayToMonIdx(dateISO: string): number {
  const d = new Date(`${dateISO}T00:00:00`).getDay()
  return d === 0 ? 6 : d - 1
}

export const ShiftScheduleTab: React.FC<ShiftScheduleTabProps> = ({
  activeEmployees,
  onlyEmployee,
  onNotice,
}) => {
  const { db, upsertShiftSchedules, deleteShiftSchedule } = useApp()
  const schedules = db.shiftSchedules || []
  const today = getTodayISO()

  const visibleEmployees = useMemo(
    () => (onlyEmployee ? [onlyEmployee] : activeEmployees),
    [onlyEmployee, activeEmployees]
  )

  const [viewMode, setViewMode] = useState<'weekly' | 'monthly'>('weekly')
  const [weekAnchor, setWeekAnchor] = useState(today)
  const [monthISO, setMonthISO] = useState(getCurrentMonthISO())
  const [brush, setBrush] = useState<'CYCLE' | ShiftCode | 'CLEAR'>('CYCLE')
  // Optimistic overlay per sel ("empId__YYYY-MM-DD" -> ShiftCode | null) agar klik beruntun
  // langsung terlihat dan tidak pernah tertimpa snapshot lama sebelum antrean simpan selesai.
  const [optimisticShifts, setOptimisticShifts] = useState<Record<string, ShiftCode | null>>({})
  const [savingKeys, setSavingKeys] = useState<Record<string, number>>({})
  const cellOpSeqRef = useRef<Record<string, number>>({})

  // Modal Isi Cepat Pola Mingguan / Bulanan
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkEmpId, setBulkEmpId] = useState(visibleEmployees[0]?.id || '')
  const [bulkPattern, setBulkPattern] = useState<ShiftCode[]>([
    'PAGI',
    'PAGI',
    'PAGI',
    'PAGI',
    'PAGI',
    'MIDDLE',
    'LIBUR',
  ])
  const [bulkSaving, setBulkSaving] = useState(false)

  const dates = useMemo(
    () => (viewMode === 'weekly' ? getWeekDates(weekAnchor) : getMonthDates(monthISO)),
    [viewMode, weekAnchor, monthISO]
  )

  const scheduleMap = useMemo(() => {
    const map = new Map<string, ShiftCode>()
    schedules.forEach((s) => map.set(`${s.employeeId}__${s.date}`, s.shift))
    Object.entries(optimisticShifts).forEach(([k, val]) => {
      if (val === null) map.delete(k)
      else map.set(k, val)
    })
    return map
  }, [schedules, optimisticShifts])

  const notify = (msg: string) => {
    if (onNotice) onNotice(msg)
  }

  const handleCellClick = async (employeeId: string, dateISO: string) => {
    const key = `${employeeId}__${dateISO}`
    const current = scheduleMap.get(key)
    let next: ShiftCode | null = null

    if (brush === 'CLEAR') {
      next = null
    } else if (brush === 'CYCLE') {
      if (!current) next = 'PAGI'
      else if (current === 'PAGI') next = 'MIDDLE'
      else if (current === 'MIDDLE') next = 'SORE'
      else if (current === 'SORE') next = 'LIBUR'
      else next = null
    } else {
      next = current === brush ? null : brush
    }

    const opSeq = (cellOpSeqRef.current[key] || 0) + 1
    cellOpSeqRef.current[key] = opSeq

    setOptimisticShifts((prev) => ({ ...prev, [key]: next }))
    setSavingKeys((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }))

    try {
      if (next === null) {
        await deleteShiftSchedule(employeeId, dateISO)
      } else {
        await upsertShiftSchedules([{ employeeId, date: dateISO, shift: next }])
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan jadwal shift.')
    } finally {
      setSavingKeys((prev) => {
        const count = (prev[key] || 1) - 1
        if (count <= 0) {
          const copy = { ...prev }
          delete copy[key]
          return copy
        }
        return { ...prev, [key]: count }
      })
      // Hapus overlay optimistic hanya jika ini operasi terakhir untuk sel tersebut
      if (cellOpSeqRef.current[key] === opSeq) {
        setOptimisticShifts((prev) => {
          if (!(key in prev)) return prev
          const copy = { ...prev }
          delete copy[key]
          return copy
        })
      }
    }
  }

  const handleCopyPreviousWeek = async () => {
    if (viewMode !== 'weekly' || dates.length !== 7) return
    const prevDates = dates.map((d) => addDaysISO(d, -7))
    const toSave: { employeeId: string; date: string; shift: ShiftCode }[] = []

    visibleEmployees.forEach((emp) => {
      prevDates.forEach((prevDate, idx) => {
        const prevShift = scheduleMap.get(`${emp.id}__${prevDate}`)
        if (prevShift) {
          toSave.push({ employeeId: emp.id, date: dates[idx], shift: prevShift })
        }
      })
    })

    if (toSave.length === 0) {
      notify('Belum ada jadwal di minggu sebelumnya untuk disalin.')
      return
    }

    setBulkSaving(true)
    try {
      await upsertShiftSchedules(toSave)
      notify(`${toSave.length} jadwal shift berhasil disalin dari minggu lalu.`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyalin jadwal minggu lalu.')
    } finally {
      setBulkSaving(false)
    }
  }

  const buildPatternForEmployee = (empId: string): ShiftCode[] => {
    const fallback: ShiftCode[] = ['PAGI', 'PAGI', 'PAGI', 'PAGI', 'PAGI', 'MIDDLE', 'LIBUR']
    if (!empId) return fallback
    const refDates = viewMode === 'weekly' ? dates : getWeekDates(weekAnchor)
    const pattern: ShiftCode[] = [...fallback]
    refDates.forEach((d) => {
      const existing = scheduleMap.get(`${empId}__${d}`)
      if (existing) {
        pattern[jsDayToMonIdx(d)] = existing
      }
    })
    return pattern
  }

  const openBulkModal = () => {
    const targetEmp = onlyEmployee?.id || visibleEmployees[0]?.id || ''
    setBulkEmpId(targetEmp)
    setBulkPattern(buildPatternForEmployee(targetEmp))
    setBulkOpen(true)
  }

  const handleApplyBulk = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bulkEmpId || dates.length === 0) return
    setBulkSaving(true)
    try {
      const records = dates.map((d) => ({
        employeeId: bulkEmpId,
        date: d,
        shift: bulkPattern[jsDayToMonIdx(d)],
      }))
      await upsertShiftSchedules(records)
      setBulkOpen(false)
      notify(
        `Jadwal ${viewMode === 'weekly' ? 'mingguan (7 hari)' : `bulanan (${records.length} hari)`} berhasil disimpan.`
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan pola jadwal.')
    } finally {
      setBulkSaving(false)
    }
  }

  const handleExportCsv = () => {
    const label = viewMode === 'weekly' ? `minggu-${dates[0] || today}` : `bulan-${monthISO}`
    exportToCsv(
      `jadwal-shift-${label}.csv`,
      ['Pegawai', ...dates.map((d) => `${getShortDayLabel(d)} ${d.slice(5)}`)],
      visibleEmployees.map((emp) => [
        emp.name,
        ...dates.map((d) => {
          const code = scheduleMap.get(`${emp.id}__${d}`)
          return code ? `${SHIFT_DEFINITIONS[code].shortLabel} (${SHIFT_DEFINITIONS[code].timeRange})` : '-'
        }),
      ])
    )
  }

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Legend 3 Jenis Shift Kerja + Libur */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {ALL_SHIFT_CODES.map((code) => {
          const def = SHIFT_DEFINITIONS[code]
          return (
            <div
              key={code}
              className={`rounded-xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 ${def.badgeCls}`}
            >
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs font-extrabold whitespace-nowrap truncate">
                  {def.label}
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold opacity-85 whitespace-nowrap">
                  {def.timeRange}
                </div>
              </div>
              <span className="text-[9px] sm:text-[10px] font-extrabold uppercase px-1.5 sm:px-2 py-0.5 rounded-full bg-white/75 shrink-0">
                {def.shortLabel}
              </span>
            </div>
          )
        })}
      </div>

      {/* Kontrol Periode & Aksi */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
          {/* Switch Mingguan / Bulanan + Navigasi Periode */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="grid grid-cols-2 sm:inline-flex bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setViewMode('weekly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition text-center ${
                  viewMode === 'weekly'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Mingguan
              </button>
              <button
                type="button"
                onClick={() => setViewMode('monthly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition text-center ${
                  viewMode === 'monthly'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bulanan
              </button>
            </div>

            {viewMode === 'weekly' ? (
              <div className="flex items-center justify-between sm:justify-start gap-1.5 bg-slate-50/90 sm:bg-transparent border border-slate-200/80 sm:border-0 rounded-xl p-1.5 sm:p-0">
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setWeekAnchor(addDaysISO(weekAnchor, -7))}
                    className="p-1.5 rounded-lg sm:rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                    title="Minggu sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeekAnchor(today)}
                    className="px-2.5 py-1.5 rounded-lg sm:rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[11px] sm:text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
                  >
                    Minggu Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeekAnchor(addDaysISO(weekAnchor, 7))}
                    className="p-1.5 rounded-lg sm:rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                    title="Minggu berikutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                {dates.length === 7 && (
                  <span className="text-[11px] sm:text-xs font-bold text-slate-700 whitespace-nowrap truncate pr-1 sm:pl-1">
                    {formatDate(dates[0])} – {formatDate(dates[6])}
                  </span>
                )}
              </div>
            ) : (
              <input
                type="month"
                value={monthISO}
                onChange={(e) => setMonthISO(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white font-semibold"
              />
            )}
          </div>

          {/* Tombol Aksi */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            {viewMode === 'weekly' && (
              <button
                type="button"
                disabled={bulkSaving}
                onClick={handleCopyPreviousWeek}
                className={`${btnSecondary} justify-center whitespace-nowrap text-[11px] sm:text-xs px-2.5 sm:px-3.5 py-2`}
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Salin Minggu Lalu</span>
              </button>
            )}
            <button
              type="button"
              onClick={openBulkModal}
              className={`${btnPrimary} justify-center whitespace-nowrap text-[11px] sm:text-xs px-2.5 sm:px-3.5 py-2 ${
                viewMode !== 'weekly' ? 'col-span-2 sm:col-span-1' : ''
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Isi Pola {viewMode === 'weekly' ? 'Mingguan' : 'Bulanan'}</span>
            </button>
            {!onlyEmployee && (
              <button
                type="button"
                onClick={handleExportCsv}
                className={`${btnSecondary} justify-center col-span-2 sm:col-span-1`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Kuas Klik Cepat */}
        <div className="pt-2.5 border-t border-slate-100 space-y-2 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5 text-[11px]">
          <span className="block sm:inline text-[10px] sm:text-[11px] uppercase sm:normal-case tracking-wider sm:tracking-normal font-bold text-slate-400 sm:text-slate-500 sm:mr-1">
            Mode Klik Sel
          </span>
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setBrush('CYCLE')}
              className={`px-2 py-1.5 sm:px-2.5 sm:py-1 rounded-lg font-bold border text-center whitespace-nowrap cursor-pointer transition ${
                brush === 'CYCLE'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Otomatis
            </button>
            {ALL_SHIFT_CODES.map((code) => {
              const def = SHIFT_DEFINITIONS[code]
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setBrush(code)}
                  className={`px-2 py-1.5 sm:px-2.5 sm:py-1 rounded-lg font-bold border text-center whitespace-nowrap cursor-pointer transition ${
                    brush === code
                      ? def.activeBtnCls
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {def.shortLabel}
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => setBrush('CLEAR')}
              className={`px-2 py-1.5 sm:px-2.5 sm:py-1 rounded-lg font-bold border text-center whitespace-nowrap cursor-pointer transition ${
                brush === 'CLEAR'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-rose-600 border-rose-200 hover:bg-rose-50'
              }`}
            >
              Kosongkan
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Card Grid (< md) — semua 7 hari tampil rapi tanpa scroll horizontal */}
      <div className="md:hidden space-y-2.5">
        {visibleEmployees.map((emp) => {
          const counts = { PAGI: 0, MIDDLE: 0, SORE: 0, LIBUR: 0 }
          dates.forEach((d) => {
            const c = scheduleMap.get(`${emp.id}__${d}`)
            if (c) counts[c] += 1
          })
          return (
            <div
              key={emp.id}
              className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 truncate">{emp.name}</div>
                  <div className="text-[10.5px] text-slate-500 truncate">{emp.position}</div>
                </div>
                <div className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-[10px] text-slate-600 whitespace-nowrap shrink-0 mds-numeric">
                  <span className="font-bold text-amber-700">P:{counts.PAGI}</span> •{' '}
                  <span className="font-bold text-sky-700">M:{counts.MIDDLE}</span> •{' '}
                  <span className="font-bold text-violet-700">S:{counts.SORE}</span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {dates.map((d) => {
                  const key = `${emp.id}__${d}`
                  const code = scheduleMap.get(key)
                  const def = code ? SHIFT_DEFINITIONS[code] : null
                  const isToday = d === today
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleCellClick(emp.id, d)}
                      className={`rounded-xl py-1.5 px-0.5 flex flex-col items-center justify-center gap-1 border transition cursor-pointer ${
                        savingKeys[key] ? 'ring-1 ring-emerald-400/70' : ''
                      } ${
                        isToday
                          ? 'border-emerald-300 bg-emerald-50/50'
                          : 'border-slate-100 bg-slate-50/50'
                      }`}
                    >
                      <span
                        className={`text-[9px] font-bold uppercase leading-none ${
                          isToday ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {getShortDayLabel(d)}
                      </span>
                      <span
                        className={`text-[11px] font-extrabold leading-none mds-numeric ${
                          isToday ? 'text-emerald-800' : 'text-slate-700'
                        }`}
                      >
                        {d.slice(8)}
                      </span>
                      <span
                        className={`w-full rounded-md py-1 text-[9px] font-extrabold leading-none text-center truncate ${
                          def
                            ? def.badgeCls
                            : 'bg-white text-slate-300 border border-dashed border-slate-200'
                        }`}
                      >
                        {def ? def.shortLabel.slice(0, 3) : '+'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
        {visibleEmployees.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400 py-8">
            Belum ada pegawai aktif untuk dijadwalkan.
          </div>
        )}
      </div>

      {/* Desktop Tabel Matriks Jadwal Shift (>= md) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-2.5 px-3 text-left sticky left-0 bg-slate-50 z-10 min-w-[160px] border-r border-slate-200">
                  Karyawan
                </th>
                {dates.map((d) => {
                  const isToday = d === today
                  return (
                    <th
                      key={d}
                      className={`py-2 px-1.5 text-center whitespace-nowrap ${
                        viewMode === 'weekly' ? 'min-w-[92px]' : 'min-w-[54px]'
                      } ${isToday ? 'bg-emerald-50 text-emerald-800' : ''}`}
                    >
                      <div className="text-[10px] font-bold uppercase">{getShortDayLabel(d)}</div>
                      <div className="text-[11px] font-extrabold">{d.slice(8)}</div>
                    </th>
                  )
                })}
                <th className="py-2.5 px-3 text-center whitespace-nowrap border-l border-slate-200 bg-slate-50">
                  Ringkasan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleEmployees.map((emp) => {
                const counts = { PAGI: 0, MIDDLE: 0, SORE: 0, LIBUR: 0 }
                dates.forEach((d) => {
                  const c = scheduleMap.get(`${emp.id}__${d}`)
                  if (c) counts[c] += 1
                })
                return (
                  <tr key={emp.id}>
                    <td className="py-2.5 px-3 sticky left-0 bg-white z-10 border-r border-slate-200">
                      <div className="font-bold text-slate-900 truncate max-w-[160px]">
                        {emp.name}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{emp.position}</div>
                    </td>
                    {dates.map((d) => {
                      const key = `${emp.id}__${d}`
                      const code = scheduleMap.get(key)
                      const def = code ? SHIFT_DEFINITIONS[code] : null
                      const isToday = d === today
                      return (
                        <td
                          key={d}
                          className={`p-1 text-center ${isToday ? 'bg-emerald-50/40' : ''}`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCellClick(emp.id, d)}
                            className={`w-full rounded-lg py-1.5 px-1 text-[10px] font-extrabold transition cursor-pointer ${
                              savingKeys[key] ? 'ring-1 ring-emerald-400/70' : ''
                            } ${
                              def
                                ? def.badgeCls
                                : 'bg-slate-50/70 text-slate-300 border border-dashed border-slate-200 hover:border-emerald-300 hover:text-emerald-600'
                            }`}
                            title={
                              def
                                ? `${emp.name} • ${d}: ${def.label} (${def.timeRange})`
                                : `Klik untuk atur shift ${emp.name} pada ${d}`
                            }
                          >
                            {def ? (
                              <>
                                <div>{viewMode === 'weekly' ? def.shortLabel : def.shortLabel.slice(0, 3)}</div>
                                {viewMode === 'weekly' && (
                                  <div className="text-[9px] font-medium opacity-80">
                                    {def.timeRange}
                                  </div>
                                )}
                              </>
                            ) : (
                              '+'
                            )}
                          </button>
                        </td>
                      )
                    })}
                    <td className="py-2 px-3 text-center whitespace-nowrap border-l border-slate-200 text-[10px] text-slate-600">
                      <span className="font-bold text-amber-700">P:{counts.PAGI}</span> •{' '}
                      <span className="font-bold text-sky-700">M:{counts.MIDDLE}</span> •{' '}
                      <span className="font-bold text-violet-700">S:{counts.SORE}</span>
                    </td>
                  </tr>
                )
              })}
              {visibleEmployees.length === 0 && (
                <tr>
                  <td colSpan={dates.length + 2} className="text-center text-slate-400 py-8">
                    Belum ada pegawai aktif untuk dijadwalkan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bagian Pengajuan Pertukaran Shift (Karyawan & Approval Owner) */}
      <ShiftSwapSection onlyEmployee={onlyEmployee} onNotice={onNotice} />

      {/* Modal Isi Cepat Pola Mingguan / Bulanan */}
      <Modal
        open={bulkOpen}
        title={`Isi Pola Shift ${viewMode === 'weekly' ? 'Mingguan' : `Bulanan (${monthISO})`}`}
        onClose={() => setBulkOpen(false)}
      >
        <form onSubmit={handleApplyBulk} className="space-y-4">
          {!onlyEmployee && (
            <Field label="Karyawan">
              <select
                required
                value={bulkEmpId}
                onChange={(e) => {
                  const nextEmp = e.target.value
                  setBulkEmpId(nextEmp)
                  setBulkPattern(buildPatternForEmployee(nextEmp))
                }}
                className={inputCls}
              >
                {visibleEmployees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {e.position}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                <span>Atur Shift per Hari (Senin – Minggu)</span>
              </span>
              <div className="flex gap-1">
                {(['PAGI', 'MIDDLE', 'SORE'] as ShiftCode[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      setBulkPattern([preset, preset, preset, preset, preset, preset, 'LIBUR'])
                    }
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                  >
                    Semua {SHIFT_DEFINITIONS[preset].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WEEKDAY_NAMES.map((dayName, idx) => (
                <div
                  key={dayName}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="font-bold text-slate-700 w-16">{dayName}</span>
                  <select
                    value={bulkPattern[idx]}
                    onChange={(e) => {
                      const next = [...bulkPattern]
                      next[idx] = e.target.value as ShiftCode
                      setBulkPattern(next)
                    }}
                    className="flex-1 px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    {ALL_SHIFT_CODES.map((c) => (
                      <option key={c} value={c}>
                        {SHIFT_DEFINITIONS[c].label} ({SHIFT_DEFINITIONS[c].timeRange})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="text-[11px] text-slate-500 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            Pola di atas akan diterapkan ke{' '}
            <strong>
              {viewMode === 'weekly'
                ? `7 hari (${dates[0]} s/d ${dates[6]})`
                : `seluruh ${dates.length} hari di bulan ${monthISO}`}
            </strong>
            . Jam masuk Clock In karyawan akan otomatis mengikuti jadwal shift masing-masing.
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setBulkOpen(false)} className={btnSecondary}>
              Batal
            </button>
            <button type="submit" disabled={bulkSaving} className={btnPrimary}>
              {bulkSaving ? 'Menyimpan...' : 'Terapkan Jadwal Shift'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
