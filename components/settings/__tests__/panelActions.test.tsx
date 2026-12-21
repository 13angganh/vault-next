/**
 * components/settings/__tests__/panelActions.test.tsx — Aurum Vault v2.5.1
 *
 * Pola aksi panel Pengaturan yang seragam (laporan pengguna: tombol konfirmasi "Ubah master password" setengah lebar dan baru
 * terlihat setelah menggulir; "Frasa pemulihan" tidak serapi panel lain). Dibuka lewat SettingsView (sheet sungguhan):
 *  - aksi panel ada di `.ps-footer`, di luar `.modal__body` (selalu terlihat);
 *  - urutan konvensi: [Batal (sekunder) | aksi utama] bila ada Batal;
 *  - Batal menutup sheet tanpa memanggil layanan apa pun (tidak ada yang berubah).
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { SettingsView } from '../SettingsView';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { useAppStore } from '@/lib/store/appStore';
import * as svc from '@/lib/vaultService';
import type { VaultMeta } from '@/lib/types';

vi.mock('@/lib/vaultService', async (orig) => ({
  ...(await orig<typeof import('@/lib/vaultService')>()),
  changeMasterPassword: vi.fn(),
  regenerateRecoveryPhrase: vi.fn(),
  wipeAllVaultData: vi.fn(),
}));

const META: VaultMeta = { hint: '', recoveryHash: '', recovery: '', encMasterBySeed: 'blob' };

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  document.documentElement.setAttribute('data-theme', 'dark'); // jsdom tak punya matchMedia (lihat SettingsView.test)
  useAppStore.setState({ isUnlocked: true, masterPw: 'pw-benar-12345', vaultMeta: META, vault: [], recycleBin: [] });
  render(<ThemeProvider><SettingsView /></ThemeProvider>);
});

function bukaSheet(label: string) {
  const baris = Array.from(document.querySelectorAll('button')).find((b) => new RegExp(`^${label}`).test(b.textContent ?? ''));
  fireEvent.click(baris as HTMLElement);
  const dialog = screen.getByRole('dialog', { name: label });
  return {
    dialog,
    body: dialog.querySelector('.modal__body') as HTMLElement,
    footer: dialog.querySelector('.ps-footer') as HTMLElement,
  };
}
const namaTombol = (el: HTMLElement) => Array.from(el.querySelectorAll('button')).map((b) => (b.textContent ?? '').trim());

describe('aksi panel di footer menempel (bukan di dalam isi yang bisa digulir)', () => {
  it.each([
    ['Ubah master password', ['Batal', 'Ubah Password']],
    ['Frasa pemulihan', ['Batal', 'Buat frasa baru']],
    ['Hapus semua data', ['Batal', 'Hapus Semua']],
    ['PIN', ['Buat PIN']],
  ])('%s → footer: %j; tidak ada tombol aksi di dalam .modal__body', (label, tombol) => {
    const { body, footer } = bukaSheet(label);
    expect(namaTombol(footer)).toEqual(tombol);
    expect(body.contains(footer)).toBe(false);
    for (const t of tombol) expect(within(body).queryByRole('button', { name: t })).toBeNull();
  });

  it('Kesehatan password (tanpa aksi): footer kosong', () => {
    const { footer } = bukaSheet('Kesehatan password');
    expect(footer).toBeEmptyDOMElement();
  });
});

describe('Batal menutup sheet tanpa mengubah apa pun', () => {
  it.each(['Ubah master password', 'Frasa pemulihan', 'Hapus semua data'])('%s', (label) => {
    const { footer } = bukaSheet(label);
    fireEvent.click(within(footer).getByRole('button', { name: 'Batal' }));
    expect(screen.queryByRole('dialog', { name: label })).toBeNull();
    expect(vi.mocked(svc.changeMasterPassword)).not.toHaveBeenCalled();
    expect(vi.mocked(svc.regenerateRecoveryPhrase)).not.toHaveBeenCalled();
    expect(vi.mocked(svc.wipeAllVaultData)).not.toHaveBeenCalled();
  });
});

describe('Frasa pemulihan: setiap langkah menaruh aksinya di footer', () => {
  it('auth → tampil (Batal | Verifikasi) → kuis (Lihat lagi | Simpan frasa baru); semua di .ps-footer', async () => {
    const { dialog, body, footer } = bukaSheet('Frasa pemulihan');
    const ps = () => dialog.querySelector('.ps-footer') as HTMLElement;
    fireEvent.change(within(body).getByLabelText('Master password'), { target: { value: 'pw-benar-12345' } });
    fireEvent.click(within(footer).getByRole('button', { name: /Buat frasa baru/ }));

    await waitFor(() => expect(namaTombol(ps())).toEqual(['Batal', 'Verifikasi']));
    expect(within(ps()).getByRole('button', { name: /Verifikasi/ })).toBeDisabled(); // belum dicentang
    fireEvent.click(within(dialog).getByRole('checkbox'));
    fireEvent.click(within(ps()).getByRole('button', { name: /Verifikasi/ }));

    await waitFor(() => expect(namaTombol(ps())).toEqual(['Lihat lagi', 'Simpan frasa baru']));
    expect(within(ps()).getByRole('button', { name: 'Simpan frasa baru' })).toBeDisabled(); // kuis belum diisi
    expect((dialog.querySelector('.modal__body') as HTMLElement).contains(ps())).toBe(false);
  });

  it('kotak centang "sudah mencatat" memakai .rp-ack (kotak 20px + teks di sebelahnya)', () => {
    const { dialog, body } = bukaSheet('Frasa pemulihan');
    fireEvent.change(within(body).getByLabelText('Master password'), { target: { value: 'pw-benar-12345' } });
    fireEvent.click(within(dialog.querySelector('.ps-footer') as HTMLElement).getByRole('button', { name: /Buat frasa baru/ }));
    const cb = within(dialog).getByRole('checkbox');
    expect(cb.closest('label')).toHaveClass('rp-ack');
    expect(cb.nextElementSibling?.tagName).toBe('SPAN');
  });
});

describe('Ubah master password: kolom frasa & checkbox memakai gaya yang benar', () => {
  it('textarea frasa memakai .input--phrase (bukan gaya PIN); checkbox buang-pemulihan memakai .rp-ack', () => {
    const { body } = bukaSheet('Ubah master password');
    const ta = body.querySelector('#cmp-phrase') as HTMLElement;
    expect(ta).toHaveClass('input--phrase');
    expect(ta).not.toHaveClass('input--code');
    const cb = within(body).getByRole('checkbox');
    expect(cb.closest('label')).toHaveClass('rp-ack');
  });
});
