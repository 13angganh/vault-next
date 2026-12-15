/**
 * Temuan #11 (AUDIT-v2.3.0): seed phrase otomatis disembunyikan setelah beberapa detik,
 * dan auto-lock tetap berlaku walau timer tertahan di tab latar belakang.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { AutoLockManager } from '../AutoLockManager';
import { useAppStore } from '@/lib/store/appStore';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  useAppStore.setState({ isUnlocked: true, autoLockMinutes: 5, lastActivityAt: Date.now(), seedVisible: {}, pwVisible: {} });
});
afterEach(() => vi.useRealTimers());

describe('AutoLockManager — auto-hide seed', () => {
  it('seed yang ditampilkan disembunyikan otomatis setelah 30 detik', () => {
    render(<AutoLockManager />);
    act(() => { useAppStore.getState().toggleSeedVisible('e1'); });
    expect(useAppStore.getState().seedVisible.e1).toBe(true);
    act(() => { vi.advanceTimersByTime(29_000); });
    expect(useAppStore.getState().seedVisible.e1).toBe(true);
    act(() => { vi.advanceTimersByTime(2_000); });
    expect(useAppStore.getState().seedVisible.e1).toBeFalsy();
  });

  it('seed disembunyikan segera saat tab dipindah ke latar belakang', () => {
    render(<AutoLockManager />);
    act(() => { useAppStore.getState().toggleSeedVisible('e1'); });
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    expect(useAppStore.getState().seedVisible.e1).toBeFalsy();
  });
});

describe('AutoLockManager — kunci saat timer tertahan', () => {
  it('lock saat jam melompat melewati batas idle walau timer tidak pernah menembak (tab dibekukan)', () => {
    render(<AutoLockManager />);
    // Simulasikan tab dibekukan: waktu dinding maju 10 menit tanpa timer berjalan.
    vi.setSystemTime(Date.now() + 10 * 60_000);
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect(useAppStore.getState().isUnlocked).toBe(false);
  });

  it('tidak lock bila masih dalam batas idle', () => {
    render(<AutoLockManager />);
    vi.setSystemTime(Date.now() + 60_000);
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect(useAppStore.getState().isUnlocked).toBe(true);
  });
});
