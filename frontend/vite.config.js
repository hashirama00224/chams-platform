import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'prompt',
      injectRegister: false,
      // IMPORTANT iOS : fichier .json (servi en application/json par Railway).
      // Un .webmanifest etait servi en text/plain, ce qui empechait Safari de lire le manifest.
      manifestFilename: 'manifest.json',
      manifest: {
        id: '/',
        name: 'Chams Entreprise Groups',
        short_name: 'Chams',
        description: 'Plateforme de gestion commerciale, logistique et comptable — CHAMS Entreprise Groups',
        start_url: '/',
        scope: '/',
        theme_color: '#0A1033',
        background_color: '#0A1033',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'any',
        lang: 'fr',
        dir: 'ltr',
        categories: ['business', 'productivity'],
        icons: [
          { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,webp,woff2,json,webmanifest}'],
        globIgnores: ['admin-dashboard.html'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
