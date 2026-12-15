/**
 * components/lock/__tests__/LockScreenPrf.test.tsx — Aurum Vault v2.4.0
 *
 * Alur login "sidik jari permanen" di layar kunci (LockScreen + BiometricHintModal, bioPrf ASLI, authenticator PALSU):
 *  (a) sesi memori dipakai lebih dulu — TANPA PRF;
 *  (b) tanpa sesi memori tetapi ada blob v2 → PRF satu kali lalu vault dibuka lewat jalur unlock yang sama;
 *  (c) tidak ada keduanya → pesan "Sesi biometrik belum aktif…".
 * vaultService DI-MOCK (kripto vault diuji di tempat lain). Tidak membuktikan sensor nyata.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LockScreen } from '../LockScreen';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { useAppStore } from '@/lib/store/appStore';
import * as svc from '@/lib/vaultService';
import type { UnlockPayload } from '@/lib/vaultService';
import { setBioSession, getBioSession, clearBioSessionMemory } from '@/lib/bioSession';
import { sealMasterPassword, hasPrfBlob } from '@/lib/bioPrf';
import { LS_BIO_CRED_ID, LS_BIO_SESSION, LS_PIN_ATTEMPTS } from '@/lib/storage';
import { installMockAuthenticator, type MockAuthenticator } from '@/lib/__tests__/helpers/mockAuthenticator';

vi.mock('@/lib/vaultService', () => ({
  hasVaultData: vi.fn(),
  hasPinSetup: vi.fn(),
  getVaultHint: vi.fn(),
  unlockVault: vi.fn(),
  setupVault: vi.fn(),
  verifyPinAndGetMaster: vi.fn(),
  recoverMasterPw: vi.fn(),
}));

const m = vi.mocked(svc);
const PAYLOAD = { vault: [], recycleBin: [] } as unknown as UnlockPayload;
const MASTER = 'Master-Pw-Uji-Rahasia-123!';
const STALE_MSG = 'Sidik jari perlu diaktifkan ulang. Masuk dengan master password.';
let auth: MockAuthenticator;

/** Daftarkan credential palsu + segel master password (keadaan "sidik jari permanen sudah aktif"). */
async function enrollPermanent(pw = MASTER): Promise<string> {
  const c = (await navigator.credentials.create({ publicKey: { extensions: { prf: {} } } } as CredentialCreationOptions)) as PublicKeyCredential;
  const cred = Buffer.from(c.rawId).toString('base64');
  localStorage.setItem(LS_BIO_CRED_ID, cred);
  await sealMasterPassword(pw, cred);
  auth.getCalls.length = 0; // hitung hanya sentuhan SETELAH pendaftaran
  auth.outputs.length = 0;
  return cred;
}
function tampil(pin = false) {
  m.hasVaultData.mockReturnValue(true);
  m.hasPinSetup.mockReturnValue(pin);
  m.getVaultHint.mockReturnValue('');
  const onUnlocked = vi.fn();
  render(<ThemeProvider><LockScreen onUnlocked={onUnlocked} /></ThemeProvider>);
  return { onUnlocked };
}
const klikBio = () => fireEvent.click(screen.getByRole('button', { name: 'Buka dengan sidik jari' }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear(); sessionStorage.clear(); clearBioSessionMemory();
  document.documentElement.setAttribute('data-theme', 'dark');
  useAppStore.setState({ pinBuffer: '', pinAttempts: 0, pinLockedUntil: 0, pinLocked: false });
  m.unlockVault.mockResolvedValue(PAYLOAD);
  auth = installMockAuthenticator();
});
afterEach(() => { auth.restore(); clearBioSessionMemory(); });

describe('LockScreen — tombol sidik jari dengan blob v2', () => {
  it('tombol tampil walau TIDAK ada sesi memori; layar kunci muncul TANPA sentuhan otomatis', async () => {
    await enrollPermanent();
    expect(getBioSession()).toBeNull();
    tampil();
    expect(screen.getByRole('button', { name: 'Buka dengan sidik jari' })).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 30));
    expect(auth.getCalls).toHaveLength(0);
    expect(m.unlockVault).not.toHaveBeenCalled();
  });
});

describe('LockScreen — (a) sesi memori dipakai lebih dulu, tanpa PRF', () => {
  it('ada sesi memori + blob → vault dibuka dengan password memori; get dipanggil sekali TANPA ekstensi PRF', async () => {
    await enrollPermanent();
    setBioSession('password-dari-memori');
    const { onUnlocked } = tampil();
    klikBio();
    await waitFor(() => expect(onUnlocked).toHaveBeenCalledWith(PAYLOAD, 'password-dari-memori'), { timeout: 3000 });
    expect(m.unlockVault).toHaveBeenCalledWith('password-dari-memori');
    expect(auth.getCalls).toHaveLength(1);
    expect(auth.getCalls[0].hasPrf).toBe(false);
    expect(auth.outputs).toHaveLength(0);               // tidak ada keluaran PRF yang diminta
  });
});

