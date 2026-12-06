import React, { useMemo, useState } from 'react'
import { Award, Download, Info, ShoppingBag, TrendingUp, Trophy } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApp } from '../../context/AppContext'
import { exportToCsv, formatRupiah, getCurrentMonthISO } from '../../utils/format'
import { computeEmployeePerformance, PerformanceGrade } from '../../utils/hrPerformance'
import { btnSecondary, StatCard } from '../ui'

const GRADE_STYLE: Record<PerformanceGrade, string> = {
  A: 'bg-emerald-100 text-emerald-800 border border-emerald-300',
  B: 'bg-sky-100 text-sky-800 border border-sky-300',
  C: 'bg-amber-100 text-amber-800 border border-amber-300',
  D: 'bg-rose-100 text-rose-800 border border-rose-300',
}

export const EmployeePerformanceTab: React.FC = () => {
  const { db } = useApp()
  const [periodMode, setPeriodMode] = useState<'month' | 'all'>('month')
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO())

  const effectivePeriod = periodMode === 'all' ? 'ALL' : selectedMonth

  const metrics = useMemo(
    () =>
      computeEmployeePerformance(
        db.employees,
        db.attendance,
        db.posTransactions,
        db.users,
        effectivePeriod
      ),
    [db.employees, db.attendance, db.posTransactions, db.users, effectivePeriod]
  )

  const totalTeamOmset = useMemo(
    () => metrics.reduce((s, m) => s + m.totalOmset, 0),
    [metrics]
  )
  const totalTeamTrx = useMemo(
    () => metrics.reduce((s, m) => s + m.trxCount, 0),
    [metrics]
  )
  const avgTeamScore = useMemo(
    () =>
      metrics.length > 0
        ? Math.round(metrics.reduce((s, m) => s + m.overallScore, 0) / metrics.length)
        : 0,
    [metrics]
  )

  const topPerformer = metrics[0] || null
  const topSales = useMemo(() => {
    const sorted = [...metrics].sort((a, b) => b.totalOmset - a.totalOmset)
    return sorted[0] && sorted[0].totalOmset > 0 ? sorted[0] : null
  }, [metrics])

  const salesChartData = useMemo(
    () =>
      metrics.map((m) => ({
        nama: m.employee.name.split(' ')[0],
        fullName: m.employee.name,
        HEEJOO: m.heejooOmset,
        JEDA: m.jedaOmset,
        Total: m.totalOmset,
      })),
    [metrics]
  )

  const handleExportCsv = () => {
    exportToCsv(
      `performa-penjualan-karyawan-${effectivePeriod}.csv`,
      [
        'Peringkat',
        'NIP',
        'Nama Karyawan',
        'Jabatan',
        'Skor Performa',
        'Grade',
        'Skor Disiplin',
        'Skor Penjualan',
        'Hadir',
        'Terlambat',
        'Izin/Cuti/Sakit',
        'Alpha',
        'Total Transaksi',
        'Item Terjual',
        'Omzet Total',
        'Omzet HEEJOO',
        'Omzet JEDA',
        'Rata-rata Transaksi',
      ],
      metrics.map((m, i) => [
        i + 1,
        m.employee.nip,
        m.employee.name,
        m.employee.position,
        m.overallScore,
        `${m.grade} (${m.gradeLabel})`,
        m.disciplineScore,
        m.salesScore,
        m.hadir,
        m.terlambat,
        m.izinCutiSakit,
        m.alpha,
        m.trxCount,
        m.itemsSold,
        m.totalOmset,
        m.heejooOmset,
        m.jedaOmset,
        m.avgOrderValue,
      ])
    )
  }

  return (
    <div className="space-y-5">
      {/* Filter Periode & Export */}
      <div className="premium-card rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPeriodMode('month')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              periodMode === 'month'
                ? 'bg-[#007D85] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Per Bulan
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              periodMode === 'all'
                ? 'bg-[#007D85] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Semua Waktu
          </button>
          {periodMode === 'month' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
            />
          )}
        </div>

        <button type="button" onClick={handleExportCsv} className={btnSecondary}>
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV Performa</span>
        </button>
      </div>

      {/* KPI Ringkasan Tim */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Total Omzet Karyawan"
          value={formatRupiah(totalTeamOmset)}
          hint={`${totalTeamTrx} transaksi tercatat`}
          tone="text-emerald-600"
          icon={<TrendingUp className="w-4 h-4 text-emerald-600" />}
        />
        <StatCard
          label="Rata-rata Skor Performa"
          value={`${avgTeamScore} / 100`}
          hint={`${metrics.length} pegawai aktif dinilai`}
          icon={<Award className="w-4 h-4 text-[#007D85]" />}
        />
        <StatCard
          label="Top Performer"
          value={topPerformer ? topPerformer.employee.name.split(' ')[0] : '-'}
          hint={
            topPerformer
              ? `Skor ${topPerformer.overallScore} (Grade ${topPerformer.grade})`
              : 'Belum ada data'
          }
          tone="text-emerald-700"
          icon={<Trophy className="w-4 h-4 text-amber-500" />}
        />
        <StatCard
          label="Top Sales"
          value={topSales ? topSales.employee.name.split(' ')[0] : '-'}
          hint={
            topSales
              ? `${formatRupiah(topSales.totalOmset)} (${topSales.trxCount} trx)`
              : 'Belum ada penjualan'
          }
          tone="text-[#007D85]"
          icon={<ShoppingBag className="w-4 h-4 text-[#007D85]" />}
        />
      </div>

      {/* Grafik Perbandingan Penjualan per Karyawan */}
      <div className="premium-card rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              Statistik Omzet Penjualan per Karyawan (HEEJOO vs JEDA)
            </h3>
            <p className="text-[11px] text-slate-500">
              Dicocokkan otomatis dari nama kasir pada transaksi POS dengan Data Pegawai &amp; akun login terhubung.
            </p>
          </div>
        </div>

        {salesChartData.length === 0 || totalTeamOmset === 0 ? (
          <div className="text-xs text-slate-400 text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            Belum ada transaksi penjualan yang terhubung ke karyawan pada periode ini.
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="nama" fontSize={11} />
                <YAxis
                  fontSize={11}
                  tickFormatter={(v) =>
                    Number(v) >= 1000000
                      ? `${(Number(v) / 1000000).toFixed(1)}jt`
                      : `${Math.round(Number(v) / 1000)}rb`
                  }
                />
                <Tooltip
                  formatter={(v) => formatRupiah(Number(v))}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullName || ''
                  }
                />
                <Bar dataKey="HEEJOO" stackId="a" fill="#059669" radius={[0, 0, 0, 0]} />
                <Bar dataKey="JEDA" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Tabel Peringkat & Penilaian Performa */}
      <div className="premium-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              Peringkat &amp; Penilaian Performa Karyawan
            </h3>
            <p className="text-[11px] text-slate-500">
              Evaluasi objektif berbasis Kedisiplinan Absensi (50%) dan Kontribusi Penjualan POS (50%).
            </p>
          </div>
          <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#00A3AD] shrink-0" />
            <span>A ≥ 85 • B 70–84 • C 55–69 • D &lt; 55</span>
          </div>
        </div>

        {/* Mobile Card List (< md) */}
        <div className="md:hidden space-y-2.5">
          {metrics.length === 0 ? (
            <div className="text-center text-slate-400 text-xs py-8">
              Belum ada data pegawai aktif untuk dinilai.
            </div>
          ) : (
            metrics.map((m, idx) => (
              <div
                key={m.employee.id}
                className="rounded-2xl border border-slate-200/85 bg-slate-50/50 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="mds-numeric w-7 h-7 rounded-xl bg-[#0F172A] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {m.employee.name}
                      </div>
                      <div className="text-[10.5px] text-slate-500 truncate">
                        {m.employee.nip} • {m.employee.position}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${GRADE_STYLE[m.grade]}`}
                    >
                      {m.overallScore} ({m.grade})
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white border border-slate-200/70 px-2.5 py-2">
                    <div className="text-[10px] text-slate-400 font-semibold">Omzet Penjualan</div>
                    <div className="mds-numeric text-xs font-extrabold text-emerald-700 truncate">
                      {formatRupiah(m.totalOmset)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {m.trxCount} trx • {m.itemsSold} item
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200/70 px-2.5 py-2">
                    <div className="text-[10px] text-slate-400 font-semibold">Disiplin Absen</div>
                    <div className="mds-numeric text-xs font-extrabold text-slate-800">
                      {m.disciplineScore}/100 ({m.attendanceRatePct}%)
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      H {m.hadir} • T {m.terlambat} • A {m.alpha}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2.5 pr-3">#</th>
                <th className="py-2.5 px-3">Karyawan</th>
                <th className="py-2.5 px-3 text-center">Skor &amp; Grade</th>
                <th className="py-2.5 px-3">Kedisiplinan Absensi</th>
                <th className="py-2.5 px-3 text-right">Transaksi &amp; Item</th>
                <th className="py-2.5 px-3 text-right">Omzet Penjualan</th>
                <th className="py-2.5 pl-3 text-right">Rata-rata / Nota</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.map((m, idx) => (
                <tr key={m.employee.id}>
                  <td className="py-3 pr-3 font-extrabold text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-900">{m.employee.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {m.employee.nip} • {m.employee.position}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <span className="font-extrabold text-slate-900 text-sm">
                        {m.overallScore}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${GRADE_STYLE[m.grade]}`}
                      >
                        {m.grade} • {m.gradeLabel}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-800">
                      Skor {m.disciplineScore}/100 ({m.attendanceRatePct}% hadir)
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Hadir {m.hadir} • Telat {m.terlambat} • Izin/Cuti {m.izinCutiSakit} • Alpha {m.alpha}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <div className="font-bold text-slate-900">{m.trxCount} trx</div>
                    <div className="text-[10px] text-slate-500">{m.itemsSold} item</div>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <div className="font-extrabold text-emerald-700">
                      {formatRupiah(m.totalOmset)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      H: {formatRupiah(m.heejooOmset)} • J: {formatRupiah(m.jedaOmset)}
                    </div>
                  </td>
                  <td className="py-3 pl-3 text-right font-semibold text-slate-800 whitespace-nowrap">
                    {formatRupiah(m.avgOrderValue)}
                  </td>
                </tr>
              ))}
              {metrics.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-slate-400 py-8">
                    Belum ada data pegawai aktif untuk dinilai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
