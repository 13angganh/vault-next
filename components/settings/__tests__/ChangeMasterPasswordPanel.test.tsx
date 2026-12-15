/**
 * components/settings/__tests__/ChangeMasterPasswordPanel.test.tsx — Aurum Vault v2.3.5 (temuan #14)
 * Logika kripto/atomik diuji di lib/__tests__/changeMasterPassword.test.ts; di sini hanya perilaku panel
 * (validasi, argumen ke layanan, pembaruan store, pesan galat). vaultService.changeMasterPassword di-mock.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChangeMasterPasswordPanel } from '../ChangeMasterPasswordPanel';
import { SettingsView } from '../SettingsView';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { useAppStore } from '@/lib/store/appStore';
import * as svc from '@/lib/vaultService';
import type { VaultMeta } from '@/lib/types';

vi.mock('@/lib/vaultService', async (orig) => ({
  ...(await orig<typeof import('@/lib/vaultService')>()),
  changeMasterPassword: vi.fn(),
}));
const change = vi.mocked(svc.changeMasterPassword);

const NEW = 'Password-Baru-Sangat-Kuat-456';
const META_WITH_SEED: VaultMeta = { hint: 'h lama', recoveryHash: '', recovery: '', encMasterBySeed: 'blob' };
const META_NO_SEED: VaultMeta = { hint: '', recoveryHash: '', recovery: '', encMasterBySeed: '' };

function atur(meta: VaultMeta, unlocked = true) {
  useAppStore.setState({ isUnlocked: unlocked, masterPw: unlocked ? 'pw-lama' : '', vaultMeta: meta });
}
const isi = (id: string, v: string) => fireEvent.change(document.getElementById(id) as HTMLElement, { target: { value: v } });
const kirim = () => fireEvent.click(screen.getByRole('button', { name: /Ubah Master Password/ }));

beforeEach(() => { vi.clearAllMocks(); });

describe('ChangeMasterPasswordPanel — validasi (layanan tidak dipanggil)', () => {
  beforeEach(() => atur(META_WITH_SEED));

  it.each<[string, Record<string, string>, string]>([
    ['password lama kosong', { 'cmp-new': NEW, 'cmp-confirm': NEW, 'cmp-phrase': 'a b' }, 'Masukkan password saat ini'],
    ['password baru < 12', { 'cmp-old': 'lama', 'cmp-new': 'pendek', 'cmp-confirm': 'pendek', 'cmp-phrase': 'a b' }, 'minimal 12'],
    ['sama dengan yang lama', { 'cmp-old': NEW, 'cmp-new': NEW, 'cmp-confirm': NEW, 'cmp-phrase': 'a b' }, 'tidak boleh sama'],
    ['konfirmasi beda', { 'cmp-old': 'lama', 'cmp-new': NEW, 'cmp-confirm': `${NEW}x`, 'cmp-phrase': 'a b' }, 'Konfirmasi password tidak cocok'],
    ['frasa kosong padahal vault punya frasa', { 'cmp-old': 'lama', 'cmp-new': NEW, 'cmp-confirm': NEW }, 'Masukkan frasa pemulihan'],
  ])('%s', (_l, fields, pesan) => {
    render(<ChangeMasterPasswordPanel />);
    for (const [id, v] of Object.entries(fields)) isi(id, v);
    kirim();
    expect(screen.getByRole('alert')).toHaveTextContent(pesan);
    expect(change).not.toHaveBeenCalled();
  });
});

describe('ChangeMasterPasswordPanel — kirim', () => {
  it('memanggil layanan dengan frasa + petunjuk, lalu memperbarui masterPw dan meta di store', async () => {
    atur(META_WITH_SEED);
    const metaBaru: VaultMeta = { ...META_WITH_SEED, hint: 'h baru', encMasterBySeed: 'blob-baru' };
    change.mockResolvedValue(metaBaru);
    const onDone = vi.fn();
    render(<ChangeMasterPasswordPanel onDone={onDone} />);
    isi('cmp-old', 'pw-lama'); isi('cmp-new', NEW); isi('cmp-confirm', NEW);
    isi('cmp-phrase', 'kata satu dua'); isi('cmp-hint', 'h baru');
    kirim();

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('berhasil diubah'));
    expect(change).toHaveBeenCalledWith({ oldPw: 'pw-lama', newPw: NEW, recoveryPhrase: 'kata satu dua', dropRecovery: false, hint: 'h baru' });
    expect(useAppStore.getState().masterPw).toBe(NEW);
    expect(useAppStore.getState().vaultMeta).toEqual(metaBaru);
  });

  it('tanpa frasa di vault: kolom frasa tidak ada dan recoveryPhrase tidak dikirim', async () => {
    atur(META_NO_SEED);
    change.mockResolvedValue(META_NO_SEED);
    render(<ChangeMasterPasswordPanel />);
    expect(document.getElementById('cmp-phrase')).toBeNull();
    isi('cmp-old', 'pw-lama'); isi('cmp-new', NEW); isi('cmp-confirm', NEW);
    kirim();
    await waitFor(() => expect(change).toHaveBeenCalled());
    expect(change.mock.calls[0][0]).toMatchObject({ recoveryPhrase: undefined, dropRecovery: false });
  });

  it('buang pemulihan: frasa tidak diwajibkan dan dropRecovery=true dikirim', async () => {
    atur(META_WITH_SEED);
    change.mockResolvedValue(META_NO_SEED);
    render(<ChangeMasterPasswordPanel />);
    isi('cmp-old', 'pw-lama'); isi('cmp-new', NEW); isi('cmp-confirm', NEW);
    fireEvent.click(screen.getByRole('checkbox'));
    kirim();
    await waitFor(() => expect(change).toHaveBeenCalled());
    expect(change.mock.calls[0][0]).toMatchObject({ recoveryPhrase: undefined, dropRecovery: true });
  });

  it('galat dari layanan ditampilkan; store tidak berubah', async () => {
    atur(META_WITH_SEED);
    change.mockRejectedValue(new Error('Password lama salah'));
    render(<ChangeMasterPasswordPanel />);
    isi('cmp-old', 'salah'); isi('cmp-new', NEW); isi('cmp-confirm', NEW); isi('cmp-phrase', 'x y');
    kirim();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Password lama salah'));
    expect(useAppStore.getState().masterPw).toBe('pw-lama');
  });

  it('vault terkunci otomatis selama proses → password baru TIDAK ditulis ke store', async () => {
    atur(META_NO_SEED);
    change.mockImplementation(async () => { useAppStore.getState().lock(); return META_NO_SEED; });
    render(<ChangeMasterPasswordPanel />);
    isi('cmp-old', 'pw-lama'); isi('cmp-new', NEW); isi('cmp-confirm', NEW);
    kirim();
    await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
    expect(useAppStore.getState().masterPw).toBe('');
  });
});

describe('SettingsView — baris "Ubah master password"', () => {
  it('ada di kelompok Keamanan dan membuka panel', () => {
    atur(META_NO_SEED);
    document.documentElement.setAttribute('data-theme', 'dark'); // jsdom tak punya matchMedia (lihat SettingsView.test)
    render(<ThemeProvider><SettingsView /></ThemeProvider>);
    const grup = screen.getByRole('heading', { level: 3, name: 'Keamanan' }).closest('section') as HTMLElement;
    fireEvent.click(Array.from(grup.querySelectorAll('button')).find((b) => /^Ubah master password/.test(b.textContent ?? '')) as HTMLElement);
    expect(screen.getByRole('dialog', { name: 'Ubah master password' })).toBeInTheDocument();
    expect(document.getElementById('cmp-old')).not.toBeNull();
  });
});
