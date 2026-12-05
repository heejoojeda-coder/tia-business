/**
 * Master Design System (MDS) Tokens — diadopsi dari MDS FLOBAMORA
 * - Tipografi Huruf: Plus Jakarta Sans
 * - Tipografi Angka / Jam / Nominal: JetBrains Mono + tabular-nums
 * - Palet warna teks & kontras teruji WCAG AA
 */
export const mdsTokens = {
  colors: {
    text: {
      primary: '#0F172A', // Slate 900 — Judul utama, angka KPI, teks utama
      secondary: '#475569', // Slate 600 — Subjudul, label
      muted: '#64748B', // Slate 500 — Keterangan sekunder (WCAG AA vs terang)
      inverse: '#FFFFFF',
    },
    brand: {
      forest: '#14532D', // Deep Forest Green selaras dengan Heejoo Jeda
      emerald: '#047857', // MDS Success Dark (WCAG AA 5.41:1)
      emeraldMain: '#059669', // MDS Success Main
      teal: '#007D85', // MDS Action Primary (WCAG AA 4.94:1)
      tealAccent: '#00A3AD', // MDS Action Accent
      amber: '#D97706', // MDS Warning Main
      amberDark: '#92400E', // MDS Warning Dark
    },
    surface: {
      canvas: '#F4F7F9',
      card: '#FFFFFF',
      subtle: '#F8FAFC',
    },
    border: {
      default: '#E2E8F0',
      subtle: '#F1F5F9',
      focus: '#00A3AD',
    },
  },
  typography: {
    fontFamily: {
      primary:
        "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    },
    fontSize: {
      caption: '11px',
      tableHeader: '12px',
      tableContent: '13px',
      label: '13px',
      body: '14px',
      button: '14px',
      cardTitle: '15px',
      sectionTitle: '18px',
      pageTitle: '22px',
      kpiDisplay: '32px',
    },
    lineHeight: {
      kpi: '1.15',
      button: '1.20',
      pageTitle: '1.25',
      heading: '1.30',
      body: '1.50',
    },
  },
  radius: {
    sm: '6px',
    md: '10px',
    lg: '14px',
    xl: '20px',
    full: '9999px',
  },
  shadow: {
    subtle: '0 1px 3px rgba(0, 0, 0, 0.05)',
    hover: '0 4px 12px rgba(15, 76, 129, 0.08)',
    overlay: '0 20px 40px -8px rgba(15, 23, 42, 0.16)',
  },
} as const
