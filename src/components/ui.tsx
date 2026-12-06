import React from 'react'
import { X } from 'lucide-react'

export const Modal: React.FC<{
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
  wide?: boolean
}> = ({ open, title, subtitle, onClose, children, wide }) => {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2.5 sm:p-4 no-print">
      <div
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div
        className={`relative bg-white/98 backdrop-blur-xl rounded-3xl border border-slate-200/80 shadow-[0_28px_60px_-16px_rgba(15,23,42,0.32)] w-full ${
          wide ? 'max-w-2xl' : 'max-w-lg'
        } max-h-[90dvh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0 bg-white/95 backdrop-blur-md">
          <div className="min-w-0">
            <h3 className="font-extrabold text-slate-900 tracking-tight truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2.5 -mr-1 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6">
          {children}
        </div>
      </div>
    </div>
  )
}

export const Field: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <label className="block">
    <span className="block text-xs font-bold text-slate-700 mb-1.5">{label}</span>
    {children}
  </label>
)

export const inputCls =
  'w-full px-3.5 py-2.5 text-base sm:text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-[#007D85] transition'

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#047857] via-[#059669] to-[#007D85] hover:brightness-105 active:scale-[0.99] text-white text-xs font-bold shadow-[0_8px_20px_-8px_rgba(4,120,87,0.55)] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200/90 hover:border-emerald-300 hover:bg-emerald-50/40 text-slate-700 hover:text-[#047857] text-xs font-bold shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition cursor-pointer disabled:opacity-50'

export const TabBar = <T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: T; label: string; icon?: React.ReactNode; badge?: number | string }[]
  active: T
  onChange: (k: T) => void
}) => (
  <div className="flex w-full sm:inline-flex sm:w-auto overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 p-1.5 rounded-2xl bg-white/90 border border-slate-200/80 shadow-[0_4px_16px_-10px_rgba(15,23,42,0.1)] no-print">
    {tabs.map((t) => {
      const isActive = active === t.key
      return (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
            isActive
              ? 'bg-gradient-to-r from-[#047857] to-[#007D85] text-white shadow-[0_6px_16px_-6px_rgba(4,120,87,0.5)]'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
          }`}
        >
          {t.icon}
          <span>{t.label}</span>
          {t.badge !== undefined && t.badge !== 0 && (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold mds-numeric ${
                isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {t.badge}
            </span>
          )}
        </button>
      )
    })}
  </div>
)

export type StatAccent = 'emerald' | 'teal' | 'amber' | 'rose' | 'slate'

const ACCENT_MAP: Record<
  StatAccent,
  {
    bar: string
    iconBg: string
    glow: string
    spark: string
    badgePos: string
  }
> = {
  emerald: {
    bar: 'from-emerald-500 to-teal-500',
    iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    glow: 'from-emerald-500/10 via-transparent to-transparent',
    spark: '#059669',
    badgePos: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  teal: {
    bar: 'from-[#007D85] to-[#00A3AD]',
    iconBg: 'bg-teal-50 text-[#007D85] border-teal-100',
    glow: 'from-teal-500/10 via-transparent to-transparent',
    spark: '#007D85',
    badgePos: 'bg-teal-50 text-[#007D85] border-teal-200/80',
  },
  amber: {
    bar: 'from-amber-400 to-orange-500',
    iconBg: 'bg-amber-50 text-amber-700 border-amber-100',
    glow: 'from-amber-500/10 via-transparent to-transparent',
    spark: '#D97706',
    badgePos: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  rose: {
    bar: 'from-rose-500 to-pink-500',
    iconBg: 'bg-rose-50 text-rose-600 border-rose-100',
    glow: 'from-rose-500/10 via-transparent to-transparent',
    spark: '#E11D48',
    badgePos: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
  slate: {
    bar: 'from-slate-600 to-slate-400',
    iconBg: 'bg-slate-100 text-slate-700 border-slate-200/80',
    glow: 'from-slate-400/10 via-transparent to-transparent',
    spark: '#475569',
    badgePos: 'bg-slate-100 text-slate-700 border-slate-200/80',
  },
}

function buildSparklinePath(data: number[], width = 88, height = 28): { line: string; area: string } {
  if (data.length < 2) return { line: '', area: '' }
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const padY = 4
  const pts = data.map((v, i) => ({
    x: (i / (data.length - 1)) * width,
    y: height - padY - ((v - min) / range) * (height - padY * 2),
  }))

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]
    const p1 = pts[i + 1]
    const cx = ((p0.x + p1.x) / 2).toFixed(1)
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`
  }
  const area = `${d} L ${width} ${height} L 0 ${height} Z`
  return { line: d, area }
}

export const StatCard: React.FC<{
  label: string
  value: string
  hint?: string
  icon?: React.ReactNode
  tone?: string
  accent?: StatAccent
  badge?: string
  sparkline?: number[]
}> = ({
  label,
  value,
  hint,
  icon,
  tone = 'text-[#0F172A]',
  accent = 'emerald',
  badge,
  sparkline,
}) => {
  const style = ACCENT_MAP[accent]
  const spark = sparkline && sparkline.length >= 2 ? buildSparklinePath(sparkline) : null
  const sparkId = React.useId()

  return (
    <div className="premium-card premium-card-hover relative overflow-hidden rounded-2xl p-3.5 sm:p-5">
      {/* Subtle corner glow */}
      <div
        className={`pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-gradient-to-br ${style.glow} blur-2xl`}
      />
      {/* Top hairline accent */}
      <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${style.bar} opacity-85`} />

      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
            {label}
          </div>
          {badge && (
            <span
              className={`mt-1.5 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border mds-numeric ${style.badgePos}`}
            >
              {badge}
            </span>
          )}
        </div>
        {icon && (
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-xs ${style.iconBg}`}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="relative mt-2 sm:mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className={`text-base sm:text-2xl font-extrabold tracking-tight mds-numeric truncate ${tone}`}>
            {value}
          </div>
          {hint && <div className="text-[11px] text-slate-500 mt-1 leading-snug">{hint}</div>}
        </div>

        {spark && (
          <svg
            viewBox="0 0 88 28"
            className="hidden sm:block w-20 h-7 shrink-0 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`sp-${sparkId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={style.spark} stopOpacity="0.28" />
                <stop offset="100%" stopColor={style.spark} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={spark.area} fill={`url(#sp-${sparkId})`} />
            <path
              d={spark.line}
              fill="none"
              stroke={style.spark}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>
    </div>
  )
}

export const PremiumChartTooltip: React.FC<{
  active?: boolean
  payload?: Array<{
    name?: string
    value?: number
    color?: string
    dataKey?: string
  }>
  label?: string
  valueFormatter?: (value: number, name?: string) => string
}> = ({ active, payload, label, valueFormatter }) => {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-2xl bg-slate-900/95 backdrop-blur-md text-white px-3.5 py-2.5 shadow-[0_18px_36px_-10px_rgba(15,23,42,0.5)] border border-white/10 min-w-[160px]">
      {label && (
        <div className="text-[11px] font-bold text-emerald-300 mb-1.5 pb-1 border-b border-white/10">
          {label}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || '#10B981' }}
              />
              {entry.name}
            </span>
            <span className="font-bold text-white mds-numeric">
              {valueFormatter
                ? valueFormatter(Number(entry.value ?? 0), entry.name)
                : Number(entry.value ?? 0).toLocaleString('id-ID')}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
