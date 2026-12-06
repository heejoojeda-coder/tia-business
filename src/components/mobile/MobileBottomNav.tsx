import React from 'react'
import {
  Clock,
  Home,
  LayoutGrid,
  ShoppingCart,
  TrendingUp,
  UserCircle2,
  Users,
  Wallet,
} from 'lucide-react'
import { ModuleKey, UserRole } from '../../types'

export type MobileNavTabKey = 'hub' | 'pos' | 'finance' | 'hr' | 'account' | 'menu'

interface MobileBottomNavProps {
  activeTab: MobileNavTabKey
  role: UserRole | null
  hasClockInBadge?: boolean
  onSelectHub: () => void
  onOpenModule: (mod: ModuleKey, subPage?: string) => void
  onQuickClockIn?: () => void
  onOpenAccountOrMenu: () => void
  rightTabMode?: 'account' | 'menu'
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  role,
  hasClockInBadge = false,
  onSelectHub,
  onOpenModule,
  onQuickClockIn,
  onOpenAccountOrMenu,
  rightTabMode = 'account',
}) => {
  // Tombol tengah (FAB elevated) menyesuaikan role agar selalu jadi aksi paling sering dipakai
  const centerAction =
    role === 'keuangan'
      ? {
          label: 'Mutasi',
          icon: Wallet,
          isActive: activeTab === 'finance',
          onClick: () => onOpenModule('finance', 'transactions'),
          badge: false,
        }
      : role === 'hrd'
      ? {
          label: 'Absensi',
          icon: Clock,
          isActive: activeTab === 'hr',
          onClick: () => (onQuickClockIn ? onQuickClockIn() : onOpenModule('hr', 'attendance')),
          badge: false,
        }
      : {
          label: 'Kasir',
          icon: ShoppingCart,
          isActive: activeTab === 'pos',
          onClick: () => onOpenModule('pos', 'pos'),
          badge: hasClockInBadge,
        }

  const CenterIcon = centerAction.icon

  // Slot 2 (kiri tengah) & Slot 4 (kanan tengah) juga kontekstual namun stabil
  const leftSecondTab =
    role === 'kasir'
      ? {
          key: 'reports',
          label: 'Laporan',
          icon: TrendingUp,
          isActive: activeTab === 'pos',
          onClick: () => onOpenModule('pos', 'reports'),
        }
      : {
          key: 'finance',
          label: 'Keuangan',
          icon: Wallet,
          isActive: activeTab === 'finance',
          onClick: () => onOpenModule('finance', 'dashboard'),
        }

  const rightSecondTab =
    role === 'kasir'
      ? {
          key: 'clock',
          label: 'Absensi',
          icon: Clock,
          isActive: false,
          onClick: () => (onQuickClockIn ? onQuickClockIn() : onOpenModule('hr', 'attendance')),
        }
      : {
          key: 'hr',
          label: 'HRD',
          icon: Users,
          isActive: activeTab === 'hr',
          onClick: () => onOpenModule('hr', 'dashboard'),
        }

  const LeftSecondIcon = leftSecondTab.icon
  const RightSecondIcon = rightSecondTab.icon

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 no-print">
      <div className="bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_28px_-12px_rgba(15,23,42,0.14)] px-2 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))]">
        <div className="max-w-md mx-auto grid grid-cols-5 items-end">
          {/* 1. Beranda */}
          <button
            type="button"
            onClick={onSelectHub}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition cursor-pointer ${
              activeTab === 'hub' ? 'text-[#047857]' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Home
              className={`w-5 h-5 ${activeTab === 'hub' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
            />
            <span
              className={`text-[10px] leading-tight ${
                activeTab === 'hub' ? 'font-extrabold' : 'font-semibold'
              }`}
            >
              Beranda
            </span>
          </button>

          {/* 2. Slot kiri-tengah */}
          <button
            type="button"
            onClick={leftSecondTab.onClick}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition cursor-pointer ${
              leftSecondTab.isActive ? 'text-[#047857]' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <LeftSecondIcon
              className={`w-5 h-5 ${leftSecondTab.isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
            />
            <span
              className={`text-[10px] leading-tight ${
                leftSecondTab.isActive ? 'font-extrabold' : 'font-semibold'
              }`}
            >
              {leftSecondTab.label}
            </span>
          </button>

          {/* 3. Center Elevated Action Button (Signature Mobile Banking FAB) */}
          <div className="flex flex-col items-center justify-end -mt-6">
            <button
              type="button"
              onClick={centerAction.onClick}
              className="relative w-13 h-13 rounded-2xl mbank-fab-gradient text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer ring-4 ring-white"
              aria-label={centerAction.label}
            >
              <CenterIcon className="w-6 h-6 stroke-[2.2]" />
              {centerAction.badge && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white" />
              )}
            </button>
            <span
              className={`text-[10px] mt-1 leading-tight ${
                centerAction.isActive ? 'font-extrabold text-[#047857]' : 'font-bold text-slate-700'
              }`}
            >
              {centerAction.label}
            </span>
          </div>

          {/* 4. Slot kanan-tengah */}
          <button
            type="button"
            onClick={rightSecondTab.onClick}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition cursor-pointer ${
              rightSecondTab.isActive ? 'text-[#047857]' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <RightSecondIcon
              className={`w-5 h-5 ${rightSecondTab.isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
            />
            <span
              className={`text-[10px] leading-tight ${
                rightSecondTab.isActive ? 'font-extrabold' : 'font-semibold'
              }`}
            >
              {rightSecondTab.label}
            </span>
          </button>

          {/* 5. Akun atau Menu Modul */}
          <button
            type="button"
            onClick={onOpenAccountOrMenu}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition cursor-pointer ${
              activeTab === 'account' || activeTab === 'menu'
                ? 'text-[#047857]'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            {rightTabMode === 'menu' ? (
              <LayoutGrid className="w-5 h-5 stroke-[1.9]" />
            ) : (
              <UserCircle2 className="w-5 h-5 stroke-[1.9]" />
            )}
            <span className="text-[10px] font-semibold leading-tight">
              {rightTabMode === 'menu' ? 'Menu' : 'Akun'}
            </span>
          </button>
        </div>
      </div>
    </nav>
  )
}
