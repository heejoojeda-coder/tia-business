import React from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Cloud,
  HardDrive,
  Lock,
  Settings,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ROLE_LABELS } from '../data/seedData'
import { formatDateTime, formatRupiah, getTodayISO } from '../utils/format'
import { getTransactionBrandTotals } from '../utils/brands'

export const PortalHub: React.FC = () => {
  const { db, session, canAccess, setActiveModule, syncStatus, lastSyncedAt, syncNow } = useApp()

  const today = getTodayISO()

  // POS stats
  const todayPosTx = db.posTransactions.filter((t) => t.date.startsWith(today))
  const todaySales = todayPosTx.reduce((sum, t) => sum + t.total, 0)
  const todayBrandSales = todayPosTx.reduce(
    (acc, t) => {
      const b = getTransactionBrandTotals(t, db.products)
      acc.HEEJOO += b.HEEJOO
      acc.JEDA += b.JEDA
      return acc
    },
    { HEEJOO: 0, JEDA: 0 }
  )
  const lowStockCount = db.products.filter((p) => p.active && p.stock <= p.minStock).length

  // Finance stats
  const totalBalance = db.financeAccounts.reduce((accSum, acc) => {
    const txDelta = db.financeTransactions
      .filter((t) => t.accountId === acc.id)
      .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0)
    return accSum + acc.initialBalance + txDelta
  }, 0)

  const totalIncome = db.financeTransactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0)
  const totalExpense = db.financeTransactions
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0)

  // HR stats
  const activeEmployees = db.employees.filter((e) => e.status === 'Aktif').length
  const todayPresent = db.attendance.filter(
    (a) => a.date === today && (a.status === 'Hadir' || a.status === 'Terlambat')
  ).length

  const modules = [
    {
      key: 'pos' as const,
      title: 'Aplikasi Kasir Penjualan',
      subtitle: 'Point of Sale (POS), katalog produk, stok otomatis & cetak struk.',
      icon: <ShoppingCart className="w-6 h-6 text-white" />,
      gradient: 'from-emerald-500 to-teal-600',
      badge: `${todayPosTx.length} transaksi hari ini`,
      metricLabel: 'Omzet Hari Ini',
      metricValue: formatRupiah(todaySales),
      allowed: canAccess('pos'),
    },
    {
      key: 'finance' as const,
      title: 'Aplikasi Manajemen Keuangan',
      subtitle: 'Arus kas masuk/keluar, multi rekening, anggaran & laporan laba rugi.',
      icon: <Wallet className="w-6 h-6 text-white" />,
      gradient: 'from-amber-500 to-orange-600',
      badge: `${db.financeAccounts.length} akun kas/bank`,
      metricLabel: 'Total Saldo Kas & Bank',
      metricValue: formatRupiah(totalBalance),
      allowed: canAccess('finance'),
    },
    {
      key: 'hr' as const,
      title: 'Aplikasi Manajemen Kepegawaian',
      subtitle: 'Data pegawai, absensi harian, slip gaji & penggajian terintegrasi.',
      icon: <Users className="w-6 h-6 text-white" />,
      gradient: 'from-sky-500 to-indigo-600',
      badge: `${todayPresent}/${activeEmployees} hadir hari ini`,
      metricLabel: 'Total Pegawai Aktif',
      metricValue: `${activeEmployees} Orang`,
      allowed: canAccess('hr'),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 rounded-2xl p-6 text-white shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="text-indigo-200 text-xs font-semibold uppercase tracking-wider mb-1">
            Portal Hub • {ROLE_LABELS[session?.user.role || 'owner']}
          </div>
          <h2 className="text-2xl font-bold tracking-tight">
            Halo, {session?.user.name || 'Pengguna'}
          </h2>
          <p className="text-indigo-100 text-sm mt-1">
            Pilih modul aplikasi di bawah untuk mulai bekerja. Seluruh modul saling terintegrasi
            secara otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {session?.mode === 'google' ? (
            <button
              onClick={syncNow}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold backdrop-blur transition cursor-pointer"
            >
              <Cloud className="w-4 h-4 text-emerald-300" />
              <span>
                {syncStatus === 'syncing'
                  ? 'Menyinkronkan...'
                  : lastSyncedAt
                  ? `Sheets Tersinkron ${formatDateTime(lastSyncedAt)}`
                  : 'Muat Ulang Google Sheets'}
              </span>
            </button>
          ) : (
            <button
              onClick={() => canAccess('settings') && setActiveModule('settings')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold backdrop-blur transition cursor-pointer"
            >
              <HardDrive className="w-4 h-4 text-amber-300" />
              <span>Mode Lokal • Hubungkan Google Sheets</span>
            </button>
          )}
          {canAccess('settings') && (
            <button
              onClick={() => setActiveModule('settings')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-semibold transition cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>Pengaturan</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Quick Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Penjualan Hari Ini</span>
            <ShoppingCart className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-2">{formatRupiah(todaySales)}</div>
          <div className="text-xs text-slate-500 mt-1">
            {todayPosTx.length} struk • <span className="text-emerald-700 font-semibold">HEEJOO {formatRupiah(todayBrandSales.HEEJOO)}</span> • <span className="text-amber-700 font-semibold">JEDA {formatRupiah(todayBrandSales.JEDA)}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Laba Bersih (Total)</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-2">
            {formatRupiah(totalIncome - totalExpense)}
          </div>
          <div className="text-xs text-emerald-600 mt-1">
            Masuk {formatRupiah(totalIncome)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Kehadiran Pegawai</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-2">
            {todayPresent} / {activeEmployees}
          </div>
          <div className="text-xs text-slate-500 mt-1">Pegawai hadir hari ini</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Peringatan Stok</span>
            <AlertTriangle
              className={`w-4 h-4 ${lowStockCount > 0 ? 'text-amber-500' : 'text-emerald-500'}`}
            />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-2">{lowStockCount} Produk</div>
          <div className="text-xs text-slate-500 mt-1">
            {lowStockCount > 0 ? 'Perlu restock segera' : 'Semua stok aman'}
          </div>
        </div>
      </div>

      {/* 3 Core Module Cards */}
      <div>
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3">
          Modul Aplikasi
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {modules.map((mod) => (
            <div
              key={mod.key}
              className={`bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs flex flex-col justify-between transition ${
                mod.allowed ? 'hover:shadow-md hover:border-indigo-300' : 'opacity-75'
              }`}
            >
              <div className="p-5">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${mod.gradient} flex items-center justify-center shadow-sm`}
                  >
                    {mod.icon}
                  </div>
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                    {mod.badge}
                  </span>
                </div>

                <h4 className="text-lg font-bold text-slate-900">{mod.title}</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{mod.subtitle}</p>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <div className="text-[11px] text-slate-400 font-medium uppercase">
                    {mod.metricLabel}
                  </div>
                  <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                    {mod.allowed ? mod.metricValue : '••••••'}
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100">
                {mod.allowed ? (
                  <button
                    onClick={() => setActiveModule(mod.key)}
                    className="w-full flex items-center justify-between text-sm font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    <span>Buka Modul</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Tidak tersedia untuk role {ROLE_LABELS[session?.user.role || 'kasir']}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Cross-module Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-bold text-slate-900 text-sm">Transaksi Kasir Terbaru</h4>
            {canAccess('pos') && (
              <button
                onClick={() => setActiveModule('pos')}
                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Lihat Semua
              </button>
            )}
          </div>
          {db.posTransactions.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Belum ada transaksi kasir.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {db.posTransactions.slice(0, 5).map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {tx.invoiceNo} • {tx.customerName || 'Pelanggan Umum'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatDateTime(tx.date)} • {tx.paymentMethod}
                    </div>
                  </div>
                  <div className="text-xs font-bold text-emerald-600 shrink-0">
                    +{formatRupiah(tx.total)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-bold text-slate-900 text-sm">Mutasi Keuangan Terbaru</h4>
            {canAccess('finance') && (
              <button
                onClick={() => setActiveModule('finance')}
                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Lihat Semua
              </button>
            )}
          </div>
          {db.financeTransactions.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Belum ada mutasi keuangan.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {db.financeTransactions.slice(0, 5).map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {tx.description}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {tx.date} • {tx.category}
                    </div>
                  </div>
                  <div
                    className={`text-xs font-bold shrink-0 ${
                      tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatRupiah(tx.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
