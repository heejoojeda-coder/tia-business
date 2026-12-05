import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'id.tiabusiness.hub',
  appName: 'TIA Business Hub',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: [
      'accounts.google.com',
      '*.googleusercontent.com',
      'script.google.com',
      'script.googleusercontent.com',
    ],
  },
}

export default config
