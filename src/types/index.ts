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

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer Bank' | 'Kartu Debit'
export type OrderType = 'Dine In' | 'Take Away'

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
}

export type AttendanceStatus = 'Hadir' | 'Terlambat' | 'Izin' | 'Sakit' | 'Alpha'

export interface AttendanceRecord {
  id: string
  employeeId: string
  date: string // YYYY-MM-DD
  checkIn?: string // HH:mm
  checkOut?: string // HH:mm
  status: AttendanceStatus
  notes?: string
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
  connectionType: 'browser' | 'bluetooth'
  paperWidth: '58mm' | '80mm' | 'a4'
  autoPrint: boolean
  copies: number
  printerName: string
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
  payrolls: PayrollRecord[]
  settings: PortalSettings
}

export type DriveSyncStatus = 'local' | 'idle' | 'syncing' | 'synced' | 'error'
