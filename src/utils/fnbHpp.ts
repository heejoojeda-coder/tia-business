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
  'HEEJOO FOOD',
  'ADD-ON',
  'FRESH JUICE',
  'JEDA FOOD',
  'RUJAK JEDA',
  'CEMILAN',
  'MINUMAN',
  'SMOOTIES',
]

export const DEFAULT_MASTER_INGREDIENTS: MasterIngredient[] = []

export function inferProductBrand(item: { brand?: ProductBrand; sku?: string; name?: string }): ProductBrand {
  if (item.brand === 'HEEJOO' || item.brand === 'JEDA') return item.brand
  const text = `${item.sku || ''} ${item.name || ''}`.toLowerCase()
  if (
    text.includes('hj-') ||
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
  const cat = (product.category || '').toUpperCase()
  if (cat.includes('JUICE') || cat.includes('SMOOT')) return '🥤'
  if (cat.includes('MINUMAN')) return '🧊'
  if (cat.includes('RUJAK')) return '🥭'
  if (cat.includes('CEMILAN') || cat.includes('SNACK')) return '🥐'
  if (cat.includes('ADD-ON')) return '➕'
  return '🍽️'
}
