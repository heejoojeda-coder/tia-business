import { MasterIngredient, Product, ProductBrand, RecipeIngredientItem } from '../types'

export const SATUAN_LIST = [
  { label: 'Gram (g)', value: 'gram' },
  { label: 'Kilogram (kg)', value: 'kg' },
  { label: 'Mililiter (ml)', value: 'ml' },
  { label: 'Liter (L)', value: 'liter' },
  { label: 'Butir (btr)', value: 'butir' },
  { label: 'Pieces (pcs)', value: 'pcs' },
  { label: 'Sendok Makan (sdm ~15g/ml)', value: 'sdm' },
  { label: 'Sendok Teh (sdt ~5g/ml)', value: 'sdt' },
  { label: 'Porsi / Sachet', value: 'porsi' },
  { label: 'Lembar / Bungkus', value: 'lembar' },
]

export const KATEGORI_BAHAN_LIST = [
  'Bahan Baku Utama',
  'Dairy & Minuman',
  'Bumbu & Rempah',
  'Bahan Roti & Kue',
  'Kemasan / Packaging',
  'Operasional & Lainnya',
]

export const POS_CATEGORIES = [
  'Minuman Dingin',
  'Minuman Panas',
  'Makanan Utama',
  'Camilan / Snack',
  'Merchandise',
]

export const DEFAULT_MASTER_INGREDIENTS: MasterIngredient[] = [
  {
    id: 'ING-001',
    nama: 'Kopi Biji / Espresso Blend',
    kategori: 'Dairy & Minuman',
    satuanBeli: 'kg',
    hargaBeli: 130000,
    keterangan: 'Espresso house blend roasted (Rp 130/gram)',
  },
  {
    id: 'ING-002',
    nama: 'Bubuk Matcha Ceremonial Heejoo',
    kategori: 'Dairy & Minuman',
    satuanBeli: 'kg',
    hargaBeli: 650000,
    keterangan: 'Matcha grade premium khusus menu Heejoo',
  },
  {
    id: 'ING-003',
    nama: 'Susu Segar Fresh Milk / UHT',
    kategori: 'Dairy & Minuman',
    satuanBeli: 'liter',
    hargaBeli: 19000,
    keterangan: 'Susu full cream untuk kopi & matcha',
  },
  {
    id: 'ING-004',
    nama: 'Gula Aren Cair Murni',
    kategori: 'Dairy & Minuman',
    satuanBeli: 'liter',
    hargaBeli: 35000,
    keterangan: 'Gula aren cair kental aroma wangi',
  },
  {
    id: 'ING-005',
    nama: 'Sayuran Organik Mix Salad',
    kategori: 'Bahan Baku Utama',
    satuanBeli: 'kg',
    hargaBeli: 42000,
    keterangan: 'Selada romaine, bayam baby & sayuran segar Heejoo',
  },
  {
    id: 'ING-006',
    nama: 'Daging Ayam Fillet / Potong',
    kategori: 'Bahan Baku Utama',
    satuanBeli: 'kg',
    hargaBeli: 38000,
    keterangan: 'Ayam dada/paha segar bersih',
  },
  {
    id: 'ING-007',
    nama: 'Beras Pandan Wangi / Pulen',
    kategori: 'Bahan Baku Utama',
    satuanBeli: 'kg',
    hargaBeli: 14000,
    keterangan: 'Harga per 1 kg beras kualitas bagus',
  },
  {
    id: 'ING-008',
    nama: 'Telur Ayam Negeri',
    kategori: 'Bahan Baku Utama',
    satuanBeli: 'butir',
    hargaBeli: 2000,
    keterangan: '1 butir telur segar',
  },
  {
    id: 'ING-009',
    nama: 'Kentang Beku Shoestring (French Fries)',
    kategori: 'Bahan Baku Utama',
    satuanBeli: 'kg',
    hargaBeli: 35000,
    keterangan: 'Kentang renyah beku',
  },
  {
    id: 'ING-010',
    nama: 'Cup Minuman 16/22oz + Lid + Sedotan',
    kategori: 'Kemasan / Packaging',
    satuanBeli: 'pcs',
    hargaBeli: 750,
    keterangan: 'Cup lengkap tutup lid & sedotan',
  },
  {
    id: 'ING-011',
    nama: 'Paper Bowl / Lunch Box Food Grade',
    kategori: 'Kemasan / Packaging',
    satuanBeli: 'pcs',
    hargaBeli: 950,
    keterangan: 'Kemasan makanan & salad bowl anti bocor',
  },
  {
    id: 'ING-012',
    nama: 'Gas LPG, Listrik & Overhead Masak',
    kategori: 'Operasional & Lainnya',
    satuanBeli: 'porsi',
    hargaBeli: 1000,
    keterangan: 'Estimasi utilitas & operasional per porsi',
  },
]

