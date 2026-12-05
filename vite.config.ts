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
  // GitHub Pages serves the site under /fun-with-flags/; Cloudflare and the phone apps serve it at the root
  base: mode === 'native' ? './' : mode === 'cloudflare' ? '/' : '/fun-with-flags/',
  // Multiplayer API: in development, forward /api to the local Cloudflare worker (npm run cf:dev)
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
  build: {
    outDir: mode === 'native' ? 'dist-native' : mode === 'cloudflare' ? 'dist-cf' : 'dist',
    // The lazy-loaded globe chunk carries three.js; it is only fetched when the globe opens
    chunkSizeWarningLimit: 2500,
  },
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
        // The globe (3D engine, Earth imagery, borders: about 3 MB) is not downloaded up front;
        // it is cached the first time you open it, and then works offline too
        globIgnores: ['**/globe/**', '**/assets/Globe-*.js'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/globe/') || /\/assets\/Globe-[^/]+\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'globe', expiration: { maxEntries: 30 } },
          },
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        name: 'Fun with Flags',
        short_name: 'Fun with Flags',
        description: 'Learn all 195 flags, capitals and the globe with a sarcastic mascot. Free, no ads.',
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
