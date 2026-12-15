/**
 * Temuan #13 (AUDIT-v2.3.0): dependensi produksi rentan.
 *  - source-map-js 1.0.0–1.2.1  (GHSA-68fv-2mgg-jv7q, high: DoS event-loop)
 *  - baseline-browser-mapping < 2.11.0 (GHSA-w5vr-8v7q-w6rv, moderate: DoS)
 * Tes ini mengunci versi minimum yang sudah diperbaiki di package-lock.json supaya tidak turun lagi.
 * (Pemeriksaan penuh tetap `npm audit --omit=dev`; tes ini hanya jaring pengaman offline.)
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const lock = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package-lock.json'), 'utf-8')) as {
  packages: Record<string, { version?: string }>;
};

/** Bandingkan versi semver sederhana a.b.c (tanpa pra-rilis). Negatif bila a < b. */
function cmp(a: string, b: string): number {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

function versionsOf(name: string): string[] {
  return Object.entries(lock.packages)
    .filter(([k]) => k === `node_modules/${name}` || k.endsWith(`/node_modules/${name}`))
    .map(([, v]) => v.version ?? '');
}

describe('package-lock.json — dependensi yang pernah rentan (#13)', () => {
  it('source-map-js ≥ 1.2.2 (di luar rentang rentan 1.0.0–1.2.1)', () => {
    const v = versionsOf('source-map-js');
    expect(v.length).toBeGreaterThan(0);
    for (const x of v) expect(cmp(x, '1.2.2')).toBeGreaterThanOrEqual(0);
  });

  it('baseline-browser-mapping ≥ 2.11.0 (di luar rentang rentan < 2.11.0)', () => {
    const v = versionsOf('baseline-browser-mapping');
    expect(v.length).toBeGreaterThan(0);
    for (const x of v) expect(cmp(x, '2.11.0')).toBeGreaterThanOrEqual(0);
  });
});
