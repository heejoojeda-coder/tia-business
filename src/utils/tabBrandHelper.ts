/**
 * Helper untuk mengubah Judul Tab dan Favicon (Icon Tab Browser) secara dinamis
 */
export function setBrowserTabBrand(title: string, iconUrl: string = '/icon-heejoo-jeda.jpg') {
  if (typeof document === 'undefined') return

  if (title) {
    document.title = title
  }

  if (iconUrl) {
    try {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
      if (!link) {
        link = document.createElement('link')
        link.rel = 'icon'
        document.getElementsByTagName('head')[0].appendChild(link)
      }
      link.type = iconUrl.endsWith('.png') ? 'image/png' : 'image/jpeg'
      link.href = `${iconUrl}?v=${Date.now()}`
    } catch (e) {
      console.error('Gagal memperbarui favicon:', e)
    }
  }
}
