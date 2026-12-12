import React, { useMemo, useRef, useState } from 'react'
import { Calculator, Image as ImageIcon, Layers, Loader2, Plus, Trash2, Upload, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { MasterIngredient, Product, ProductBrand, RecipeIngredientItem } from '../../types'
import {
  hitungBiayaBahan,
  hitungMarginAktual,
  hitungRekomendasiHargaJual,
  hitungTotalHPP,
  inferProductBrand,
  POS_CATEGORIES,
  SATUAN_LIST,
} from '../../utils/fnbHpp'
import { formatRupiah } from '../../utils/format'

interface MenuHppModalProps {
  editingProduct: Product | null
  masterIngredients: MasterIngredient[]
  onClose: () => void
  onSave: (data: Omit<Product, 'id'>) => Promise<void>
}

export const MenuHppModal: React.FC<MenuHppModalProps> = ({
  editingProduct,
  masterIngredients,
  onClose,
  onSave,
}) => {
  const { uploadProductImage } = useApp()
  const [name, setName] = useState(editingProduct?.name || '')
  const [brand, setBrand] = useState<ProductBrand>(
    editingProduct ? inferProductBrand(editingProduct) : 'HEEJOO'
  )
  const [sku, setSku] = useState(editingProduct?.sku || '')
  const [category, setCategory] = useState(editingProduct?.category || POS_CATEGORIES[0])
  const [description, setDescription] = useState(editingProduct?.description || '')
  const [imageUrl, setImageUrl] = useState(editingProduct?.imageUrl || '')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const [unit, setUnit] = useState(editingProduct?.unit || 'Cup')
  const [stock, setStock] = useState(editingProduct?.stock ?? 20)
  const [minStock, setMinStock] = useState(editingProduct?.minStock ?? 5)
  const [active, setActive] = useState(editingProduct ? editingProduct.active : true)

  const [resepBahan, setResepBahan] = useState<RecipeIngredientItem[]>(
    editingProduct?.recipeIngredients || []
  )
  const [overheadCost, setOverheadCost] = useState(editingProduct?.overheadCost ?? 1000)
  const [targetMargin, setTargetMargin] = useState(editingProduct?.targetMargin ?? 50)
  const [buyPriceManual, setBuyPriceManual] = useState(editingProduct?.buyPrice ?? 0)
  const [sellPrice, setSellPrice] = useState(editingProduct?.sellPrice ?? 0)
  const [saving, setSaving] = useState(false)

  const [selectedMasterId, setSelectedMasterId] = useState('')
  const [tempBahan, setTempBahan] = useState({
    namaBahan: '',
    jumlah: '',
    satuan: 'gram',
    hargaBeli: '',
    satuanBeli: 'kg',
  })

  const calculatedHpp = useMemo(
    () => hitungTotalHPP(resepBahan, overheadCost),
    [resepBahan, overheadCost]
  )
  const finalHpp = resepBahan.length > 0 ? calculatedHpp : Number(buyPriceManual || 0)
  const recommendedPrice = useMemo(
    () => hitungRekomendasiHargaJual(finalHpp, targetMargin, 1000),
    [finalHpp, targetMargin]
  )
  const marginInfo = useMemo(
    () => hitungMarginAktual(sellPrice, finalHpp),
    [sellPrice, finalHpp]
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

  const handleAddBahan = () => {
    if (!tempBahan.namaBahan.trim() || !tempBahan.jumlah || !tempBahan.hargaBeli) return
    const subtotal = hitungBiayaBahan(tempBahan)
    setResepBahan((prev) => [
      ...prev,
      {
        id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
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

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingPhoto(true)
    setPhotoError(null)
    try {
      const url = await uploadProductImage(file, name || editingProduct?.name)
      setImageUrl(url)
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal mengunggah foto produk.')
    } finally {
      setUploadingPhoto(false)
      e.target.value = ''
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || saving || uploadingPhoto) return
    setSaving(true)
    try {
      const prefix = brand === 'HEEJOO' ? 'HJO' : 'JDA'
      await onSave({
        sku: sku.trim() || `${prefix}-${Date.now().toString().slice(-3)}`,
        name: name.trim(),
        brand,
        category,
        description: description.trim(),
        imageUrl: imageUrl.trim(),
        buyPrice: finalHpp,
        sellPrice: Number(sellPrice || recommendedPrice || 0),
        stock: Number(stock || 0),
        minStock: Number(minStock || 0),
        unit: unit.trim() || 'Pcs',
        active,
        recipeIngredients: resepBahan,
        overheadCost: Number(overheadCost || 0),
        targetMargin: Number(targetMargin || 50),
      })
      onClose()
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal menyimpan data menu.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D1FAE5] text-[#047857] flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                {editingProduct ? 'Edit Menu & Kalkulator HPP' : 'Tambah Menu Baru & HPP'}
              </h3>
              <p className="text-[11px] text-[#64748B]">
                Tentukan label brand (HEEJOO / JEDA), resep bahan baku, HPP, dan harga jual.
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

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* Foto Produk (Kualitas Asli tanpa kompresi) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-24 h-24 rounded-xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={name || 'Foto Produk'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center text-slate-400 p-2">
                  <ImageIcon className="w-6 h-6 mx-auto opacity-60" />
                  <span className="text-[10px] block mt-1">Belum ada foto</span>
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2 w-full">
              <div>
                <div className="font-bold text-[#0F172A]">Foto Produk (Kualitas Asli)</div>
                <p className="text-[11px] text-slate-500">
                  Foto diunggah tanpa kompresi ke Google Drive Owner agar tetap tajam di layar Kasir.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {uploadingPhoto
                      ? 'Mengunggah foto asli...'
                      : imageUrl
                      ? 'Ganti Foto'
                      : 'Unggah Foto / Kamera'}
                  </span>
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => setImageUrl('')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Foto</span>
                  </button>
                )}
              </div>
              <input
                type="url"
                value={imageUrl.startsWith('data:') ? '' : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Atau tempel URL foto produk (opsional)..."
                className="w-full px-3 py-1.5 border border-slate-200 bg-white rounded-xl text-[11px] focus:outline-none focus:border-[#00A3AD]"
              />
              {photoError && (
                <div className="text-[11px] text-rose-600 font-semibold">{photoError}</div>
              )}
            </div>
          </div>

          {/* Brand & Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block font-bold text-[#0F172A] mb-1">Label Brand *</label>
              <div className="grid grid-cols-2 gap-2">
                {(['HEEJOO', 'JEDA'] as ProductBrand[]).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBrand(b)}
                    className={`py-2 rounded-xl font-extrabold border transition cursor-pointer ${
                      brand === b
                        ? b === 'HEEJOO'
                          ? 'bg-[#D1FAE5] text-[#047857] border-[#059669] ring-1 ring-[#059669]'
                          : 'bg-[#FEF3C7] text-[#92400E] border-[#D97706] ring-1 ring-[#D97706]'
                        : 'bg-slate-50 text-[#64748B] border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#0F172A] mb-1">Nama Menu / Produk *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Matcha Latte Premium"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold focus:outline-none focus:border-[#00A3AD]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0F172A] mb-1">SKU (Otomatis jika kosong)</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder={brand === 'HEEJOO' ? 'HJO-004' : 'JDA-006'}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl mds-numeric focus:outline-none focus:border-[#00A3AD]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0F172A] mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#00A3AD]"
              >
                {POS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Stok</label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl mds-numeric font-bold focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Min. Stok</label>
                <input
                  type="number"
                  min={0}
                  value={minStock}
                  onChange={(e) => setMinStock(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl mds-numeric focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Satuan</label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#0F172A] mb-1">Deskripsi Singkat</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Deskripsi singkat menu untuk tampilan kasir"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#00A3AD]"
            />
          </div>

          {/* Komposisi Resep & HPP */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-[#0F172A] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#059669]" />
                <span>Resep Bahan Baku &amp; Kalkulasi HPP (Opsional)</span>
              </h4>
              <span className="text-[11px] text-[#64748B]">
                {resepBahan.length} bahan ditambahkan
              </span>
            </div>

            <select
              value={selectedMasterId}
              onChange={(e) => handleSelectMaster(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl text-[#047857] font-semibold focus:outline-none"
            >
              <option value="">-- Ambil dari Master Bahan Baku --</option>
              {masterIngredients.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nama} ({formatRupiah(m.hargaBeli)} / {m.satuanBeli})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              <input
                type="text"
                placeholder="Nama bahan"
                value={tempBahan.namaBahan}
                onChange={(e) => setTempBahan({ ...tempBahan, namaBahan: e.target.value })}
                className="col-span-2 px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl"
              />
              <input
                type="number"
                placeholder="Takaran"
                value={tempBahan.jumlah}
                onChange={(e) => setTempBahan({ ...tempBahan, jumlah: e.target.value })}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl mds-numeric"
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
                className="px-2 py-1.5 bg-white border border-slate-300 rounded-xl"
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
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl mds-numeric"
              />
              <select
                value={tempBahan.satuanBeli}
                onChange={(e) => setTempBahan({ ...tempBahan, satuanBeli: e.target.value })}
                className="px-2 py-1.5 bg-white border border-slate-300 rounded-xl"
                title="Satuan harga beli (mis. per kg / per liter)"
              >
                {SATUAN_LIST.map((s) => (
                  <option key={s.value} value={s.value}>
                    / {s.value}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddBahan}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-[#007D85] hover:bg-[#006B72] text-white font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {resepBahan.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                {resepBahan.map((b) => (
                  <div key={b.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#0F172A]">{b.namaBahan}</span>
                      <span className="text-[#64748B] ml-2 mds-numeric">
                        ({b.jumlah} {b.satuan})
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="mds-numeric font-bold text-[#047857]">
                        {formatRupiah(b.subtotalBiaya)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setResepBahan((prev) => prev.filter((x) => x.id !== b.id))}
                        className="text-rose-500 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Harga Modal, Overhead, Target Margin & Harga Jual */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-[#0F172A] mb-1">
                {resepBahan.length > 0 ? 'Biaya Overhead (Rp)' : 'HPP / Harga Modal Manual (Rp)'}
              </label>
              {resepBahan.length > 0 ? (
                <input
                  type="number"
                  min={0}
                  value={overheadCost}
                  onChange={(e) => setOverheadCost(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl mds-numeric font-bold"
                />
              ) : (
                <input
                  type="number"
                  min={0}
                  value={buyPriceManual}
                  onChange={(e) => setBuyPriceManual(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl mds-numeric font-bold"
                />
              )}
            </div>

            <div>
              <label className="block font-bold text-[#0F172A] mb-1">
                Target Margin ({targetMargin}%)
              </label>
              <input
                type="range"
                min={15}
                max={80}
                step={5}
                value={targetMargin}
                onChange={(e) => setTargetMargin(Number(e.target.value))}
                className="w-full accent-[#059669] mt-2 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-[#0F172A]">Harga Jual Kasir (Rp) *</label>
                {recommendedPrice > 0 && (
                  <button
                    type="button"
                    onClick={() => setSellPrice(recommendedPrice)}
                    className="text-[10px] font-bold text-[#007D85] hover:underline cursor-pointer"
                  >
                    Pakai {formatRupiah(recommendedPrice)}
                  </button>
                )}
              </div>
              <input
                type="number"
                required
                min={0}
                value={sellPrice}
                onChange={(e) => setSellPrice(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-emerald-400 rounded-xl mds-numeric font-extrabold text-[#047857]"
              />
            </div>
          </div>

          {/* Ringkasan Laba */}
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] text-[#475569] block">Total HPP Final</span>
              <span className="mds-numeric text-sm font-extrabold text-[#0F172A]">
                {formatRupiah(finalHpp)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[#475569] block">Laba Kotor / Porsi</span>
              <span className="mds-numeric text-sm font-extrabold text-[#047857]">
                +{formatRupiah(marginInfo.labaRp)} ({marginInfo.marginPersen}%)
              </span>
            </div>
            <label className="flex items-center gap-2 cursor-pointer font-bold text-[#0F172A]">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 accent-[#059669]"
              />
              <span>Tersedia di Kasir</span>
            </label>
          </div>

          {/* Footer Buttons */}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-[#475569] font-bold hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#15803D] via-[#059669] to-[#007D85] text-white font-bold shadow-sm cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editingProduct ? 'Simpan Perubahan' : 'Simpan Menu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
