import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'RutaStock',
  slug: 'rutastock-mobile',
  scheme: 'rutastock',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/brand/icon.png',
  android: {
    package: 'com.rutastock.mobile',
    adaptiveIcon: {
      backgroundColor: '#ea5429',
      foregroundImage: './assets/brand/adaptive-icon.png'
    }
  },
  plugins: ['expo-router', 'expo-sqlite', 'expo-secure-store'],
  extra: {
    ...config.extra,
    apiBaseUrl:
      process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://rutastock-api.labtorres.me',
    healthTimeoutMs: Number(process.env.EXPO_PUBLIC_HEALTH_TIMEOUT_MS ?? 5000),
    httpTimeoutMs: Number(process.env.EXPO_PUBLIC_HTTP_TIMEOUT_MS ?? 10000),
    enableOfflineWriteQueue: process.env.EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE === 'true'
  }
});
