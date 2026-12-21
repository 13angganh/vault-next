/**
 * Audit v2.4.0 (v2.5.0): #18 verifikasi ulang + batas auto-lock, #26 umur maksimum sesi PIN/sidik jari & "Kunci penuh".
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  REAUTH_GRACE_MS, isRecentlyVerified, markVerified, clearReauth, checkReauthSecret,
} from '../reauth';
import { setupPin, removePin, hasPinSetup, verifyPinAndGetMaster, endQuickUnlockSessions } from '../vaultService';
import { setBioSession, getBioSession, clearBioSessionMemory, QUICK_UNLOCK_MAX_AGE_MS } from '../bioSession';
import { normalizeAutoLockMinutes, AUTOLOCK_OPTIONS_MIN } from '../constants';
import { useAppStore } from '../store/appStore';

const PW = 'Master-Password-Uji-99!';
const T = 60_000;

beforeEach(() => { localStorage.clear(); removePin(); clearBioSessionMemory(); clearReauth(); });
afterEach(() => { vi.useRealTimers(); });

describe('#18 — masa berlaku verifikasi ulang', () => {
  it('berlaku REAUTH_GRACE_MS sejak markVerified, lalu habis; clearReauth menghapusnya', () => {
    const t0 = 1_000_000;
    expect(isRecentlyVerified(t0)).toBe(false);
    markVerified(t0);
    expect(isRecentlyVerified(t0 + REAUTH_GRACE_MS - 1)).toBe(true);
    expect(isRecentlyVerified(t0 + REAUTH_GRACE_MS)).toBe(false);
    markVerified();
    clearReauth();
    expect(isRecentlyVerified()).toBe(false);
  });

  it('store.lock() menghapus verifikasi ulang', () => {
    markVerified();
    useAppStore.getState().lock();
    expect(isRecentlyVerified()).toBe(false);
  });

  it('checkReauthSecret: master password benar/salah; PIN sesi yang membuka password yang SAMA', async () => {
    expect(await checkReauthSecret(PW, PW)).toBe(true);
    expect(await checkReauthSecret(`${PW} `, PW)).toBe(false);
    expect(await checkReauthSecret('', PW)).toBe(false);
    expect(await checkReauthSecret('123456', PW)).toBe(false);        // belum ada PIN sesi
    await setupPin('123456', PW);
    expect(await checkReauthSecret('123456', PW)).toBe(true);
    expect(await checkReauthSecret('654321', PW)).toBe(false);
    expect(await checkReauthSecret('123456', 'password-lain-123')).toBe(false); // PIN membuka password lain
  }, T);
});

describe('#18 — auto-lock tidak bisa dimatikan', () => {
  it('opsi tanpa "Nonaktif" (0); terlama 60 menit', () => {
    expect(AUTOLOCK_OPTIONS_MIN.map((o) => o.value)).toEqual([1, 5, 10, 30, 60]);
  });

  it('normalizeAutoLockMinutes: 0/negatif/NaN/>60 → 60; nilai opsi tetap; di antara opsi → opsi berikutnya', () => {
    for (const v of [0, -5, Number.NaN, 61, 1440]) expect(normalizeAutoLockMinutes(v)).toBe(60);
    for (const v of [1, 5, 10, 30, 60]) expect(normalizeAutoLockMinutes(v)).toBe(v);
    expect(normalizeAutoLockMinutes(7)).toBe(10);
  });

  it('setAutoLockMinutes(0) disimpan sebagai 60', () => {
    useAppStore.getState().setAutoLockMinutes(0);
    expect(useAppStore.getState().autoLockMinutes).toBe(60);
    expect(localStorage.getItem('vault_autolock')).toBe('60');
  });
});

describe('#26 — umur maksimum sesi buka-cepat', () => {
  it('sesi sidik jari kedaluwarsa setelah QUICK_UNLOCK_MAX_AGE_MS; set ulang password yang sama tidak memperpanjang', () => {
    const t0 = 5_000_000;
    setBioSession(PW, t0);
    setBioSession(PW, t0 + QUICK_UNLOCK_MAX_AGE_MS - 10); // dipanggil tiap unlock — tidak boleh memperpanjang
    expect(getBioSession(t0 + QUICK_UNLOCK_MAX_AGE_MS - 1)).toBe(PW);
    expect(getBioSession(t0 + QUICK_UNLOCK_MAX_AGE_MS)).toBeNull();
    expect(getBioSession(t0)).toBeNull(); // sudah dibuang, tidak "hidup lagi"
  });

  it('password berbeda memulai umur baru', () => {
    const t0 = 5_000_000;
    setBioSession(PW, t0);
    setBioSession('password-baru-123', t0 + QUICK_UNLOCK_MAX_AGE_MS - 1);
    expect(getBioSession(t0 + QUICK_UNLOCK_MAX_AGE_MS + 1000)).toBe('password-baru-123');
  });

  it('PIN sesi kedaluwarsa: hasPinSetup false dan verifikasi menolak dengan pesan "PIN belum aktif"', async () => {
    await setupPin('112233', PW);
    expect(hasPinSetup()).toBe(true);
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + QUICK_UNLOCK_MAX_AGE_MS + 1);
    expect(hasPinSetup()).toBe(false);
    await expect(verifyPinAndGetMaster('112233')).rejects.toThrow(/PIN belum aktif/);
    vi.restoreAllMocks();
    expect(hasPinSetup()).toBe(false); // tetap terbuang setelah jam kembali
    expect(localStorage.getItem('vault_pin')).toBe('{"session":true}'); // preferensi tetap → ditawari membuat PIN lagi
  }, T);

  it('endQuickUnlockSessions membuang PIN sesi dan sesi sidik jari, menahan penanda preferensi PIN', async () => {
    await setupPin('112233', PW);
    setBioSession(PW);
    endQuickUnlockSessions();
    expect(hasPinSetup()).toBe(false);
    expect(getBioSession()).toBeNull();
    expect(localStorage.getItem('vault_pin')).toBe('{"session":true}');
  }, T);
});
