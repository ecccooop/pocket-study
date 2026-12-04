import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.pocketstudy.app',
  appName: '口袋知识库',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#f4f6fb',
  },
  server: {
    androidScheme: 'https',
  },
}

export default config
