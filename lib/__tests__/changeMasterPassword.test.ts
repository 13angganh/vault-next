/**
 * Temuan #14 (AUDIT-v2.3.0): tidak ada fitur "ubah master password".
 *
 * Yang dijaga:
 *  - vault lama tetap terbuka (isi utuh) dengan password BARU, dan tidak lagi dengan yang lama;
 *  - frasa pemulihan lama tetap bekerja dan kini menghasilkan password BARU (bukan yang lama);
 *  - atomik: bila penulisan kedua gagal, vault_data dan vault_meta kembali persis seperti sebelumnya;
 *  - PIN sesi dan sesi biometrik di memori tidak lagi memegang password lama;
 *  - salinan backup di penyimpanan (masih terenkripsi password lama) dibuang.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  setupVault, saveVault, unlockVault, recoverMasterPw, changeMasterPassword,
  setupPin, verifyPinAndGetMaster, hasPinSetup, hasPinPreference, removePin, exportBackup,
} from '../vaultService';
import { getBioSession, setBioSession, clearBioSessionMemory } from '../bioSession';
import { decrypt } from '../crypto';
import { LS_KEY, LS_META, LS_BACKUP, LS_BKPDATA, LS_BIO_CRED_ID } from '../storage';
import { generateRecoveryPhrase } from '../recoveryPhrase';
import type { VaultEntry, VaultMeta } from '../types';

const OLD = 'Password-Lama-Bocor-123';
const NEW = 'Password-Baru-Sangat-Kuat-456';
const PHRASE = generateRecoveryPhrase();
const T = 90_000; // PBKDF2 600k+100k per operasi

const entry = { id: 'e1', cat: 'password', title: 'Bank', fields: { password: 'rahasia-bank' } } as unknown as VaultEntry;

async function siapkanVault(opts: { phrase?: string | null } = {}) {
  const phrase = opts.phrase === undefined ? PHRASE : opts.phrase;
  await setupVault({ masterPw: OLD, hint: 'petunjuk lama', recoveryPhrase: phrase ?? undefined });
  const meta = JSON.parse(localStorage.getItem(LS_META) as string) as VaultMeta;
  await saveVault(OLD, [entry], [], meta, [], ['e1']);
}

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  removePin(); clearBioSessionMemory();
  vi.restoreAllMocks();
});

describe('changeMasterPassword — vault lama tetap terbuka', () => {
  it('isi vault utuh dengan password baru; password lama ditolak', async () => {
    await siapkanVault();
    await changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE });

    const p = await unlockVault(NEW);
    expect(p.vault).toEqual([entry]);
    expect(p.lockedIds).toEqual(['e1']);
    expect(p.meta.hint).toBe('petunjuk lama'); // tanpa petunjuk baru → petunjuk lama dipertahankan
    await expect(unlockVault(OLD)).rejects.toThrow('Password salah');
  }, T);

  it('frasa pemulihan yang sama kini menghasilkan password BARU', async () => {
    await siapkanVault();
    await changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE });
    expect(await recoverMasterPw(PHRASE)).toBe(NEW);
    // meta di dalam payload terenkripsi ikut konsisten dengan meta di localStorage
    const inner = JSON.parse(await decrypt(localStorage.getItem(LS_KEY) as string, NEW)) as { meta: VaultMeta };
    expect(inner.meta.encMasterBySeed).toBe((JSON.parse(localStorage.getItem(LS_META) as string) as VaultMeta).encMasterBySeed);
    expect(await decrypt(inner.meta.encMasterBySeed, PHRASE)).toBe(NEW);
  }, T);

  it('frasa dengan spasi/huruf berbeda tetap diterima (normalisasi #8)', async () => {
    await siapkanVault();
    await changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: `  ${PHRASE.toUpperCase().replace(/ /g, '\n')} ` });
    expect(await recoverMasterPw(PHRASE)).toBe(NEW);
  }, T);

  it('petunjuk baru disimpan di vault_meta dan di dalam payload terenkripsi', async () => {
    await siapkanVault();
    await changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE, hint: 'hint baru' });
    expect((JSON.parse(localStorage.getItem(LS_META) as string) as VaultMeta).hint).toBe('hint baru');
    expect((await unlockVault(NEW)).meta.hint).toBe('hint baru');
  }, T);

  it('vault tanpa frasa pemulihan: tidak butuh frasa', async () => {
    await siapkanVault({ phrase: null });
    await changeMasterPassword({ oldPw: OLD, newPw: NEW });
    expect((await unlockVault(NEW)).vault).toEqual([entry]);
  }, T);

  it('dropRecovery: vault terbuka dengan password baru dan frasa tidak berlaku lagi', async () => {
    await siapkanVault();
    await changeMasterPassword({ oldPw: OLD, newPw: NEW, dropRecovery: true });
    expect((await unlockVault(NEW)).vault).toEqual([entry]);
    await expect(recoverMasterPw(PHRASE)).rejects.toThrow();
  }, T);
});

describe('changeMasterPassword — penolakan (tidak ada yang berubah)', () => {
  const snapshot = () => ({ data: localStorage.getItem(LS_KEY), meta: localStorage.getItem(LS_META) });

  it('password lama salah', async () => {
    await siapkanVault();
    const before = snapshot();
    await expect(changeMasterPassword({ oldPw: 'salah-salah-salah', newPw: NEW, recoveryPhrase: PHRASE })).rejects.toThrow('Password lama salah');
    expect(snapshot()).toEqual(before);
  }, T);

  it('frasa pemulihan salah / tidak diberikan padahal vault punya frasa', async () => {
    await siapkanVault();
    const before = snapshot();
    await expect(changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: generateRecoveryPhrase() })).rejects.toThrow('Frasa pemulihan salah');
    await expect(changeMasterPassword({ oldPw: OLD, newPw: NEW })).rejects.toThrow('Frasa pemulihan');
    expect(snapshot()).toEqual(before);
    expect((await unlockVault(OLD)).vault).toEqual([entry]);
  }, T);

  it('password baru terlalu pendek, sama dengan yang lama, atau petunjuk memuat password', async () => {
    await siapkanVault();
    const before = snapshot();
    await expect(changeMasterPassword({ oldPw: OLD, newPw: 'pendek', recoveryPhrase: PHRASE })).rejects.toThrow('minimal 12');
    await expect(changeMasterPassword({ oldPw: OLD, newPw: OLD, recoveryPhrase: PHRASE })).rejects.toThrow('sama');
    await expect(changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE, hint: `ini ${NEW.toLowerCase()} ya` })).rejects.toThrow('Petunjuk');
    expect(snapshot()).toEqual(before);
  }, T);
});

describe('changeMasterPassword — atomik', () => {
  it('penulisan kedua (vault_meta) gagal → vault_data dan vault_meta kembali persis seperti semula', async () => {
    await siapkanVault();
    const before = { data: localStorage.getItem(LS_KEY), meta: localStorage.getItem(LS_META) };

    const realSet = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === LS_META && v !== before.meta) throw new Error('QuotaExceededError');
      return realSet.call(this, k, v);
    });

    await expect(changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE })).rejects.toThrow();

    expect(localStorage.getItem(LS_KEY)).toBe(before.data);
    expect(localStorage.getItem(LS_META)).toBe(before.meta);
    vi.restoreAllMocks();
    expect((await unlockVault(OLD)).vault).toEqual([entry]);
    expect(await recoverMasterPw(PHRASE)).toBe(OLD);
    await expect(unlockVault(NEW)).rejects.toThrow();
  }, T);

  it('penulisan pertama (vault_data) gagal → tidak ada yang berubah', async () => {
    await siapkanVault();
    const before = { data: localStorage.getItem(LS_KEY), meta: localStorage.getItem(LS_META) };
    const realSet = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === LS_KEY) throw new Error('QuotaExceededError');
      return realSet.call(this, k, v);
    });
    await expect(changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE })).rejects.toThrow();
    vi.restoreAllMocks();
    expect(localStorage.getItem(LS_KEY)).toBe(before.data);
    expect(localStorage.getItem(LS_META)).toBe(before.meta);
  }, T);
});

describe('changeMasterPassword — PIN, biometrik, dan salinan backup', () => {
  it('PIN sesi lama tidak lagi membuka password lama; penanda preferensi PIN dipertahankan agar bisa dibuat ulang', async () => {
    await siapkanVault();
    await setupPin('123456', OLD);
    expect(await verifyPinAndGetMaster('123456')).toBe(OLD);

    await changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE });

    expect(hasPinSetup()).toBe(false);
    await expect(verifyPinAndGetMaster('123456')).rejects.toThrow('PIN belum aktif');
    expect(hasPinPreference()).toBe(true);
  }, T);

  it('tanpa PIN sebelumnya, penanda PIN tidak dibuat', async () => {
    await siapkanVault();
    await changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE });
    expect(hasPinPreference()).toBe(false);
  }, T);

  it('sesi biometrik: bila sidik jari terdaftar → memori berisi password BARU; bila tidak → kosong', async () => {
    await siapkanVault();
    localStorage.setItem(LS_BIO_CRED_ID, 'cred');
    setBioSession(OLD);
    await changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE });
    expect(getBioSession()).toBe(NEW);

    localStorage.removeItem(LS_BIO_CRED_ID);
    setBioSession(NEW);
    await changeMasterPassword({ oldPw: NEW, newPw: `${NEW}-lagi`, recoveryPhrase: PHRASE });
    expect(getBioSession()).toBeNull();
  }, T * 2);

  it('salinan backup di penyimpanan (terenkripsi password lama) dibuang bersama penanda waktunya', async () => {
    await siapkanVault();
    const meta = JSON.parse(localStorage.getItem(LS_META) as string) as VaultMeta;
    await exportBackup(OLD, [entry], [], meta, [], []);
    // v2.5.0 (#30): exportBackup tidak lagi menulis salinan; sisa dari versi lama disimulasikan langsung.
    expect(localStorage.getItem(LS_BKPDATA)).toBeNull();
    localStorage.setItem(LS_BKPDATA, '{"format":"vault2","hint":"","data":"lama","count":1,"exportedAt":"2026-01-01T00:00:00.000Z"}');
    expect(localStorage.getItem(LS_BACKUP)).toBeTruthy();

    await changeMasterPassword({ oldPw: OLD, newPw: NEW, recoveryPhrase: PHRASE });

    expect(localStorage.getItem(LS_BKPDATA)).toBeNull();
    expect(localStorage.getItem(LS_BACKUP)).toBeNull();
  }, T);
});
