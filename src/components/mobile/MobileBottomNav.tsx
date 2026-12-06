import React from 'react'

export interface MobileNavItem {
  key: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  active?: boolean
  badge?: boolean | number
  onClick: () => void
}

interface MobileBottomNavProps {
  /** Tepat 5 item. Item ke-3 (index 2) tampil sebagai tombol tengah yang menonjol. */
  items: MobileNavItem[]
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ items }) => {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 no-print">
      <div className="bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_28px_-12px_rgba(15,23,42,0.14)] px-2 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))]">
        <div className="max-w-md mx-auto grid grid-cols-5 items-end">
          {items.map((item, idx) => {
            const Icon = item.icon
            const isCenter = idx === 2

            if (isCenter) {
              return (
                <div key={item.key} className="flex flex-col items-center justify-end -mt-6">
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="relative w-14 h-14 rounded-2xl mbank-fab-gradient text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer ring-4 ring-white"
                    aria-label={item.label}
                  >
                    <Icon className="w-6 h-6 stroke-[2.2]" />
                    {item.badge ? (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white" />
                    ) : null}
                  </button>
                  <span
                    className={`text-[10px] mt-1 leading-tight ${
                      item.active ? 'font-extrabold text-[#047857]' : 'font-bold text-slate-700'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              )
            }

            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] rounded-xl transition cursor-pointer active:scale-95 ${
                  item.active ? 'text-[#047857]' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <span className="relative">
                  <Icon className={`w-5 h-5 ${item.active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-extrabold flex items-center justify-center ring-2 ring-white">
                      {item.badge}
                    </span>
                  )}
                  {item.badge === true && (
                    <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-white" />
                  )}
                </span>
                <span
                  className={`text-[10px] leading-tight ${
                    item.active ? 'font-extrabold' : 'font-semibold'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
