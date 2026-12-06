export interface GeoPosition {
  lat: number
  lng: number
  accuracy: number
}

/**
 * Menghitung jarak antara dua koordinat GPS dalam meter (rumus Haversine).
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000 // Radius bumi dalam meter
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c)
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`
  }
  return `${Math.round(meters)} m`
}

export function getCurrentPosition(): Promise<GeoPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Browser atau perangkat ini tidak mendukung GPS / Geolocation.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy || 0),
        })
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            reject(
              new Error(
                'Izin akses lokasi ditolak. Aktifkan izin Lokasi (GPS) di browser Anda lalu coba lagi.'
              )
            )
            break
          case err.POSITION_UNAVAILABLE:
            reject(new Error('Informasi lokasi GPS tidak tersedia saat ini.'))
            break
          case err.TIMEOUT:
            reject(new Error('Waktu tunggu pengambilan lokasi GPS habis. Coba lagi.'))
            break
          default:
            reject(new Error(err.message || 'Gagal mendapatkan koordinat GPS.'))
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    )
  })
}

/**
/**
 * Hitung estimasi ukuran file (dalam KB) dari base64 Data URL.
 */
export function estimateDataUrlKb(dataUrl: string): number {
  if (!dataUrl) return 0
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl
  const bytes = Math.round((base64.length * 3) / 4)
  return Math.max(1, Math.round(bytes / 1024))
}

/**
 * Kompres canvas secara adaptif agar ukuran foto selalu ringan (<= ~21 KB / 28.000 karakter)
 * sehingga hemat ruang Google Drive & aman untuk sel Google Sheets.
 */
function compressCanvasAdaptive(sourceCanvas: HTMLCanvasElement, maxChars = 28000): string {
  const qualities = [0.58, 0.48, 0.38, 0.28]
  for (const q of qualities) {
    const out = sourceCanvas.toDataURL('image/jpeg', q)
    if (out.length <= maxChars) return out
  }

  // Fallback jika foto sangat detail: perkecil resolusi 75% lalu kompres ulang
  const small = document.createElement('canvas')
  small.width = Math.max(160, Math.round(sourceCanvas.width * 0.75))
  small.height = Math.max(160, Math.round(sourceCanvas.height * 0.75))
  const sctx = small.getContext('2d')
  if (sctx) {
    sctx.drawImage(sourceCanvas, 0, 0, small.width, small.height)
    for (const q of [0.48, 0.36, 0.26]) {
      const out = small.toDataURL('image/jpeg', q)
      if (out.length <= maxChars) return out
    }
    return small.toDataURL('image/jpeg', 0.24)
  }

  return sourceCanvas.toDataURL('image/jpeg', 0.28)
}

function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number, lines: string[]) {
  if (lines.length === 0) return
  const padY = 5
  const lineH = 12
  const boxH = lines.length * lineH + padY * 2
  ctx.fillStyle = 'rgba(15, 23, 42, 0.68)'
  ctx.fillRect(0, h - boxH, w, boxH)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 9.5px sans-serif'
  lines.forEach((line, idx) => {
    ctx.fillText(line, 6, h - boxH + padY + (idx + 1) * lineH - 2)
  })
}

/**
 * Mengambil foto selfie dari elemen <video> dan mengompresnya otomatis menjadi JPEG ringan
 * (<= ~21 KB) agar hemat ruang Google Drive & aman disimpan di Google Sheets.
 */
export function captureCompressedSelfie(
  video: HTMLVideoElement,
  watermarkLines: string[] = []
): string {
  const maxDim = 320
  const vw = video.videoWidth || 480
  const vh = video.videoHeight || 360
  const scale = Math.min(1, maxDim / Math.max(vw, vh))
  const w = Math.round(vw * scale)
  const h = Math.round(vh * scale)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Gagal memproses gambar selfie.')

  // Mirror secara horizontal agar sesuai tampilan kamera depan
  ctx.save()
  ctx.translate(w, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(video, 0, 0, w, h)
  ctx.restore()

  drawWatermark(ctx, w, h, watermarkLines)
  return compressCanvasAdaptive(canvas)
}

/**
 * Kompres otomatis foto selfie dari file upload / kamera HP (dari 3-5 MB menjadi <= ~21 KB).
 */
export function compressImageFile(
  file: File,
  watermarkLines: string[] = []
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Gagal membaca file foto.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'))
      img.onload = () => {
        const maxDim = 320
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.round(img.width * scale)
        const h = Math.round(img.height * scale)

        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Gagal memproses gambar.'))
          return
        }
        ctx.drawImage(img, 0, 0, w, h)

        drawWatermark(ctx, w, h, watermarkLines)
        resolve(compressCanvasAdaptive(canvas))
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}
