/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type Plugin } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Erzeugt nach dem Build einen minimalen Service Worker, der die App-Dateien vorab cacht.
 * Ohne Fremdabhängigkeit, damit der Offline-Mechanismus nachvollziehbar bleibt.
 * API (/api/) und Admin-Bereich (/_/) werden nie gecacht: Daten kommen aus IndexedDB.
 */
function offlineServiceWorker(): Plugin {
  let outDir = 'dist'
  return {
    name: 'zth-offline-sw',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir
    },
    closeBundle() {
      const walk = (d: string): string[] =>
        readdirSync(d).flatMap((f) => {
          const p = join(d, f)
          return statSync(p).isDirectory() ? walk(p) : [p]
        })
      const files = walk(outDir).filter((p) => !p.endsWith('sw.js'))
      const hash = createHash('sha256')
      for (const f of files) hash.update(readFileSync(f))
      const version = hash.digest('hex').slice(0, 12)
      const urls = ['./', ...files.map((f) => './' + relative(outDir, f).split('\\').join('/'))]
      const sw = `// Automatisch erzeugt (vite.config.ts). Nicht bearbeiten.
const CACHE = 'zth-${version}';
const URLS = ${JSON.stringify(urls)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(URLS)).then(() => {
    // erste Installation sofort aktiv; Updates warten auf die Bestätigung in der App
    if (!self.registration.active) return self.skipWaiting();
  }));
});
self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('zth-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./', { ignoreVary: true })));
    return;
  }
  e.respondWith(caches.match(req, { ignoreVary: true, ignoreSearch: true }).then((r) => r || fetch(req)));
});
`
      writeFileSync(join(outDir, 'sw.js'), sw)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [svelte(), offlineServiceWorker()],
  // Module liegen außerhalb von web/: ihre Pakete kommen aus web/node_modules
  resolve: { dedupe: ['@zxing/browser', '@zxing/library'] },
  build: { sourcemap: false, outDir: 'dist' },
  server: {
    proxy: { '/api': 'http://127.0.0.1:8090', '/_': 'http://127.0.0.1:8090' },
    // Module liegen außerhalb von web/ (modules/)
    fs: { allow: ['..'] },
  },
  test: { include: ["tests/unit/**/*.test.ts", "../modules/*/tests/**/*.test.ts"] },
})
