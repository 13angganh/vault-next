/**
 * components/settings/__tests__/CsvImportPanel.test.tsx — Aurum Vault v2.3.0
 * Mengunci alur impor CSV: ringkasan, pencegahan duplikat, kategori tujuan, penyimpanan, rollback bila gagal,
 * sesi tidak aktif, dan penolakan berkas tak valid/terlalu besar.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { CsvImportPanel } from '../CsvImportPanel';
import { useAppStore } from '@/lib/store/appStore';
import { saveVault } from '@/lib/vaultService';
import type { VaultEntry } from '@/lib/types';

vi.mock('@/lib/vaultService', () => ({ saveVault: vi.fn() }));

const CHROME = 'name,url,username,password,note\nGitHub,https://github.com,budi,p1,n1\nTokopedia,https://tokopedia.com,ani,p2,';
const META = { hint: '', recoveryHash: '', recovery: '', encMasterBySeed: '' };
const ada = (o: Partial<VaultEntry>): VaultEntry => ({ id: 'lama', cat: 'sosmed', name: 'Lama', fav: false, ...o });

async function pilih(csv: string, nama = 'sandi.csv') {
  const file = new File([csv], nama, { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText('Berkas CSV'), { target: { files: [file] } });
  await waitFor(() => expect(screen.queryByText('Belum ada berkas dipilih')).not.toBeInTheDocument());
}
const kosongkan = () => useAppStore.setState({
  vault: [], recycleBin: [], customCats: [], masterPw: 'pw-uji', vaultMeta: META, lockedIds: [], lockedCatIds: [],
});

beforeEach(() => {
  kosongkan();
  vi.mocked(saveVault).mockReset();
  vi.mocked(saveVault).mockResolvedValue(undefined as never);
});

describe('CsvImportPanel — ringkasan', () => {
  it('awal: hanya pemilih berkas; belum ada ringkasan atau tombol impor', () => {
    render(<CsvImportPanel />);
    expect(screen.getByText('Belum ada berkas dipilih')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Ringkasan impor' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Impor/ })).not.toBeInTheDocument();
  });

  it('berkas valid: nama berkas, format, jumlah siap impor, dan tombol Impor N entri', async () => {
    render(<CsvImportPanel />);
    await pilih(CHROME);
    expect(screen.getByText('sandi.csv')).toBeInTheDocument();
    const ringkasan = screen.getByRole('list', { name: 'Ringkasan impor' });
    expect(within(ringkasan).getByText('Chrome / Edge / Brave')).toBeInTheDocument();
    expect(ringkasan.textContent).toContain('2 entri siap diimpor');
    expect(screen.getByRole('button', { name: 'Impor 2 entri' })).toBeEnabled();
  });

  it('duplikat terhadap brankas dilewati dan dilaporkan; kunci TOTP dilaporkan tidak diimpor', async () => {
    useAppStore.setState({ vault: [ada({ id: 'g', name: 'GitHub', user: 'budi', url: 'https://github.com' })] });
    render(<CsvImportPanel />);
    await pilih('folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n,0,login,GitHub,,,0,https://github.com,budi,x,otpauth://totp/a?secret=ABC\n,0,login,GitLab,,,0,https://gitlab.com,budi,y,');
    const r = screen.getByRole('list', { name: 'Ringkasan impor' });
    expect(r.textContent).toContain('1 entri siap diimpor');
    expect(r.textContent).toContain('1 duplikat dilewati');
    expect(r.textContent).toContain('Kunci autentikator (TOTP) tidak diimpor');
  });

  it('berkas tak dikenali: pesan jelas dan tidak ada tombol impor', async () => {
    render(<CsvImportPanel />);
    await pilih('foo,bar\n1,2');
    expect(screen.getByText('Berkas tidak dikenali')).toBeInTheDocument();
    expect(screen.getByText(/Kolom tidak dikenali/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Impor/ })).not.toBeInTheDocument();
  });

  it('berkas > 5 MB ditolak sebelum dibaca', async () => {
    render(<CsvImportPanel />);
    const besar = new File(['x'], 'besar.csv', { type: 'text/csv' });
    Object.defineProperty(besar, 'size', { value: 6 * 1024 * 1024 });
    fireEvent.change(screen.getByLabelText('Berkas CSV'), { target: { files: [besar] } });
    expect(await screen.findByText(/maksimal 5 MB/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Ringkasan impor' })).not.toBeInTheDocument();
  });
});

describe('CsvImportPanel — impor', () => {
  it('Impor: entri baru ditaruh di depan brankas, disimpan terenkripsi SEKALI, dan pesan sukses mengingatkan menghapus CSV', async () => {
    const lama = ada({ id: 'lama' });
    useAppStore.setState({ vault: [lama] });
    render(<CsvImportPanel />);
    await pilih(CHROME);
    fireEvent.click(screen.getByRole('button', { name: 'Impor 2 entri' }));
    await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());

    const vault = useAppStore.getState().vault;
    expect(vault.map((e) => e.name)).toEqual(['GitHub', 'Tokopedia', 'Lama']);
    expect(vault[0]).toMatchObject({ cat: 'lainnya', user: 'budi', pass: 'p1', url: 'https://github.com', note: 'n1' });
    expect(saveVault).toHaveBeenCalledTimes(1);
    expect(vi.mocked(saveVault).mock.calls[0][0]).toBe('pw-uji');
    expect(vi.mocked(saveVault).mock.calls[0][1]).toBe(vault);
    expect(screen.getByRole('status').textContent).toContain('2 entri diimpor');
    expect(screen.getByRole('status').textContent).toContain('Hapus berkas CSV');
    // ringkasan hilang setelah selesai
    expect(screen.queryByRole('button', { name: /^Impor \d/ })).not.toBeInTheDocument();
  });

  it('kategori tujuan dapat diganti lewat sheet; entri tersimpan dengan kategori itu', async () => {
    render(<CsvImportPanel />);
    await pilih(CHROME);
    fireEvent.click(screen.getByRole('button', { name: 'Kategori tujuan: Lainnya' }));
    fireEvent.click(screen.getByRole('option', { name: 'Sosmed' }));
    expect(screen.getByRole('button', { name: 'Kategori tujuan: Sosmed' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Impor 2 entri' }));
    await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
    expect(useAppStore.getState().vault.every((e) => e.cat === 'sosmed')).toBe(true);
  });

  it('kategori kustom juga ditawarkan sebagai tujuan', async () => {
    useAppStore.setState({ customCats: [{ id: 'kk', label: 'Anggota', emoji: 'Briefcase', iconKey: 'Briefcase' }] });
    render(<CsvImportPanel />);
    await pilih(CHROME);
    fireEvent.click(screen.getByRole('button', { name: /^Kategori tujuan/ }));
    expect(screen.getByRole('option', { name: 'Anggota' })).toBeInTheDocument();
  });

  it('penyimpanan gagal: brankas di memori DI-ROLLBACK, pesan galat tampil, tidak ada pesan sukses', async () => {
    const lama = ada({ id: 'lama' });
    useAppStore.setState({ vault: [lama] });
    vi.mocked(saveVault).mockRejectedValueOnce(new Error('Penyimpanan penuh'));
    render(<CsvImportPanel />);
    await pilih(CHROME);
    fireEvent.click(screen.getByRole('button', { name: 'Impor 2 entri' }));
    expect(await screen.findByText('Penyimpanan penuh')).toBeInTheDocument();
    expect(useAppStore.getState().vault).toEqual([lama]);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    // masih bisa dicoba lagi
    expect(screen.getByRole('button', { name: 'Impor 2 entri' })).toBeEnabled();
  });

  it('sesi tidak aktif (tanpa master password): tidak menyimpan dan tidak mengubah brankas', async () => {
    render(<CsvImportPanel />);
    await pilih(CHROME);
    useAppStore.setState({ masterPw: '' });
    fireEvent.click(screen.getByRole('button', { name: 'Impor 2 entri' }));
    expect(await screen.findByText('Sesi tidak aktif — buka brankas dahulu.')).toBeInTheDocument();
    expect(saveVault).not.toHaveBeenCalled();
    expect(useAppStore.getState().vault).toEqual([]);
  });

  it('memilih ulang berkas yang sama setelah impor: semuanya duplikat, tombol nonaktif (tidak menggandakan data)', async () => {
    render(<CsvImportPanel />);
    await pilih(CHROME);
    fireEvent.click(screen.getByRole('button', { name: 'Impor 2 entri' }));
    await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
    await pilih(CHROME);
    expect(screen.getByRole('list', { name: 'Ringkasan impor' }).textContent).toContain('2 duplikat dilewati');
    expect(screen.getByRole('button', { name: 'Impor 0 entri' })).toBeDisabled();
    expect(useAppStore.getState().vault).toHaveLength(2);
  });
});
