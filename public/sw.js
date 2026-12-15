/**
 * Vault Next — Service Worker
 * Cache-first untuk assets statis, network-first untuk navigasi
 * Auto update: saat ada versi baru, notif muncul lalu reload
 *
 * Cache versioning: CACHE_VER disinkronkan OTOMATIS dari APP_VERSION
 * (lib/constants.ts) lewat scripts/generate-sw-version.ts, dijalankan
 * via hook "prebuild" setiap `npm run build`. JANGAN edit baris
 * CACHE_VER di bawah secara manual -- akan tertimpa saat build
 * berikutnya. Untuk sinkronkan manual di luar build: npm run sw-version
 */

const CACHE_VER   = 'v2.3.5'; // Auto-sync dari APP_VERSION -- JANGAN edit manual, jalankan: npm run sw-version
const CACHE_NAME  = `vault-next-${CACHE_VER}`;
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
];

// Install: cache assets awal. Tiap aset di-cache sendiri-sendiri (satu gagal tidak membatalkan yang lain), dan
// aset /_next/static yang dirujuk halaman '/' ikut di-precache agar mode offline pertama kali bisa jalan.
async function precacheOne(cache, url) {
  try {
    const response = await fetch(url);
    if (response && response.ok) {
      await cache.put(url, response.clone());
      return response;
    }
  } catch (_) {
    // Gagal cache tidak fatal
  }
  return null;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const results = await Promise.all(STATIC_ASSETS.map((u) => precacheOne(cache, u)));
      const home = results[0];
      if (home) {
        try {
          const html = await home.text();
          const found = html.match(/\/_next\/static\/[^"'\s)<>\\]+/g) || [];
          await Promise.all([...new Set(found)].map((u) => precacheOne(cache, u)));
        } catch (_) {
          // abaikan
        }
      }
    })
  );
  // Aktifkan SW baru langsung tanpa tunggu tab lama ditutup
  self.skipWaiting();
});

// Activate: hapus cache lama
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  // Ambil kontrol semua tab yang sudah terbuka
  self.clients.claim();
});

// Fetch: network-first untuk navigasi, cache-first untuk assets
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET dan request ke API/external
  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  // Next.js static assets: cache-first
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Navigasi: network-first dengan fallback cache
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
    );
    return;
  }
});

// Message: handle skipWaiting dari app
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting' || event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
