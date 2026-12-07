import { Capacitor, registerPlugin } from '@capacitor/core'
import { DEFAULT_PRINTER_SETTINGS, DEFAULT_RECEIPT_SETTINGS } from '../data/seedData'
import { PortalSettings, PosTransaction, PrinterSettings, ReceiptSettings } from '../types'
import { inferProductBrand } from './fnbHpp'
import { formatDateTime, formatRupiah } from './format'

export interface PairedBluetoothDevice {
  name: string
  address: string
}

interface NativeBtPlugin {
  listPairedDevices: () => Promise<{ devices: PairedBluetoothDevice[] }>
  connect: (opts: { address: string }) => Promise<{ connected: boolean; name: string; address: string }>
  printBase64: (opts: { data: string; address?: string }) => Promise<{ ok: boolean; name: string }>
  getStatus: () => Promise<{ connected: boolean; name: string | null; address: string | null }>
  disconnect: () => Promise<{ disconnected: boolean }>
}

const BluetoothClassicPrinter = registerPlugin<NativeBtPlugin>('BluetoothClassicPrinter')

export function isNativeAndroidApp(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
  } catch {
    return false
  }
}

let nativeConnectedName: string | null = null
let nativeConnectedAddress: string | null = null

export async function listNativeBluetoothPrinters(): Promise<PairedBluetoothDevice[]> {
  if (!isNativeAndroidApp()) return []
  const res = await BluetoothClassicPrinter.listPairedDevices()
  return res.devices || []
}

export async function connectNativeBluetoothPrinter(address: string): Promise<{ name: string; address: string }> {
  const res = await BluetoothClassicPrinter.connect({ address })
  nativeConnectedName = res.name || 'Printer Thermal'
  nativeConnectedAddress = res.address || address
  return { name: nativeConnectedName, address: nativeConnectedAddress }
}

export async function disconnectNativeBluetoothPrinter(): Promise<void> {
  if (isNativeAndroidApp()) {
    await BluetoothClassicPrinter.disconnect().catch(() => {})
  }
  nativeConnectedName = null
  nativeConnectedAddress = null
}

export async function refreshNativeBluetoothStatus(): Promise<{
  connected: boolean
  name: string | null
  address: string | null
}> {
  if (!isNativeAndroidApp()) {
    return { connected: false, name: null, address: null }
  }
  try {
    const res = await BluetoothClassicPrinter.getStatus()
    if (res?.connected) {
      nativeConnectedName = res.name || 'Printer Thermal'
      nativeConnectedAddress = res.address || null
      return { connected: true, name: nativeConnectedName, address: nativeConnectedAddress }
    }
  } catch {
    // ignore
  }
  nativeConnectedName = null
  nativeConnectedAddress = null
  return { connected: false, name: null, address: null }
}

// Web Bluetooth thermal printer state (persists while tab is open)
interface BtCharacteristicLike {
  writeValue: (data: BufferSource) => Promise<void>
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>
  properties?: { write?: boolean; writeWithoutResponse?: boolean }
}

interface BtDeviceLike {
  name?: string
  addEventListener?: (event: string, cb: () => void) => void
  gatt?: {
    connected?: boolean
    connect: () => Promise<{
      getPrimaryServices: () => Promise<
        { getCharacteristics: () => Promise<BtCharacteristicLike[]> }[]
      >
    }>
    disconnect: () => void
  }
}

let btDevice: BtDeviceLike | null = null
let btCharacteristic: BtCharacteristicLike | null = null

// Daftar lengkap Service UUID yang dipakai printer thermal BLE (Xprinter, Eppos, Kassen, Panda, VSC, Rongta, Zjiang, Goojprt, PeriPage, Nordic UART)
const COMMON_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000af30-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  '00001101-0000-1000-8000-00805f9b34fb',
]

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Android/i.test(navigator.userAgent)
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms)
    promise
      .then((val) => {
        window.clearTimeout(timer)
        resolve(val)
      })
      .catch((err) => {
        window.clearTimeout(timer)
        reject(err)
      })
  })
}

