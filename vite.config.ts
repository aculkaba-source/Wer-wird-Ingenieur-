import { execSync } from 'node:child_process'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

/** Short commit hash shown in the settings, so Luca can see which version runs on the iPad. */
function appVersion(): string {
  const fromVercel = process.env.VERCEL_GIT_COMMIT_SHA
  if (fromVercel) return fromVercel.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return 'dev'
  }
}

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // a new version waits until Luca taps "Aktualisieren" (or the app is restarted),
      // so a running game is never interrupted by a reload
      registerType: 'prompt',
      injectRegister: false,
      // icons and favicon are already part of the precache glob below
      includeManifestIcons: false,
      manifest: {
        name: 'Wer wird Ingenieur?',
        short_name: 'Ingenieur',
        description: 'Lern-App im Quiz-Show-Stil für das Maschinenbaustudium',
        lang: 'de',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f8fafc',
        theme_color: '#4f46e5',
        icons: [
          { src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // the app itself and the question images work offline right after the first start
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,gif,woff2}'],
        globIgnores: ['**/*.ttf', '**/*.woff'],
        navigateFallback: 'index.html',
        // on the very first installation the worker takes over the open page right away (offline mode
        // without a restart); updates still wait for "Aktualisieren"
        clientsClaim: true,
        // Own cache name: the first worker with this name downloads every file again instead of keeping
        // entries from the old cache "workbox-precache-v2-…", which cleanupOutdatedCaches then deletes.
        // (December 2026: an update during a deployment stored index.html under a script name on the iPad.)
        cacheId: 'wer-wird-ingenieur',
        // The worker downloads the files one after another and keeps what it already has if the
        // installation fails. Files with a hash in their name come first: while a deployment is still
        // switching they do not exist yet (404), so the installation stops before index.html and the
        // other files without a hash could be stored in their old version. index.html comes last.
        manifestTransforms: [
          (entries) => {
            const rank = (url: string) => (url.startsWith('assets/') ? 0 : url === 'index.html' ? 2 : 1)
            return { manifest: [...entries].sort((a, b) => rank(a.url) - rank(b.url)), warnings: [] }
          },
        ],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // subjects.json and the question files: always the newest version when online,
            // the last loaded version when offline
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && url.pathname.startsWith('/data/') && url.pathname.endsWith('.json'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'question-data',
              networkTimeoutSeconds: 5,
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // libraries change rarely: separate files stay cached on the iPad after an app update
        codeSplitting: {
          groups: [
            { name: 'katex', test: /node_modules[\\/]katex/ },
            // only loaded when login and sync are set up
            { name: 'supabase', test: /node_modules[\\/]@supabase/ },
            { name: 'vendor', test: /node_modules/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    // learning days depend on local time: test in Luca's time zone, daylight saving included
    env: { TZ: 'Europe/Berlin' },
  },
})
