import React, { useState } from 'react'
import { Edit, Package, Plus, Search, Trash2, X } from 'lucide-react'
import { MasterIngredient } from '../../types'
import { KATEGORI_BAHAN_LIST, SATUAN_LIST } from '../../utils/fnbHpp'
import { formatRupiah } from '../../utils/format'

interface MasterBahanTabProps {
  ingredients: MasterIngredient[]
  onAddIngredient: (item: MasterIngredient) => void
  onUpdateIngredient: (id: string, data: Partial<MasterIngredient>) => void
  onDeleteIngredient: (id: string) => void
}

export const MasterBahanTab: React.FC<MasterBahanTabProps> = ({
  ingredients,
  onAddIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
}) => {
  const [search, setSearch] = useState('')
  const [selectedKategori, setSelectedKategori] = useState('Semua')
  const [showModal, setShowModal] = useState(false)
  const [editingItem, setEditingItem] = useState<MasterIngredient | null>(null)

  const [nama, setNama] = useState('')
  const [kategori, setKategori] = useState('Bahan Baku Utama')
  const [satuanBeli, setSatuanBeli] = useState('kg')
  const [hargaBeli, setHargaBeli] = useState('')
  const [keterangan, setKeterangan] = useState('')

  const filteredList = ingredients.filter((item) => {
    const matchSearch = item.nama.toLowerCase().includes(search.toLowerCase())
    const matchKat = selectedKategori === 'Semua' || item.kategori === selectedKategori
    return matchSearch && matchKat
  })

  const openAdd = () => {
    setEditingItem(null)
    setNama('')
    setKategori('Bahan Baku Utama')
    setSatuanBeli('kg')
    setHargaBeli('')
    setKeterangan('')
    setShowModal(true)
  }

  const openEdit = (item: MasterIngredient) => {
    setEditingItem(item)
    setNama(item.nama)
    setKategori(item.kategori)
    setSatuanBeli(item.satuanBeli)
    setHargaBeli(String(item.hargaBeli))
    setKeterangan(item.keterangan || '')
    setShowModal(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!nama.trim() || !hargaBeli) return
    const payload = {
      nama: nama.trim(),
      kategori,
      satuanBeli,
      hargaBeli: Number(hargaBeli),
      keterangan: keterangan.trim(),
    }
    if (editingItem) {
      onUpdateIngredient(editingItem.id, payload)
    } else {
      onAddIngredient({
        id: `ING-${Date.now().toString().slice(-4)}`,
        ...payload,
      })
    }
    setShowModal(false)
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
        <div>
          <h3 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
            <Package className="w-5 h-5 text-[#059669]" />
            <span>Master Pustaka Bahan Baku Pokok</span>
          </h3>
          <p className="text-xs text-[#475569] mt-0.5">
            Database harga beli bahan mentah &amp; kemasan yang terhubung langsung ke kalkulator HPP
            menu HEEJOO &amp; JEDA.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#007D85] hover:bg-[#006B72] text-white font-bold text-xs shadow-xs transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Bahan Baku</span>
        </button>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari bahan pokok (misal: Matcha, Kopi, Susu, Cup, Salad)..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-[#0F172A] focus:outline-none focus:border-[#00A3AD]"
          />
        </div>
        <select
          value={selectedKategori}
          onChange={(e) => setSelectedKategori(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#00A3AD]"
        >
          <option value="Semua">Semua Kategori Bahan</option>
          {KATEGORI_BAHAN_LIST.map((kat) => (
            <option key={kat} value={kat}>
              {kat}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-2.5">
        {filteredList.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl py-8 text-center text-xs text-slate-400">
            Tidak ada bahan baku yang cocok.
          </div>
        ) : (
          filteredList.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-2xs space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#0F172A] truncate">{item.nama}</div>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[#475569] text-[10px] font-semibold">
                      {item.kategori}
                    </span>
                    <span className="mds-numeric text-[10px] text-slate-400">{item.id}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-[#475569] hover:text-[#047857] cursor-pointer"
                    title="Edit Bahan"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Hapus bahan "${item.nama}" dari pustaka?`)) {
                        onDeleteIngredient(item.id)
                      }
                    }}
                    className="p-2 rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                    title="Hapus Bahan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-baseline justify-between gap-2">
                <span className="text-[11px] text-slate-500 truncate">
                  {item.keterangan || 'Harga pasar bahan baku'}
                </span>
                <span className="mds-numeric text-xs font-extrabold text-[#047857] whitespace-nowrap shrink-0">
                  {formatRupiah(item.hargaBeli)}{' '}
                  <span className="text-[10.5px] font-normal text-[#64748B]">
                    / {item.satuanBeli}
                  </span>
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[#475569] uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-bold">Nama Bahan Baku</th>
                <th className="px-4 py-3 font-bold">Kategori</th>
                <th className="px-4 py-3 font-bold">Satuan Beli</th>
                <th className="px-4 py-3 font-bold text-[#047857]">Harga Beli Pasar</th>
                <th className="px-4 py-3 font-bold">Keterangan</th>
                <th className="px-4 py-3 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400">
                    Tidak ada bahan baku yang cocok.
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-4 py-3">
                      <span className="font-bold text-[#0F172A] block">{item.nama}</span>
                      <span className="mds-numeric text-[10px] text-[#64748B]">{item.id}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[#475569] text-[11px] font-semibold">
                        {item.kategori}
                      </span>
                    </td>
                    <td className="px-4 py-3 mds-numeric uppercase font-bold text-[#334155]">
                      {item.satuanBeli}
                    </td>
                    <td className="px-4 py-3 mds-numeric font-extrabold text-[#047857] text-[13px] whitespace-nowrap">
                      {formatRupiah(item.hargaBeli)}{' '}
                      <span className="text-[11px] font-normal text-[#64748B]">
                        / {item.satuanBeli}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#64748B] max-w-xs truncate">
                      {item.keterangan || '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-[#475569] hover:text-[#047857] transition cursor-pointer"
                          title="Edit Bahan"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Hapus bahan "${item.nama}" dari pustaka?`)) {
                              onDeleteIngredient(item.id)
                            }
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 text-rose-500 hover:text-rose-700 transition cursor-pointer"
                          title="Hapus Bahan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah / Edit Bahan */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl sm:rounded-2xl w-full max-w-md max-h-[90dvh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h4 className="font-extrabold text-sm text-[#0F172A]">
                {editingItem ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
              </h4>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Tutup"
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-5 space-y-3.5 text-xs overflow-y-auto flex-1 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5"
            >
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Nama Bahan Baku *</label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Bubuk Matcha Ceremonial"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#00A3AD]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">Kategori</label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#00A3AD]"
                  >
                    {KATEGORI_BAHAN_LIST.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">Satuan Beli</label>
                  <select
                    value={satuanBeli}
                    onChange={(e) => setSatuanBeli(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#00A3AD]"
                  >
                    {SATUAN_LIST.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">
                  Harga Beli per Satuan (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={hargaBeli}
                  onChange={(e) => setHargaBeli(e.target.value)}
                  placeholder="Misal: 130000"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl mds-numeric font-bold focus:outline-none focus:border-[#00A3AD]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Keterangan</label>
                <input
                  type="text"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Catatan supplier atau kualitas bahan"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#00A3AD]"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-[#475569] font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold cursor-pointer"
                >
                  Simpan Bahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
