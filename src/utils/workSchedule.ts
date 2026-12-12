import { AttendanceSettings, AttendanceStatus, Employee, ShiftScheduleRecord } from '../types'
import { DEFAULT_ATTENDANCE_SETTINGS } from '../data/seedData'
import { getEmployeeShiftForDate } from './shifts'

export interface ResolvedWorkSchedule {
  workStartTime: string // HH:mm
  workEndTime: string // HH:mm
  lateToleranceMinutes: number
  isCustom: boolean
  isOvernight: boolean
  scheduledDurationMinutes: number
  shiftLabel?: string
  isDayOff?: boolean
}

export interface ClockInEvaluation {
  isLate: boolean
  lateMinutes: number // menit lewat dari jam masuk (0 jika tepat waktu/lebih awal)
  earlyMinutes: number // menit sebelum jam masuk
  status: Extract<AttendanceStatus, 'Hadir' | 'Terlambat'>
  label: string
}

export interface ClockOutEvaluation {
  isEarlyLeave: boolean
  earlyLeaveMinutes: number
  isOvertime: boolean
  overtimeMinutes: number
  workedMinutes: number | null
  label: string
}

export interface ShiftPreset {
  label: string
  start: string
  end: string
}

export const SHIFT_PRESETS: ShiftPreset[] = [
  { label: 'Shift Pagi', start: '08:00', end: '16:00' },
  { label: 'Shift Middle', start: '12:00', end: '20:00' },
  { label: 'Shift Sore', start: '14:00', end: '22:00' },
]

export function parseTimeToMinutes(hhmm?: string | null): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null
  const trimmed = hhmm.trim()
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null
  return h * 60 + m
}

export function formatDurationMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h === 0) return `${m} mnt`
  if (m === 0) return `${h} jam`
  return `${h} jam ${m} mnt`
}

