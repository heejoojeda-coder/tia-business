import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createSeedDatabase, DEFAULT_ATTENDANCE_SETTINGS } from '../data/seedData'
import {
  callSheetsApi,
  loginWithPasswordApi,
  logoutSessionApi,
  revokeGoogleToken,
  signInWithGoogle,
} from '../services/sheetsApi'
import {
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AttendanceStatus,
  AuthSession,
  BudgetItem,
  DatabaseState,
  DriveSyncStatus,
  Employee,
  FinanceAccount,
  FinanceTransaction,
  LeaveRequest,
  ModuleKey,
  PayrollRecord,
  PortalSettings,
  PortalUser,
  PosEditTransactionInput,
  PosRefundCancelInput,
  PosTransaction,
  PosTransactionLogEntry,
  Product,
  ShiftCode,
  ShiftScheduleRecord,
  ShiftSwapRequest,
  UserRole,
} from '../types'
import { formatRupiah, generateId, getTodayISO } from '../utils/format'
import {
  AppNotificationItem,
  AppNotificationKind,
  triggerBrowserNotification,
} from '../utils/notifications'

const STORAGE_DB_KEY = 'yulitiani_hub_db_v1'
const STORAGE_SESSION_KEY = 'yulitiani_hub_session_v1'
const STORAGE_CONN_KEY = 'yulitiani_hub_conn_v1'
const STORAGE_NOTIF_KEY = 'yulitiani_hub_notif_v1'

interface ConnectionConfig {
  googleClientId: string
  appsScriptUrl: string
}

interface AppContextValue {
  db: DatabaseState
  session: AuthSession | null
  activeModule: ModuleKey
  setActiveModule: (mod: ModuleKey) => void
  canAccess: (mod: ModuleKey) => boolean
  myEmployee: Employee | null
  myTodayAttendance: AttendanceRecord | null
  needsClockInForPos: boolean

  // App Notifications
  notifications: AppNotificationItem[]
  notificationHistory: AppNotificationItem[]
  unreadNotificationCount: number
  pushNotification: (kind: AppNotificationKind, title: string, message: string) => void
  dismissNotification: (id: string) => void
  markAllNotificationsRead: () => void
  clearNotificationHistory: () => void

  // Auth
  loginDemo: (role: UserRole) => void
  loginGoogle: (clientIdOverride?: string, scriptUrlOverride?: string) => Promise<void>
  loginPassword: (identifier: string, password: string) => Promise<void>
  logout: () => void
  switchDemoRole: (role: UserRole) => void

  // Sheets Sync
  syncStatus: DriveSyncStatus
  lastSyncedAt: string | null
  syncError: string | null
  syncNow: () => Promise<void>
  exportDatabaseJson: () => void
  importDatabaseJson: (raw: string) => Promise<void>
  resetDemoData: () => void
  saveConnectionConfig: (cfg: ConnectionConfig) => void

  // POS actions
  addProduct: (p: Omit<Product, 'id'>) => Promise<void>
  updateProduct: (id: string, p: Partial<Product>) => Promise<void>
  deleteProduct: (id: string) => Promise<void>
  uploadProductImage: (file: File, productName?: string) => Promise<string>
  createPosTransaction: (tx: Omit<PosTransaction, 'id' | 'invoiceNo' | 'date'>) => Promise<PosTransaction>
  refundOrCancelPosTransaction: (input: PosRefundCancelInput) => Promise<PosTransaction>
  editPosTransaction: (input: PosEditTransactionInput) => Promise<PosTransaction>

  // Finance actions
  addFinanceTransaction: (tx: Omit<FinanceTransaction, 'id'>) => Promise<void>
  deleteFinanceTransaction: (id: string) => Promise<void>
  addFinanceAccount: (acc: Omit<FinanceAccount, 'id'>) => Promise<void>
  updateBudget: (item: Omit<BudgetItem, 'id'>, id?: string) => Promise<void>
  deleteBudget: (id: string) => Promise<void>

  // HR actions
  addEmployee: (emp: Omit<Employee, 'id'>) => Promise<void>
  updateEmployee: (id: string, emp: Partial<Employee>) => Promise<void>
  deleteEmployee: (id: string) => Promise<void>
  upsertAttendance: (rec: Omit<AttendanceRecord, 'id'>) => Promise<void>
  createLeaveRequest: (
    req: Omit<LeaveRequest, 'id' | 'status' | 'requestedAt' | 'totalDays'>
  ) => Promise<void>
  reviewLeaveRequest: (
    id: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote?: string
  ) => Promise<void>
  deleteLeaveRequest: (id: string) => Promise<void>
  createAttendanceCorrection: (
    req: Omit<AttendanceCorrectionRequest, 'id' | 'status' | 'requestedAt'>
  ) => Promise<void>
  reviewAttendanceCorrection: (
    id: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote?: string
  ) => Promise<void>
  deleteAttendanceCorrection: (id: string) => Promise<void>
  upsertShiftSchedules: (
    records: { employeeId: string; date: string; shift: ShiftCode; notes?: string }[]
  ) => Promise<void>
  deleteShiftSchedule: (employeeId: string, date: string) => Promise<void>
  createShiftSwapRequest: (
    req: Omit<ShiftSwapRequest, 'id' | 'status' | 'requestedAt'>
  ) => Promise<void>
  reviewShiftSwapRequest: (
    id: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote?: string
  ) => Promise<void>
  deleteShiftSwapRequest: (id: string) => Promise<void>
  generatePayrollForPeriod: (period: string) => Promise<number>
  updatePayroll: (id: string, data: Partial<PayrollRecord>) => Promise<void>
  markPayrollPaid: (id: string, accountId: string) => Promise<void>