export function getConnectedBluetoothPrinterName(): string | null {
  if (isNativeAndroidApp() && nativeConnectedName) {
    return nativeConnectedName
  }
  if (btDevice?.gatt?.connected && btCharacteristic) {
    return btDevice.name || 'Printer Bluetooth'
  }
  return null
}

export async function connectBluetoothPrinter(): Promise<string> {
  if (isIosDevice() && !isWebBluetoothSupported()) {
    throw new Error(
      'Safari & Chrome di iPhone tidak mendukung Web Bluetooth. Gunakan mode "Dialog Print Browser" atau tombol "Bagikan ke App Printer iOS" (atau buka lewat aplikasi Bluefy Browser jika printer mendukung BLE).'
    )
  }
  if (!isWebBluetoothSupported()) {
    throw new Error(
      'Browser ini tidak mendukung Web Bluetooth. Di Android gunakan mode "RawBT (Bluetooth Classic)" untuk semua printer thermal, atau Google Chrome untuk printer BLE.'
    )
  }

  const nav = navigator as unknown as {
    bluetooth: {
      requestDevice: (opts: {
        acceptAllDevices: boolean
        optionalServices: string[]
      }) => Promise<BtDeviceLike>
    }
  }

  let device: BtDeviceLike
  try {
    device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: COMMON_PRINTER_SERVICES,
    })
  } catch (err) {
    const name = err instanceof DOMException ? err.name : ''
    if (name === 'NotFoundError') {
      throw new Error(
        'Pencarian dibatalkan atau printer tidak muncul. Jika printer Anda tidak muncul di daftar scan, berarti printer menggunakan Bluetooth Classic (SPP) — silakan pilih mode "RawBT Android" di atas.'
      )
    }
    throw err instanceof Error
      ? err
      : new Error('Gagal membuka pemindai Bluetooth. Pastikan Bluetooth & Lokasi GPS HP aktif.')
  }

  if (!device.gatt) {
    throw new Error('Perangkat Bluetooth ini tidak mendukung koneksi GATT (BLE). Gunakan mode RawBT Android.')
  }

  const server = await withTimeout(
    device.gatt.connect(),
    20000,
    'Waktu koneksi Bluetooth habis (timeout 20 detik). Pastikan printer menyala, tidak terhubung ke HP lain, dan coba lagi atau gunakan mode RawBT Android.'
  )

  const services = await withTimeout(
    server.getPrimaryServices(),
    15000,
    'Printer terhubung, namun tidak merespons layanan cetak BLE. Kemungkinan printer hanya mendukung Bluetooth Classic — gunakan mode RawBT Android.'
  )

  let writable: BtCharacteristicLike | null = null

  for (const svc of services) {
    try {
      const chars = await svc.getCharacteristics()
      for (const ch of chars) {
        if (ch.properties?.writeWithoutResponse || ch.properties?.write) {
          writable = ch
          break
        }
      }
      if (writable) break
    } catch {
      // skip unreadable service
    }
  }

  if (!writable) {
    device.gatt.disconnect()
    throw new Error(
      'Printer terhubung, tetapi tidak ditemukan channel cetak BLE ESC/POS. Gunakan mode "RawBT (Bluetooth Classic Android)" agar kompatibel dengan printer ini.'
    )
  }

  device.addEventListener?.('gattserverdisconnected', () => {
    btCharacteristic = null
  })

  btDevice = device
  btCharacteristic = writable
  return device.name || 'Printer Thermal Bluetooth'
}

export function disconnectBluetoothPrinter() {
  if (isNativeAndroidApp()) {
    disconnectNativeBluetoothPrinter()
  }
  if (btDevice?.gatt?.connected) {
    btDevice.gatt.disconnect()
  }
  btDevice = null
  btCharacteristic = null
}

