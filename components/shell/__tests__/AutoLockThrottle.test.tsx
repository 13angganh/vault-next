/**
 * Temuan #16 (AUDIT-v2.3.0): AutoLockManager memperbarui store pada SETIAP mousemove/scroll, dan app/page.tsx
 * berlangganan seluruh store sehingga tiap pembaruan me-render ulang halaman.
 *  - throttle ~1 dtk untuk penanda aktivitas (auto-lock tetap akurat dalam toleransi 1 dtk);
 *  - page.tsx memakai selector sempit: pembaruan lastActivityAt tidak me-render ulang LockScreen/AppShell.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { AutoLockManager, ACTIVITY_THROTTLE_MS } from '../AutoLockManager';
import { useAppStore } from '@/lib/store/appStore';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  useAppStore.setState({ isUnlocked: true, autoLockMinutes: 5, lastActivityAt: Date.now(), seedVisible: {} });
});
afterEach(() => vi.useRealTimers());

/** Hitung berapa kali lastActivityAt berubah di store. */
function hitungPembaruan(): { n: () => number; stop: () => void } {
  let n = 0;
  let prev = useAppStore.getState().lastActivityAt;
  const stop = useAppStore.subscribe((s) => { if (s.lastActivityAt !== prev) { n++; prev = s.lastActivityAt; } });
  return { n: () => n, stop };
}

describe('AutoLockManager — throttle aktivitas (#16)', () => {
  it('300 mousemove dalam 900 ms hanya memperbarui store satu kali', () => {
    render(<AutoLockManager />);
    const c = hitungPembaruan();
    for (let i = 0; i < 300; i++) {
      act(() => { vi.advanceTimersByTime(3); window.dispatchEvent(new Event('mousemove')); });
    }
    expect(c.n()).toBe(1);
    c.stop();
  });

  it('setelah jeda throttle, aktivitas berikutnya tercatat lagi', () => {
    render(<AutoLockManager />);
    const c = hitungPembaruan();
    act(() => { vi.advanceTimersByTime(5); window.dispatchEvent(new Event('mousemove')); });   // tercatat
    act(() => { vi.advanceTimersByTime(ACTIVITY_THROTTLE_MS + 10); window.dispatchEvent(new Event('mousemove')); }); // tercatat lagi
    expect(c.n()).toBe(2);
    c.stop();
  });

  it('klik/keydown/touch tetap tercatat (aktivitas pertama langsung, tanpa menunggu)', () => {
    render(<AutoLockManager />);
    const c = hitungPembaruan();
    vi.setSystemTime(Date.now() + 5_000);
    act(() => { window.dispatchEvent(new Event('keydown')); });
    expect(c.n()).toBe(1);
    expect(useAppStore.getState().lastActivityAt).toBe(Date.now());
    c.stop();
  });

  it('auto-lock tetap menembak tepat waktu walau aktivitas di-throttle', () => {
    render(<AutoLockManager />);
    // aktivitas terus-menerus selama 4 menit: belum terkunci
    for (let s = 0; s < 240; s++) act(() => { vi.advanceTimersByTime(1000); window.dispatchEvent(new Event('mousemove')); });
    expect(useAppStore.getState().isUnlocked).toBe(true);
    // lalu diam: terkunci setelah ≈5 menit sejak aktivitas terakhir (toleransi throttle)
    act(() => { vi.advanceTimersByTime(5 * 60_000 + ACTIVITY_THROTTLE_MS + 50); });
    expect(useAppStore.getState().isUnlocked).toBe(false);
  });
});
