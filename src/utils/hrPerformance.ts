import { AttendanceRecord, Employee, PortalUser, PosTransaction } from '../types'

export type PerformanceGrade = 'A' | 'B' | 'C' | 'D'

export interface EmployeePerformanceMetrics {
  employee: Employee
  // Absensi
  hadir: number
  terlambat: number
  izinCutiSakit: number
  alpha: number
  totalAbsenTercatat: number
  attendanceRatePct: number // 0 - 100
  disciplineScore: number // 0 - 100
  // Penjualan POS
  trxCount: number
  itemsSold: number
  totalOmset: number
  heejooOmset: number
  jedaOmset: number
  grossProfit: number
  avgOrderValue: number
  salesScore: number // 0 - 100
  // Skor Akhir
  overallScore: number // 0 - 100
  grade: PerformanceGrade
  gradeLabel: string
}

function normalizeKey(v?: string): string {
  return (v || '').trim().toLowerCase()
}

function getLinkedUserForEmployee(emp: Employee, users: PortalUser[]): PortalUser | undefined {
  const empKey = normalizeKey(emp.linkedUserId || emp.email)
  if (!empKey) return undefined
  return users.find(
    (u) => normalizeKey(u.email) === empKey || (u.username && normalizeKey(u.username) === empKey)
  )
}

function matchesCashier(tx: PosTransaction, emp: Employee, linkedUser?: PortalUser): boolean {
  const cashier = normalizeKey(tx.cashierName)
  if (!cashier) return false
  if (cashier === normalizeKey(emp.name)) return true
  if (linkedUser) {
    if (cashier === normalizeKey(linkedUser.name)) return true
    if (linkedUser.username && cashier === normalizeKey(linkedUser.username)) return true
    if (cashier === normalizeKey(linkedUser.email)) return true
  }
  return false
}

export function gradeFromScore(score: number): { grade: PerformanceGrade; label: string } {
  if (score >= 85) return { grade: 'A', label: 'Sangat Baik' }
  if (score >= 70) return { grade: 'B', label: 'Baik' }
  if (score >= 55) return { grade: 'C', label: 'Cukup' }
  return { grade: 'D', label: 'Perlu Pembinaan' }
}

/**
 * Menghitung statistik penjualan & penilaian performa per karyawan untuk periode tertentu.
 * @param periodPrefix 'YYYY-MM' atau 'ALL' untuk semua waktu
 */
export function computeEmployeePerformance(
  employees: Employee[],
  attendance: AttendanceRecord[],
  posTransactions: PosTransaction[],
  users: PortalUser[],
  periodPrefix: string // e.g. '2026-12' or 'ALL'
): EmployeePerformanceMetrics[] {
  const activeEmps = employees.filter((e) => e.status !== 'Nonaktif')

  const periodAtt =
    periodPrefix === 'ALL'
      ? attendance
      : attendance.filter((a) => a.date.startsWith(periodPrefix))

  const activePos = posTransactions.filter(
    (t) => t.status !== 'cancelled' && t.status !== 'refunded'
  )

  const periodPos =
    periodPrefix === 'ALL'
      ? activePos
      : activePos.filter((t) => {
          const d = new Date(t.date)
          if (Number.isNaN(d.getTime())) return false
          const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
          return ym === periodPrefix
        })

  // Tahap 1: agregasi mentah per pegawai
  const raw = activeEmps.map((emp) => {
    const linkedUser = getLinkedUserForEmployee(emp, users)
    const empAtt = periodAtt.filter((a) => a.employeeId === emp.id)
    const hadir = empAtt.filter((a) => a.status === 'Hadir').length
    const terlambat = empAtt.filter((a) => a.status === 'Terlambat').length
    const izinCutiSakit = empAtt.filter(
      (a) => a.status === 'Izin' || a.status === 'Cuti' || a.status === 'Sakit'
    ).length
    const alpha = empAtt.filter((a) => a.status === 'Alpha').length
    const totalAbsenTercatat = empAtt.length

    // Tingkat kehadiran (Hadir + Terlambat dibanding hari kerja tercatat tanpa izin resmi)
    const effectiveWorkDays = hadir + terlambat + alpha
    const attendanceRatePct =
      effectiveWorkDays > 0
        ? Math.round(((hadir + terlambat) / effectiveWorkDays) * 100)
        : totalAbsenTercatat > 0
        ? 100
        : 0

    // Skor kedisiplinan: Hadir=100, Terlambat=70, Alpha=0 (jika belum ada catatan absensi = 75 netral)
    const disciplineScore =
      effectiveWorkDays > 0
        ? Math.round(((hadir * 100 + terlambat * 70) / effectiveWorkDays))
        : totalAbsenTercatat > 0
        ? 90
        : 75

    const empTx = periodPos.filter((tx) => matchesCashier(tx, emp, linkedUser))
    let itemsSold = 0
    let heejooOmset = 0
    let jedaOmset = 0
    let totalOmset = 0
    let grossProfit = 0

    empTx.forEach((tx) => {
      totalOmset += tx.total
      grossProfit += tx.grossProfit ?? 0
      tx.items.forEach((it) => {
        itemsSold += it.qty
        if (it.brand === 'JEDA') jedaOmset += it.subtotal
        else heejooOmset += it.subtotal
      })
    })

    const trxCount = empTx.length
    const avgOrderValue = trxCount > 0 ? Math.round(totalOmset / trxCount) : 0

    return {
      employee: emp,
      hadir,
      terlambat,
      izinCutiSakit,
      alpha,
      totalAbsenTercatat,
      attendanceRatePct,
      disciplineScore,
      trxCount,
      itemsSold,
      totalOmset,
      heejooOmset,
      jedaOmset,
      grossProfit,
      avgOrderValue,
    }
  })

  const maxOmset = Math.max(0, ...raw.map((r) => r.totalOmset))
  const totalTeamTrx = raw.reduce((s, r) => s + r.trxCount, 0)

  // Tahap 2: hitung skor penjualan & skor performa total
  return raw
    .map((r) => {
      let salesScore = 75 // netral jika tim belum memiliki data transaksi pada periode ini
      if (maxOmset > 0) {
        // 60 + 40*(omset / maxOmset) jika punya penjualan, atau 40 jika 0 saat rekan lain berjualan
        salesScore =
          r.totalOmset > 0
            ? Math.min(100, Math.round(55 + (r.totalOmset / maxOmset) * 45))
            : 40
      }

      const overallScore =
        totalTeamTrx > 0
          ? Math.round(r.disciplineScore * 0.5 + salesScore * 0.5)
          : r.disciplineScore

      const { grade, label } = gradeFromScore(overallScore)

      return {
        ...r,
        salesScore,
        overallScore,
        grade,
        gradeLabel: label,
      }
    })
    .sort((a, b) => b.overallScore - a.overallScore || b.totalOmset - a.totalOmset)
}
