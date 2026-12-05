import React from 'react'
import { Bell, LogIn, LogOut, ShoppingBag, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { AppNotificationKind } from '../utils/notifications'

const KIND_STYLES: Record<
  AppNotificationKind,
  { border: string; iconBg: string; icon: React.ReactNode }
> = {
  clock_in: {
    border: 'border-emerald-200 bg-white',
    iconBg: 'bg-emerald-100 text-emerald-700',
    icon: <LogIn className="w-4 h-4" />,
  },
  clock_out: {
    border: 'border-indigo-200 bg-white',
    iconBg: 'bg-indigo-100 text-indigo-700',
    icon: <LogOut className="w-4 h-4" />,
  },
  transaction: {
    border: 'border-teal-200 bg-white',
    iconBg: 'bg-teal-100 text-teal-700',
    icon: <ShoppingBag className="w-4 h-4" />,
  },
  info: {
    border: 'border-slate-200 bg-white',
    iconBg: 'bg-slate-100 text-slate-700',
    icon: <Bell className="w-4 h-4" />,
  },
}

export const AppToastStack: React.FC = () => {
  const { notifications, dismissNotification } = useApp()

  if (notifications.length === 0) return null

  return (
    <div className="fixed top-4 right-4 z-[70] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none no-print">
      {notifications.map((n) => {
        const st = KIND_STYLES[n.kind] || KIND_STYLES.info
        return (
          <div
            key={n.id}
            className={`pointer-events-auto rounded-2xl border shadow-xl p-3.5 flex items-start gap-3 transition-all ${st.border}`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${st.iconBg}`}
            >
              {st.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 truncate">{n.title}</span>
                <span className="text-[10px] text-slate-400 shrink-0">{n.timestamp}</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{n.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissNotification(n.id)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
