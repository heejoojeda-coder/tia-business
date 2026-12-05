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
 * Mengambil foto selfie dari elemen <video> dan mengompresnya menjadi JPEG Data URL
 * agar ringan (< 35KB) dan aman disimpan di Google Sheets maupun localStorage.
 */
export function captureCompressedSelfie(
  video: HTMLVideoElement,
  watermarkLines: string[] = []
): string {
  const maxWidth = 360
  const vw = video.videoWidth || 480
  const vh = video.videoHeight || 360
  const scale = Math.min(1, maxWidth / vw)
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

  // Tambahkan watermark waktu & lokasi di bagian bawah foto
  if (watermarkLines.length > 0) {
    const padY = 6
    const lineH = 13
    const boxH = watermarkLines.length * lineH + padY * 2
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'
    ctx.fillRect(0, h - boxH, w, boxH)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 10px sans-serif'
    watermarkLines.forEach((line, idx) => {
      ctx.fillText(line, 8, h - boxH + padY + (idx + 1) * lineH - 3)
    })
  }

  let dataUrl = canvas.toDataURL('image/jpeg', 0.62)
  if (dataUrl.length > 38000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.42)
  }
  return dataUrl
}

/**
 * Fallback: kompres foto selfie dari file upload / input kamera HP.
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
        const maxWidth = 360
        const scale = Math.min(1, maxWidth / img.width)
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

        if (watermarkLines.length > 0) {
          const padY = 6
          const lineH = 13
          const boxH = watermarkLines.length * lineH + padY * 2
          ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'
          ctx.fillRect(0, h - boxH, w, boxH)
          ctx.fillStyle = '#ffffff'
          ctx.font = 'bold 10px sans-serif'
          watermarkLines.forEach((line, idx) => {
            ctx.fillText(line, 8, h - boxH + padY + (idx + 1) * lineH - 3)
          })
        }

        let dataUrl = canvas.toDataURL('image/jpeg', 0.6)
        if (dataUrl.length > 38000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.4)
        }
        resolve(dataUrl)
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}
