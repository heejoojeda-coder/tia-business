import type { FinanceTxType } from '../types'

/**
 * Aksi lintas komponen untuk tampilan mobile.
 * Contoh: tombol tengah "＋ Catat" di bottom bar Keuangan membuka form catat transaksi,
 * baik saat FinanceModule sudah tampil (via event) maupun belum (via penanda sementara).
 */
const PENDING_FINANCE_ADD_KEY = 'tia_pending_finance_add'
export const FINANCE_ADD_EVENT = 'tia:finance-add-tx'

export function requestFinanceAddTx(type: FinanceTxType = 'expense'): void {
  try {
    sessionStorage.setItem(PENDING_FINANCE_ADD_KEY, type)
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(FINANCE_ADD_EVENT, { detail: { type } }))
}

export function peekPendingFinanceAdd(): FinanceTxType | null {
  try {
    const v = sessionStorage.getItem(PENDING_FINANCE_ADD_KEY)
    return v === 'income' || v === 'expense' ? v : null
  } catch {
    return null
  }
}

export function clearPendingFinanceAdd(): void {
  try {
    sessionStorage.removeItem(PENDING_FINANCE_ADD_KEY)
  } catch {
    // ignore
  }
}
