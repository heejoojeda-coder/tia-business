import { DatabaseState, RolePermissions, UserRole } from '../types'

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  owner: { pos: true, finance: true, hr: true, settings: true },
  kasir: { pos: true, finance: false, hr: false, settings: false },
  keuangan: { pos: false, finance: true, hr: false, settings: false },
  hrd: { pos: false, finance: false, hr: true, settings: false },
}

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner / Admin',
  kasir: 'Kasir',
  keuangan: 'Staf Keuangan',
  hrd: 'HRD / Kepegawaian',
}

export function createSeedDatabase(): DatabaseState {
  const envClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
  const envScriptUrl = import.meta.env.VITE_APPS_SCRIPT_URL || ''

  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    users: [
      {
        id: 'usr-owner',
        name: 'TIA (Owner)',
        email: 'heejoojeda@gmail.com',
        role: 'owner',
        active: true,
      },
    ],
    products: [],
    posTransactions: [],
    financeAccounts: [
      {
        id: 'acc-cash',
        name: 'Kas Tunai Toko',
        type: 'cash',
        accountNumber: '',
        initialBalance: 0,
      },
      {
        id: 'acc-bca',
        name: 'Rekening Bank Operasional',
        type: 'bank',
        accountNumber: '',
        initialBalance: 0,
      },
      {
        id: 'acc-qris',
        name: 'QRIS / Gojek / Grab / E-Wallet',
        type: 'ewallet',
        accountNumber: '',
        initialBalance: 0,
      },
    ],
    financeTransactions: [],
    budgets: [],
    employees: [],
    attendance: [],
    payrolls: [],
    settings: {
      businessName: 'HEEJOO X JEDA',
      businessAddress: 'KOMPLEK KOMODO GYM',
      businessPhone: '085236266156',
      taxRate: 0,
      googleClientId: envClientId,
      appsScriptUrl: envScriptUrl,
      rolePermissions: DEFAULT_ROLE_PERMISSIONS,
    },
  }
}