  // Settings & Users
  updateSettings: (partial: Partial<PortalSettings>) => Promise<void>
  addUser: (u: Omit<PortalUser, 'id'>) => Promise<void>
  updateUser: (id: string, u: Partial<PortalUser>) => Promise<void>
  deleteUser: (id: string) => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

function loadConnectionConfig(): ConnectionConfig {
  const envClient = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
  const envUrl = import.meta.env.VITE_APPS_SCRIPT_URL || ''
  try {
    const raw = localStorage.getItem(STORAGE_CONN_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ConnectionConfig>
      return {
        googleClientId: parsed.googleClientId || envClient,
        appsScriptUrl: parsed.appsScriptUrl || envUrl,
      }
    }
  } catch {
    // ignore
  }
  return { googleClientId: envClient, appsScriptUrl: envUrl }
}

function loadLocalDb(): DatabaseState {
  const conn = loadConnectionConfig()
  try {
    const raw = localStorage.getItem(STORAGE_DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DatabaseState
      if (parsed && parsed.version && parsed.settings) {
        const savedAtt = parsed.settings.attendanceSettings
        const isLegacyPlaceholderCoord =
          savedAtt && savedAtt.officeLat === -8.4967 && savedAtt.officeLng === 119.8877
        const resolvedAttSettings = !savedAtt
          ? DEFAULT_ATTENDANCE_SETTINGS
          : isLegacyPlaceholderCoord
          ? {
              ...savedAtt,
              officeLat: DEFAULT_ATTENDANCE_SETTINGS.officeLat,
              officeLng: DEFAULT_ATTENDANCE_SETTINGS.officeLng,
            }
          : savedAtt

        return {
          ...parsed,
          leaveRequests: parsed.leaveRequests ?? [],
          attendanceCorrections: parsed.attendanceCorrections ?? [],
          shiftSchedules: parsed.shiftSchedules ?? [],
          shiftSwapRequests: parsed.shiftSwapRequests ?? [],
          settings: {
            ...parsed.settings,
            attendanceSettings: resolvedAttSettings,
            googleClientId: conn.googleClientId || parsed.settings.googleClientId || '',
            appsScriptUrl: conn.appsScriptUrl || parsed.settings.appsScriptUrl || '',
          },
        }
      }
    }
  } catch {
    // fallback to seed
  }
  const seed = createSeedDatabase()
  seed.settings.googleClientId = conn.googleClientId
  seed.settings.appsScriptUrl = conn.appsScriptUrl
  return seed
}

function loadLocalSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AuthSession
      if (
        (parsed.mode === 'google' || parsed.mode === 'password') &&
        parsed.tokenExpiresAt &&
        Date.now() > parsed.tokenExpiresAt
      ) {
        return null
      }
      return parsed
    }
  } catch {
    return null
  }
  return null
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<DatabaseState>(() => loadLocalDb())
  const [session, setSession] = useState<AuthSession | null>(() => loadLocalSession())
  const [activeModule, setActiveModuleState] = useState<ModuleKey>('hub')
  const [syncStatus, setSyncStatus] = useState<DriveSyncStatus>(() => {
    const s = loadLocalSession()
    return s && (s.mode === 'google' || s.mode === 'password') ? 'idle' : 'local'
  })
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([])
  const [notificationHistory, setNotificationHistory] = useState<AppNotificationItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_NOTIF_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as AppNotificationItem[]
        if (Array.isArray(parsed)) return parsed.slice(0, 30)
      }
    } catch {
      // ignore
    }
    return []
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NOTIF_KEY, JSON.stringify(notificationHistory.slice(0, 30)))
    } catch {
      // ignore
    }
  }, [notificationHistory])

  const unreadNotificationCount = useMemo(
    () => notificationHistory.filter((n) => !n.read).length,
    [notificationHistory]
  )

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setNotificationHistory((prev) => prev.map((n) => ({ ...n, read: true })))
  }, [])

  const clearNotificationHistory = useCallback(() => {
    setNotificationHistory([])
  }, [])

  const pushNotification = useCallback(
    (kind: AppNotificationKind, title: string, message: string) => {
      const id = generateId('ntf')
      const now = new Date()
      const timestamp = now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
      const item: AppNotificationItem = {
        id,
        kind,
        title,
        message,
        timestamp,
        createdAt: now.toISOString(),
        read: false,
      }
      setNotifications((prev) => [item, ...prev].slice(0, 5))
      setNotificationHistory((prev) => [item, ...prev].slice(0, 30))
      triggerBrowserNotification(title, message)
      window.setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id))
      }, 6500)
    },
    []
  )

  const isCloud = Boolean(
    session && (session.mode === 'google' || session.mode === 'password') && session.accessToken
  )

  // Persist DB to localStorage (cache in cloud mode, primary in demo mode)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(db))
    } catch {
      // ignore
    }
  }, [db])

  // Persist Session
  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session))
      } else {
        localStorage.removeItem(STORAGE_SESSION_KEY)
      }
    } catch {
      // ignore
    }
  }, [session])

  const saveConnectionConfig = useCallback((cfg: ConnectionConfig) => {
    const clean = {
      googleClientId: cfg.googleClientId.trim(),
      appsScriptUrl: cfg.appsScriptUrl.trim(),
    }
    try {
      localStorage.setItem(STORAGE_CONN_KEY, JSON.stringify(clean))
    } catch {
      // ignore
    }
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        googleClientId: clean.googleClientId,
        appsScriptUrl: clean.appsScriptUrl,
      },
    }))
  }, [])

  const applyServerSnapshot = useCallback(
    (
      remoteDb: Partial<DatabaseState> | undefined,
      me: PortalUser | undefined,
      meta: { spreadsheetUrl?: string; sessionExpiresAt?: number } | undefined,
      connOverride?: ConnectionConfig,
      delta?: {
        posTransaction?: PosTransaction
        financeTransaction?: FinanceTransaction
        updatedProducts?: Array<{ id: string; stock: number }>
      }
    ) => {
      if (remoteDb) {
        setDb((prev) => ({
          ...prev,
          version: 1,
          updatedAt: new Date().toISOString(),
          users: remoteDb.users ?? prev.users,
          products: remoteDb.products ?? prev.products,
          posTransactions: remoteDb.posTransactions ?? prev.posTransactions,
          financeAccounts: remoteDb.financeAccounts ?? prev.financeAccounts,
          financeTransactions: remoteDb.financeTransactions ?? prev.financeTransactions,
          budgets: remoteDb.budgets ?? prev.budgets,
          employees: remoteDb.employees ?? prev.employees,
          attendance: remoteDb.attendance ?? prev.attendance,
          leaveRequests: remoteDb.leaveRequests ?? prev.leaveRequests ?? [],
          attendanceCorrections:
            remoteDb.attendanceCorrections ?? prev.attendanceCorrections ?? [],
          shiftSchedules: remoteDb.shiftSchedules ?? prev.shiftSchedules ?? [],
          shiftSwapRequests: remoteDb.shiftSwapRequests ?? prev.shiftSwapRequests ?? [],
          payrolls: remoteDb.payrolls ?? prev.payrolls,
          settings: {
            ...prev.settings,
            ...(remoteDb.settings || {}),
            attendanceSettings:
              remoteDb.settings?.attendanceSettings ??
              prev.settings.attendanceSettings ??
              DEFAULT_ATTENDANCE_SETTINGS,
            googleClientId: connOverride?.googleClientId ?? prev.settings.googleClientId,
            appsScriptUrl: connOverride?.appsScriptUrl ?? prev.settings.appsScriptUrl,
            spreadsheetUrl: meta?.spreadsheetUrl || prev.settings.spreadsheetUrl,
          },
        }))
      } else if (delta) {
        setDb((prev) => {
          const stockMap = new Map(
            (delta.updatedProducts || []).map((p) => [p.id, p.stock])
          )
          const nextProducts =
            stockMap.size > 0
              ? prev.products.map((prod) =>
                  stockMap.has(prod.id) ? { ...prod, stock: stockMap.get(prod.id)! } : prod
                )
              : prev.products
          const nextPosTransactions =
            delta.posTransaction &&
            !prev.posTransactions.some((t) => t.id === delta.posTransaction!.id)
              ? [...prev.posTransactions, delta.posTransaction]
              : prev.posTransactions
          const nextFinanceTransactions =
            delta.financeTransaction &&
            !prev.financeTransactions.some((t) => t.id === delta.financeTransaction!.id)
              ? [...prev.financeTransactions, delta.financeTransaction]
              : prev.financeTransactions
          return {
            ...prev,
            updatedAt: new Date().toISOString(),
            products: nextProducts,
            posTransactions: nextPosTransactions,
            financeTransactions: nextFinanceTransactions,
            settings: meta?.spreadsheetUrl
              ? { ...prev.settings, spreadsheetUrl: meta.spreadsheetUrl }
              : prev.settings,
          }
        })
      }
      if (me || meta?.sessionExpiresAt) {
        setSession((prev) => {
          if (!prev) return prev
          const nextUser = me ? { ...me, avatar: prev.user.avatar } : prev.user
          const nextExp = meta?.sessionExpiresAt ?? prev.tokenExpiresAt
          const userChanged =
            nextUser.id !== prev.user.id ||
            nextUser.name !== prev.user.name ||
            nextUser.email !== prev.user.email ||
            nextUser.username !== prev.user.username ||
            nextUser.role !== prev.user.role ||
            nextUser.active !== prev.user.active
          if (!userChanged && nextExp === prev.tokenExpiresAt) {
            return prev
          }
          return {
            ...prev,
            user: nextUser,
            tokenExpiresAt: nextExp,
          }
        })
      }
    },
    []
  )

  const lastBgSyncRef = useRef<number>(0)
  const inFlightMutationsRef = useRef<number>(0)
  const mutationEpochRef = useRef<number>(0)
  const mutationSeqCounterRef = useRef<number>(0)
  const latestAppliedMutationSeqRef = useRef<number>(0)
  const mutationQueueRef = useRef<Promise<unknown>>(Promise.resolve())

  const runCloudAction = useCallback(
    async <T = unknown,>(action: string, payload: Record<string, unknown> = {}): Promise<T> => {
      if (
        !session ||
        (session.mode !== 'google' && session.mode !== 'password') ||
        !session.accessToken
      ) {
        throw new Error('Tidak terhubung ke Google Sheets.')
      }

      const isReadOnlySync = action === 'sync'

      if (isReadOnlySync) {
        // Jangan tarik snapshot background saat ada perubahan (mutasi) yang sedang dikirim
        if (inFlightMutationsRef.current > 0) {
          return undefined as T
        }
        const startEpoch = mutationEpochRef.current
        setSyncStatus('syncing')
        setSyncError(null)
        try {
          const res = await callSheetsApi<T>(
            db.settings.appsScriptUrl,
            session.accessToken,
            action,
            payload,
            session.user.name
          )
          // Abaikan snapshot sync jika ada mutasi baru yang mulai/selesai selama sync berlangsung
          if (inFlightMutationsRef.current === 0 && mutationEpochRef.current === startEpoch) {
            applyServerSnapshot(res.db, res.me, res.meta, undefined, res.delta)
            setLastSyncedAt(new Date().toISOString())
            lastBgSyncRef.current = Date.now()
          }
          setSyncStatus('synced')
          return res.result as T
        } catch (err) {
          const errorObj = err as Error & { code?: string }
          setSyncStatus('error')
          setSyncError(errorObj.message || 'Gagal menghubungi server Google Sheets.')
          if (errorObj.code === 'AUTH') {
            setSession(null)
          }
          throw err
        }
      }

      // Mutasi cloud diantrekan berurutan agar respons lama tidak pernah menimpa perubahan terbaru
      inFlightMutationsRef.current += 1
      mutationEpochRef.current += 1
      const mySeq = ++mutationSeqCounterRef.current

      const executeMutation = async (): Promise<T> => {
        setSyncStatus('syncing')
        setSyncError(null)
        try {
          const res = await callSheetsApi<T>(
            db.settings.appsScriptUrl,
            session.accessToken!,
            action,
            payload,
            session.user.name
          )
          if (mySeq >= latestAppliedMutationSeqRef.current) {
            latestAppliedMutationSeqRef.current = mySeq
            applyServerSnapshot(res.db, res.me, res.meta, undefined, res.delta)
          }
          setSyncStatus('synced')
          setLastSyncedAt(new Date().toISOString())
          lastBgSyncRef.current = Date.now()
          return res.result as T
        } catch (err) {
          const errorObj = err as Error & { code?: string }
          setSyncStatus('error')
          setSyncError(errorObj.message || 'Gagal menghubungi server Google Sheets.')
          if (errorObj.code === 'AUTH') {
            setSession(null)
          }
          throw err
        } finally {
          inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1)
          mutationEpochRef.current += 1
        }
      }

      const queuedTask = mutationQueueRef.current.then(executeMutation, executeMutation)
      mutationQueueRef.current = queuedTask.catch(() => {})
      return queuedTask
    },
    [session, db.settings.appsScriptUrl, applyServerSnapshot]
  )

  // Sinkronisasi awal saat sesi dipulihkan (app dibuka ulang), saat resume ke foreground, dan rutin tiap 30 detik
  useEffect(() => {
    if (!isCloud) return

    const triggerSync = (force = false) => {
      if (document.visibilityState !== 'visible') return
      if (inFlightMutationsRef.current > 0) return
      const now = Date.now()
      if (!force && now - lastBgSyncRef.current < 15000) return
      lastBgSyncRef.current = now
      runCloudAction('sync').catch(() => {
        // error state already recorded; jika offline sesi tetap dipertahankan
      })
    }

    // Jika aplikasi baru dibuka dengan sesi tersimpan (belum pernah sync di sesi tab ini), langsung sync di latar belakang
    if (lastBgSyncRef.current === 0) {
      triggerSync(true)
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerSync(false)
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    const timer = window.setInterval(() => {
      triggerSync(false)
    }, 30000)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.clearInterval(timer)
    }
  }, [isCloud, runCloudAction])

  const mutateLocal = (updater: (prev: DatabaseState) => DatabaseState) => {
    setDb((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }))
  }

  const canAccess = (mod: ModuleKey): boolean => {
    if (!session) return false
    if (mod === 'hub') return true
    if (session.user.role === 'owner') return true
    const perms = db.settings.rolePermissions[session.user.role]
    if (!perms) return false
    return Boolean(perms[mod])
  }

  const setActiveModule = (mod: ModuleKey) => {
    if (mod === 'settings' ? Boolean(session) : canAccess(mod)) {
      setActiveModuleState(mod)
    }
  }

  // Cocokkan user yang login dengan data pegawai miliknya
  const myEmployee = useMemo<Employee | null>(() => {
    if (!session) return null
    const email = (session.user.email || '').trim().toLowerCase()
    const username = (session.user.username || '').trim().toLowerCase()
    const exact = db.employees.find((e) => {
      const linked = (e.linkedUserId || '').trim().toLowerCase()
      const empEmail = (e.email || '').trim().toLowerCase()
      return (
        (email && (linked === email || empEmail === email)) ||
        (username && (linked === username || empEmail === username))
      )
    })
    if (exact) return exact
    // Di Mode Demo, fallback ke pegawai aktif pertama agar alur Clock In/Out bisa langsung diuji
    if (session.mode === 'demo' && session.user.role !== 'owner') {
      return db.employees.find((e) => e.status !== 'Nonaktif') || null
    }
    return null
  }, [session, db.employees])

  const myTodayAttendance = useMemo<AttendanceRecord | null>(() => {
    if (!myEmployee) return null
    const today = getTodayISO()
    return db.attendance.find((a) => a.employeeId === myEmployee.id && a.date === today) || null
  }, [myEmployee, db.attendance])

  // Wajib Clock In aktif (sudah Clock In & belum Clock Out) sebelum membuka Kasir bagi role non-Owner
  const needsClockInForPos = Boolean(
    session &&
      session.user.role !== 'owner' &&
      (!myTodayAttendance?.checkIn || Boolean(myTodayAttendance?.checkOut))
  )

  // ===== AUTH =====
  const loginDemo = (role: UserRole) => {
    const found = db.users.find((u) => u.role === role) || {
      id: `demo-${role}`,
      name: `Demo ${role.toUpperCase()}`,
      email: `${role}@yulitiani.id`,
      role,
      active: true,
    }
    setSession({
      user: { ...found, lastLogin: new Date().toISOString() },
      mode: 'demo',
    })
    setSyncStatus('local')
    setSyncError(null)
    setActiveModuleState('hub')
  }

  const switchDemoRole = (role: UserRole) => {
    if (!session) return
    const found = db.users.find((u) => u.role === role)
    setSession({
      ...session,
      user: found ? { ...found, avatar: session.user.avatar } : { ...session.user, role },
    })
  }

  const loginGoogle = async (clientIdOverride?: string, scriptUrlOverride?: string) => {
    const clientId = (clientIdOverride ?? db.settings.googleClientId).trim()
    const scriptUrl = (scriptUrlOverride ?? db.settings.appsScriptUrl).trim()

    if (!scriptUrl) {
      throw new Error('URL Web App Google Apps Script wajib diisi.')
    }
    if (!clientId) {
      throw new Error('Google OAuth Client ID wajib diisi.')
    }

    saveConnectionConfig({ googleClientId: clientId, appsScriptUrl: scriptUrl })

    const auth = await signInWithGoogle(clientId)
    setSyncStatus('syncing')
    setSyncError(null)

    try {
      const res = await callSheetsApi<{ sessionToken?: string; expiresAt?: number } | null>(
        scriptUrl,
        auth.accessToken,
        'bootstrap',
        {},
        auth.profile.name
      )
      const me: PortalUser = res.me
        ? { ...res.me, avatar: auth.profile.picture }
        : {
            id: generateId('usr'),
            name: auth.profile.name,
            email: auth.profile.email,
            role: 'kasir',
            avatar: auth.profile.picture,
            active: true,
          }

      const persistentToken = res.result?.sessionToken || auth.accessToken
      const persistentExpiresAt =
        res.result?.expiresAt || res.meta?.sessionExpiresAt || auth.expiresAt

      applyServerSnapshot(res.db, me, res.meta, {
        googleClientId: clientId,
        appsScriptUrl: scriptUrl,
      })
      lastBgSyncRef.current = Date.now()
      setSession({
        user: me,
        mode: 'google',
        accessToken: persistentToken,
        tokenExpiresAt: persistentExpiresAt,
      })
      setSyncStatus('synced')
      setLastSyncedAt(new Date().toISOString())
      setActiveModuleState('hub')
    } catch (err) {
      setSyncStatus('error')
      const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Google Sheets.'
      setSyncError(msg)
      throw err
    }
  }

  const loginPassword = async (identifier: string, password: string) => {
    const scriptUrl = db.settings.appsScriptUrl.trim()
    if (!scriptUrl) {
      throw new Error('URL Web App Google Apps Script belum dikonfigurasi.')
    }
    setSyncStatus('syncing')
    setSyncError(null)
    try {
      const res = await loginWithPasswordApi(scriptUrl, identifier, password)
      const token = res.result?.sessionToken
      const expiresAt = res.result?.expiresAt || Date.now() + 30 * 24 * 3600 * 1000
      if (!token || !res.me) {
        throw new Error('Respons login tidak valid. Pastikan Code.gs sudah diperbarui ke versi terbaru.')
      }
      applyServerSnapshot(res.db, res.me, res.meta)
      lastBgSyncRef.current = Date.now()
      setSession({
        user: res.me,
        mode: 'password',
        accessToken: token,
        tokenExpiresAt: expiresAt,
      })
      setSyncStatus('synced')
      setLastSyncedAt(new Date().toISOString())
      setActiveModuleState('hub')
    } catch (err) {
      setSyncStatus('error')
      const msg = err instanceof Error ? err.message : 'Gagal login.'
      setSyncError(msg)
      throw err
    }
  }

  const logout = () => {
    const wasCloud = Boolean(session && (session.mode === 'google' || session.mode === 'password'))
    if (session?.accessToken) {
      if (session.accessToken.startsWith('ses_')) {
        void logoutSessionApi(db.settings.appsScriptUrl, session.accessToken)
      } else if (session.mode === 'google') {
        revokeGoogleToken(session.accessToken)
      }
    }
    lastBgSyncRef.current = 0
    setSession(null)
    setActiveModuleState('hub')
    setSyncStatus('local')
    setSyncError(null)
    // Bersihkan cache database sensitif di perangkat bersama setelah logout sesi Cloud
    if (wasCloud) {
      const fresh = createSeedDatabase()
      fresh.settings.googleClientId = db.settings.googleClientId
      fresh.settings.appsScriptUrl = db.settings.appsScriptUrl
      setDb(fresh)
      try {
        localStorage.removeItem(STORAGE_DB_KEY)
      } catch {
        // ignore
      }
    }
  }

  // ===== SYNC & BACKUP =====
  const syncNow = async () => {
    if (!isCloud) return
    await runCloudAction('sync')
  }

  const exportDatabaseJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `yulitiani-hub-backup-${getTodayISO()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importDatabaseJson = async (raw: string) => {
    const parsed = JSON.parse(raw) as DatabaseState
    if (!parsed || !parsed.products || !parsed.financeTransactions || !parsed.employees) {
      throw new Error('Format file JSON database tidak valid.')
    }
    if (isCloud) {
      await runCloudAction('importAll', { db: parsed })
    } else {
      const seed = createSeedDatabase()
      setDb({
        ...seed,
        ...parsed,
        users: parsed.users ?? seed.users,
        posTransactions: parsed.posTransactions ?? [],
        financeAccounts: parsed.financeAccounts ?? seed.financeAccounts,
        budgets: parsed.budgets ?? [],
        attendance: parsed.attendance ?? [],
        leaveRequests: parsed.leaveRequests ?? [],
        attendanceCorrections: parsed.attendanceCorrections ?? [],
        shiftSchedules: parsed.shiftSchedules ?? [],
        shiftSwapRequests: parsed.shiftSwapRequests ?? [],
        payrolls: parsed.payrolls ?? [],
        settings: {
          ...seed.settings,
          ...(parsed.settings || {}),
          rolePermissions: {
            ...seed.settings.rolePermissions,
            ...(parsed.settings?.rolePermissions || {}),
          },
          attendanceSettings: parsed.settings?.attendanceSettings ?? seed.settings.attendanceSettings,
          googleClientId: db.settings.googleClientId,
          appsScriptUrl: db.settings.appsScriptUrl,
        },
        updatedAt: new Date().toISOString(),
      })
    }
  }

  const resetDemoData = () => {
    if (isCloud) return
    const fresh = createSeedDatabase()
    fresh.settings.googleClientId = db.settings.googleClientId
    fresh.settings.appsScriptUrl = db.settings.appsScriptUrl
    setDb(fresh)
  }

  // ===== POS ACTIONS =====
  const addProduct = async (p: Omit<Product, 'id'>) => {
    if (isCloud) {
      await runCloudAction('upsert', { collection: 'products', record: p })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      products: [{ ...p, id: generateId('prd') }, ...prev.products],
    }))
  }

  const updateProduct = async (id: string, p: Partial<Product>) => {
    if (isCloud) {
      await runCloudAction('upsert', { collection: 'products', record: { ...p, id } })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      products: prev.products.map((item) => (item.id === id ? { ...item, ...p } : item)),
    }))
  }

  const deleteProduct = async (id: string) => {
    if (isCloud) {
      await runCloudAction('delete', { collection: 'products', id })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      products: prev.products.filter((item) => item.id !== id),
    }))
  }

  const uploadProductImage = async (file: File, productName?: string): Promise<string> => {
    if (!file.type.startsWith('image/')) {
      throw new Error('File harus berupa gambar (JPG, PNG, WEBP, dll.).')
    }
    if (file.size > 15 * 1024 * 1024) {
      throw new Error('Ukuran file foto melebihi 15 MB. Pilih foto dengan ukuran maksimal 15 MB.')
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onerror = () => reject(new Error('Gagal membaca file foto.'))
      reader.onload = () => resolve(String(reader.result || ''))
      reader.readAsDataURL(file)
    })

    if (!isCloud) {
      return dataUrl
    }

    const commaIdx = dataUrl.indexOf(',')
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl
    const ext = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '') || 'jpg'
    const cleanBase = (productName || file.name.replace(/\.[^.]+$/, '') || 'produk')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 40)
    const fileName = `${cleanBase}_${Date.now()}.${ext}`

    const res = await runCloudAction<{ fileId: string; imageUrl: string }>('uploadProductImage', {
      fileName,
      mimeType: file.type || 'image/jpeg',
      base64,
    })
    if (!res?.imageUrl) {
      throw new Error(
        'Gagal mendapatkan URL foto dari Google Drive. Pastikan Apps Script sudah diperbarui & izin Google Drive sudah disetujui Owner.'
      )
    }
    return res.imageUrl
  }

  const createPosTransaction = async (
    tx: Omit<PosTransaction, 'id' | 'invoiceNo' | 'date'>
  ): Promise<PosTransaction> => {
    if (isCloud) {
      const created = await runCloudAction<PosTransaction>('posCheckout', {
        ...tx,
        localDate: getTodayISO(),
        deltaOnly: true,
      })
      pushNotification(
        'transaction',
        `Transaksi Berhasil • ${created.invoiceNo}`,
        `${formatRupiah(created.total)} (${created.paymentMethod}) • ${created.customerName} • Kasir: ${created.cashierName}`
      )
      return created
    }

    const targetAccountId =
      tx.financeAccountId ||
      (tx.paymentMethod === 'Tunai'
        ? db.financeAccounts.find((a) => a.type === 'cash')?.id
        : ['QRIS', 'Grab', 'Gojek', 'E-Wallet'].includes(tx.paymentMethod)
        ? db.financeAccounts.find((a) => a.type === 'ewallet')?.id
        : db.financeAccounts.find((a) => a.type === 'bank')?.id) ||
      db.financeAccounts[0]?.id ||
      'acc-cash'

    const seq = String(db.posTransactions.length + 1).padStart(4, '0')
    const year = new Date().getFullYear()
    const newTx: PosTransaction = {
      ...tx,
      id: generateId('pos'),
      invoiceNo: `INV-${year}-${seq}`,
      date: new Date().toISOString(),
      financeAccountId: targetAccountId,
      status: 'completed',
      refundedAmount: 0,
      adjustmentLogs: [],
    }

    const financeEntry: FinanceTransaction = {
      id: generateId('fin'),
      date: getTodayISO(),
      type: 'income',
      category: 'Penjualan POS',
      accountId: targetAccountId,
      amount: newTx.total,
      description: `Penjualan Kasir ${newTx.invoiceNo} (${newTx.customerName || 'Umum'})`,
      reference: newTx.invoiceNo,
      source: 'pos',
      createdBy: newTx.cashierName,
    }

    mutateLocal((prev) => ({
      ...prev,
      products: prev.products.map((prod) => {
        const bought = newTx.items.find((i) => i.productId === prod.id)
        if (!bought) return prod
        return { ...prod, stock: Math.max(0, prod.stock - bought.qty) }
      }),
      posTransactions: [newTx, ...prev.posTransactions],
      financeTransactions: [financeEntry, ...prev.financeTransactions],
    }))

    pushNotification(
      'transaction',
      `Transaksi Berhasil • ${newTx.invoiceNo}`,
      `${formatRupiah(newTx.total)} (${newTx.paymentMethod}) • ${newTx.customerName} • Kasir: ${newTx.cashierName}`
    )

    return newTx
  }

  const assertCanModifyPosTransaction = () => {
    const role = session?.user.role
    if (role !== 'owner' && role !== 'kasir') {
      throw new Error('Hanya Owner atau Kasir yang dapat mengubah atau membatalkan transaksi.')
    }
  }

  const resolvePosFinanceAccountId = (paymentMethod: PosTransaction['paymentMethod'], preferredId?: string) => {
    return (
      preferredId ||
      (paymentMethod === 'Tunai'
        ? db.financeAccounts.find((a) => a.type === 'cash')?.id
        : ['QRIS', 'Grab', 'Gojek', 'E-Wallet'].includes(paymentMethod)
        ? db.financeAccounts.find((a) => a.type === 'ewallet')?.id
        : db.financeAccounts.find((a) => a.type === 'bank')?.id) ||
      db.financeAccounts[0]?.id ||
      'acc-cash'
    )
  }

  const refundOrCancelPosTransaction = async (
    input: PosRefundCancelInput
  ): Promise<PosTransaction> => {
    assertCanModifyPosTransaction()
    const reason = input.reason.trim()
    if (!reason) throw new Error('Alasan pembatalan/refund wajib diisi.')

    if (isCloud) {
      const updated = await runCloudAction<PosTransaction>('posRefundOrCancel', {
        ...input,
        reason,
        localDate: getTodayISO(),
      })
      const label =
        updated.status === 'cancelled'
          ? 'Order Dibatalkan'
          : updated.status === 'refunded'
          ? 'Refund Penuh'
          : 'Refund Sebagian'
      pushNotification(
        'transaction',
        `${label} • ${updated.invoiceNo}`,
        `Alasan: ${reason} • Oleh: ${session?.user.name || 'Petugas'}`
      )
      return updated
    }

    const existing = db.posTransactions.find((t) => t.id === input.transactionId)
    if (!existing) throw new Error('Transaksi tidak ditemukan.')
    if (existing.status === 'cancelled' || existing.status === 'refunded') {
      throw new Error('Transaksi ini sudah dibatalkan/direfund penuh.')
    }

    const actorName = session?.user.name || 'Kasir'
    const actorRole = session?.user.role || 'kasir'
    const nowIso = new Date().toISOString()
    const oldItems = existing.items || []
    const prevLogs = existing.adjustmentLogs || []

    let isFull = input.mode === 'cancel' || input.mode === 'refund'
    const refundMap: Record<string, number> = {}
    if (!isFull) {
      for (const r of input.refundItems || []) {
        const q = Math.max(0, Math.floor(Number(r.qty) || 0))
        if (q > 0) refundMap[r.productId] = (refundMap[r.productId] || 0) + q
      }
      if (Object.keys(refundMap).length === 0) {
        throw new Error('Pilih minimal 1 item untuk dibatalkan/direfund.')
      }
      const allRemoved = oldItems.every((it) => it.qty - Math.min(it.qty, refundMap[it.productId] || 0) <= 0)
      if (allRemoved) isFull = true
    }

    if (isFull) {
      const finalStatus = input.mode === 'cancel' ? 'cancelled' : 'refunded'
      const refundAmount = existing.total
      const logEntry: PosTransactionLogEntry = {
        at: nowIso,
        by: actorName,
        role: actorRole,
        action: input.mode === 'cancel' ? 'cancel' : 'refund',
        reason,
        summary: `${input.mode === 'cancel' ? 'Cancel penuh' : 'Refund penuh'} seluruh item (${oldItems.length} menu)`,
        amountDelta: -refundAmount,
        restocked: input.restock,
      }
      const updatedTx: PosTransaction = {
        ...existing,
        status: finalStatus,
        refundedAmount: (existing.refundedAmount || 0) + refundAmount,
        cancelledAt: nowIso,
        cancelledBy: actorName,
        cancelReason: reason,
        updatedAt: nowIso,
        updatedBy: actorName,
        adjustmentLogs: [...prevLogs, logEntry],
      }

      const finEntry: FinanceTransaction | null =
        refundAmount > 0
          ? {
              id: generateId('fin'),
              date: getTodayISO(),
              type: 'expense',
              category: input.mode === 'cancel' ? 'Batal Order POS' : 'Refund Penjualan POS',
              accountId:
                existing.financeAccountId || resolvePosFinanceAccountId(existing.paymentMethod),
              amount: refundAmount,
              description: `${input.mode === 'cancel' ? 'Batal Order' : 'Refund'} ${existing.invoiceNo} — ${reason}`,
              reference: existing.invoiceNo,
              source: 'pos',
              createdBy: actorName,
            }
          : null

      mutateLocal((prev) => ({
        ...prev,
        products: input.restock
          ? prev.products.map((prod) => {
              const qtyBack = oldItems
                .filter((i) => i.productId === prod.id)
                .reduce((s, i) => s + i.qty, 0)
              return qtyBack > 0 ? { ...prod, stock: prod.stock + qtyBack } : prod
            })
          : prev.products,
        posTransactions: prev.posTransactions.map((t) => (t.id === updatedTx.id ? updatedTx : t)),
        financeTransactions: finEntry
          ? [finEntry, ...prev.financeTransactions]
          : prev.financeTransactions,
      }))

      pushNotification(
        'transaction',
        `${finalStatus === 'cancelled' ? 'Order Dibatalkan' : 'Refund Penuh'} • ${updatedTx.invoiceNo}`,
        `${formatRupiah(refundAmount)} • Alasan: ${reason} • Oleh: ${actorName}`
      )
      return updatedTx
    }

    // Partial refund per item
    const remainingItems: PosTransaction['items'] = []
    const refundedSummaryParts: string[] = []
    const restockMap: Record<string, number> = {}

    for (const it of oldItems) {
      const rq = Math.min(it.qty, refundMap[it.productId] || 0)
      if (rq > 0) {
        refundedSummaryParts.push(`${rq}x ${it.name}`)
        if (input.restock) restockMap[it.productId] = (restockMap[it.productId] || 0) + rq
      }
      const remQty = it.qty - rq
      if (remQty > 0) {
        remainingItems.push({
          ...it,
          qty: remQty,
          subtotal: it.price * remQty,
        })
      }
    }

    const oldTotal = existing.total
    const oldTaxable = Math.max(0, existing.subtotal - existing.discount)
    const effTaxRate = oldTaxable > 0 && existing.tax > 0 ? existing.tax / oldTaxable : 0
    const newSubtotal = remainingItems.reduce((s, i) => s + i.subtotal, 0)
    const discPct = existing.discountPercent || 0
    const newDiscount =
      discPct > 0
        ? Math.round((newSubtotal * discPct) / 100)
        : Math.min(existing.discount, newSubtotal)
    const newTax = effTaxRate > 0 ? Math.round((newSubtotal - newDiscount) * effTaxRate) : 0
    const newTotal = Math.max(0, newSubtotal - newDiscount + newTax)
    const newTotalCost = remainingItems.reduce((s, i) => s + (i.buyPrice || 0) * i.qty, 0)
    const newGrossProfit = newTotal - newTotalCost
    const refundDelta = Math.max(0, oldTotal - newTotal)

    const logEntry: PosTransactionLogEntry = {
      at: nowIso,
      by: actorName,
      role: actorRole,
      action: 'partial_refund',
      reason,
      summary: `Cancel/refund sebagian: ${refundedSummaryParts.join(', ')}`,
      amountDelta: -refundDelta,
      restocked: input.restock,
    }

    const newPaidAmount = Math.max(newTotal, existing.paidAmount - refundDelta)
    const updatedTx: PosTransaction = {
      ...existing,
      items: remainingItems,
      subtotal: newSubtotal,
      discount: newDiscount,
      tax: newTax,
      total: newTotal,
      totalCost: newTotalCost,
      grossProfit: newGrossProfit,
      paidAmount: newPaidAmount,
      changeAmount: Math.max(0, newPaidAmount - newTotal),
      status: 'partial_refund',
      refundedAmount: (existing.refundedAmount || 0) + refundDelta,
      updatedAt: nowIso,
      updatedBy: actorName,
      adjustmentLogs: [...prevLogs, logEntry],
    }

    const finEntry: FinanceTransaction | null =
      refundDelta > 0
        ? {
            id: generateId('fin'),
            date: getTodayISO(),
            type: 'expense',
            category: 'Refund Sebagian POS',
            accountId:
              existing.financeAccountId || resolvePosFinanceAccountId(existing.paymentMethod),
            amount: refundDelta,
            description: `Refund sebagian ${existing.invoiceNo} (${refundedSummaryParts.join(', ')}) — ${reason}`,
            reference: existing.invoiceNo,
            source: 'pos',
            createdBy: actorName,
          }
        : null

    mutateLocal((prev) => ({
      ...prev,
      products: input.restock
        ? prev.products.map((prod) => {
            const addBack = restockMap[prod.id] || 0
            return addBack > 0 ? { ...prod, stock: prod.stock + addBack } : prod
          })
        : prev.products,
      posTransactions: prev.posTransactions.map((t) => (t.id === updatedTx.id ? updatedTx : t)),
      financeTransactions: finEntry
        ? [finEntry, ...prev.financeTransactions]
        : prev.financeTransactions,
    }))

    pushNotification(
      'transaction',
      `Refund Sebagian • ${updatedTx.invoiceNo}`,
      `-${formatRupiah(refundDelta)} (${refundedSummaryParts.join(', ')}) • Alasan: ${reason}`
    )
    return updatedTx
  }

  const editPosTransaction = async (input: PosEditTransactionInput): Promise<PosTransaction> => {
    assertCanModifyPosTransaction()
    const reason = input.reason.trim()
    if (!reason) throw new Error('Alasan edit transaksi wajib diisi.')

    const cleanedItems = input.items
      .filter((i) => i.qty > 0)
      .map((i) => ({
        ...i,
        qty: Math.floor(i.qty),
        subtotal: i.price * Math.floor(i.qty),
      }))
    if (cleanedItems.length === 0) {
      throw new Error(
        'Minimal harus ada 1 item. Gunakan fitur Cancel/Refund Penuh untuk membatalkan semua item.'
      )
    }

    if (isCloud) {
      const updated = await runCloudAction<PosTransaction>('posEditTransaction', {
        ...input,
        items: cleanedItems,
        reason,
      })
      pushNotification(
        'transaction',
        `Transaksi Diedit • ${updated.invoiceNo}`,
        `Total: ${formatRupiah(updated.total)} (${updated.paymentMethod}) • Alasan: ${reason}`
      )
      return updated
    }

    const existing = db.posTransactions.find((t) => t.id === input.transactionId)
    if (!existing) throw new Error('Transaksi tidak ditemukan.')
    if (existing.status === 'cancelled' || existing.status === 'refunded') {
      throw new Error('Transaksi yang sudah dibatalkan/direfund penuh tidak dapat diedit.')
    }

    const oldQtyMap: Record<string, number> = {}
    existing.items.forEach((i) => {
      oldQtyMap[i.productId] = (oldQtyMap[i.productId] || 0) + i.qty
    })
    const newQtyMap: Record<string, number> = {}
    cleanedItems.forEach((i) => {
      newQtyMap[i.productId] = (newQtyMap[i.productId] || 0) + i.qty
    })

    if (input.adjustStock) {
      for (const pid of Object.keys(newQtyMap)) {
        const delta = (newQtyMap[pid] || 0) - (oldQtyMap[pid] || 0)
        if (delta > 0) {
          const prod = db.products.find((p) => p.id === pid)
          if (prod && prod.stock < delta) {
            throw new Error(
              `Stok ${prod.name} tidak cukup untuk menambah ${delta} qty (sisa ${prod.stock}).`
            )
          }
        }
      }
    }

    const actorName = session?.user.name || 'Kasir'
    const actorRole = session?.user.role || 'kasir'
    const nowIso = new Date().toISOString()
    const oldTotal = existing.total
    const oldMethod = existing.paymentMethod
    const newMethod = input.paymentMethod
    const newAccId = resolvePosFinanceAccountId(
      newMethod,
      input.financeAccountId || (newMethod === oldMethod ? existing.financeAccountId : undefined)
    )

    const oldTaxable = Math.max(0, existing.subtotal - existing.discount)
    const effTaxRate = oldTaxable > 0 && existing.tax > 0 ? existing.tax / oldTaxable : 0
    const newSubtotal = cleanedItems.reduce((s, i) => s + i.subtotal, 0)
    const discPct =
      input.discountPercent !== undefined ? input.discountPercent : existing.discountPercent || 0
    const newDiscount =
      input.discount !== undefined
        ? Math.min(input.discount, newSubtotal)
        : discPct > 0
        ? Math.round((newSubtotal * discPct) / 100)
        : Math.min(existing.discount, newSubtotal)
    const newTax = effTaxRate > 0 ? Math.round((newSubtotal - newDiscount) * effTaxRate) : 0
    const newTotal = Math.max(0, newSubtotal - newDiscount + newTax)
    const newTotalCost = cleanedItems.reduce((s, i) => s + (i.buyPrice || 0) * i.qty, 0)
    const newGrossProfit = newTotal - newTotalCost
    const amountDelta = newTotal - oldTotal

    const summaryParts: string[] = []
    if (newMethod !== oldMethod) summaryParts.push(`Metode: ${oldMethod} → ${newMethod}`)
    if (amountDelta !== 0) {
      summaryParts.push(
        `Total: ${formatRupiah(oldTotal)} → ${formatRupiah(newTotal)}`
      )
    }
    if (summaryParts.length === 0) summaryParts.push('Item/catatan diperbarui')

    const logEntry: PosTransactionLogEntry = {
      at: nowIso,
      by: actorName,
      role: actorRole,
      action: 'edit',
      reason,
      summary: summaryParts.join(' • '),
      amountDelta,
      restocked: input.adjustStock,
    }

    const newPaidAmount =
      newMethod === 'Tunai' ? Math.max(newTotal, existing.paidAmount) : newTotal
    const updatedTx: PosTransaction = {
      ...existing,
      items: cleanedItems,
      subtotal: newSubtotal,
      discount: newDiscount,
      discountPercent: discPct,
      tax: newTax,
      total: newTotal,
      totalCost: newTotalCost,
      grossProfit: newGrossProfit,
      paymentMethod: newMethod,
      financeAccountId: newAccId,
      notes: input.notes !== undefined ? input.notes : existing.notes,
      paidAmount: newPaidAmount,
      changeAmount: Math.max(0, newPaidAmount - newTotal),
      updatedAt: nowIso,
      updatedBy: actorName,
      adjustmentLogs: [...(existing.adjustmentLogs || []), logEntry],
    }

    mutateLocal((prev) => {
      let updatedIncome = false
      const nextFinance = prev.financeTransactions.map((f) => {
        if (!updatedIncome && f.source === 'pos' && f.reference === existing.invoiceNo && f.type === 'income') {
          updatedIncome = true
          return {
            ...f,
            accountId: newAccId,
            amount: Math.max(0, f.amount + amountDelta),
            description: `Penjualan Kasir ${existing.invoiceNo} (${existing.customerName || 'Umum'}) [Diedit]`,
          }
        }
        if (f.source === 'pos' && f.reference === existing.invoiceNo && f.type === 'expense' && f.accountId !== newAccId) {
          return { ...f, accountId: newAccId }
        }
        return f
      })

      return {
        ...prev,
        products: input.adjustStock
          ? prev.products.map((prod) => {
              const delta = (newQtyMap[prod.id] || 0) - (oldQtyMap[prod.id] || 0)
              if (delta === 0) return prod
              return { ...prod, stock: Math.max(0, prod.stock - delta) }
            })
          : prev.products,
        posTransactions: prev.posTransactions.map((t) => (t.id === updatedTx.id ? updatedTx : t)),
        financeTransactions: nextFinance,
      }
    })

    pushNotification(
      'transaction',
      `Transaksi Diedit • ${updatedTx.invoiceNo}`,
      `${summaryParts.join(' • ')} • Alasan: ${reason}`
    )
    return updatedTx
  }

  // ===== FINANCE ACTIONS =====
  const addFinanceTransaction = async (tx: Omit<FinanceTransaction, 'id'>) => {
    if (isCloud) {
      await runCloudAction('upsert', { collection: 'financeTransactions', record: tx })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      financeTransactions: [{ ...tx, id: generateId('fin') }, ...prev.financeTransactions],
    }))
  }

  const deleteFinanceTransaction = async (id: string) => {
    if (isCloud) {
      await runCloudAction('delete', { collection: 'financeTransactions', id })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      financeTransactions: prev.financeTransactions.filter((t) => t.id !== id),
    }))
  }

  const addFinanceAccount = async (acc: Omit<FinanceAccount, 'id'>) => {
    if (isCloud) {
      await runCloudAction('upsert', { collection: 'financeAccounts', record: acc })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      financeAccounts: [...prev.financeAccounts, { ...acc, id: generateId('acc') }],
    }))
  }

  const updateBudget = async (item: Omit<BudgetItem, 'id'>, id?: string) => {
    if (isCloud) {
      await runCloudAction('upsert', {
        collection: 'budgets',
        record: id ? { ...item, id } : item,
      })
      return
    }
    mutateLocal((prev) => {
      if (id) {
        return {
          ...prev,
          budgets: prev.budgets.map((b) => (b.id === id ? { ...b, ...item } : b)),
        }
      }
      return {
        ...prev,
        budgets: [...prev.budgets, { ...item, id: generateId('bdg') }],
      }
    })
  }

  const deleteBudget = async (id: string) => {
    if (isCloud) {
      await runCloudAction('delete', { collection: 'budgets', id })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }))
  }

  // ===== HR ACTIONS =====
  const addEmployee = async (emp: Omit<Employee, 'id'>) => {
    if (isCloud) {
      await runCloudAction('upsert', { collection: 'employees', record: emp })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      employees: [{ ...emp, id: generateId('emp') }, ...prev.employees],
    }))
  }

  const updateEmployee = async (id: string, emp: Partial<Employee>) => {
    if (isCloud) {
      await runCloudAction('upsert', { collection: 'employees', record: { ...emp, id } })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === id ? { ...e, ...emp } : e)),
    }))
  }

  const deleteEmployee = async (id: string) => {
    if (isCloud) {
      await runCloudAction('delete', { collection: 'employees', id })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== id),
    }))
  }

  const upsertAttendance = async (rec: Omit<AttendanceRecord, 'id'>) => {
    const prevRec = db.attendance.find(
      (a) => a.employeeId === rec.employeeId && a.date === rec.date
    )
    const empName =
      db.employees.find((e) => e.id === rec.employeeId)?.name || session?.user.name || 'Karyawan'
    const isNewClockOut = Boolean(!prevRec?.checkOut && rec.checkOut)
    const isNewClockIn = Boolean(!prevRec?.checkIn && rec.checkIn)

    if (isCloud) {
      await runCloudAction('upsertAttendance', { record: rec })
    } else {
      mutateLocal((prev) => {
        const idx = prev.attendance.findIndex(
          (a) => a.employeeId === rec.employeeId && a.date === rec.date
        )
        if (idx >= 0) {
          const updated = [...prev.attendance]
          updated[idx] = { ...updated[idx], ...rec }
          return { ...prev, attendance: updated }
        }
        return {
          ...prev,
          attendance: [{ ...rec, id: generateId('att') }, ...prev.attendance],
        }
      })
    }

    if (isNewClockOut) {
      pushNotification(
        'clock_out',
        'Clock Out Berhasil',
        `${empName} selesai shift pukul ${rec.checkOut}. Laporan penjualan shift siap dikirim ke WA.`
      )
    } else if (isNewClockIn) {
      pushNotification(
        'clock_in',
        'Clock In Berhasil',
        `${empName} masuk pukul ${rec.checkIn} (${rec.status}). Selamat bekerja!`
      )
    }
  }

  const enumerateDateRange = (startDate: string, endDate: string): string[] => {
    const out: string[] = []
    const start = new Date(`${startDate}T00:00:00Z`)
    const end = new Date(`${endDate}T00:00:00Z`)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return out
    const cur = new Date(start.getTime())
    let guard = 0
    while (cur <= end && guard < 90) {
      out.push(cur.toISOString().slice(0, 10))
      cur.setUTCDate(cur.getUTCDate() + 1)
      guard += 1
    }
    return out
  }

  const createLeaveRequest = async (
    req: Omit<LeaveRequest, 'id' | 'status' | 'requestedAt' | 'totalDays'>
  ) => {
    const dates = enumerateDateRange(req.startDate, req.endDate)
    if (dates.length === 0) {
      throw new Error('Tanggal selesai harus sama atau setelah tanggal mulai.')
    }
    if (isCloud) {
      await runCloudAction('createLeaveRequest', {
        record: { ...req, requestedBy: req.requestedBy || session?.user.name || 'HRD' },
      })
      return
    }
    const newReq: LeaveRequest = {
      ...req,
      id: generateId('lvr'),
      totalDays: dates.length,
      status: 'Menunggu',
      requestedAt: new Date().toISOString(),
      requestedBy: req.requestedBy || session?.user.name || 'HRD',
    }
    mutateLocal((prev) => ({
      ...prev,
      leaveRequests: [newReq, ...(prev.leaveRequests || [])],
    }))
  }

  const reviewLeaveRequest = async (
    id: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote?: string
  ) => {
    if (session?.user.role !== 'owner') {
      throw new Error('Hanya Owner yang dapat menyetujui atau menolak pengajuan izin/cuti.')
    }
    if (isCloud) {
      await runCloudAction('reviewLeaveRequest', { id, status, reviewNote: reviewNote || '' })
      return
    }
    mutateLocal((prev) => {
      const target = (prev.leaveRequests || []).find((r) => r.id === id)
      if (!target) return prev
      const nextRequests = (prev.leaveRequests || []).map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              reviewedBy: session?.user.name || 'Owner',
              reviewedAt: new Date().toISOString(),
              reviewNote: reviewNote?.trim() || '',
            }
          : r
      )
      let nextAttendance = [...prev.attendance]
      if (status === 'Disetujui') {
        const attStatus: AttendanceStatus =
          target.type === 'Sakit' ? 'Sakit' : target.type === 'Izin' ? 'Izin' : 'Cuti'
        const dates = enumerateDateRange(target.startDate, target.endDate)
        for (const d of dates) {
          const idx = nextAttendance.findIndex(
            (a) => a.employeeId === target.employeeId && a.date === d
          )
          const patch: Omit<AttendanceRecord, 'id'> = {
            employeeId: target.employeeId,
            date: d,
            status: attStatus,
            notes: `[${target.type} Disetujui Owner] ${target.reason}`.trim(),
          }
          if (idx >= 0) {
            nextAttendance[idx] = { ...nextAttendance[idx], ...patch }
          } else {
            nextAttendance = [{ ...patch, id: generateId('att') }, ...nextAttendance]
          }
        }
      }
      return {
        ...prev,
        leaveRequests: nextRequests,
        attendance: nextAttendance,
      }
    })
  }

  const deleteLeaveRequest = async (id: string) => {
    if (isCloud) {
      await runCloudAction('deleteLeaveRequest', { id })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      leaveRequests: (prev.leaveRequests || []).filter((r) => r.id !== id),
    }))
  }

  const createAttendanceCorrection = async (
    req: Omit<AttendanceCorrectionRequest, 'id' | 'status' | 'requestedAt'>
  ) => {
    if (isCloud) {
      await runCloudAction('createAttendanceCorrection', {
        record: { ...req, requestedBy: req.requestedBy || session?.user.name || 'HRD' },
      })
      return
    }
    const existing = db.attendance.find(
      (a) => a.employeeId === req.employeeId && a.date === req.date
    )
    const newReq: AttendanceCorrectionRequest = {
      ...req,
      id: generateId('cor'),
      originalCheckIn: req.originalCheckIn ?? existing?.checkIn,
      originalCheckOut: req.originalCheckOut ?? existing?.checkOut,
      originalStatus: req.originalStatus ?? existing?.status,
      status: 'Menunggu',
      requestedAt: new Date().toISOString(),
      requestedBy: req.requestedBy || session?.user.name || 'HRD',
    }
    mutateLocal((prev) => ({
      ...prev,
      attendanceCorrections: [newReq, ...(prev.attendanceCorrections || [])],
    }))
  }

  const reviewAttendanceCorrection = async (
    id: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote?: string
  ) => {
    if (session?.user.role !== 'owner') {
      throw new Error('Hanya Owner yang dapat menyetujui atau menolak koreksi absen.')
    }
    if (isCloud) {
      await runCloudAction('reviewAttendanceCorrection', {
        id,
        status,
        reviewNote: reviewNote || '',
      })
      return
    }
    mutateLocal((prev) => {
      const target = (prev.attendanceCorrections || []).find((r) => r.id === id)
      if (!target) return prev
      const nextCorrections = (prev.attendanceCorrections || []).map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              reviewedBy: session?.user.name || 'Owner',
              reviewedAt: new Date().toISOString(),
              reviewNote: reviewNote?.trim() || '',
            }
          : r
      )
      let nextAttendance = [...prev.attendance]
      if (status === 'Disetujui') {
        const idx = nextAttendance.findIndex(
          (a) => a.employeeId === target.employeeId && a.date === target.date
        )
        const existing = idx >= 0 ? nextAttendance[idx] : undefined
        const patch: Omit<AttendanceRecord, 'id'> = {
          employeeId: target.employeeId,
          date: target.date,
          checkIn: target.requestedCheckIn || existing?.checkIn,
          checkOut: target.requestedCheckOut || existing?.checkOut,
          status: target.requestedStatus,
          notes: `[Koreksi Disetujui Owner] ${target.reason}`.trim(),
        }
        if (idx >= 0) {
          nextAttendance[idx] = { ...nextAttendance[idx], ...patch }
        } else {
          nextAttendance = [{ ...patch, id: generateId('att') }, ...nextAttendance]
        }
      }
      return {
        ...prev,
        attendanceCorrections: nextCorrections,
        attendance: nextAttendance,
      }
    })
  }

  const deleteAttendanceCorrection = async (id: string) => {
    if (isCloud) {
      await runCloudAction('deleteAttendanceCorrection', { id })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      attendanceCorrections: (prev.attendanceCorrections || []).filter((r) => r.id !== id),
    }))
  }

  const upsertShiftSchedules = async (
    records: { employeeId: string; date: string; shift: ShiftCode; notes?: string }[]
  ) => {
    if (!records.length) return
    if (isCloud) {
      await runCloudAction('upsertShiftSchedules', { records })
      return
    }
    const nowIso = new Date().toISOString()
    const actor = session?.user.name || 'Karyawan'
    mutateLocal((prev) => {
      const next: ShiftScheduleRecord[] = [...(prev.shiftSchedules || [])]
      records.forEach((item) => {
        const idx = next.findIndex(
          (s) => s.employeeId === item.employeeId && s.date === item.date
        )
        const rec: ShiftScheduleRecord = {
          id: idx >= 0 ? next[idx].id : generateId('shf'),
          employeeId: item.employeeId,
          date: item.date,
          shift: item.shift,
          notes: item.notes?.trim() || '',
          updatedBy: actor,
          updatedAt: nowIso,
        }
        if (idx >= 0) next[idx] = rec
        else next.push(rec)
      })
      return { ...prev, shiftSchedules: next }
    })
  }

  const deleteShiftSchedule = async (employeeId: string, date: string) => {
    if (isCloud) {
      await runCloudAction('deleteShiftSchedule', { employeeId, date })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      shiftSchedules: (prev.shiftSchedules || []).filter(
        (s) => !(s.employeeId === employeeId && s.date === date)
      ),
    }))
  }

  const createShiftSwapRequest = async (
    req: Omit<ShiftSwapRequest, 'id' | 'status' | 'requestedAt'>
  ) => {
    if (
      req.requesterEmployeeId === req.targetEmployeeId &&
      req.requesterDate === req.targetDate
    ) {
      throw new Error('Tidak dapat menukar shift dengan diri sendiri pada tanggal yang sama.')
    }
    if (isCloud) {
      await runCloudAction('createShiftSwapRequest', {
        record: { ...req, requestedBy: req.requestedBy || session?.user.name || 'Karyawan' },
      })
      return
    }
    const newReq: ShiftSwapRequest = {
      ...req,
      id: generateId('swp'),
      status: 'Menunggu',
      requestedAt: new Date().toISOString(),
      requestedBy: req.requestedBy || session?.user.name || 'Karyawan',
    }
    mutateLocal((prev) => ({
      ...prev,
      shiftSwapRequests: [newReq, ...(prev.shiftSwapRequests || [])],
    }))
  }

  const reviewShiftSwapRequest = async (
    id: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote?: string
  ) => {
    if (session?.user.role !== 'owner') {
      throw new Error('Hanya Owner yang dapat menyetujui atau menolak pengajuan tukar shift.')
    }
    if (isCloud) {
      await runCloudAction('reviewShiftSwapRequest', { id, status, reviewNote: reviewNote || '' })
      return
    }
    const nowIso = new Date().toISOString()
    mutateLocal((prev) => {
      const target = (prev.shiftSwapRequests || []).find((r) => r.id === id)
      if (!target) return prev
      const nextSwaps = (prev.shiftSwapRequests || []).map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              reviewedBy: session?.user.name || 'Owner',
              reviewedAt: nowIso,
              reviewNote: reviewNote?.trim() || '',
            }
          : r
      )
      let nextSchedules = [...(prev.shiftSchedules || [])]
      if (status === 'Disetujui') {
        const pairs = [
          {
            employeeId: target.requesterEmployeeId,
            date: target.requesterDate,
            shift: target.targetShift,
          },
          {
            employeeId: target.targetEmployeeId,
            date: target.targetDate,
            shift: target.requesterShift,
          },
        ]
        pairs.forEach((pair) => {
          const idx = nextSchedules.findIndex(
            (s) => s.employeeId === pair.employeeId && s.date === pair.date
          )
          const rec: ShiftScheduleRecord = {
            id: idx >= 0 ? nextSchedules[idx].id : generateId('shf'),
            employeeId: pair.employeeId,
            date: pair.date,
            shift: pair.shift,
            notes: `[Tukar Shift Disetujui Owner] ${target.reason}`.trim(),
            updatedBy: session?.user.name || 'Owner',
            updatedAt: nowIso,
          }
          if (idx >= 0) nextSchedules[idx] = rec
          else nextSchedules.push(rec)
        })
      }
      return {
        ...prev,
        shiftSwapRequests: nextSwaps,
        shiftSchedules: nextSchedules,
      }
    })
  }

  const deleteShiftSwapRequest = async (id: string) => {
    if (isCloud) {
      await runCloudAction('deleteShiftSwapRequest', { id })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      shiftSwapRequests: (prev.shiftSwapRequests || []).filter((r) => r.id !== id),
    }))
  }

  const generatePayrollForPeriod = async (period: string): Promise<number> => {
    if (isCloud) {
      return await runCloudAction<number>('generatePayroll', { period })
    }
    const activeEmployees = db.employees.filter((e) => e.status !== 'Nonaktif')
    const newRecords: PayrollRecord[] = []

    for (const emp of activeEmployees) {
      const exists = db.payrolls.some((p) => p.employeeId === emp.id && p.period === period)
      if (!exists) {
        newRecords.push({
          id: generateId('pay'),
          employeeId: emp.id,
          period,
          baseSalary: emp.baseSalary,
          allowance: emp.allowance,
          bonus: 0,
          deduction: 0,
          netSalary: emp.baseSalary + emp.allowance,
          status: 'Draft',
        })
      }
    }

    if (newRecords.length > 0) {
      mutateLocal((prev) => ({
        ...prev,
        payrolls: [...newRecords, ...prev.payrolls],
      }))
    }
    return newRecords.length
  }

  const updatePayroll = async (id: string, data: Partial<PayrollRecord>) => {
    if (isCloud) {
      await runCloudAction('updatePayroll', { id, ...data })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      payrolls: prev.payrolls.map((p) => {
        if (p.id !== id) return p
        const next = { ...p, ...data }
        next.netSalary = Math.max(0, next.baseSalary + next.allowance + next.bonus - next.deduction)
        return next
      }),
    }))
  }

  const markPayrollPaid = async (id: string, accountId: string) => {
    const cleanAccId = (accountId || '').trim()
    if (!cleanAccId || !db.financeAccounts.some((a) => a.id === cleanAccId)) {
      throw new Error('Pilih akun kas/bank yang valid untuk membayar gaji.')
    }
    if (isCloud) {
      await runCloudAction('payPayroll', { id, accountId: cleanAccId, localDate: getTodayISO() })
      return
    }
    const target = db.payrolls.find((p) => p.id === id)
    if (!target || target.status === 'Dibayar') return
    const emp = db.employees.find((e) => e.id === target.employeeId)
    const finId = generateId('fin')

    const finEntry: FinanceTransaction = {
      id: finId,
      date: getTodayISO(),
      type: 'expense',
      category: 'Gaji & Tunjangan',
      accountId: cleanAccId,
      amount: target.netSalary,
      description: `Pembayaran Gaji ${emp?.name || 'Pegawai'} Periode ${target.period}`,
      reference: target.id,
      source: 'hr',
      createdBy: session?.user.name || 'HRD',
    }

    mutateLocal((prev) => ({
      ...prev,
      payrolls: prev.payrolls.map((p) =>
        p.id === id
          ? { ...p, status: 'Dibayar', paidDate: getTodayISO(), financeTxId: finId }
          : p
      ),
      financeTransactions: [finEntry, ...prev.financeTransactions],
    }))
  }

  // ===== SETTINGS & USERS =====
  const updateSettings = async (partial: Partial<PortalSettings>) => {
    if (partial.googleClientId !== undefined || partial.appsScriptUrl !== undefined) {
      saveConnectionConfig({
        googleClientId: partial.googleClientId ?? db.settings.googleClientId,
        appsScriptUrl: partial.appsScriptUrl ?? db.settings.appsScriptUrl,
      })
    }
    // Simpan pengaturan printer per perangkat di localStorage agar kasir/karyawan bisa mengatur printernya sendiri
    if (partial.printerSettings !== undefined) {
      try {
        localStorage.setItem('yulitiani_hub_printer_v1', JSON.stringify(partial.printerSettings))
      } catch {
        // ignore
      }
      mutateLocal((prev) => ({
        ...prev,
        settings: { ...prev.settings, printerSettings: partial.printerSettings },
      }))
    }
    if (isCloud && canAccess('settings')) {
      const serverFields: Partial<PortalSettings> = {}
      if (partial.businessName !== undefined) serverFields.businessName = partial.businessName
      if (partial.businessAddress !== undefined)
        serverFields.businessAddress = partial.businessAddress
      if (partial.businessPhone !== undefined) serverFields.businessPhone = partial.businessPhone
      if (partial.taxRate !== undefined) serverFields.taxRate = partial.taxRate
      if (partial.rolePermissions !== undefined)
        serverFields.rolePermissions = partial.rolePermissions
      if (partial.receiptSettings !== undefined)
        serverFields.receiptSettings = partial.receiptSettings
      if (partial.printerSettings !== undefined)
        serverFields.printerSettings = partial.printerSettings
      if (partial.attendanceSettings !== undefined)
        serverFields.attendanceSettings = partial.attendanceSettings
      if (Object.keys(serverFields).length > 0) {
        await runCloudAction('updateSettings', { settings: serverFields })
      }
      return
    }
    if (!isCloud) {
      mutateLocal((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...partial },
      }))
    }
  }

  const addUser = async (u: Omit<PortalUser, 'id'>) => {
    const normalizedEmail = u.email.trim().toLowerCase()
    if (!normalizedEmail) {
      throw new Error('Email pengguna wajib diisi.')
    }
    const duplicate = db.users.find((item) => item.email.toLowerCase() === normalizedEmail)
    if (duplicate) {
      throw new Error(`Email ${normalizedEmail} sudah terdaftar.`)
    }
    const cleanUser: Omit<PortalUser, 'id'> = {
      ...u,
      name: u.name.trim(),
      email: normalizedEmail,
    }
    if (isCloud) {
      await runCloudAction('upsert', { collection: 'users', record: cleanUser })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      users: [...prev.users, { ...cleanUser, id: generateId('usr') }],
    }))
  }

  const updateUser = async (id: string, u: Partial<PortalUser>) => {
    const cleanPatch: Partial<PortalUser> = { ...u }
    if (cleanPatch.name !== undefined) cleanPatch.name = cleanPatch.name.trim()
    if (cleanPatch.email !== undefined) {
      cleanPatch.email = cleanPatch.email.trim().toLowerCase()
      if (!cleanPatch.email) {
        throw new Error('Email pengguna wajib diisi.')
      }
      const duplicate = db.users.find(
        (item) => item.id !== id && item.email.toLowerCase() === cleanPatch.email
      )
      if (duplicate) {
        throw new Error(`Email ${cleanPatch.email} sudah terdaftar.`)
      }
    }
    if (isCloud) {
      await runCloudAction('upsert', { collection: 'users', record: { ...cleanPatch, id } })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      users: prev.users.map((item) => (item.id === id ? { ...item, ...cleanPatch } : item)),
    }))
    if (session?.user.id === id) {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, ...cleanPatch },
            }
          : prev
      )
    }
  }

  const deleteUser = async (id: string) => {
    if (isCloud) {
      await runCloudAction('delete', { collection: 'users', id })
      return
    }
    mutateLocal((prev) => ({
      ...prev,
      users: prev.users.filter((item) => item.id !== id),
    }))
  }

  const value = useMemo<AppContextValue>(
    () => ({
      db,
      session,
      activeModule,
      setActiveModule,
      canAccess,
      myEmployee,
      myTodayAttendance,
      needsClockInForPos,
      notifications,
      notificationHistory,
      unreadNotificationCount,
      pushNotification,
      dismissNotification,
      markAllNotificationsRead,
      clearNotificationHistory,
      loginDemo,
      loginGoogle,
      loginPassword,
      logout,
      switchDemoRole,
      syncStatus,
      lastSyncedAt,
      syncError,
      syncNow,
      exportDatabaseJson,
      importDatabaseJson,
      resetDemoData,
      saveConnectionConfig,
      addProduct,
      updateProduct,
      deleteProduct,
      uploadProductImage,
      createPosTransaction,
      refundOrCancelPosTransaction,
      editPosTransaction,
      addFinanceTransaction,
      deleteFinanceTransaction,
      addFinanceAccount,
      updateBudget,
      deleteBudget,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      upsertAttendance,
      createLeaveRequest,
      reviewLeaveRequest,
      deleteLeaveRequest,
      createAttendanceCorrection,
      reviewAttendanceCorrection,
      deleteAttendanceCorrection,
      upsertShiftSchedules,
      deleteShiftSchedule,
      createShiftSwapRequest,
      reviewShiftSwapRequest,
      deleteShiftSwapRequest,
      generatePayrollForPeriod,
      updatePayroll,
      markPayrollPaid,
      updateSettings,
      addUser,
      updateUser,
      deleteUser,
    }),
    [db, session, activeModule, syncStatus, lastSyncedAt, syncError, myEmployee, myTodayAttendance, needsClockInForPos, notifications, notificationHistory, unreadNotificationCount]
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