export function getEffectiveReceiptSettings(settings: PortalSettings): ReceiptSettings {
  return { ...DEFAULT_RECEIPT_SETTINGS, ...(settings.receiptSettings || {}) }
}

export function getEffectivePrinterSettings(
  settings: PortalSettings,
  options?: { ignoreLocalOverride?: boolean }
): PrinterSettings {
  let localOverride: Partial<PrinterSettings> = {}
  let hasLocalOverride = false
  if (!options?.ignoreLocalOverride) {
    try {
      const raw = localStorage.getItem('yulitiani_hub_printer_v1')
      if (raw) {
        localOverride = JSON.parse(raw) as Partial<PrinterSettings>
        hasLocalOverride = Object.keys(localOverride).length > 0
      }
    } catch {
      // ignore
    }
  }
  const merged: PrinterSettings = {
    ...DEFAULT_PRINTER_SETTINGS,
    ...(settings.printerSettings || {}),
    ...localOverride,
  }
  // Di APK Android native, mode 'browser' (window.open) tidak didukung WebView dan malah
  // memicu dialog pilih Chrome/Samsung Browser. Otomatis arahkan default ke Bluetooth Native
  // jika belum ada pengaturan lokal khusus di perangkat ini.
  if (isNativeAndroidApp() && !hasLocalOverride && !options?.ignoreLocalOverride && merged.connectionType === 'browser') {
    merged.connectionType = 'bluetooth'
  }
  return merged
}

function padLine(left: string, right: string, width: number): string {
  const maxLeft = Math.max(1, width - right.length - 1)
  const l = left.length > maxLeft ? left.slice(0, maxLeft) : left
  const spaces = Math.max(1, width - l.length - right.length)
  return l + ' '.repeat(spaces) + right
}

function buildEscPosBytes(
  tx: PosTransaction,
  settings: PortalSettings,
  printerOverride?: PrinterSettings,
  isReprint?: boolean
): Uint8Array {
  const r = getEffectiveReceiptSettings(settings)
  const p = printerOverride || getEffectivePrinterSettings(settings)
  const width = p.paperWidth === '80mm' ? 48 : 32
  const divider = '-'.repeat(width)

  const lines: number[] = []
  const pushBytes = (...arr: number[]) => lines.push(...arr)
  const encoder = new TextEncoder()
  const pushText = (text: string) => {
    const clean = text.replace(/[^\x20-\x7E\n]/g, ' ')
    lines.push(...encoder.encode(clean + '\n'))
  }

  // Init ESC @
  pushBytes(0x1b, 0x40)
  // Center + Bold
  pushBytes(0x1b, 0x61, 0x01, 0x1b, 0x45, 0x01)
  pushText('Heejoo Jeda')
  if (isReprint) {
    pushText('*** CETAK ULANG / COPY ***')
  }
  pushBytes(0x1b, 0x45, 0x00)
  if (r.headerText) pushText(r.headerText)
  if (settings.businessAddress) pushText(settings.businessAddress)
  if (settings.businessPhone) pushText(settings.businessPhone)

  // Left align
  pushBytes(0x1b, 0x61, 0x00)
  pushText(divider)
  pushText(padLine('Nota:', tx.invoiceNo, width))
  pushText(padLine('Waktu:', formatDateTime(tx.date), width))
  if (r.showCashier) pushText(padLine('Kasir:', tx.cashierName || '-', width))
  if (r.showOrderInfo) {
    const meja = tx.tableNumber && tx.tableNumber !== '-' ? ` (Meja ${tx.tableNumber})` : ''
    pushText(padLine('Tipe:', `${tx.orderType || 'Dine In'}${meja}`, width))
  }
  pushText(padLine('Plg:', tx.customerName || 'Pelanggan Umum', width))
  pushText(divider)

  for (const item of tx.items) {
    const brand = inferProductBrand(item)
    pushText(`[${brand}] ${item.name}`)
    pushText(
      padLine(`  ${item.qty} x ${formatRupiah(item.price)}`, formatRupiah(item.subtotal), width)
    )
    if (r.showItemNotes && item.note) {
      pushText(`  Cat: ${item.note}`)
    }
  }

  pushText(divider)
  pushText(padLine('Subtotal', formatRupiah(tx.subtotal), width))
  if (tx.discount > 0) pushText(padLine('Diskon', `-${formatRupiah(tx.discount)}`, width))
  if (tx.tax > 0) pushText(padLine('Pajak', formatRupiah(tx.tax), width))
  pushBytes(0x1b, 0x45, 0x01)
  pushText(padLine('TOTAL', formatRupiah(tx.total), width))
  pushBytes(0x1b, 0x45, 0x00)
  pushText(padLine('Bayar', tx.paymentMethod, width))
  if (tx.paymentMethod === 'Tunai') {
    pushText(padLine('Tunai', formatRupiah(tx.paidAmount), width))
    pushText(padLine('Kembali', formatRupiah(tx.changeAmount), width))
  }
  pushText(divider)

  // Footer center
  pushBytes(0x1b, 0x61, 0x01)
  if (r.footerText) pushText(r.footerText)
  if (r.extraInfo) pushText(r.extraInfo)
  pushText('\n\n')
  // Cut paper (GS V 66 0)
  pushBytes(0x1d, 0x56, 0x42, 0x00)

  return new Uint8Array(lines)
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = ''
  const step = 0x8000
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step))
  }
  return btoa(binary)
}

