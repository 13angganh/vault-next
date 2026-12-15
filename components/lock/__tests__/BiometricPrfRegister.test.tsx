/**
 * components/lock/__tests__/BiometricPrfRegister.test.tsx — Aurum Vault v2.4.0
 *
 * Registrasi sidik jari dengan ekstensi PRF (mode "register" BiometricHintModal, bioPrf ASLI, authenticator PALSU).
 *  - prf.enabled === true → satu get PRF tambahan → blob v2 ditulis; pesan mode permanen.
 *  - prf.enabled bukan true / results.first hilang / bukan 32 byte → TIDAK ada blob; alur v2.3.5 (sesi memori) utuh;
 *    pesan netral; PRF ditandai tidak didukung (tidak ditanya lagi di halaman ini).
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BiometricHintModal } from '../BiometricHintModal';
import { getBioSession, clearBioSessionMemory } from '@/lib/bioSession';
import { hasPrfBlob, readPrfBlob, isPrfKnownUnsupported, __resetPrfPromptState } from '@/lib/bioPrf';
import { LS_BIO_CRED_ID, LS_BIO_SESSION } from '@/lib/storage';
import { installMockAuthenticator, dumpAllStorage, secretForms, type MockAuthenticator } from '@/lib/__tests__/helpers/mockAuthenticator';

const MASTER = 'Master-Pw-Uji-Rahasia-123!';
const PERMANEN = 'Sidik jari aktif. Anda bisa masuk dengan sidik jari setelah aplikasi ditutup dan dibuka lagi.';
const SESI = 'Sidik jari aktif selama aplikasi terbuka. Perangkat ini belum mendukung login sidik jari setelah aplikasi ditutup.';
let auth: MockAuthenticator;

const daftar = () => fireEvent.click(screen.getByRole('button', { name: 'Daftarkan Sidik Jari' }));
const tampil = () => render(<BiometricHintModal mode="register" masterPw={MASTER} onClose={() => {}} />);

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); clearBioSessionMemory(); __resetPrfPromptState();
  auth = installMockAuthenticator();
});
afterEach(() => { auth.restore(); clearBioSessionMemory(); __resetPrfPromptState(); });

describe('registrasi — PRF didukung', () => {
  it('create membawa extensions.prf; lalu SATU get PRF; blob v2 ditulis; pesan mode permanen', async () => {
    tampil(); daftar();
    expect(await screen.findByText(PERMANEN, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText('Sidik jari terdaftar!')).toBeInTheDocument();
    expect(auth.createCalls).toHaveLength(1);
    expect(auth.createCalls[0].extensions).toEqual({ prf: {} });
    expect(auth.getCalls).toHaveLength(1);
    expect(auth.getCalls[0].hasPrf).toBe(true);
    const cred = localStorage.getItem(LS_BIO_CRED_ID) as string;
    expect(cred).toBeTruthy();
    expect(readPrfBlob()?.cred).toBe(cred);
    expect(getBioSession()).toBe(MASTER);                // sesi memori juga terisi
    expect(screen.queryByText(SESI)).not.toBeInTheDocument();
  });

  it('master password dan keluaran PRF tidak ada di storage mana pun (polos/base64/hex)', async () => {
    tampil(); daftar();
    await screen.findByText(PERMANEN, {}, { timeout: 3000 });
    const dump = dumpAllStorage();
    for (const f of secretForms(MASTER)) expect(dump).not.toContain(f);
    for (const o of auth.outputs) for (const f of secretForms(o)) expect(dump).not.toContain(f);
    expect(localStorage.getItem(LS_BIO_SESSION)).toMatch(/^\{"v":2,/);
  });

  it('pengguna membatalkan sentuhan PRF: galat, credential tetap terdaftar, "Coba Lagi" HANYA mengulang penyegelan (tanpa create kedua)', async () => {
    tampil();
    auth.setOptions({});
    const origGet = navigator.credentials.get.bind(navigator.credentials);
    let first = true;
    (navigator.credentials as unknown as { get: unknown }).get = (o: CredentialRequestOptions) => {
      if (first) { first = false; auth.cancelNext(); }
      return origGet(o);
    };
    daftar();
    expect(await screen.findByText('Permintaan biometrik ditolak atau dibatalkan.', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(hasPrfBlob()).toBe(false);
    expect(localStorage.getItem(LS_BIO_CRED_ID)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Coba Lagi/ }));
    expect(await screen.findByText(PERMANEN, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(auth.createCalls).toHaveLength(1);
    expect(hasPrfBlob()).toBe(true);
  });
});

describe('registrasi — PRF tidak didukung: alur v2.3.5 utuh, tanpa blob', () => {
  it('prf.enabled bukan true: tidak ada get, tidak ada blob, pesan netral, sesi memori terisi, credId tersimpan', async () => {
    auth.setOptions({ prfEnabledOnCreate: false });
    tampil(); daftar();
    expect(await screen.findByText(SESI, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText('Sidik jari terdaftar!')).toBeInTheDocument();
    expect(auth.getCalls).toHaveLength(0);
    expect(hasPrfBlob()).toBe(false);
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
    expect(getBioSession()).toBe(MASTER);
    const cred = localStorage.getItem(LS_BIO_CRED_ID) as string;
    expect(cred).toBeTruthy();
    expect(isPrfKnownUnsupported(cred)).toBe(true);
    expect(screen.queryByText(PERMANEN)).not.toBeInTheDocument();
  });

  it.each<[string, () => void]>([
    ['get tanpa results.first', () => auth.setOptions({ prfResultsOnGet: false })],
    ['hasil bukan 32 byte', () => auth.setOptions({ resultLength: 16 })],
  ])('prf.enabled true tetapi %s: tanpa blob, pesan netral, PRF ditandai tidak didukung', async (_l, setup) => {
    setup();
    tampil(); daftar();
    expect(await screen.findByText(SESI, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(hasPrfBlob()).toBe(false);
    expect(getBioSession()).toBe(MASTER);
    expect(isPrfKnownUnsupported(localStorage.getItem(LS_BIO_CRED_ID))).toBe(true);
  });

  it('blob lama milik credential sebelumnya dibuang saat credential baru didaftarkan', async () => {
    localStorage.setItem(LS_BIO_SESSION, JSON.stringify({ v: 2, salt: 'a', iv: 'b', ct: 'c', cred: 'credLama' }));
    auth.setOptions({ prfEnabledOnCreate: false });
    tampil(); daftar();
    await screen.findByText(SESI, {}, { timeout: 3000 });
    await waitFor(() => expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull());
  });
});
