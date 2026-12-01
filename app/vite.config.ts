import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serverer appen under /<repo>/; lokalt køres den fra roden.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'MCT – metakognitiv støtte',
        short_name: 'MCT',
        description: 'Privat støtte til et forløb i metakognitiv terapi',
        lang: 'da',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#f4f2ee',
        theme_color: '#4f7a6f',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
