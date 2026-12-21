/**
 * Temuan #11 (AUDIT-v2.3.0): seed phrase otomatis disembunyikan setelah beberapa detik,
 * dan auto-lock tetap berlaku walau timer tertahan di tab latar belakang.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { AutoLockManager, PRIVACY_SHIELD_CLASS } from '../AutoLockManager';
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

describe('AutoLockManager — pelindung privasi (v2.5.0, audit v2.4.0 #32)', () => {
  const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: hidden ? 'hidden' : 'visible', configurable: true });
  };
  afterEach(() => { setHidden(false); document.documentElement.classList.remove(PRIVACY_SHIELD_CLASS); });

  it('ke latar belakang: halaman dikaburkan seketika dan password/seed yang tampil disembunyikan; kembali → normal', () => {
    useAppStore.setState({ isUnlocked: true, autoLockMinutes: 5, lastActivityAt: Date.now(), pwVisible: { a: true }, seedVisible: { b: true } });
    render(<AutoLockManager />);
    setHidden(true);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(document.documentElement.classList.contains(PRIVACY_SHIELD_CLASS)).toBe(true);
    expect(useAppStore.getState().pwVisible).toEqual({});
    expect(useAppStore.getState().seedVisible).toEqual({});
    setHidden(false);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(document.documentElement.classList.contains(PRIVACY_SHIELD_CLASS)).toBe(false);
  });

  it('jendela kehilangan fokus: dikaburkan HANYA bila ada rahasia yang tampil', () => {
    useAppStore.setState({ isUnlocked: true, autoLockMinutes: 5, lastActivityAt: Date.now(), pwVisible: {}, seedVisible: {} });
    render(<AutoLockManager />);
    act(() => { window.dispatchEvent(new Event('blur')); });
    expect(document.documentElement.classList.contains(PRIVACY_SHIELD_CLASS)).toBe(false);
    act(() => { useAppStore.setState({ seedVisible: { x: true } }); });
    act(() => { window.dispatchEvent(new Event('blur')); });
    expect(document.documentElement.classList.contains(PRIVACY_SHIELD_CLASS)).toBe(true);
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect(document.documentElement.classList.contains(PRIVACY_SHIELD_CLASS)).toBe(false);
  });
});
