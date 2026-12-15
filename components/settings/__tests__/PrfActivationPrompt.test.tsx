/**
 * components/settings/__tests__/PrfActivationPrompt.test.tsx — Aurum Vault v2.4.0
 *
 * Prompt "Aktifkan sidik jari permanen" setelah vault terbuka (3.4): hanya bila sidik jari terdaftar, belum ada blob v2,
 * vault terbuka, belum ditunda ("Nanti" = variabel modul, TANPA menulis storage) dan PRF belum terbukti tidak didukung.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PrfActivationPrompt } from '../PrfActivationPrompt';
import { useAppStore } from '@/lib/store/appStore';
import { hasPrfBlob, isPrfKnownUnsupported, __resetPrfPromptState, markPrfUnsupported } from '@/lib/bioPrf';
import { LS_BIO_CRED_ID } from '@/lib/storage';
import { installMockAuthenticator, dumpAllStorage, secretForms, type MockAuthenticator } from '@/lib/__tests__/helpers/mockAuthenticator';

const MASTER = 'Master-Pw-Uji-Rahasia-123!';
const JUDUL = 'Aktifkan sidik jari permanen';
const TIDAK_DIDUKUNG = 'Perangkat ini belum mendukung sidik jari permanen untuk pendaftaran lama. Hapus sidik jari di Pengaturan lalu daftarkan ulang.';
const PERMANEN = 'Sidik jari aktif. Anda bisa masuk dengan sidik jari setelah aplikasi ditutup dan dibuka lagi.';
let auth: MockAuthenticator;

/** Daftarkan credential di authenticator palsu dan simpan credId seperti pendaftaran v2.3.5/v2.4.0. */
async function daftarCredential(withPrfExt = true): Promise<string> {
  const c = (await navigator.credentials.create({ publicKey: withPrfExt ? { extensions: { prf: {} } } : {} } as CredentialCreationOptions)) as PublicKeyCredential;
  const cred = Buffer.from(c.rawId).toString('base64');
  localStorage.setItem(LS_BIO_CRED_ID, cred);
  return cred;
}
const bukaVault = (pw = MASTER) => useAppStore.getState().unlock(pw);

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); __resetPrfPromptState();
  useAppStore.getState().lock();
  auth = installMockAuthenticator();
});
afterEach(() => { auth.restore(); __resetPrfPromptState(); useAppStore.getState().lock(); });

describe('PrfActivationPrompt — kapan tampil', () => {
  it('tampil: sidik jari terdaftar, belum ada blob, vault terbuka', async () => {
    await daftarCredential(); bukaVault();
    render(<PrfActivationPrompt />);
    expect(screen.getByRole('dialog', { name: JUDUL })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aktifkan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nanti' })).toBeInTheDocument();
    expect(auth.getCalls).toHaveLength(0);          // tidak ada sentuhan otomatis
  });

  it('TIDAK tampil: vault terkunci', async () => {
    await daftarCredential();
    render(<PrfActivationPrompt />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('TIDAK tampil: sidik jari belum terdaftar', () => {
    bukaVault();
    render(<PrfActivationPrompt />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('TIDAK tampil: blob v2 sudah ada', async () => {
    const cred = await daftarCredential(); bukaVault();
    const { sealMasterPassword } = await import('@/lib/bioPrf');
    await sealMasterPassword(MASTER, cred);
    render(<PrfActivationPrompt />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('TIDAK tampil: PRF sudah terbukti tidak didukung untuk credential ini', async () => {
    const cred = await daftarCredential(); bukaVault();
    markPrfUnsupported(cred);
    render(<PrfActivationPrompt />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('tampil lagi bila credential berbeda dari yang ditandai tidak didukung', async () => {
    await daftarCredential(); bukaVault();
    markPrfUnsupported('credential-lain');
    render(<PrfActivationPrompt />);
    expect(screen.getByRole('dialog', { name: JUDUL })).toBeInTheDocument();
  });
});

describe('PrfActivationPrompt — "Nanti"', () => {
  it('menutup, menunda sampai muat ulang (tidak muncul lagi saat dipasang ulang), dan TIDAK menulis storage', async () => {
    await daftarCredential(); bukaVault();
    const sebelum = dumpAllStorage();
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    const { unmount } = render(<PrfActivationPrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'Nanti' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
    expect(dumpAllStorage()).toBe(sebelum);          // isi storage tidak berubah sama sekali
    unmount();
    render(<PrfActivationPrompt />);                 // kunci lalu buka lagi di halaman yang sama
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    spy.mockRestore();
    __resetPrfPromptState();                         // = muat ulang halaman
    cleanupDom();
    render(<PrfActivationPrompt />);
    expect(screen.getByRole('dialog', { name: JUDUL })).toBeInTheDocument();
  });
});

function cleanupDom() { document.body.innerHTML = ''; }

describe('PrfActivationPrompt — "Aktifkan"', () => {
  it('satu sentuhan PRF → blob v2 ditulis, pesan mode permanen, master password/PRF tidak ada di storage', async () => {
    await daftarCredential(); bukaVault();
    render(<PrfActivationPrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(await screen.findByText(PERMANEN, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(auth.getCalls).toHaveLength(1);
    expect(hasPrfBlob()).toBe(true);
    const dump = dumpAllStorage();
    for (const f of secretForms(MASTER)) expect(dump).not.toContain(f);
    for (const o of auth.outputs) for (const f of secretForms(o)) expect(dump).not.toContain(f);
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('pendaftaran lama tanpa PRF (authenticator tidak memberi hasil): pesan yang ditentukan, tanpa blob, tidak ditanya lagi di halaman ini', async () => {
    const cred = await daftarCredential(false); bukaVault();
    auth.setOptions({ prfResultsOnGet: false });
    const { unmount } = render(<PrfActivationPrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(await screen.findByText(TIDAK_DIDUKUNG, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(hasPrfBlob()).toBe(false);
    expect(isPrfKnownUnsupported(cred)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Mengerti' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();
    render(<PrfActivationPrompt />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('pembatalan sentuhan: pesan galat, tanpa blob, "Coba Lagi" bisa mengulang dan berhasil', async () => {
    await daftarCredential(); bukaVault();
    render(<PrfActivationPrompt />);
    auth.cancelNext();
    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(await screen.findByText('Verifikasi biometrik ditolak atau dibatalkan.', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(hasPrfBlob()).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Coba Lagi/ }));
    await waitFor(() => expect(screen.getByText(PERMANEN)).toBeInTheDocument(), { timeout: 3000 });
    expect(hasPrfBlob()).toBe(true);
  });
});
