import {
  AttendanceSettings,
  DatabaseState,
  PrinterSettings,
  ReceiptSettings,
  RolePermissions,
  UserRole,
} from '../types'

export const DEFAULT_ATTENDANCE_SETTINGS: AttendanceSettings = {
  officeName: 'HEEJOO X JEDA (Komplek Komodo Gym)',
  officeLat: -8.498213999471561,
  officeLng: 119.89356344324295,
  radiusMeters: 100,
  workStartTime: '08:00',
  workEndTime: '17:00',
  lateToleranceMinutes: 15,
  requireSelfie: true,
  requireRadius: true,
}

export const DEFAULT_RECEIPT_SETTINGS: ReceiptSettings = {
  showLogo: true,
  headerText: 'Fresh Salad & Artisan Coffee',
  footerText: 'Terima kasih telah berkunjung ke HEEJOO X JEDA!',
  extraInfo: '',
  showCashier: true,
  showOrderInfo: true,
  showItemNotes: true,
}

export const DEFAULT_PRINTER_SETTINGS: PrinterSettings = {
  connectionType: 'browser',
  paperWidth: '58mm',
  autoPrint: false,
  copies: 1,
  printerName: '',
}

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
    employees: [
      {
        id: 'emp-ktp-001',
        nip: 'EMP-001',
        nik: '5315034209010005',
        name: 'INGRIDA SURYANI LUNDAM',
        birthPlace: 'POPO',
        birthDate: '2001-09-02',
        gender: 'PEREMPUAN',
        address: 'TADO RAJONG, RT 022/RW 007, WATU TIRI, LEMBOR SELATAN, KAB. MANGGARAI BARAT, NTT',
        religion: 'KATHOLIK',
        maritalStatus: 'BELUM KAWIN',
        email: '',
        linkedUserId: '',
        phone: '',
        department: 'Operasional',
        position: 'Staf Operasional',
        joinDate: '2026-12-05',
        baseSalary: 0,
        allowance: 0,
        status: 'Aktif',
      },
      {
        id: 'emp-ktp-002',
        nip: 'EMP-002',
        nik: '5310014509000003',
        name: 'AFRIANA SANUR',
        birthPlace: 'MENDO',
        birthDate: '2000-09-05',
        gender: 'PEREMPUAN',
        address: 'MENDO, RT 001/RW 001, GOLO MENDO, WAE RII, KAB. MANGGARAI, NTT',
        religion: 'KATHOLIK',
        maritalStatus: 'BELUM KAWIN',
        email: '',
        linkedUserId: '',
        phone: '',
        department: 'Operasional',
        position: 'Staf Operasional',
        joinDate: '2026-12-05',
        baseSalary: 0,
        allowance: 0,
        status: 'Aktif',
      },
      {
        id: 'emp-ktp-003',
        nip: 'EMP-003',
        nik: '5315055904020001',
        name: 'TRIFONIA EFIT',
        birthPlace: 'KACA',
        birthDate: '2003-04-19',
        gender: 'PEREMPUAN',
        address: 'TONTOL, RT 006/RW 003, SEMANG, WELAK, KAB. MANGGARAI BARAT, NTT',
        religion: 'KATHOLIK',
        maritalStatus: 'KAWIN',
        email: '',
        linkedUserId: '',
        phone: '',
        department: 'Operasional',
        position: 'Staf Operasional',
        joinDate: '2026-12-05',
        baseSalary: 0,
        allowance: 0,
        status: 'Aktif',
      },
    ],
    attendance: [],
    leaveRequests: [],
    attendanceCorrections: [],
    shiftSchedules: [],
    shiftSwapRequests: [],
    payrolls: [],
    settings: {
      businessName: 'HEEJOO X JEDA',
      businessAddress: 'KOMPLEK KOMODO GYM',
      businessPhone: '085236266156',
      taxRate: 0,
      googleClientId: envClientId,
      appsScriptUrl: envScriptUrl,
      rolePermissions: DEFAULT_ROLE_PERMISSIONS,
      receiptSettings: DEFAULT_RECEIPT_SETTINGS,
      printerSettings: DEFAULT_PRINTER_SETTINGS,
      attendanceSettings: DEFAULT_ATTENDANCE_SETTINGS,
    },
  }
}