describe('LockScreen — (b) tanpa sesi memori + blob v2 → PRF sekali lalu unlock', () => {
  it('memicu PRF TEPAT sekali, membuka vault dengan master password hasil dekripsi, lalu mengisi sesi memori', async () => {
    await enrollPermanent();
    const { onUnlocked } = tampil();
    klikBio();
    await waitFor(() => expect(onUnlocked).toHaveBeenCalledWith(PAYLOAD, MASTER), { timeout: 3000 });
    expect(m.unlockVault).toHaveBeenCalledTimes(1);
    expect(m.unlockVault).toHaveBeenCalledWith(MASTER);
    expect(auth.getCalls).toHaveLength(1);
    expect(auth.getCalls[0].hasPrf).toBe(true);
    expect(auth.getCalls[0].userVerification).toBe('required');
    expect(getBioSession()).toBe(MASTER);               // kunci otomatis berikutnya di halaman ini tak meminta PRF lagi
    expect(hasPrfBlob()).toBe(true);                    // blob tetap
  });

  it('tidak ada pesan galat dan hitungan percobaan PIN tidak berubah', async () => {
    await enrollPermanent();
    const { onUnlocked } = tampil(true);
    klikBio();
    await waitFor(() => expect(onUnlocked).toHaveBeenCalled(), { timeout: 3000 });
    expect(useAppStore.getState().pinAttempts).toBe(0);
    expect(screen.queryByText(STALE_MSG)).not.toBeInTheDocument();
  });
});

describe('LockScreen — blob usang (password lama)', () => {
  it('hasil dekripsi GAGAL membuka vault → blob dihapus, pesan yang ditentukan, hitungan percobaan TIDAK bertambah, sesi memori tidak diisi', async () => {
    await enrollPermanent('password-lama-yang-sudah-diganti');
    m.unlockVault.mockRejectedValue(new Error('Password salah'));
    const { onUnlocked } = tampil(true);                // panel PIN: hitungan percobaan PIN ada di store
    klikBio();
    expect(await screen.findByText(STALE_MSG, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(onUnlocked).not.toHaveBeenCalled();
    expect(hasPrfBlob()).toBe(false);
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
    expect(useAppStore.getState().pinAttempts).toBe(0);
    expect(useAppStore.getState().pinLockedUntil).toBe(0);
    expect(localStorage.getItem(LS_PIN_ATTEMPTS)).toBeNull();
    expect(getBioSession()).toBeNull();
    expect(screen.queryByText('Password salah')).not.toBeInTheDocument();
  });

  it('pesan yang sama tampil di panel Master Password, tanpa pesan "Password salah"', async () => {
    await enrollPermanent('password-lama');
    m.unlockVault.mockRejectedValue(new Error('Password salah'));
    tampil(false);
    klikBio();
    expect(await screen.findByText(STALE_MSG, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText('Password salah')).not.toBeInTheDocument();
  });

  it('blob yang tidak bisa didekripsi (rahasia PRF berbeda) juga dibuang dengan pesan yang sama; vault tidak dicoba', async () => {
    await enrollPermanent();
    auth.setOptions({ deviceSecret: Buffer.from('perangkat-lain') });
    const { onUnlocked } = tampil();
    klikBio();
    expect(await screen.findByText(STALE_MSG, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(hasPrfBlob()).toBe(false);
    expect(m.unlockVault).not.toHaveBeenCalled();
    expect(onUnlocked).not.toHaveBeenCalled();
  });
});

describe('LockScreen — PRF gagal / dibatalkan', () => {
  it('pengguna membatalkan: pesan galat yang sudah ada, blob TIDAK dihapus, vault tidak dicoba', async () => {
    await enrollPermanent();
    const before = localStorage.getItem(LS_BIO_SESSION);
    auth.cancelNext();
    const { onUnlocked } = tampil();
    klikBio();
    expect(await screen.findByText('Verifikasi biometrik ditolak atau dibatalkan.', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBe(before);
    expect(m.unlockVault).not.toHaveBeenCalled();
    expect(onUnlocked).not.toHaveBeenCalled();
    expect(useAppStore.getState().pinAttempts).toBe(0);
  });

  it('"Coba Lagi" setelah dibatalkan → PRF sekali lagi lalu berhasil', async () => {
    await enrollPermanent();
    auth.cancelNext();
    const { onUnlocked } = tampil();
    klikBio();
    await screen.findByText('Verifikasi biometrik ditolak atau dibatalkan.', {}, { timeout: 3000 });
    fireEvent.click(screen.getByRole('button', { name: /Coba Lagi/ }));
    await waitFor(() => expect(onUnlocked).toHaveBeenCalledWith(PAYLOAD, MASTER), { timeout: 3000 });
    expect(hasPrfBlob()).toBe(true);
  });

  it('PRF hilang pada credential (BioPrfUnavailable): pesan galat, blob TIDAK dihapus', async () => {
    await enrollPermanent();
    const before = localStorage.getItem(LS_BIO_SESSION);
    auth.setOptions({ prfResultsOnGet: false });
    tampil();
    klikBio();
    expect(await screen.findByText('Verifikasi gagal.', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBe(before);
    expect(m.unlockVault).not.toHaveBeenCalled();
  });
});

describe('LockScreen — (c) tidak ada sesi memori maupun blob', () => {
  it('pesan "Sesi biometrik belum aktif…" seperti v2.3.5; tidak ada sentuhan', async () => {
    localStorage.setItem(LS_BIO_CRED_ID, 'Y3JlZA==');
    tampil();
    klikBio();
    expect(await screen.findByText(/Sesi biometrik belum aktif/)).toBeInTheDocument();
    expect(auth.getCalls).toHaveLength(0);
    expect(m.unlockVault).not.toHaveBeenCalled();
  });
});
