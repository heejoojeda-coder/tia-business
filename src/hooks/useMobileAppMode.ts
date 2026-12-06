import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'

const MOBILE_BREAKPOINT_QUERY = '(max-width: 767px)'

export interface MobileAppModeState {
  /** True saat berjalan di APK Android/iOS (Capacitor) atau layar smartphone (< 768px) */
  isMobileApp: boolean
  /** True hanya saat berjalan di aplikasi native Capacitor (Android/iOS) */
  isNativeApp: boolean
  /** True saat lebar viewport browser <= 767px */
  isSmallViewport: boolean
}

function getInitialIsSmallViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(MOBILE_BREAKPOINT_QUERY).matches
}

export function useMobileAppMode(): MobileAppModeState {
  const isNativeApp = Capacitor.isNativePlatform()
  const [isSmallViewport, setIsSmallViewport] = useState<boolean>(getInitialIsSmallViewport)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia(MOBILE_BREAKPOINT_QUERY)
    const handleChange = (ev: MediaQueryListEvent) => {
      setIsSmallViewport(ev.matches)
    }

    setIsSmallViewport(mql.matches)

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange)
      return () => mql.removeEventListener('change', handleChange)
    }
    mql.addListener(handleChange)
    return () => mql.removeListener(handleChange)
  }, [])

  return {
    isMobileApp: isNativeApp || isSmallViewport,
    isNativeApp,
    isSmallViewport,
  }
}
