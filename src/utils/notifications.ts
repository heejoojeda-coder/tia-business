export type AppNotificationKind = 'clock_in' | 'clock_out' | 'transaction' | 'info'

export interface AppNotificationItem {
  id: string
  kind: AppNotificationKind
  title: string
  message: string
  timestamp: string
  createdAt?: string
  read?: boolean
}

/**
 * Mengirim notifikasi native browser / HP jika izin Notification sudah diberikan.
 */
export function triggerBrowserNotification(title: string, body: string): void {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    if (Notification.permission !== 'granted') return
    new Notification(title, {
      body,
      icon: '/icon-heejoo-jeda.png',
      badge: '/icon-heejoo-jeda.png',
    })
  } catch {
    // Abaikan jika browser/WebView membatasi constructor Notification langsung
  }
}
