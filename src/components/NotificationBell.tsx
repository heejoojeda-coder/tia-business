import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bell, CheckCheck, LogIn, LogOut, ShoppingBag, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { AppNotificationKind } from '../utils/notifications'

const KIND_ICON: Record<AppNotificationKind, { bg: string; icon: React.ReactNode }> = {
  clock_in: {
    bg: 'bg-emerald-100 text-emerald-700',
    icon: <LogIn className="w-3.5 h-3.5" />,
  },
  clock_out: {
    bg: 'bg-indigo-100 text-[#007D85]',
    icon: <LogOut className="w-3.5 h-3.5" />,
  },
  transaction: {
    bg: 'bg-teal-100 text-teal-700',
    icon: <ShoppingBag className="w-3.5 h-3.5" />,
  },
  info: {
    bg: 'bg-slate-100 text-slate-600',
    icon: <Bell className="w-3.5 h-3.5" />,
  },
}

export const NotificationBell: React.FC<{ variant?: 'topbar' | 'hub' | 'mobile-dark' }> = ({
  variant = 'topbar',
}) => {
  const {
    notificationHistory,
    unreadNotificationCount,
    markAllNotificationsRead,
    clearNotificationHistory,
  } = useApp()

  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const dropdownRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (ev: MouseEvent) => {
      const target = ev.target as Node
      const insideTrigger = containerRef.current?.contains(target)
      const insideDropdown = dropdownRef.current?.contains(target)
      if (!insideTrigger && !insideDropdown) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const handleToggle = () => {
    const next = !open
    setOpen(next)
    if (next && unreadNotificationCount > 0) {
      markAllNotificationsRead()
    }
  }

  const triggerCls =
    variant === 'hub'
      ? 'relative inline-flex items-center justify-center p-2 rounded-full liquid-glass-pill text-[#0F172A] hover:text-[#047857] transition cursor-pointer hover:scale-[1.03]'
      : variant === 'mobile-dark'
      ? 'relative inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-white transition cursor-pointer'
      : 'relative inline-flex items-center justify-center p-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 transition cursor-pointer'

  const dropdownEl = open ? (
    <div
      ref={dropdownRef}
      className={
        variant === 'mobile-dark'
          ? 'fixed inset-x-3 top-16 max-w-md mx-auto premium-card rounded-3xl shadow-2xl z-[60] overflow-hidden'
          : 'fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 premium-card rounded-3xl shadow-2xl z-50 overflow-hidden'
      }
    >
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-slate-900">Notifikasi Aplikasi</div>
          <div className="text-[10px] text-slate-500 truncate">
            Riwayat Clock In, Clock Out &amp; Transaksi POS
          </div>
        </div>
        {notificationHistory.length > 0 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="p-2 rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
              title="Tandai semua sudah dibaca"
              aria-label="Tandai semua sudah dibaca"
            >
              <CheckCheck className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={clearNotificationHistory}
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
              title="Bersihkan riwayat notifikasi"
              aria-label="Bersihkan riwayat notifikasi"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div className="max-h-[60dvh] sm:max-h-80 overflow-y-auto divide-y divide-slate-100">
        {notificationHistory.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-slate-400">
            Belum ada notifikasi aktivitas.
          </div>
        ) : (
          notificationHistory.map((item) => {
            const style = KIND_ICON[item.kind] || KIND_ICON.info
            return (
              <div
                key={item.id}
                className={`px-4 py-3 flex items-start gap-3 text-xs ${
                  item.read ? 'bg-white' : 'bg-emerald-50/35'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${style.bg}`}
                >
                  {style.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">{item.title}</span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                    {item.message}
                  </p>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  ) : null

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className={triggerCls}
        title="Notifikasi Aplikasi (Clock In, Clock Out & Transaksi)"
        aria-label="Notifikasi Aplikasi"
      >
        <Bell className="w-4 h-4 shrink-0" />
        {unreadNotificationCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
            {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
          </span>
        )}
      </button>

      {variant === 'mobile-dark' && dropdownEl && typeof document !== 'undefined'
        ? createPortal(dropdownEl, document.body)
        : dropdownEl}
    </div>
  )
}
