/**
 * Audit v2.4.0 #20 (v2.5.0): "Buat frasa pemulihan baru" — 12 kata, tanpa vault baru, tanpa frasa lama.
 *
 * Yang dijaga:
 *  - cukup master password (frasa lama tidak diperlukan); vault terbuka seperti sebelumnya dengan isi utuh;
 *  - frasa BARU memulihkan master password; frasa LAMA (termasuk 5 kata) tidak berlaku lagi;
 *  - frasa < 12 kata ditolak; master password salah ditolak dan TIDAK ada yang berubah;
 *  - meta di vault_meta dan di dalam payload terenkripsi sama (petunjuk dipertahankan);
 *  - atomik: penulisan meta gagal → vault_data dan vault_meta kembali persis seperti semula.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setupVault, saveVault, unlockVault, recoverMasterPw, regenerateRecoveryPhrase } from '../vaultService';
import { LS_KEY, LS_META } from '../storage';
import { generateRecoveryPhrase } from '../recoveryPhrase';
import type { VaultEntry, VaultMeta } from '../types';

const PW = 'Master-Password-Uji-Kuat-7';
const LAMA_5 = generateRecoveryPhrase(5);
const T = 120_000;
const entry = { id: 'e1', cat: 'crypto', name: 'Wallet', seedPhrase: ['abandon', 'ability'] } as unknown as VaultEntry;

async function vaultLama() {
  await setupVault({ masterPw: PW, hint: 'petunjuk', recoveryPhrase: LAMA_5 });
  const meta = JSON.parse(localStorage.getItem(LS_META) as string) as VaultMeta;
  await saveVault(PW, [entry], [], meta, [], []);
}

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe('regenerateRecoveryPhrase', () => {
  it('frasa 12 kata baru memulihkan; frasa 5 kata lama tidak; isi vault & petunjuk utuh; meta luar = meta dalam', async () => {
    await vaultLama();
    expect(await recoverMasterPw(LAMA_5)).toBe(PW);

    const baru = generateRecoveryPhrase();
    expect(baru.split(' ')).toHaveLength(12);
    const meta = await regenerateRecoveryPhrase(PW, baru);

    expect(await recoverMasterPw(baru)).toBe(PW);
    await expect(recoverMasterPw(LAMA_5)).rejects.toThrow(/Recovery phrase salah/);
    const p = await unlockVault(PW);
    expect(p.vault).toEqual([entry]);
    expect(p.meta).toEqual(meta);
    expect(JSON.parse(localStorage.getItem(LS_META) as string)).toEqual(meta);
    expect(meta.hint).toBe('petunjuk');
    expect(meta.recoveryHash).toBe('');
  }, T);

  it('vault tanpa frasa pemulihan bisa diberi frasa baru', async () => {
    await setupVault({ masterPw: PW, hint: '' });
    const baru = generateRecoveryPhrase();
    await regenerateRecoveryPhrase(PW, baru);
    expect(await recoverMasterPw(`  ${baru.toUpperCase()}  `)).toBe(PW);
  }, T);

  it('master password salah / frasa < 12 kata ditolak tanpa mengubah apa pun', async () => {
    await vaultLama();
    const before = { data: localStorage.getItem(LS_KEY), meta: localStorage.getItem(LS_META) };
    await expect(regenerateRecoveryPhrase('salah-sama-sekali-123', generateRecoveryPhrase())).rejects.toThrow(/Master password salah/);
    await expect(regenerateRecoveryPhrase(PW, generateRecoveryPhrase(5))).rejects.toThrow(/minimal 12 kata/);
    expect(localStorage.getItem(LS_KEY)).toBe(before.data);
    expect(localStorage.getItem(LS_META)).toBe(before.meta);
  }, T);

  it('atomik: penulisan vault_meta gagal → vault_data dikembalikan, frasa lama tetap berlaku', async () => {
    await vaultLama();
    const before = { data: localStorage.getItem(LS_KEY), meta: localStorage.getItem(LS_META) };
    const asli = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === LS_META) throw new DOMException('penuh', 'QuotaExceededError');
      return asli.call(this, k, v);
    });
    await expect(regenerateRecoveryPhrase(PW, generateRecoveryPhrase())).rejects.toThrow();
    vi.restoreAllMocks();
    expect(localStorage.getItem(LS_KEY)).toBe(before.data);
    expect(localStorage.getItem(LS_META)).toBe(before.meta);
    expect(await recoverMasterPw(LAMA_5)).toBe(PW);
  }, T);
});
