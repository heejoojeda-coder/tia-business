export type UserRole = 'owner' | 'kasir' | 'keuangan' | 'hrd'

export type ModuleKey = 'hub' | 'pos' | 'finance' | 'hr' | 'settings'

export interface RolePermissions {
  pos: boolean
  finance: boolean
  hr: boolean
  settings: boolean
}

export interface PortalUser {
  id: string
  name: string
  email: string
  username?: string
  password?: string // hanya dikirim saat membuat/mengubah password (tidak pernah dikembalikan server)
  role: UserRole
  avatar?: string
  active: boolean
  lastLogin?: string
}

export interface AuthSession {
  user: PortalUser
  mode: 'google' | 'password' | 'demo'
  accessToken?: string
  tokenExpiresAt?: number
}

// ===== MODULE 1: POS (KASIR PENJUALAN HEEJOO & JEDA) =====
export type ProductBrand = 'HEEJOO' | 'JEDA'

export interface RecipeIngredientItem {
  id: string
  namaBahan: string
  jumlah: number
  satuan: string
  hargaBeli: number
  satuanBeli: string
  subtotalBiaya: number
}

export interface MasterIngredient {
  id: string
  nama: string
  kategori: string
  satuanBeli: string
  hargaBeli: number
  keterangan?: string
}

export interface Product {
  id: string
  sku: string
  name: string
  brand?: ProductBrand
  category: string
  description?: string
  buyPrice: number
  sellPrice: number
  stock: number
  minStock: number
  unit: string
  active: boolean
  recipeIngredients?: RecipeIngredientItem[]
  overheadCost?: number
  targetMargin?: number
  imageUrl?: string
}

export interface PosCartItem {
  productId: string
  sku: string
  name: string
  brand?: ProductBrand
  price: number
  buyPrice?: number
  qty: number
  subtotal: number
  note?: string
}

export type PaymentMethod =
  | 'Tunai'
  | 'QRIS'
  | 'Grab'
  | 'Gojek'
  | 'E-Wallet'
  | 'Transfer Bank'
  | 'Kartu Debit'
export type OrderType = 'Dine In' | 'Take Away'

export type PosTransactionStatus = 'completed' | 'partial_refund' | 'refunded' | 'cancelled'

export interface PosTransactionLogEntry {
  at: string // ISO string
  by: string
  role: UserRole
  action: 'edit' | 'partial_refund' | 'refund' | 'cancel'
  reason: string
  summary: string
  amountDelta?: number
  restocked?: boolean
}

export interface PosTransaction {
  id: string
  invoiceNo: string
  date: string // ISO string
  cashierName: string
  customerName: string
  orderType?: OrderType
  tableNumber?: string
  items: PosCartItem[]
  subtotal: number
  discount: number
  discountPercent?: number
  tax: number
  total: number
  totalCost?: number
  grossProfit?: number
  paidAmount: number
  changeAmount: number
  paymentMethod: PaymentMethod
  financeAccountId?: string
  notes?: string
  status?: PosTransactionStatus
  refundedAmount?: number
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  updatedAt?: string
  updatedBy?: string
  adjustmentLogs?: PosTransactionLogEntry[]
}

export interface PosRefundCancelInput {
  transactionId: string
  mode: 'cancel' | 'refund' | 'partial_refund'
  reason: string
  restock: boolean
  /** Khusus partial_refund: daftar item & qty yang dibatalkan/direfund */
  refundItems?: { productId: string; qty: number }[]
}

export interface PosEditTransactionInput {
  transactionId: string
  paymentMethod: PaymentMethod
  financeAccountId?: string
  items: PosCartItem[]
  discount?: number
  discountPercent?: number
  notes?: string
  reason: string
  adjustStock: boolean
}

// ===== MODULE 2: FINANCE (MANAJEMEN KEUANGAN) =====
export type FinanceTxType = 'income' | 'expense'

export interface FinanceAccount {
  id: string
  name: string
  type: 'cash' | 'bank' | 'ewallet'
  accountNumber?: string
  initialBalance: number
}

export interface FinanceTransaction {
  id: string
  date: string // YYYY-MM-DD
  type: FinanceTxType
  category: string
  accountId: string
  amount: number
  description: string
  reference?: string // e.g. invoiceNo or payrollId
  source: 'manual' | 'pos' | 'hr'
  createdBy: string
}

export interface BudgetItem {
  id: string
  category: string
  monthlyLimit: number
}

// ===== MODULE 3: HR (MANAJEMEN KEPEGAWAIAN) =====
export type EmployeeStatus = 'Aktif' | 'Cuti' | 'Nonaktif'

export interface Employee {
  id: string
  nip: string
  nik?: string
  name: string
  birthPlace?: string
  birthDate?: string // YYYY-MM-DD
  gender?: string
  address?: string
  religion?: string
  maritalStatus?: string
  email: string
  linkedUserId?: string // Email / User ID akun login portal
  phone: string
  department: string
  position: string
  joinDate: string // YYYY-MM-DD
  baseSalary: number
  allowance: number
  status: EmployeeStatus
  workStartTime?: string // HH:mm jam masuk khusus karyawan (kosong = ikut default kantor)
  workEndTime?: string // HH:mm jam pulang khusus karyawan (kosong = ikut default kantor)
}

