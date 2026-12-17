import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': a new service worker WAITS instead of auto-activating, so
      // the app can show "Update available, tap to refresh" (see UpdateToast).
      registerType: 'prompt',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      // The SW is hand-written in src/sw.ts (app shell + offline fallback +
      // capped "dump-images" runtime cache); the plugin only injects the
      // precache manifest and generates the manifest.webmanifest below.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // serve manifest + SW in dev too, so install/pwa behaves like production
      devOptions: { enabled: true, type: 'module' },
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
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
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
