import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Two builds from the same code:
 * - web (default): served from https://<user>.github.io/fun-with-flags/, installable and offline via a service worker
 * - native (`vite build --mode native`): bundled into the iOS/Android apps by Capacitor. Files are loaded from the
 *   app itself, so paths are relative and there is no service worker (it isn't supported inside the app's web view).
 */
export default defineConfig(({ mode }) => ({
  base: mode === 'native' ? './' : '/fun-with-flags/',
  build: { outDir: mode === 'native' ? 'dist-native' : 'dist' },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: mode === 'native',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      workbox: {
        // Cache every flag SVG so the game works fully offline
        globPatterns: ["**/*.{js,css,html,svg,png,webp,json,woff2}"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        name: 'Fun with Flags',
        short_name: 'Fun with Flags',
        description: 'Ad-free retro flag quiz game',
        theme_color: '#fff7ef',
        background_color: '#fff7ef',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icons/icon-192.webp', sizes: '192x192', type: 'image/webp' },
          { src: 'icons/icon-512.webp', sizes: '512x512', type: 'image/webp' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
    }),
  ],
}))
