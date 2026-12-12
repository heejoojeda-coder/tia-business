import { DatabaseState, FinanceTransaction, PortalUser, PosTransaction } from '../types'

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            callback: (response: {
              access_token?: string
              expires_in?: number
              error?: string
              error_description?: string
            }) => void
            error_callback?: (err: { type?: string; message?: string }) => void
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void
          }
          revoke: (token: string, done?: () => void) => void
        }
      }
    }
  }
}

// Hanya butuh identitas akun Google — akses Spreadsheet dilakukan oleh Apps Script atas nama Owner
const GOOGLE_AUTH_SCOPES = 'openid email profile'

export interface GoogleUserProfile {
  email: string
  name: string
  picture?: string
}

export interface GoogleAuthResult {
  accessToken: string
  expiresAt: number
  profile: GoogleUserProfile
}

export interface SheetsApiDelta {
  posTransaction?: PosTransaction
  financeTransaction?: FinanceTransaction
  updatedProducts?: Array<{ id: string; stock: number }>
}

export interface SheetsApiResponse<T = unknown> {
  ok: boolean
  result?: T
  me?: PortalUser
  db?: Partial<DatabaseState>
  delta?: SheetsApiDelta
  meta?: { spreadsheetUrl?: string; sessionExpiresAt?: number }
  code?: string
  error?: string
}

export function signInWithGoogle(clientId: string): Promise<GoogleAuthResult> {
  return new Promise((resolve, reject) => {
    if (!clientId || !clientId.trim()) {
      reject(new Error('Google OAuth Client ID belum diisi.'))
      return
    }
    const oauth2 = window.google?.accounts?.oauth2
    if (!oauth2) {
      reject(
        new Error(
          'Google Identity Services belum termuat. Pastikan perangkat terhubung ke internet lalu muat ulang halaman.'
        )
      )
      return
    }

    const tokenClient = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: GOOGLE_AUTH_SCOPES,
      callback: async (tokenResponse) => {
        if (tokenResponse.error || !tokenResponse.access_token) {
          reject(
            new Error(
              tokenResponse.error_description ||
                tokenResponse.error ||
                'Gagal mendapatkan token login Google.'
            )
          )
          return
        }

        try {
          const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
          })
          if (!profileRes.ok) {
            throw new Error('Gagal mengambil profil akun Google.')
          }
          const profileData = await profileRes.json()
          const expiresIn = tokenResponse.expires_in ?? 3600
          resolve({
            accessToken: tokenResponse.access_token,
            expiresAt: Date.now() + expiresIn * 1000,
            profile: {
              email: profileData.email,
              name: profileData.name || profileData.email,
              picture: profileData.picture,
            },
          })
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Gagal memverifikasi profil Google.'))
        }
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Popup login Google ditutup atau dibatalkan.'))
      },
    })

    tokenClient.requestAccessToken({ prompt: 'select_account' })
  })
}

export function revokeGoogleToken(accessToken?: string) {
  if (accessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken)
  }
}

const FETCH_TIMEOUT_MS = 25000

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Koneksi ke server Google Sheets timeout (lebih dari 25 detik). Periksa jaringan lalu coba lagi.')
    }
    throw err
  } finally {
    window.clearTimeout(timer)
  }
}

async function parseJsonResponse<T>(res: Response): Promise<SheetsApiResponse<T>> {
  const text = await res.text()
  try {
    return JSON.parse(text) as SheetsApiResponse<T>
  } catch {
    throw new Error(
      'Server Google Apps Script tidak mengembalikan JSON yang valid. Pastikan deployment Web App aktif untuk "Anyone" dan tidak sedang error.'
    )
  }
}

/**
 * Kirim request ke Google Apps Script Web App.
 * Menggunakan text/plain agar browser tidak mengirim OPTIONS preflight (CORS-safe untuk GAS).
 */
export async function callSheetsApi<T = unknown>(
  appsScriptUrl: string,
  accessToken: string,
  action: string,
  payload: Record<string, unknown> = {},
  name?: string
): Promise<SheetsApiResponse<T>> {
  const url = appsScriptUrl.trim()
  if (!url) {
    throw new Error('URL Web App Google Apps Script belum diisi.')
  }

  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      token: accessToken,
      action,
      payload,
      name,
    }),
  })

  if (!res.ok) {
    throw new Error(`Apps Script merespons error HTTP ${res.status}. Pastikan deployment Web App aktif untuk "Anyone".`)
  }

  const data = await parseJsonResponse<T>(res)
  if (!data.ok) {
    const err = new Error(data.error || 'Terjadi kesalahan pada server Google Sheets.') as Error & {
      code?: string
    }
    err.code = data.code
    throw err
  }
  return data
}

export async function loginWithPasswordApi(
  appsScriptUrl: string,
  identifier: string,
  password: string
): Promise<SheetsApiResponse<{ sessionToken: string; expiresAt: number }>> {
  const url = appsScriptUrl.trim()
  if (!url) {
    throw new Error('URL Web App Google Apps Script belum dikonfigurasi.')
  }

  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'loginPassword',
      payload: {
        identifier: identifier.trim(),
        password,
      },
    }),
  })

  if (!res.ok) {
    throw new Error(`Server merespons error HTTP ${res.status}. Pastikan deployment Web App aktif.`)
  }

  const data = await parseJsonResponse<{
    sessionToken: string
    expiresAt: number
  }>(res)
  if (!data.ok) {
    const err = new Error(data.error || 'Username/email atau password salah.') as Error & {
      code?: string
    }
    err.code = data.code
    throw err
  }
  return data
}

/**
 * Cabut token sesi persistent di server saat pengguna Logout (best-effort).
 */
export async function logoutSessionApi(appsScriptUrl: string, token: string): Promise<void> {
  const url = appsScriptUrl.trim()
  if (!url || !token) return
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'logout',
        token,
      }),
    })
  } catch {
    // Abaikan error jaringan agar logout lokal tetap berjalan mulus
  }
}