export function inferProductBrand(item: { brand?: ProductBrand; sku?: string; name?: string }): ProductBrand {
  if (item.brand === 'HEEJOO' || item.brand === 'JEDA') return item.brand
  const text = `${item.sku || ''} ${item.name || ''}`.toLowerCase()
  if (
    text.includes('hjo') ||
    text.includes('heejoo') ||
    text.includes('matcha') ||
    text.includes('salad') ||
    text.includes('green') ||
    text.includes('detox')
  ) {
    return 'HEEJOO'
  }
  return 'JEDA'
}

export function getBrandBadgeStyle(brand: ProductBrand): string {
  return brand === 'HEEJOO'
    ? 'bg-[#D1FAE5] text-[#047857] border-[#A7F3D0]'
    : 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
}

export function hitungBiayaBahan(bahan: {
  jumlah: number | string
  satuan: string
  hargaBeli: number | string
  satuanBeli: string
}): number {
  const jumlah = Number(bahan.jumlah || 0)
  const hargaBeli = Number(bahan.hargaBeli || 0)
  const satuanPakai = (bahan.satuan || 'gram').toLowerCase()
  const satuanBeli = (bahan.satuanBeli || 'kg').toLowerCase()

  if (jumlah <= 0 || hargaBeli <= 0) return 0
  if (satuanPakai === satuanBeli) return Math.round(jumlah * hargaBeli)
  if (satuanPakai === 'gram' && satuanBeli === 'kg') return Math.round((jumlah / 1000) * hargaBeli)
  if (satuanPakai === 'kg' && satuanBeli === 'gram') return Math.round(jumlah * 1000 * hargaBeli)
  if (satuanPakai === 'ml' && satuanBeli === 'liter') return Math.round((jumlah / 1000) * hargaBeli)
  if (satuanPakai === 'liter' && satuanBeli === 'ml') return Math.round(jumlah * 1000 * hargaBeli)
  if (satuanPakai === 'sdm') {
    return satuanBeli === 'kg' || satuanBeli === 'liter'
      ? Math.round(((jumlah * 15) / 1000) * hargaBeli)
      : Math.round(jumlah * 15 * hargaBeli)
  }
  if (satuanPakai === 'sdt') {
    return satuanBeli === 'kg' || satuanBeli === 'liter'
      ? Math.round(((jumlah * 5) / 1000) * hargaBeli)
      : Math.round(jumlah * 5 * hargaBeli)
  }
  return Math.round(jumlah * hargaBeli)
}

export function hitungTotalHPP(resepBahan: RecipeIngredientItem[] = [], biayaOverhead = 0): number {
  const totalBahan = resepBahan.reduce((sum, item) => sum + Number(item.subtotalBiaya || 0), 0)
  return totalBahan + Number(biayaOverhead || 0)
}

export function hitungRekomendasiHargaJual(
  totalHpp: number,
  targetMarginPersen = 45,
  pembulatan = 1000
): number {
  if (totalHpp <= 0) return 0
  const margin = Math.min(Math.max(Number(targetMarginPersen || 0), 5), 90)
  const rawPrice = totalHpp / (1 - margin / 100)
  if (pembulatan > 0) {
    return Math.ceil(rawPrice / pembulatan) * pembulatan
  }
  return Math.round(rawPrice)
}

export function hitungMarginAktual(hargaJual: number, totalHpp: number) {
  const jual = Number(hargaJual || 0)
  const hpp = Number(totalHpp || 0)
  const labaRp = jual - hpp
  const marginPersen = jual > 0 ? Math.round((labaRp / jual) * 100) : 0
  const markupPersen = hpp > 0 ? Math.round((labaRp / hpp) * 100) : 0
  return { labaRp, marginPersen, markupPersen }
}

export function getProductEmoji(product: Pick<Product, 'name' | 'category'>): string {
  const n = (product.name || '').toLowerCase()
  if (n.includes('matcha')) return '🍵'
  if (n.includes('salad') || n.includes('green') || n.includes('detox')) return '🥗'
  if (n.includes('kopi') || n.includes('americano') || n.includes('espresso')) return '☕'
  if (n.includes('croissant') || n.includes('roti')) return '🥐'
  if (n.includes('nasi')) return '🍛'
  if (n.includes('kentang')) return '🍟'
  if (n.includes('mie')) return '🍜'
  if (product.category.includes('Minuman Dingin')) return '🧊'
  if (product.category.includes('Minuman Panas')) return '☕'
  if (product.category.includes('Snack') || product.category.includes('Camilan')) return '🥐'
  return '🍽️'
}