export function formatShortDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}j`
  return `${h}j ${m}m`
}

/**
 * Mengambil jadwal jam kerja efektif untuk seorang karyawan.
 * Jika karyawan memiliki workStartTime / workEndTime sendiri, gunakan nilai tersebut;
 * jika kosong, fallback ke pengaturan default kantor.
 */
export function resolveEmployeeSchedule(
  employee?: Pick<Employee, 'workStartTime' | 'workEndTime'> & { id?: string } | null,
  settings?: AttendanceSettings | null,
  shiftSchedules?: ShiftScheduleRecord[],
  dateISO?: string
): ResolvedWorkSchedule {
  const fallbackStart = settings?.workStartTime || DEFAULT_ATTENDANCE_SETTINGS.workStartTime || '08:00'
  const fallbackEnd = settings?.workEndTime || DEFAULT_ATTENDANCE_SETTINGS.workEndTime || '16:00'
  const tolerance =
    settings?.lateToleranceMinutes ?? DEFAULT_ATTENDANCE_SETTINGS.lateToleranceMinutes ?? 15

  // Prioritas 1: Jadwal Shift Mingguan/Bulanan pada tanggal terkait
  const dailyShift =
    employee?.id && dateISO && shiftSchedules
      ? getEmployeeShiftForDate(shiftSchedules, employee.id, dateISO)
      : null

  const shiftStart = dailyShift?.startTime || ''
  const shiftEnd = dailyShift?.endTime || ''

  const empStart = parseTimeToMinutes(employee?.workStartTime) !== null ? employee!.workStartTime!.trim() : ''
  const empEnd = parseTimeToMinutes(employee?.workEndTime) !== null ? employee!.workEndTime!.trim() : ''

  const workStartTime = shiftStart || empStart || fallbackStart
  const workEndTime = shiftEnd || empEnd || fallbackEnd
  const isCustom = Boolean(shiftStart || empStart || empEnd)

  const startMins = parseTimeToMinutes(workStartTime) ?? 8 * 60
  const endMins = parseTimeToMinutes(workEndTime) ?? 16 * 60
  const isOvernight = endMins <= startMins
  const scheduledDurationMinutes = isOvernight ? 1440 - startMins + endMins : endMins - startMins

  return {
    workStartTime,
    workEndTime,
    lateToleranceMinutes: Math.max(0, Number(tolerance) || 0),
    isCustom,
    isOvernight,
    scheduledDurationMinutes,
    shiftLabel: dailyShift?.label,
    isDayOff: dailyShift?.code === 'LIBUR',
  }
}

/**
 * Evaluasi jam Clock In terhadap jadwal jam kerja karyawan + toleransi terlambat.
 */
export function evaluateClockIn(
  checkInTime: string | undefined | null,
  schedule: ResolvedWorkSchedule
): ClockInEvaluation | null {
  const checkMins = parseTimeToMinutes(checkInTime)
  const startMins = parseTimeToMinutes(schedule.workStartTime)
  if (checkMins === null || startMins === null) return null

  // Untuk shift malam (mis. mulai 22:00, masuk 00:10 -> anggap lewat tengah malam)
  let adjustedCheck = checkMins
  if (schedule.isOvernight && checkMins < startMins - 360) {
    adjustedCheck += 1440
  }

  const diffFromStart = adjustedCheck - startMins
  const isLate = diffFromStart > schedule.lateToleranceMinutes
  const lateMinutes = diffFromStart > 0 ? diffFromStart : 0
  const earlyMinutes = diffFromStart < 0 ? Math.abs(diffFromStart) : 0

  if (isLate) {
    return {
      isLate: true,
      lateMinutes,
      earlyMinutes: 0,
      status: 'Terlambat',
      label: `Terlambat ${formatDurationMinutes(lateMinutes)}`,
    }
  }

  if (diffFromStart > 0) {
    return {
      isLate: false,
      lateMinutes,
      earlyMinutes: 0,
      status: 'Hadir',
      label: `Dalam toleransi (+${lateMinutes} mnt)`,
    }
  }

  if (earlyMinutes > 0) {
    return {
      isLate: false,
      lateMinutes: 0,
      earlyMinutes,
      status: 'Hadir',
      label: `Lebih awal ${formatDurationMinutes(earlyMinutes)}`,
    }
  }

  return {
    isLate: false,
    lateMinutes: 0,
    earlyMinutes: 0,
    status: 'Hadir',
    label: 'Tepat waktu',
  }
}

/**
 * Evaluasi jam Clock Out terhadap jadwal pulang karyawan & hitung total durasi kerja.
 */
export function evaluateClockOut(
  checkOutTime: string | undefined | null,
  schedule: ResolvedWorkSchedule,
  checkInTime?: string | null
): ClockOutEvaluation | null {
  const outMins = parseTimeToMinutes(checkOutTime)
  const startMins = parseTimeToMinutes(schedule.workStartTime)
  const endMins = parseTimeToMinutes(schedule.workEndTime)
  if (outMins === null || startMins === null || endMins === null) return null

  const normalizedEnd = schedule.isOvernight ? endMins + 1440 : endMins
  let adjustedOut = outMins
  if (schedule.isOvernight && outMins < startMins - 180) {
    adjustedOut += 1440
  }

  const diffFromEnd = adjustedOut - normalizedEnd
  const isEarlyLeave = diffFromEnd < 0
  const earlyLeaveMinutes = isEarlyLeave ? Math.abs(diffFromEnd) : 0
  const isOvertime = diffFromEnd >= 15 // minimal 15 mnt setelah jam pulang dihitung lembur
  const overtimeMinutes = diffFromEnd > 0 ? diffFromEnd : 0

  let workedMinutes: number | null = null
  const inMins = parseTimeToMinutes(checkInTime)
  if (inMins !== null) {
    let adjustedIn = inMins
    if (schedule.isOvernight && inMins < startMins - 360) {
      adjustedIn += 1440
    }
    let outForDuration = adjustedOut
    if (outForDuration < adjustedIn) {
      outForDuration += 1440
    }
    workedMinutes = Math.max(0, outForDuration - adjustedIn)
  }

  let label = 'Sesuai jadwal'
  if (isEarlyLeave) {
    label = `Pulang awal ${formatDurationMinutes(earlyLeaveMinutes)}`
  } else if (isOvertime) {
    label = `Lembur +${formatDurationMinutes(overtimeMinutes)}`
  }

  return {
    isEarlyLeave,
    earlyLeaveMinutes,
    isOvertime,
    overtimeMinutes,
    workedMinutes,
    label,
  }
}