function sendViaRawBt(bytes: Uint8Array) {
  const base64 = uint8ToBase64(bytes)
  const url = `rawbt:base64,${base64}`
  window.location.href = url
}

async function sendBluetoothBytes(data: Uint8Array) {
  if (!btDevice?.gatt?.connected || !btCharacteristic) {
    await connectBluetoothPrinter()
  }
  if (!btCharacteristic) {
    throw new Error('Printer Bluetooth belum terhubung.')
  }
  // MTU default BLE printer thermal adalah 20 byte; kirim bertahap dengan jeda kecil agar tidak terpotong
  const chunkSize = 20
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize)
    if (
      btCharacteristic.writeValueWithoutResponse &&
      btCharacteristic.properties?.writeWithoutResponse
    ) {
      await btCharacteristic.writeValueWithoutResponse(chunk)
    } else {
      await btCharacteristic.writeValue(chunk)
    }
    await new Promise((resolve) => window.setTimeout(resolve, 20))
  }
}

export function buildPlainReceiptText(
  tx: PosTransaction,
  settings: PortalSettings,
  isReprint?: boolean
): string {
  const r = getEffectiveReceiptSettings(settings)
  const p = getEffectivePrinterSettings(settings)
  const width = p.paperWidth === '80mm' ? 42 : 32
  const divider = '-'.repeat(width)
  const out: string[] = [
    'HEEJOO JEDA',
    ...(isReprint ? ['*** CETAK ULANG / COPY ***'] : []),
    ...(r.headerText ? [r.headerText] : []),
    ...(settings.businessAddress ? [settings.businessAddress] : []),
    ...(settings.businessPhone ? [settings.businessPhone] : []),
    divider,
    padLine('Nota:', tx.invoiceNo, width),
    padLine('Waktu:', formatDateTime(tx.date), width),
    ...(r.showCashier ? [padLine('Kasir:', tx.cashierName || '-', width)] : []),
    ...(r.showOrderInfo
      ? [
          padLine(
            'Tipe:',
            `${tx.orderType || 'Dine In'}${tx.tableNumber && tx.tableNumber !== '-' ? ` (Meja ${tx.tableNumber})` : ''}`,
            width
          ),
        ]
      : []),
    padLine('Plg:', tx.customerName || 'Pelanggan Umum', width),
    divider,
  ]

  for (const item of tx.items) {
    const brand = inferProductBrand(item)
    out.push(`[${brand}] ${item.name}`)
    out.push(
      padLine(`  ${item.qty} x ${formatRupiah(item.price)}`, formatRupiah(item.subtotal), width)
    )
    if (r.showItemNotes && item.note) out.push(`  Cat: ${item.note}`)
  }

  out.push(divider)
  out.push(padLine('Subtotal', formatRupiah(tx.subtotal), width))
  if (tx.discount > 0) out.push(padLine('Diskon', `-${formatRupiah(tx.discount)}`, width))
  if (tx.tax > 0) out.push(padLine('Pajak', formatRupiah(tx.tax), width))
  out.push(padLine('TOTAL', formatRupiah(tx.total), width))
  out.push(padLine('Bayar', tx.paymentMethod, width))
  if (tx.paymentMethod === 'Tunai') {
    out.push(padLine('Tunai', formatRupiah(tx.paidAmount), width))
    out.push(padLine('Kembali', formatRupiah(tx.changeAmount), width))
  }
  out.push(divider)
  if (r.footerText) out.push(r.footerText)
  if (r.extraInfo) out.push(r.extraInfo)
  return out.join('\n')
}

