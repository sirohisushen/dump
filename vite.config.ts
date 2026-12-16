import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      // serve manifest + SW in dev too, so install/pwa behaves like production
      devOptions: { enabled: true },
      manifest: {
        name: 'dump',
        short_name: 'dump',
        description: 'Collect every photo and video from the hangout — in one place.',
        theme_color: '#09080A',
        background_color: '#09080A',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Keep v1 minimal: app shell precache + media runtime cache.
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            // original photos/videos from Supabase Storage — immutable per path
            urlPattern: /\/storage\/v1\/object\/public\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'media-orig',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // ImageKit thumbnails carry the ?tr=w- transform param
            urlPattern: /\?tr=w-/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'media-thumbs',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Supabase client is big; keep it a separate cached chunk.
        manualChunks: { supabase: ['@supabase/supabase-js'] },
      },
    },
  },
});
