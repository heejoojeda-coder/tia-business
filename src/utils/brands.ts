import { FinanceUnit, PosCartItem, PosTransaction, Product, ProductBrand } from '../types'

export const PRODUCT_BRANDS: ProductBrand[] = ['HEEJOO', 'JEDA']
export const FINANCE_UNITS: FinanceUnit[] = ['HEEJOO', 'JEDA', 'OUTLET']

export const BRAND_META: Record<
  FinanceUnit,
  {
    label: string
    shortDesc: string
    badgeCls: string
    pillActiveCls: string
    accentTextCls: string
    avatarCls: string
    skuPrefix: string
  }
> = {
  HEEJOO: {
    label: 'HEEJOO',
    shortDesc: 'Makanan Sehat',
    badgeCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    pillActiveCls: 'bg-emerald-600 text-white border-emerald-600',
    accentTextCls: 'text-emerald-700',
    avatarCls: 'bg-emerald-50 text-emerald-700',
    skuPrefix: 'HJ',
  },
  JEDA: {
    label: 'JEDA',
    shortDesc: 'Kopi & Minuman',
    badgeCls: 'bg-amber-50 text-amber-800 border border-amber-200',
    pillActiveCls: 'bg-amber-600 text-white border-amber-600',
    accentTextCls: 'text-amber-700',
    avatarCls: 'bg-amber-50 text-amber-700',
    skuPrefix: 'JD',
  },
  OUTLET: {
    label: 'OUTLET',
    shortDesc: 'Operasional Bersama',
    badgeCls: 'bg-slate-100 text-slate-700 border border-slate-200',
    pillActiveCls: 'bg-slate-800 text-white border-slate-800',
    accentTextCls: 'text-slate-700',
    avatarCls: 'bg-slate-100 text-slate-700',
    skuPrefix: 'OT',
  },
}

export function normalizeProductBrand(brand?: string, fallbackCategory?: string): ProductBrand {
  const upper = String(brand || '').trim().toUpperCase()
  if (upper === 'HEEJOO' || upper === 'JEDA') return upper
  const cat = String(fallbackCategory || '').toLowerCase()
  if (cat.includes('minum') || cat.includes('kopi') || cat.includes('coffee') || cat.includes('drink')) {
    return 'JEDA'
  }
  return 'HEEJOO'
}

export function normalizeFinanceUnit(unit?: string): FinanceUnit {
  const upper = String(unit || '').trim().toUpperCase()
  if (upper === 'HEEJOO' || upper === 'JEDA' || upper === 'OUTLET') return upper
  return 'OUTLET'
}

export interface BrandSplitPart {
  brand: ProductBrand
  subtotal: number
  discountShare: number
  taxShare: number
  netTotal: number
  itemCount: number
}

export function resolveItemBrand(item: PosCartItem, products?: Product[]): ProductBrand {
  if (item.brand === 'HEEJOO' || item.brand === 'JEDA') return item.brand
  const prod = products?.find((p) => p.id === item.productId)
  if (prod) return normalizeProductBrand(prod.brand, prod.category)
  return normalizeProductBrand(undefined, item.name)
}

/**
 * Splits a POS cart or transaction proportionally across brands (HEEJOO & JEDA)
 * while guaranteeing that the sum of netTotal equals `total` to the exact rupiah.
 */
export function computeBrandBreakdown(
  items: PosCartItem[],
  discount: number,
  tax: number,
  total: number,
  products?: Product[]
): BrandSplitPart[] {
  const groups = new Map<ProductBrand, { subtotal: number; itemCount: number }>()

  for (const item of items) {
    const b = resolveItemBrand(item, products)
    const prev = groups.get(b) || { subtotal: 0, itemCount: 0 }
    groups.set(b, {
      subtotal: prev.subtotal + item.subtotal,
      itemCount: prev.itemCount + item.qty,
    })
  }

  const ordered = PRODUCT_BRANDS.filter((b) => groups.has(b)).map((b) => ({
    brand: b,
    ...groups.get(b)!,
  }))

  if (ordered.length === 0) return []
  if (ordered.length === 1) {
    return [
      {
        brand: ordered[0].brand,
        subtotal: ordered[0].subtotal,
        discountShare: discount,
        taxShare: tax,
        netTotal: total,
        itemCount: ordered[0].itemCount,
      },
    ]
  }

  const totalSub = ordered.reduce((s, g) => s + g.subtotal, 0)
  const parts: BrandSplitPart[] = []
  let usedNet = 0
  let usedDiscount = 0
  let usedTax = 0

  ordered.forEach((g, idx) => {
    const isLast = idx === ordered.length - 1
    const ratio = totalSub > 0 ? g.subtotal / totalSub : 1 / ordered.length
    const netTotal = isLast ? Math.max(0, total - usedNet) : Math.round(total * ratio)
    const discountShare = isLast ? Math.max(0, discount - usedDiscount) : Math.round(discount * ratio)
    const taxShare = isLast ? Math.max(0, tax - usedTax) : Math.round(tax * ratio)

    usedNet += netTotal
    usedDiscount += discountShare
    usedTax += taxShare

    parts.push({
      brand: g.brand,
      subtotal: g.subtotal,
      discountShare,
      taxShare,
      netTotal,
      itemCount: g.itemCount,
    })
  })

  return parts
}

export function getTransactionBrandTotals(
  tx: PosTransaction,
  products?: Product[]
): Record<ProductBrand, number> {
  const parts = computeBrandBreakdown(tx.items, tx.discount, tx.tax, tx.total, products)
  const out: Record<ProductBrand, number> = { HEEJOO: 0, JEDA: 0 }
  for (const part of parts) {
    out[part.brand] = part.netTotal
  }
  return out
}
