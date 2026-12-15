/**
 * components/settings/__tests__/SettingsViewPrf.test.tsx — Aurum Vault v2.4.0
 *
 * Pengaturan → Sidik jari: "Hapus registrasi sidik jari" membuang blob v2 + credId + flag aktif + sesi memori;
 * baris Sidik jari menampilkan status "Aktif permanen" / "Aktif selama sesi" / "Belum didaftarkan".
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SettingsView } from '../SettingsView';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { useAppStore } from '@/lib/store/appStore';
import { useNavMode } from '@/lib/navMode';
import { getBioSession, setBioSession, clearBioSessionMemory } from '@/lib/bioSession';
import { sealMasterPassword, hasPrfBlob } from '@/lib/bioPrf';
import { LS_BIO_CRED_ID, LS_BIO_SESSION, LS_BIO_ENABLED } from '@/lib/storage';
import { installMockAuthenticator, type MockAuthenticator } from '@/lib/__tests__/helpers/mockAuthenticator';

const MASTER = 'Master-Pw-Uji-Rahasia-123!';
let auth: MockAuthenticator;

async function enroll(): Promise<string> {
  const c = (await navigator.credentials.create({ publicKey: { extensions: { prf: {} } } } as CredentialCreationOptions)) as PublicKeyCredential;
  const cred = Buffer.from(c.rawId).toString('base64');
  localStorage.setItem(LS_BIO_CRED_ID, cred);
  return cred;
}
const tampil = () => render(<ThemeProvider><SettingsView /></ThemeProvider>);

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); clearBioSessionMemory();
  document.documentElement.setAttribute('data-theme', 'dark');
  useNavMode.setState({ mode: 'bottom' });
  useAppStore.setState({ masterPw: MASTER, isUnlocked: true, vault: [], recycleBin: [], biometricEnabled: true, biometricCredId: null });
  auth = installMockAuthenticator();
});
afterEach(() => { auth.restore(); clearBioSessionMemory(); });

describe('Pengaturan — hapus sidik jari', () => {
  it('konfirmasi "Hapus Registrasi" membuang blob v2, credId, flag aktif, dan sesi memori', async () => {
    const cred = await enroll();
    await sealMasterPassword(MASTER, cred);
    localStorage.setItem(LS_BIO_ENABLED, 'true');
    setBioSession(MASTER);
    expect(hasPrfBlob()).toBe(true);

    tampil();
    fireEvent.click(screen.getByRole('button', { name: /^Hapus registrasi sidik jari/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Hapus Registrasi' }));

    expect(hasPrfBlob()).toBe(false);
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
    expect(localStorage.getItem(LS_BIO_CRED_ID)).toBeNull();
    expect(localStorage.getItem(LS_BIO_ENABLED)).toBe('false');    // flag dimatikan oleh setBiometricEnabled(false)
    expect(getBioSession()).toBeNull();
  });
});

describe('Pengaturan — status baris Sidik jari (3.6)', () => {
  it('blob v2 ada → "Aktif permanen"', async () => {
    const cred = await enroll();
    await sealMasterPassword(MASTER, cred);
    tampil();
    expect(screen.getByText('Aktif permanen')).toBeInTheDocument();
    expect(screen.queryByText('Aktif selama sesi')).not.toBeInTheDocument();
  });

  it('hanya terdaftar (tanpa blob) → "Aktif selama sesi"', async () => {
    await enroll();
    tampil();
    expect(screen.getByText('Aktif selama sesi')).toBeInTheDocument();
    expect(screen.queryByText('Aktif permanen')).not.toBeInTheDocument();
  });

  it('belum terdaftar → "Belum didaftarkan" (teks lama tidak berubah)', () => {
    tampil();
    expect(screen.getByRole('button', { name: /^Sidik jari/ })).toHaveTextContent('Belum didaftarkan');
    expect(screen.queryByText('Aktif permanen')).not.toBeInTheDocument();
    expect(screen.queryByText('Aktif selama sesi')).not.toBeInTheDocument();
  });
});
