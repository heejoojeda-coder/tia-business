import React from 'react'
import { Edit, Layers, Scale, X } from 'lucide-react'
import { Product } from '../../types'
import {
  getBrandBadgeStyle,
  hitungMarginAktual,
  hitungTotalHPP,
  inferProductBrand,
} from '../../utils/fnbHpp'
import { formatRupiah } from '../../utils/format'

interface ResepDetailModalProps {
  product: Product | null
  onClose: () => void
  onEdit: (product: Product) => void
}

export const ResepDetailModal: React.FC<ResepDetailModalProps> = ({ product, onClose, onEdit }) => {
  if (!product) return null

  const brand = inferProductBrand(product)
  const resepBahan = product.recipeIngredients || []
  const overhead = resepBahan.length > 0 ? Number(product.overheadCost || 0) : 0
  const totalHpp = resepBahan.length > 0 ? (product.buyPrice || hitungTotalHPP(resepBahan, overhead)) : Number(product.buyPrice || 0)
  const { labaRp, marginPersen, markupPersen } = hitungMarginAktual(product.sellPrice, totalHpp)
  const totalBiayaBahan = resepBahan.reduce((s, b) => s + Number(b.subtotalBiaya || 0), 0)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-extrabold text-[#0F172A] truncate">{product.name}</h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${getBrandBadgeStyle(
                    brand
                  )}`}
                >
                  {brand}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-[#475569]">
                  {product.category}
                </span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Rincian komposisi bahan baku, biaya produksi (HPP), dan margin laba per porsi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 sm:space-y-5 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block mb-1">
                Biaya Produksi (HPP)
              </span>
              <span className="mds-numeric text-sm sm:text-lg font-extrabold text-[#0F172A] block truncate">
                {formatRupiah(totalHpp)}
              </span>
              <span className="text-[10px] text-[#64748B] block truncate">
                Bahan: {formatRupiah(totalBiayaBahan)}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-[#007D85] block mb-1">
                Harga Jual Kasir
              </span>
              <span className="mds-numeric text-sm sm:text-lg font-extrabold text-[#007D85] block truncate">
                {formatRupiah(product.sellPrice)}
              </span>
              <span className="text-[10px] text-[#64748B]">
                Stok: {product.stock} {product.unit}
              </span>
            </div>

            <div className="col-span-2 sm:col-span-1 p-3 sm:p-3.5 rounded-xl bg-[#D1FAE5]/50 border border-[#A7F3D0]">
              <span className="text-[10px] uppercase font-bold text-[#047857] block mb-1">
                Laba Kotor / Porsi
              </span>
              <span className="mds-numeric text-base sm:text-lg font-extrabold text-[#047857] block">
                +{formatRupiah(labaRp)}
              </span>
              <span className="mds-numeric text-[10px] font-bold text-[#059669]">
                Margin {marginPersen}% • Markup {markupPersen}%
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h4 className="font-extrabold text-[#0F172A] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#059669]" />
                <span>Daftar Bahan Baku ({resepBahan.length} Bahan)</span>
              </h4>
              <span className="text-[11px] text-[#64748B]">Takaran per 1 {product.unit}</span>
            </div>

            {/* Mobile Card List (< md) */}
            <div className="md:hidden border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white overflow-hidden">
              {resepBahan.length === 0 ? (
                <div className="text-center py-6 px-3 text-slate-400 italic">
                  Menu ini menggunakan HPP manual (belum ada rincian bahan baku).
                </div>
              ) : (
                resepBahan.map((b, idx) => {
                  const pct = totalHpp > 0 ? Math.round((b.subtotalBiaya / totalHpp) * 100) : 0
                  return (
                    <div
                      key={b.id || idx}
                      className="px-3 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F172A] truncate">
                          {idx + 1}. {b.namaBahan}
                        </div>
                        <div className="mds-numeric text-[11px] text-[#64748B]">
                          {b.jumlah} {b.satuan} • Porsi {pct}%
                        </div>
                      </div>
                      <span className="mds-numeric font-extrabold text-[#047857] shrink-0">
                        {formatRupiah(b.subtotalBiaya)}
                      </span>
                    </div>
                  )
                })
              )}
              {overhead > 0 && (
                <div className="px-3 py-2.5 bg-slate-50/80 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[#007D85] truncate">
                      Kemasan &amp; Overhead
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      1 {product.unit} • Porsi {totalHpp > 0 ? Math.round((overhead / totalHpp) * 100) : 0}%
                    </div>
                  </div>
                  <span className="mds-numeric font-extrabold text-[#007D85] shrink-0">
                    {formatRupiah(overhead)}
                  </span>
                </div>
              )}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[#475569] uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">No</th>
                    <th className="px-3 py-2">Nama Bahan</th>
                    <th className="px-3 py-2">Takaran</th>
                    <th className="px-3 py-2 text-right">Biaya</th>
                    <th className="px-3 py-2 text-right">Porsi HPP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resepBahan.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-6 text-slate-400 italic">
                        Menu ini menggunakan HPP manual (belum ada rincian bahan baku).
                      </td>
                    </tr>
                  ) : (
                    resepBahan.map((b, idx) => {
                      const pct = totalHpp > 0 ? Math.round((b.subtotalBiaya / totalHpp) * 100) : 0
                      return (
                        <tr key={b.id || idx}>
                          <td className="px-3 py-2 mds-numeric text-[#64748B]">{idx + 1}</td>
                          <td className="px-3 py-2 font-bold text-[#0F172A]">{b.namaBahan}</td>
                          <td className="px-3 py-2 mds-numeric text-[#475569]">
                            {b.jumlah} {b.satuan}
                          </td>
                          <td className="px-3 py-2 text-right mds-numeric font-bold text-[#047857]">
                            {formatRupiah(b.subtotalBiaya)}
                          </td>
                          <td className="px-3 py-2 text-right mds-numeric text-[#64748B]">
                            {pct}%
                          </td>
                        </tr>
                      )
                    })
                  )}
                  {overhead > 0 && (
                    <tr className="bg-slate-50/70 font-semibold">
                      <td className="px-3 py-2 text-[#64748B]">•</td>
                      <td className="px-3 py-2 text-[#007D85]">
                        Biaya Kemasan &amp; Overhead Operasional
                      </td>
                      <td className="px-3 py-2 text-[#64748B]">1 {product.unit}</td>
                      <td className="px-3 py-2 text-right mds-numeric font-bold text-[#007D85]">
                        {formatRupiah(overhead)}
                      </td>
                      <td className="px-3 py-2 text-right mds-numeric text-[#64748B]">
                        {totalHpp > 0 ? Math.round((overhead / totalHpp) * 100) : 0}%
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-[#475569] font-bold text-xs cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => onEdit(product)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#007D85] hover:bg-[#006B72] text-white font-bold text-xs cursor-pointer"
          >
            <Edit className="w-3.5 h-3.5" />
            <span>Edit Menu &amp; HPP</span>
          </button>
        </div>
      </div>
    </div>
  )
}