export async function shareReceiptToApp(
  tx: PosTransaction,
  settings: PortalSettings,
  options?: { isReprint?: boolean }
): Promise<'shared' | 'copied'> {
  const text = buildPlainReceiptText(tx, settings, options?.isReprint)
  if (typeof navigator !== 'undefined' && navigator.share) {
    await navigator.share({
      title: `Struk ${tx.invoiceNo}`,
      text,
    })
    return 'shared'
  }
  await navigator.clipboard.writeText(text)
  return 'copied'
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildReceiptHtml(
  tx: PosTransaction,
  settings: PortalSettings,
  printerOverride?: PrinterSettings,
  isReprint?: boolean
): string {
  const r = getEffectiveReceiptSettings(settings)
  const p = printerOverride || getEffectivePrinterSettings(settings)
  const pageWidth = p.paperWidth === '80mm' ? '80mm' : p.paperWidth === 'a4' ? '210mm' : '58mm'
  const bodyWidth = p.paperWidth === '80mm' ? '72mm' : p.paperWidth === 'a4' ? '90mm' : '50mm'

  const itemsHtml = tx.items
    .map((item) => {
      const brand = inferProductBrand(item)
      const noteHtml =
        r.showItemNotes && item.note
          ? `<div style="font-size:10px;color:#555;">Cat: ${escapeHtml(item.note)}</div>`
          : ''
      return `
        <div style="margin-bottom:5px;">
          <div style="font-weight:700;">[${brand}] ${escapeHtml(item.name)}</div>
          <div style="display:flex;justify-content:space-between;">
            <span>${item.qty} x ${formatRupiah(item.price)}</span>
            <span style="font-weight:700;">${formatRupiah(item.subtotal)}</span>
          </div>
          ${noteHtml}
        </div>
      `
    })
    .join('')

  const singleReceipt = `
    <div class="receipt-copy">
      <div style="text-align:center;">
        ${
          r.showLogo
            ? `<img src="${window.location.origin}/icon-heejoo-jeda.png" alt="Logo" style="width:42px;height:42px;object-fit:contain;margin:0 auto 4px;" />`
            : ''
        }
        <div style="font-size:14px;font-weight:800;">Heejoo Jeda</div>
        ${
          isReprint
            ? `<div style="font-size:10px;font-weight:800;margin-top:2px;letter-spacing:0.5px;">*** CETAK ULANG / COPY ***</div>`
            : ''
        }
        ${r.headerText ? `<div style="font-size:10px;color:#444;">${escapeHtml(r.headerText)}</div>` : ''}
        <div style="font-size:10px;color:#555;margin-top:2px;">
          ${escapeHtml(settings.businessAddress || '')}${
            settings.businessPhone ? ` • ${escapeHtml(settings.businessPhone)}` : ''
          }
        </div>
      </div>
      <div class="dash"></div>
      <div class="row"><span>No. Nota</span><strong>${escapeHtml(tx.invoiceNo)}</strong></div>
      <div class="row"><span>Waktu</span><span>${escapeHtml(formatDateTime(tx.date))}</span></div>
      ${r.showCashier ? `<div class="row"><span>Kasir</span><span>${escapeHtml(tx.cashierName || '-')}</span></div>` : ''}
      ${
        r.showOrderInfo
          ? `<div class="row"><span>Tipe</span><span>${escapeHtml(tx.orderType || 'Dine In')}${
              tx.tableNumber && tx.tableNumber !== '-' ? ` (Meja ${escapeHtml(tx.tableNumber)})` : ''
            }</span></div>`
          : ''
      }
      <div class="row"><span>Pelanggan</span><span>${escapeHtml(tx.customerName || 'Umum')}</span></div>
      <div class="dash"></div>
      ${itemsHtml}
      <div class="dash"></div>
      <div class="row"><span>Subtotal</span><span>${formatRupiah(tx.subtotal)}</span></div>
      ${tx.discount > 0 ? `<div class="row"><span>Diskon</span><span>-${formatRupiah(tx.discount)}</span></div>` : ''}
      ${tx.tax > 0 ? `<div class="row"><span>Pajak</span><span>${formatRupiah(tx.tax)}</span></div>` : ''}
      <div class="row" style="font-size:13px;font-weight:800;margin-top:4px;padding-top:4px;border-top:1px solid #000;">
        <span>TOTAL</span><span>${formatRupiah(tx.total)}</span>
      </div>
      <div class="row" style="margin-top:3px;"><span>Bayar</span><span>${escapeHtml(tx.paymentMethod)}</span></div>
      ${
        tx.paymentMethod === 'Tunai'
          ? `<div class="row"><span>Tunai</span><span>${formatRupiah(tx.paidAmount)}</span></div>
             <div class="row"><strong>Kembalian</strong><strong>${formatRupiah(tx.changeAmount)}</strong></div>`
          : ''
      }
      <div class="dash"></div>
      <div style="text-align:center;font-size:10px;color:#333;">
        ${r.footerText ? `<div>${escapeHtml(r.footerText)}</div>` : ''}
        ${r.extraInfo ? `<div style="margin-top:3px;white-space:pre-line;">${escapeHtml(r.extraInfo)}</div>` : ''}
      </div>
    </div>
  `

  const copies = Math.max(1, Math.min(3, Number(p.copies) || 1))
  const allCopies = Array.from({ length: copies }, () => singleReceipt).join(
    '<div style="page-break-after:always;height:12px;"></div>'
  )

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Struk ${escapeHtml(tx.invoiceNo)}</title>
  <style>
    @page { size: ${pageWidth} auto; margin: 2mm; }
    body {
      font-family: 'Courier New', monospace;
      font-size: 11px;
      color: #000;
      margin: 0 auto;
      padding: 4px;
      width: ${bodyWidth};
    }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; }
    .dash { border-top: 1px dashed #000; margin: 6px 0; }
  </style>
</head>
<body>
  ${allCopies}
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); window.close(); }, 250);
    };
  </script>
