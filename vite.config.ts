/// <reference types="vitest/config" />
import { readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function siteBase(): string {
  const raw = process.env.BASE_PATH || '/';
  if (raw === '/') return '/';
  const withSlash = raw.endsWith('/') ? raw : `${raw}/`;
  return withSlash.startsWith('/') ? withSlash : `/${withSlash}`;
}

const base = siteBase();

function dropLooseFonts() {
  return {
    name: 'drop-loose-fonts',
    apply: 'build' as const,
    async closeBundle() {
      const dir = join(process.cwd(), 'dist/fonts');
      const names = await readdir(dir).catch(() => [] as string[]);
      await Promise.all(names.filter((name) => name.endsWith('.ttf')).map((name) => unlink(join(dir, name))));
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    react(),
    dropLooseFonts(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*.png', 'fontpack.bin', 'fontpack.json', 'fonts/*.txt', 'sample-addresses.xlsx'],
      manifest: {
        name: 'Merry Labels',
        short_name: 'Merry Labels',
        description: 'Christmas card address labels. Your spreadsheet stays on this device.',
        theme_color: '#f6f1e7',
        background_color: '#f6f1e7',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,bin,json,png,svg,xlsx,txt,webmanifest}'],
        globIgnores: ['**/*.ttf'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/assets\//, /\.js$/, /\.css$/, /\.ttf$/],
      },
    }),
  ],
  build: {
    target: 'safari15',
    chunkSizeWarningLimit: 2500,
  },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173, allowedHosts: true },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    testTimeout: 30000,
  },
});
