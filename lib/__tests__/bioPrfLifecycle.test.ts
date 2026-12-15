/**
 * lib/__tests__/bioPrfLifecycle.test.ts — Aurum Vault v2.4.0
 *
 * Siklus hidup blob "sidik jari permanen" (bioPrf ASLI, authenticator PALSU, kripto vault ASLI):
 *  - changeMasterPassword membuang blob (berisi password LAMA) dan mengganti sesi memori dengan password baru;
 *  - clearBioSession ("Hapus sidik jari" di Pengaturan), wipeAllVaultData, clearAllVaultData menghapus blob v2.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  setupVault, saveVault, changeMasterPassword, wipeAllVaultData, removePin,
} from '../vaultService';
import { getBioSession, setBioSession, clearBioSessionMemory } from '../bioSession';
import { sealMasterPassword, openMasterPassword, hasPrfBlob, BioPrfNoBlobError } from '../bioPrf';
import { clearBioSession } from '@/components/lock/BiometricHintModal';
import { clearAllVaultData, LS_BIO_SESSION, LS_BIO_CRED_ID, LS_BIO_ENABLED, LS_META } from '../storage';
import { installMockAuthenticator, dumpAllStorage, secretForms, type MockAuthenticator } from './helpers/mockAuthenticator';
import type { VaultMeta } from '../types';

const OLD = 'Password-Lama-Bocor-123';
const NEW = 'Password-Baru-Sangat-Kuat-456';
const T = 90_000;
let auth: MockAuthenticator;

async function enroll(pw: string): Promise<string> {
  const c = (await navigator.credentials.create({ publicKey: { extensions: { prf: {} } } } as CredentialCreationOptions)) as PublicKeyCredential;
  const cred = Buffer.from(c.rawId).toString('base64');
  localStorage.setItem(LS_BIO_CRED_ID, cred);
  await sealMasterPassword(pw, cred);
  return cred;
}

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); removePin(); clearBioSessionMemory();
  auth = installMockAuthenticator();
});
afterEach(() => { auth.restore(); clearBioSessionMemory(); });

describe('changeMasterPassword + blob v2', () => {
  it('menghapus blob (yang berisi password LAMA) dan mengganti sesi memori dengan password baru', async () => {
    await setupVault({ masterPw: OLD, hint: '' });
    const meta = JSON.parse(localStorage.getItem(LS_META) as string) as VaultMeta;
    await saveVault(OLD, [], [], meta, [], []);
    const cred = await enroll(OLD);
    setBioSession(OLD);
    expect(await openMasterPassword()).toBe(OLD);        // prasyarat: blob memang berisi password lama

    await changeMasterPassword({ oldPw: OLD, newPw: NEW, dropRecovery: true });

    expect(hasPrfBlob()).toBe(false);
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
    await expect(openMasterPassword()).rejects.toBeInstanceOf(BioPrfNoBlobError);
    expect(getBioSession()).toBe(NEW);                   // sesi memori memakai password baru
    expect(localStorage.getItem(LS_BIO_CRED_ID)).toBe(cred); // credential tetap terdaftar → prompt aktivasi muncul lagi
    for (const f of secretForms(NEW)) expect(dumpAllStorage()).not.toContain(f);
  }, T);

  it('perubahan yang ditolak (password lama salah) TIDAK menyentuh blob', async () => {
    await setupVault({ masterPw: OLD, hint: '' });
    await enroll(OLD);
    const before = localStorage.getItem(LS_BIO_SESSION);
    await expect(changeMasterPassword({ oldPw: 'salah-salah-salah', newPw: NEW, dropRecovery: true })).rejects.toThrow(/Password lama salah/);
    expect(localStorage.getItem(LS_BIO_SESSION)).toBe(before);
    expect(await openMasterPassword()).toBe(OLD);
  }, T);
});

describe('penghapusan blob v2', () => {
  it('clearBioSession ("Hapus sidik jari" di Pengaturan) membuang blob dan sesi memori', async () => {
    await enroll(OLD);
    setBioSession(OLD);
    expect(hasPrfBlob()).toBe(true);
    clearBioSession();
    expect(hasPrfBlob()).toBe(false);
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
    expect(getBioSession()).toBeNull();
  });

  it('wipeAllVaultData menghapus blob v2 (beserta credId dan flag aktif)', async () => {
    await setupVault({ masterPw: OLD, hint: '' });
    await enroll(OLD);
    localStorage.setItem(LS_BIO_ENABLED, 'true');
    setBioSession(OLD);
    expect(hasPrfBlob()).toBe(true);
    wipeAllVaultData();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
    expect(localStorage.getItem(LS_BIO_CRED_ID)).toBeNull();
    expect(localStorage.getItem(LS_BIO_ENABLED)).toBeNull();
    expect(getBioSession()).toBeNull();
  }, T);

  it('clearAllVaultData (lib/storage.ts beku) menghapus blob v2', async () => {
    await enroll(OLD);
    expect(hasPrfBlob()).toBe(true);
    clearAllVaultData();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
  });
});
