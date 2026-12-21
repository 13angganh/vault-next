/** @type {import('next').NextConfig} */
const { execSync } = require('node:child_process');

/**
 * v2.5.0 (audit v2.4.0 #17): ID build yang ditampilkan di Pengaturan, supaya pembaruan yang tidak diharapkan terlihat.
 * Vercel: commit yang dideploy; lokal: commit git saat ini; selain itu "lokal".
 */
function buildId() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'lokal';
  } catch {
    return 'lokal';
  }
}

const nextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  env: {
    NEXT_PUBLIC_BUILD_ID: buildId(),
  },
  // v2.3.4 (temuan #9): header keamanan juga dikirim oleh Next sendiri (next start, hosting selain Vercel, lokal).
  // Nilainya HARUS sama dengan vercel.json (dijaga lib/__tests__/securityHeaders.test.ts).
  // v2.5.0 (audit v2.4.0 #31): CSP tanpa Google Fonts (next/font menyajikan font sendiri) + worker-src/manifest-src;
  // tambah Permissions-Policy (matikan API perangkat yang tak dipakai) dan Cross-Origin-Opener-Policy.
  // sw-register.js juga tidak di-cache (logika pembaruan atas persetujuan ada di sana, #17).
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/sw-register.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), serial=(), hid=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