</body>
</html>`
}

export async function printReceipt(
  tx: PosTransaction,
  settings: PortalSettings,
  options?: { ignoreLocalOverride?: boolean; isReprint?: boolean }
): Promise<void> {
  const p = getEffectivePrinterSettings(settings, options)
  const copies = Math.max(1, Math.min(3, Number(p.copies) || 1))
  const isReprint = Boolean(options?.isReprint)

  if (p.connectionType === 'rawbt') {
    const single = buildEscPosBytes(tx, settings, p, isReprint)
    const combined = new Uint8Array(single.length * copies)
    for (let i = 0; i < copies; i++) {
      combined.set(single, i * single.length)
    }
    sendViaRawBt(combined)
    return
  }

  if (p.connectionType === 'bluetooth') {
    const single = buildEscPosBytes(tx, settings, p, isReprint)
    if (isNativeAndroidApp()) {
      const combined = new Uint8Array(single.length * copies)
      for (let i = 0; i < copies; i++) {
        combined.set(single, i * single.length)
      }
      let targetAddress = p.printerAddress || nativeConnectedAddress || undefined
      if (!targetAddress) {
        const status = await refreshNativeBluetoothStatus()
        targetAddress = status.address || undefined
      }
      if (!targetAddress) {
        throw new Error(
          'Printer Bluetooth belum dipilih. Pastikan printer sudah di-pair di Pengaturan Bluetooth HP, lalu buka Pengaturan -> Printer -> pilih "Bluetooth Classic Native" -> klik "Pilih Printer Terpasang".'
        )
      }
      const res = await BluetoothClassicPrinter.printBase64({
        data: uint8ToBase64(combined),
        address: targetAddress,
      })
      if (res?.name) nativeConnectedName = res.name
      nativeConnectedAddress = targetAddress
      return
    }
    for (let i = 0; i < copies; i++) {
      await sendBluetoothBytes(single)
    }
    return
  }

  // Di APK Android native, jangan panggil window.open('', '_blank') karena WebView Capacitor
  // akan melempar about:blank ke browser eksternal (dialog pilih Chrome / Samsung Browser).
  if (isNativeAndroidApp()) {
    throw new Error(
      'Mode "Dialog Print Browser" tidak didukung di APK Android. Buka Pengaturan -> Printer, pilih "Bluetooth Classic Native" (atau "RawBT Android"), lalu hubungkan printer thermal Anda.'
    )
  }

  // Browser print with exact thermal paper width (iframe fallback jika popup diblokir di iOS/Android)
  const html = buildReceiptHtml(tx, settings, p, isReprint)
  const win = window.open('', '_blank', 'width=420,height=680')
  if (win) {
    win.document.open()
    win.document.write(html)
    win.document.close()
    return
  }

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)
  const doc = iframe.contentWindow?.document
  if (doc) {
    doc.open()
    doc.write(html)
    doc.close()
    window.setTimeout(() => {
      document.body.removeChild(iframe)
    }, 8000)
  } else {
    document.body.removeChild(iframe)
    window.print()
  }
}

export function createSampleReceipt(settings: PortalSettings): PosTransaction {
  return {
    id: 'test-print',
    invoiceNo: 'TEST-0001',
    date: new Date().toISOString(),
    cashierName: 'TIA (Owner)',
    customerName: 'Tes Cetak Struk',
    orderType: 'Dine In',
    tableNumber: '01',
    items: [
      {
        productId: 'sample-1',
        sku: 'HJ-001',
        name: 'HEEJOO ROLL',
        brand: 'HEEJOO',
        price: 40000,
        qty: 1,
        subtotal: 40000,
        note: 'Saus terpisah',
      },
      {
        productId: 'sample-2',
        sku: 'JD-003',
        name: 'ES TEH',
        brand: 'JEDA',
        price: 8000,
        qty: 2,
        subtotal: 16000,
        note: 'Less ice',
      },
    ],
    subtotal: 56000,
    discount: 0,
    tax: settings.taxRate ? Math.round((56000 * settings.taxRate) / 100) : 0,
    total: 56000 + (settings.taxRate ? Math.round((56000 * settings.taxRate) / 100) : 0),
    paidAmount: 100000,
    changeAmount: 44000 - (settings.taxRate ? Math.round((56000 * settings.taxRate) / 100) : 0),
    paymentMethod: 'Tunai',
  }
}