export type AttendanceStatus = 'Hadir' | 'Terlambat' | 'Izin' | 'Cuti' | 'Sakit' | 'Alpha'

export interface AttendanceRecord {
  id: string
  employeeId: string
  date: string // YYYY-MM-DD
  checkIn?: string // HH:mm
  checkOut?: string // HH:mm
  status: AttendanceStatus
  notes?: string
  checkInLat?: number
  checkInLng?: number
  checkInDistance?: number // meter dari titik lokasi kantor
  checkInPhoto?: string // base64 JPEG terkompresi
  checkOutLat?: number
  checkOutLng?: number
  checkOutDistance?: number
  checkOutPhoto?: string
}

export type LeaveType = 'Izin' | 'Cuti Tahunan' | 'Sakit' | 'Cuti Khusus'
export type ApprovalStatus = 'Menunggu' | 'Disetujui' | 'Ditolak'

export interface LeaveRequest {
  id: string
  employeeId: string
  type: LeaveType
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  totalDays: number
  reason: string
  status: ApprovalStatus
  requestedAt: string // ISO timestamp
  requestedBy?: string
  reviewedBy?: string
  reviewedAt?: string
  reviewNote?: string
}

export interface AttendanceCorrectionRequest {
  id: string
  employeeId: string
  date: string // YYYY-MM-DD
  originalCheckIn?: string
  originalCheckOut?: string
  originalStatus?: AttendanceStatus
  requestedCheckIn?: string
  requestedCheckOut?: string
  requestedStatus: AttendanceStatus
  reason: string
  status: ApprovalStatus
  requestedAt: string // ISO timestamp
  requestedBy?: string
  reviewedBy?: string
  reviewedAt?: string
  reviewNote?: string
}

export type ShiftCode = 'PAGI' | 'MIDDLE' | 'SORE' | 'LIBUR'

export interface ShiftScheduleRecord {
  id: string
  employeeId: string
  date: string // YYYY-MM-DD
  shift: ShiftCode
  notes?: string
  updatedBy?: string
  updatedAt?: string
}

export interface ShiftSwapRequest {
  id: string
  requesterEmployeeId: string
  requesterDate: string // YYYY-MM-DD
  requesterShift: ShiftCode
  targetEmployeeId: string
  targetDate: string // YYYY-MM-DD
  targetShift: ShiftCode
  reason: string
  status: ApprovalStatus
  requestedAt: string
  requestedBy?: string
  reviewedBy?: string
  reviewedAt?: string
  reviewNote?: string
}

export interface AttendanceSettings {
  officeName: string
  officeLat: number
  officeLng: number
  radiusMeters: number
  workStartTime: string // HH:mm e.g. '08:00'
  workEndTime?: string // HH:mm e.g. '17:00'
  lateToleranceMinutes: number
  requireSelfie: boolean
  requireRadius: boolean
}

export interface PayrollRecord {
  id: string
  employeeId: string
  period: string // YYYY-MM
  baseSalary: number
  allowance: number
  bonus: number
  deduction: number
  netSalary: number
  status: 'Draft' | 'Dibayar'
  paidDate?: string
  financeTxId?: string
}

// ===== PORTAL SETTINGS & DATABASE =====
export interface ReceiptSettings {
  showLogo: boolean
  headerText: string
  footerText: string
  extraInfo: string
  showCashier: boolean
  showOrderInfo: boolean
  showItemNotes: boolean
}

export interface PrinterSettings {
  connectionType: 'browser' | 'rawbt' | 'bluetooth'
  paperWidth: '58mm' | '80mm' | 'a4'
  autoPrint: boolean
  copies: number
  printerName: string
  printerAddress?: string
}

export interface PortalSettings {
  businessName: string
  businessAddress: string
  businessPhone: string
  taxRate: number // percentage e.g. 0 or 11
  googleClientId: string
  appsScriptUrl: string
  spreadsheetUrl?: string
  rolePermissions: Record<UserRole, RolePermissions>
  receiptSettings?: ReceiptSettings
  printerSettings?: PrinterSettings
  attendanceSettings?: AttendanceSettings
}

export interface DatabaseState {
  version: number
  updatedAt: string
  users: PortalUser[]
  products: Product[]
  posTransactions: PosTransaction[]
  financeAccounts: FinanceAccount[]
  financeTransactions: FinanceTransaction[]
  budgets: BudgetItem[]
  employees: Employee[]
  attendance: AttendanceRecord[]
  leaveRequests: LeaveRequest[]
  attendanceCorrections: AttendanceCorrectionRequest[]
  shiftSchedules: ShiftScheduleRecord[]
  shiftSwapRequests: ShiftSwapRequest[]
  payrolls: PayrollRecord[]
  settings: PortalSettings
}

export type DriveSyncStatus = 'local' | 'idle' | 'syncing' | 'synced' | 'error'
