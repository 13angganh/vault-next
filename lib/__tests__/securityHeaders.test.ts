/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-non-null-assertion */
/**
 * Temuan #9 (AUDIT-v2.3.0): header keamanan/CSP tidak boleh hanya hidup di vercel.json —
 * `next start`/hosting lain/lokal juga harus mengirimnya (lewat headers() di next.config.js),
 * dan nilainya harus identik dengan vercel.json supaya tidak melenceng.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const config = require(path.join(ROOT, 'next.config.js'));
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf-8'));

type H = { key: string; value: string };
const toMap = (hs: H[]) => Object.fromEntries(hs.map((h) => [h.key, h.value]));

describe('next.config.js headers() (temuan #9)', () => {
  it('mengirim CSP, nosniff, DENY, dan Referrer-Policy untuk semua path', async () => {
    expect(typeof config.headers).toBe('function');
    const rules: { source: string; headers: H[] }[] = await config.headers();
    const all = rules.find((r) => r.source === '/:path*');
    expect(all).toBeDefined();
    const m = toMap(all!.headers);
    expect(m['Content-Security-Policy']).toContain("default-src 'self'");
    expect(m['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(m['Content-Security-Policy']).toContain("object-src 'none'");
    expect(m['X-Content-Type-Options']).toBe('nosniff');
    expect(m['X-Frame-Options']).toBe('DENY');
    expect(m['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('nilai CSP identik dengan vercel.json (satu sumber kebenaran)', async () => {
    const rules: { source: string; headers: H[] }[] = await config.headers();
    const next = toMap(rules.find((r) => r.source === '/:path*')!.headers);
    const v = toMap(vercel.headers.find((r: any) => r.source === '/(.*)').headers);
    expect(next['Content-Security-Policy']).toBe(v['Content-Security-Policy']);
  });

  it('sw.js tidak di-cache oleh browser (revalidate)', async () => {
    const rules: { source: string; headers: H[] }[] = await config.headers();
    const sw = rules.find((r) => r.source === '/sw.js');
    expect(sw).toBeDefined();
    expect(toMap(sw!.headers)['Cache-Control']).toContain('must-revalidate');
  });
});

describe('header keamanan v2.5.0 (audit v2.4.0 #31)', () => {
  it('CSP tanpa Google Fonts; Permissions-Policy & COOP identik di next.config.js dan vercel.json', async () => {
    const rules: { source: string; headers: H[] }[] = await config.headers();
    const next = toMap(rules.find((r) => r.source === '/:path*')!.headers);
    const v = toMap(vercel.headers.find((r: any) => r.source === '/(.*)').headers);
    expect(next['Content-Security-Policy']).not.toMatch(/googleapis|gstatic/);
    expect(next['Content-Security-Policy']).toContain("worker-src 'self'");
    expect(next['Permissions-Policy']).toContain('camera=()');
    // v2.5.1: hanya direktif yang dikenali browser (bluetooth tidak dikenali → peringatan konsol di tiap halaman)
    for (const d of next['Permissions-Policy'].split(',').map((x: string) => x.trim().split('=')[0])) {
      expect(['camera', 'microphone', 'geolocation', 'payment', 'usb', 'serial', 'hid']).toContain(d);
    }
    expect(next['Cross-Origin-Opener-Policy']).toBe('same-origin');
    for (const k of ['Permissions-Policy', 'Cross-Origin-Opener-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy']) {
      expect(next[k]).toBe(v[k]);
    }
  });

  it('sw-register.js tidak di-cache (logika pembaruan atas persetujuan, #17)', async () => {
    const rules: { source: string; headers: H[] }[] = await config.headers();
    expect(toMap(rules.find((r) => r.source === '/sw-register.js')!.headers)['Cache-Control']).toContain('must-revalidate');
  });

  it('ID build tersedia untuk ditampilkan di Pengaturan', () => {
    expect(typeof config.env.NEXT_PUBLIC_BUILD_ID).toBe('string');
    expect(config.env.NEXT_PUBLIC_BUILD_ID.length).toBeGreaterThan(0);
  });
});
