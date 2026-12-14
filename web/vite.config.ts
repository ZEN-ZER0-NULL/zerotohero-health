/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type Plugin } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { T } from './src/lib/texte'

/**
 * Erzeugt nach dem Build einen minimalen Service Worker, der die App-Dateien vorab cacht.
 * Ohne Fremdabhängigkeit, damit der Offline-Mechanismus nachvollziehbar bleibt.
 * API (/api/) und Admin-Bereich (/_/) werden nie gecacht: Daten kommen aus IndexedDB.
 */
/** Text, wenn der Service Worker die Erinnerung nicht abholen kann */
const PUSH_FALLBACK = { title: T.appName, body: T.pushFallback }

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
// Erinnerungen (Entscheidung 39): Push kommt ohne Inhalt; die Texte holt der Service Worker
// mit der Adresse seines Abos beim eigenen Server ab.
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let messages = [];
    try {
      const sub = await self.registration.pushManager.getSubscription();
      if (sub) {
        const res = await fetch('./api/core/push/inbox', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        if (res.ok) messages = (await res.json()).messages || [];
      }
    } catch (_) {}
    // Browser verlangen zu jedem Push eine sichtbare Mitteilung
    if (!messages.length) messages = [{ title: ${JSON.stringify(PUSH_FALLBACK.title)}, body: ${JSON.stringify(PUSH_FALLBACK.body)} }];
    await Promise.all(messages.map((m, i) => self.registration.showNotification(m.title, {
      body: m.body, icon: './icon-192.png', badge: './icon-192.png', tag: 'zth-' + (m.module || 'app') + '-' + i, data: { module: m.module || '' },
    })));
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => new URL(c.url).origin === self.location.origin);
    return open ? open.focus() : self.clients.openWindow('./');
  }));
});
`
      writeFileSync(join(outDir, 'sw.js'), sw)
    },
  }
}

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  base: './',
  // Versionsnummer der App (package.json), angezeigt unter Konto
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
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
