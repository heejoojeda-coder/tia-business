import React, { useMemo, useState } from 'react'
import { Calculator, Plus, Sparkles, Trash2 } from 'lucide-react'
import { MasterIngredient, Product, ProductBrand, RecipeIngredientItem } from '../../types'
import {
  hitungBiayaBahan,
  hitungMarginAktual,
  hitungRekomendasiHargaJual,
  hitungTotalHPP,
  POS_CATEGORIES,
  SATUAN_LIST,
} from '../../utils/fnbHpp'
import { formatRupiah } from '../../utils/format'

interface SimulasiHppTabProps {
  masterIngredients: MasterIngredient[]
  onSaveAsProduct: (product: Omit<Product, 'id'>) => Promise<void>
}

export const SimulasiHppTab: React.FC<SimulasiHppTabProps> = ({
  masterIngredients,
  onSaveAsProduct,
}) => {
  const [namaSimulasi, setNamaSimulasi] = useState('Menu Eksperimen Baru')
  const [brand, setBrand] = useState<ProductBrand>('HEEJOO')
  const [kategori, setKategori] = useState('MINUMAN')
  const [resepBahan, setResepBahan] = useState<RecipeIngredientItem[]>([
    {
      id: 'sim-1',
      namaBahan: 'Bubuk Matcha Ceremonial Heejoo',
      jumlah: 10,
      satuan: 'gram',
      hargaBeli: 650000,
      satuanBeli: 'kg',
      subtotalBiaya: 6500,
    },
    {
      id: 'sim-2',
      namaBahan: 'Susu Segar Fresh Milk / UHT',
      jumlah: 160,
      satuan: 'ml',
      hargaBeli: 19000,
      satuanBeli: 'liter',
      subtotalBiaya: 3040,
    },
  ])
  const [biayaOverhead, setBiayaOverhead] = useState(1200)
  const [targetMargin, setTargetMargin] = useState(55)
  const [pembulatan, setPembulatan] = useState(1000)
  const [customHargaJual, setCustomHargaJual] = useState('')
  const [saving, setSaving] = useState(false)

  const [selectedMasterId, setSelectedMasterId] = useState('')
  const [tempBahan, setTempBahan] = useState({
    namaBahan: '',
    jumlah: '',
    satuan: 'gram',
    hargaBeli: '',
    satuanBeli: 'kg',
  })

  const totalHpp = useMemo(
    () => hitungTotalHPP(resepBahan, biayaOverhead),
    [resepBahan, biayaOverhead]
  )
  const rekomendasiHarga = useMemo(
    () => hitungRekomendasiHargaJual(totalHpp, targetMargin, pembulatan),
    [totalHpp, targetMargin, pembulatan]
  )
  const hargaJualAktif = customHargaJual ? Number(customHargaJual) : rekomendasiHarga
  const marginAktual = useMemo(
    () => hitungMarginAktual(hargaJualAktif, totalHpp),
    [hargaJualAktif, totalHpp]
  )

  const handleSelectMaster = (id: string) => {
    setSelectedMasterId(id)
    const ing = masterIngredients.find((m) => m.id === id)
    if (ing) {
      setTempBahan({
        namaBahan: ing.nama,
        jumlah: tempBahan.jumlah || '100',
        satuan:
          ing.satuanBeli === 'kg' ? 'gram' : ing.satuanBeli === 'liter' ? 'ml' : ing.satuanBeli,
        hargaBeli: String(ing.hargaBeli),
        satuanBeli: ing.satuanBeli,
      })
    }
  }

  const handleTambahBahan = (e: React.FormEvent) => {
    e.preventDefault()
    if (!tempBahan.namaBahan.trim() || !tempBahan.jumlah || !tempBahan.hargaBeli) return
    const subtotal = hitungBiayaBahan(tempBahan)
    setResepBahan((prev) => [
      ...prev,
      {
        id: `sim-${Date.now()}`,
        namaBahan: tempBahan.namaBahan.trim(),
        jumlah: Number(tempBahan.jumlah),
        satuan: tempBahan.satuan,
        hargaBeli: Number(tempBahan.hargaBeli),
        satuanBeli: tempBahan.satuanBeli,
        subtotalBiaya: subtotal,
      },
    ])
    setTempBahan({ namaBahan: '', jumlah: '', satuan: 'gram', hargaBeli: '', satuanBeli: 'kg' })
    setSelectedMasterId('')
  }

  const handleJadikanMenu = async () => {
    if (!namaSimulasi.trim() || saving) return
    setSaving(true)
    try {
      const prefix = brand === 'HEEJOO' ? 'HJO' : 'JDA'
      await onSaveAsProduct({
        sku: `${prefix}-${Date.now().toString().slice(-3)}`,
        name: namaSimulasi.trim(),
        brand,
        category: kategori,
        description: `Menu hasil simulasi HPP (${resepBahan.length} bahan pokok)`,
        buyPrice: totalHpp,
        sellPrice: hargaJualAktif,
        stock: 20,
        minStock: 5,
        unit: /minuman|juice|smoot/i.test(kategori) ? 'Cup' : 'Porsi',
        active: true,
        recipeIngredients: resepBahan,
        overheadCost: biayaOverhead,
        targetMargin,
      })
      alert(`Menu "${namaSimulasi.trim()}" (${brand}) berhasil ditambahkan ke Katalog Kasir!`)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menambahkan menu ke Katalog Kasir.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5 text-xs">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
        <div>
          <h3 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#007D85]" />
            <span>Simulator Cepat Biaya Produksi (HPP) &amp; Harga Jual</span>
          </h3>
          <p className="text-xs text-[#475569] mt-0.5">
            Hitung racikan bahan baku calon menu baru untuk brand <strong>HEEJOO</strong> atau{' '}
            <strong>JEDA</strong> sebelum dirilis ke kasir.
          </p>
        </div>

        <button
          type="button"
          onClick={handleJadikanMenu}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] hover:opacity-95 text-white font-bold text-xs shadow-sm transition cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Jadikan Menu Resmi Kasir'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Kiri: Racikan Bahan (2 Kolom) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-3 shadow-2xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-[#0F172A] block mb-1">Nama Calon Menu</label>
                <input
                  type="text"
                  value={namaSimulasi}
                  onChange={(e) => setNamaSimulasi(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-[#0F172A] focus:outline-none focus:border-[#00A3AD]"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F172A] block mb-1">Label Brand</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['HEEJOO', 'JEDA'] as ProductBrand[]).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBrand(b)}
                      className={`py-2 rounded-xl font-extrabold text-xs border transition cursor-pointer ${
                        brand === b
                          ? b === 'HEEJOO'
                            ? 'bg-[#D1FAE5] text-[#047857] border-[#059669]'
                            : 'bg-[#FEF3C7] text-[#92400E] border-[#D97706]'
                          : 'bg-slate-50 text-[#64748B] border-slate-200'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="font-bold text-[#0F172A] block mb-1">Kategori</label>
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-[#0F172A] focus:outline-none focus:border-[#00A3AD]"
                >
                  {POS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tambah Bahan ke Simulasi */}
            <form
              onSubmit={handleTambahBahan}
              className="pt-3 border-t border-slate-100 space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedMasterId}
                  onChange={(e) => handleSelectMaster(e.target.value)}
                  className="flex-1 px-3 py-2 bg-emerald-50/60 border border-emerald-200 rounded-xl text-[#047857] font-semibold focus:outline-none"
                >
                  <option value="">-- Pilih dari Master Bahan Baku (Opsional) --</option>
                  {masterIngredients.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama} ({formatRupiah(m.hargaBeli)} / {m.satuanBeli})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                <input
                  type="text"
                  placeholder="Nama bahan"
                  value={tempBahan.namaBahan}
                  onChange={(e) => setTempBahan({ ...tempBahan, namaBahan: e.target.value })}
                  className="col-span-2 px-2.5 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#00A3AD]"
                />
                <input
                  type="number"
                  placeholder="Takaran"
                  value={tempBahan.jumlah}
                  onChange={(e) => setTempBahan({ ...tempBahan, jumlah: e.target.value })}
                  className="px-2.5 py-2 border border-slate-300 rounded-xl mds-numeric focus:outline-none focus:border-[#00A3AD]"
                />
                <select
                  value={tempBahan.satuan}
                  onChange={(e) => {
                    const nextSatuan = e.target.value
                    const autoBeli =
                      nextSatuan === 'ml'
                        ? 'liter'
                        : nextSatuan === 'gram'
                        ? 'kg'
                        : nextSatuan
                    setTempBahan({
                      ...tempBahan,
                      satuan: nextSatuan,
                      satuanBeli: selectedMasterId ? tempBahan.satuanBeli : autoBeli,
                    })
                  }}
                  className="px-2 py-2 border border-slate-300 rounded-xl focus:outline-none"
                  title="Satuan takaran resep"
                >
                  {SATUAN_LIST.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.value}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Harga Beli"
                  value={tempBahan.hargaBeli}
                  onChange={(e) => setTempBahan({ ...tempBahan, hargaBeli: e.target.value })}
                  className="px-2.5 py-2 border border-slate-300 rounded-xl mds-numeric focus:outline-none focus:border-[#00A3AD]"
                />
                <select
                  value={tempBahan.satuanBeli}
                  onChange={(e) => setTempBahan({ ...tempBahan, satuanBeli: e.target.value })}
                  className="px-2 py-2 border border-slate-300 rounded-xl focus:outline-none"
                  title="Satuan harga beli (mis. per kg / per liter)"
                >
                  {SATUAN_LIST.map((s) => (
                    <option key={s.value} value={s.value}>
                      / {s.value}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#007D85] hover:bg-[#006B72] text-white font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah</span>
                </button>
              </div>
            </form>

            {/* Daftar Bahan Simulasi — Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
              {resepBahan.length === 0 ? (
                <div className="py-5 text-center text-xs text-slate-400">
                  Belum ada bahan simulasi.
                </div>
              ) : (
                resepBahan.map((b) => (
                  <div key={b.id} className="px-3 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0F172A] truncate">{b.namaBahan}</div>
                      <div className="mds-numeric text-[11px] text-[#475569]">
                        {b.jumlah} {b.satuan}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="mds-numeric text-xs font-extrabold text-[#047857]">
                        {formatRupiah(b.subtotalBiaya)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setResepBahan((prev) => prev.filter((x) => x.id !== b.id))}
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl cursor-pointer"
                        aria-label="Hapus bahan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Daftar Bahan Simulasi — Desktop Table (>= md) */}
            <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[#475569] uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Bahan</th>
                    <th className="px-3 py-2">Takaran</th>
                    <th className="px-3 py-2 text-right">Biaya</th>
                    <th className="px-3 py-2 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resepBahan.map((b) => (
                    <tr key={b.id}>
                      <td className="px-3 py-2 font-semibold text-[#0F172A]">{b.namaBahan}</td>
                      <td className="px-3 py-2 mds-numeric text-[#475569]">
                        {b.jumlah} {b.satuan}
                      </td>
                      <td className="px-3 py-2 text-right mds-numeric font-bold text-[#047857]">
                        {formatRupiah(b.subtotalBiaya)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setResepBahan((prev) => prev.filter((x) => x.id !== b.id))}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Kanan: Hasil Kalkulasi HPP & Target Margin */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-4 shadow-2xs h-fit">
          <h4 className="font-extrabold text-sm text-[#0F172A]">Analisis HPP &amp; Margin</h4>

          <div className="space-y-3">
            <div>
              <label className="block font-bold text-[#475569] mb-1">
                Biaya Overhead &amp; Kemasan (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={biayaOverhead}
                onChange={(e) => setBiayaOverhead(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl mds-numeric font-bold focus:outline-none focus:border-[#00A3AD]"
              />
            </div>

            <div>
              <div className="flex justify-between font-bold text-[#475569] mb-1">
                <span>Target Margin Laba</span>
                <span className="mds-numeric text-[#047857]">{targetMargin}%</span>
              </div>
              <input
                type="range"
                min={15}
                max={80}
                step={5}
                value={targetMargin}
                onChange={(e) => setTargetMargin(Number(e.target.value))}
                className="w-full accent-[#059669] cursor-pointer"
              />
            </div>

            <div>
              <label className="block font-bold text-[#475569] mb-1">Pembulatan Harga</label>
              <select
                value={pembulatan}
                onChange={(e) => setPembulatan(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none"
              >
                <option value={500}>Kelipatan Rp 500</option>
                <option value={1000}>Kelipatan Rp 1.000</option>
                <option value={0}>Tanpa Pembulatan</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#475569] mb-1">
                Override Harga Jual (Opsional)
              </label>
              <input
                type="number"
                min={0}
                value={customHargaJual}
                onChange={(e) => setCustomHargaJual(e.target.value)}
                placeholder={`Rekomendasi: ${rekomendasiHarga}`}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl mds-numeric font-bold focus:outline-none focus:border-[#00A3AD]"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#475569]">Total HPP / Porsi</span>
              <span className="mds-numeric font-extrabold text-[#0F172A]">
                {formatRupiah(totalHpp)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#475569]">Harga Jual Aktif</span>
              <span className="mds-numeric font-extrabold text-[#007D85] text-sm">
                {formatRupiah(hargaJualAktif)}
              </span>
            </div>
            <div className="pt-2 border-t border-emerald-200 flex justify-between items-center">
              <span className="font-bold text-[#047857]">Estimasi Laba Kotor</span>
              <div className="text-right">
                <div className="mds-numeric font-extrabold text-[#047857] text-sm">
                  +{formatRupiah(marginAktual.labaRp)}
                </div>
                <div className="mds-numeric text-[10px] text-[#059669] font-bold">
                  Margin {marginAktual.marginPersen}% • Markup {marginAktual.markupPersen}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
