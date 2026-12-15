/**
 * Temuan #15 (AUDIT-v2.3.0): `clearAllVaultData` (lib/storage.ts, BEKU) tidak dipakai aplikasi dan tidak menghapus
 * `vault_networks` (jaringan crypto kustom). Alih-alih mengubah berkas beku, `wipeAllVaultData()` di lapisan layanan
 * membungkusnya dan menutup celahnya. Tes ini juga menjaga agar kunci penyimpanan BARU di masa depan tidak terlewat.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import * as storage from '../storage';
import {
  wipeAllVaultData, setupVault, setupPin, hasPinSetup, hasPinPreference, removePin,
} from '../vaultService';
import { getBioSession, setBioSession, clearBioSessionMemory } from '../bioSession';

/** Seluruh konstanta kunci di lib/storage.ts (LS_* dan SS_*), apa adanya. */
const ALL_KEYS = Object.entries(storage)
  .filter(([k, v]) => /^(LS_|SS_)/.test(k) && typeof v === 'string')
  .map(([k, v]) => [k, v as string] as const);

/** Preferensi tampilan, bukan data vault: sengaja dipertahankan setelah "hapus semua data". */
const KEPT = new Set(['LS_THEME']);

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); removePin(); clearBioSessionMemory(); });

describe('wipeAllVaultData', () => {
  it('menghapus SETIAP kunci vault_* (termasuk vault_networks) kecuali preferensi tema', async () => {
    await setupVault({ masterPw: 'Password-Uji-Panjang-1', hint: 'h', recoveryPhrase: 'a b c' });
    for (const [name, key] of ALL_KEYS) {
      if (name.startsWith('SS_')) sessionStorage.setItem(key, 'x'); else localStorage.setItem(key, 'x');
    }
    localStorage.setItem('vault_pin_len', '6');  // sisa v2.0.0 (dikelola lib/pinLength)

    wipeAllVaultData();

    for (const [name, key] of ALL_KEYS) {
      if (KEPT.has(name)) { expect(localStorage.getItem(key), name).toBe('x'); continue; }
      const store = name.startsWith('SS_') ? sessionStorage : localStorage;
      expect(store.getItem(key), `${name} (${key}) masih ada`).toBeNull();
    }
    expect(localStorage.getItem('vault_pin_len')).toBeNull();
    expect(storage.hasVaultData()).toBe(false);
  });

  it('LS_NETWORKS (jaringan kustom) ikut terhapus — celah pada clearAllVaultData lama', () => {
    localStorage.setItem(storage.LS_NETWORKS, JSON.stringify([{ id: 'n1', name: 'Rahasia Net' }]));
    storage.clearAllVaultData();
    expect(localStorage.getItem(storage.LS_NETWORKS)).not.toBeNull();   // bukti celahnya masih ada di berkas beku
    wipeAllVaultData();
    expect(localStorage.getItem(storage.LS_NETWORKS)).toBeNull();
  });

  it('PIN sesi dan sesi biometrik di memori ikut dibuang', async () => {
    await setupPin('123456', 'Password-Uji-Panjang-1');
    setBioSession('Password-Uji-Panjang-1');
    expect(hasPinSetup()).toBe(true);

    wipeAllVaultData();

    expect(hasPinSetup()).toBe(false);
    expect(hasPinPreference()).toBe(false);
    expect(getBioSession()).toBeNull();
  });

  it('idempoten: aman dipanggil pada penyimpanan kosong', () => {
    expect(() => { wipeAllVaultData(); wipeAllVaultData(); }).not.toThrow();
  });
});
