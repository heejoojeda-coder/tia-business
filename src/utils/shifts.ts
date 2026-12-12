import { ShiftCode, ShiftScheduleRecord } from '../types'

export interface ShiftDefinition {
  code: ShiftCode
  label: string
  shortLabel: string
  startTime: string // HH:mm atau '' untuk LIBUR
  endTime: string
  timeRange: string
  badgeCls: string
  activeBtnCls: string
}

export const SHIFT_DEFINITIONS: Record<ShiftCode, ShiftDefinition> = {
  PAGI: {
    code: 'PAGI',
    label: 'Shift Pagi',
    shortLabel: 'Pagi',
    startTime: '08:00',
    endTime: '16:00',
    timeRange: '08:00 – 16:00',
    badgeCls: 'bg-amber-50 text-amber-800 border border-amber-200',
    activeBtnCls: 'bg-amber-500 text-white border-amber-500',
  },
  MIDDLE: {
    code: 'MIDDLE',
    label: 'Shift Middle',
    shortLabel: 'Middle',
    startTime: '12:00',
    endTime: '20:00',
    timeRange: '12:00 – 20:00',
    badgeCls: 'bg-sky-50 text-sky-800 border border-sky-200',
    activeBtnCls: 'bg-sky-600 text-white border-sky-600',
  },
  SORE: {
    code: 'SORE',
    label: 'Shift Sore',
    shortLabel: 'Sore',
    startTime: '14:00',
    endTime: '22:00',
    timeRange: '14:00 – 22:00',
    badgeCls: 'bg-violet-50 text-violet-800 border border-violet-200',
    activeBtnCls: 'bg-violet-600 text-white border-violet-600',
  },
  LIBUR: {
    code: 'LIBUR',
    label: 'Libur / Off',
    shortLabel: 'Libur',
    startTime: '',
    endTime: '',
    timeRange: 'Off',
    badgeCls: 'bg-slate-100 text-slate-500 border border-slate-200',
    activeBtnCls: 'bg-slate-600 text-white border-slate-600',
  },
}

export const WORK_SHIFT_CODES: ShiftCode[] = ['PAGI', 'MIDDLE', 'SORE']
export const ALL_SHIFT_CODES: ShiftCode[] = ['PAGI', 'MIDDLE', 'SORE', 'LIBUR']

export function getEmployeeShiftForDate(
  schedules: ShiftScheduleRecord[] | undefined,
  employeeId: string,
  dateISO: string
): ShiftDefinition | null {
  if (!schedules || !employeeId || !dateISO) return null
  const targetEmp = employeeId.trim()
  const targetDate = dateISO.trim()
  // Cari dari belakang agar konsisten dengan scheduleMap (entri terbaru menang jika pernah ada duplikat)
  for (let i = schedules.length - 1; i >= 0; i--) {
    const s = schedules[i]
    if (String(s.employeeId || '').trim() === targetEmp && String(s.date || '').trim() === targetDate) {
      return SHIFT_DEFINITIONS[s.shift] || null
    }
  }
  return null
}

/**
 * Mengembalikan array 7 tanggal YYYY-MM-DD (Senin s/d Minggu) yang memuat anchorDateISO.
 */
export function getWeekDates(anchorDateISO: string): string[] {
  const base = new Date(`${anchorDateISO}T00:00:00`)
  if (Number.isNaN(base.getTime())) return []
  const day = base.getDay() // 0 = Min, 1 = Sen, ... 6 = Sab
  const diffToMonday = day === 0 ? -6 : 1 - day
  const monday = new Date(base)
  monday.setDate(base.getDate() + diffToMonday)

  const out: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    out.push(toLocalISO(d))
  }
  return out
}

/**
 * Mengembalikan seluruh tanggal YYYY-MM-DD pada bulan YYYY-MM.
 */
export function getMonthDates(monthISO: string): string[] {
  const [y, m] = monthISO.split('-').map(Number)
  if (!y || !m) return []
  const daysInMonth = new Date(y, m, 0).getDate()
  const out: string[] = []
  for (let day = 1; day <= daysInMonth; day++) {
    out.push(`${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  }
  return out
}

export function addDaysISO(dateISO: string, deltaDays: number): string {
  const d = new Date(`${dateISO}T00:00:00`)
  d.setDate(d.getDate() + deltaDays)
  return toLocalISO(d)
}

export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`
}

export function getShortDayLabel(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00`)
  return d.toLocaleDateString('id-ID', { weekday: 'short' })
}
