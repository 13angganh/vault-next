/**
 * lib/hooks/__tests__/useInstallPrompt.test.ts — Aurum Vault v2.3.0
 * Mengunci status pemasangan PWA: event ditangkap di tingkat modul, dipakai sekali, iOS dan terpasang dibedakan.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useInstallPrompt, currentInstallState, promptInstall, __resetInstallPromptForTests } from '../useInstallPrompt';

const UA_ASLI = navigator.userAgent;
const setUA = (ua: string, touch = 0) => {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touch, configurable: true });
};
const setStandalone = (mm: boolean, nav?: boolean) => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: mm }) as unknown as typeof window.matchMedia;
  Object.defineProperty(navigator, 'standalone', { value: nav, configurable: true });
};
function kirimPrompt(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const ev = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: ReturnType<typeof vi.fn>; userChoice: Promise<{ outcome: string }> };
  ev.prompt = vi.fn().mockResolvedValue(undefined);
  ev.userChoice = Promise.resolve({ outcome });
  act(() => { window.dispatchEvent(ev); });
  return ev;
}

beforeEach(() => { __resetInstallPromptForTests(); setUA('Mozilla/5.0 (Linux; Android 14) Chrome/120'); setStandalone(false, undefined); });
afterEach(() => { __resetInstallPromptForTests(); setUA(UA_ASLI); });

describe('useInstallPrompt — status', () => {
  it('awal: unavailable (desktop/Android tanpa event) → baris pemasangan disembunyikan', () => {
    expect(renderHook(() => useInstallPrompt()).result.current.state).toBe('unavailable');
  });

  it('beforeinstallprompt: bannernya ditahan (defaultPrevented) dan status menjadi available', () => {
    const { result } = renderHook(() => useInstallPrompt());
    const ev = kirimPrompt();
    expect(ev.defaultPrevented).toBe(true);
    expect(result.current.state).toBe('available');
  });

  it('event yang datang SEBELUM hook dipasang tetap terbaca (ditangkap di tingkat modul, bukan di hook)', () => {
    kirimPrompt();
    expect(renderHook(() => useInstallPrompt()).result.current.state).toBe('available');
  });

  it('appinstalled → installed dan tombol pemasangan tidak tersedia lagi', () => {
    const { result } = renderHook(() => useInstallPrompt());
    kirimPrompt();
    act(() => { window.dispatchEvent(new Event('appinstalled')); });
    expect(result.current.state).toBe('installed');
  });

  it('sudah berjalan sebagai aplikasi terpasang (display-mode standalone atau navigator.standalone) → installed', () => {
    setStandalone(true);
    expect(currentInstallState()).toBe('installed');
    setStandalone(false, true);
    expect(currentInstallState()).toBe('installed');
  });

  it('Safari iOS/iPadOS tanpa event → ios (petunjuk manual); iPad yang menyamar sebagai Mac juga; Mac sungguhan tidak', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/605.1', 5);
    expect(currentInstallState()).toBe('ios');
    setUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1', 5);
    expect(currentInstallState()).toBe('ios');
    setUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1', 0);
    expect(currentInstallState()).toBe('unavailable');
  });

  it('iOS yang sudah dipasang di Layar Utama (navigator.standalone) → installed, bukan ios', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5);
    setStandalone(false, true);
    expect(currentInstallState()).toBe('installed');
  });
});

describe('promptInstall', () => {
  it('tanpa event → unavailable dan tidak melempar galat', async () => {
    await expect(promptInstall()).resolves.toBe('unavailable');
  });

  it('available → memanggil prompt() sekali, mengembalikan pilihan pengguna, dan event habis dipakai', async () => {
    const { result } = renderHook(() => useInstallPrompt());
    const ev = kirimPrompt('accepted');
    let hasil = '';
    await act(async () => { hasil = await result.current.install(); });
    expect(hasil).toBe('accepted');
    expect(ev.prompt).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe('unavailable');
    await expect(promptInstall()).resolves.toBe('unavailable');
    expect(ev.prompt).toHaveBeenCalledTimes(1);
  });

  it('pengguna menolak → dismissed (status tetap unavailable karena event sudah dipakai)', async () => {
    kirimPrompt('dismissed');
    await expect(promptInstall()).resolves.toBe('dismissed');
    expect(currentInstallState()).toBe('unavailable');
  });

  it('prompt() melempar galat → unavailable, tanpa melempar ke pemanggil', async () => {
    const ev = kirimPrompt();
    ev.prompt.mockRejectedValueOnce(new Error('gagal'));
    await expect(promptInstall()).resolves.toBe('unavailable');
  });
});
