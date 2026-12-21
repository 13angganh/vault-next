/**
 * components/settings/__tests__/BackupModalPdf.test.tsx — Aurum Vault v2.3.3 (temuan audit #6)
 *
 * Ekspor PDF berisi SELURUH data dalam teks polos. Kini: "Export PDF lengkap" wajib lewat dialog peringatan;
 * "Export PDF (tanpa data rahasia)" langsung jalan dan meminta excludeSecrets.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { BackupModal } from '../BackupModal';
import { useAppStore } from '@/lib/store/appStore';
import { exportVaultPdf } from '@/lib/exportPdf';
import type { VaultMeta } from '@/lib/types';
import { clearReauth } from '@/lib/reauth';

vi.mock('@/lib/exportPdf', () => ({ exportVaultPdf: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/vaultService', () => ({ exportBackup: vi.fn(), importBackup: vi.fn(), saveVault: vi.fn(), hasPinSetup: vi.fn(() => false), verifyPinAndGetMaster: vi.fn() }));

const pdf = vi.mocked(exportVaultPdf);

beforeEach(() => {
  clearReauth();
  pdf.mockClear();
  useAppStore.setState({
    masterPw: 'pw-uji-123456', vault: [], recycleBin: [], customCats: [], defaultCatFieldOverrides: {},
    vaultMeta: { hint: '', recoveryHash: '', recovery: '', encMasterBySeed: '' } as VaultMeta,
  });
});

describe('BackupModal — Export PDF (v2.3.3)', () => {
  it('"Export PDF lengkap" TIDAK mengekspor sebelum dikonfirmasi; batal tidak mengekspor', async () => {
    render(<BackupModal onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Export PDF lengkap/ }));
    expect(await screen.findByText('Ekspor PDF tidak terenkripsi?')).toBeInTheDocument();
    expect(pdf).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('alertdialog')).getAllByRole('button', { name: 'Batal' }).at(-1) as HTMLElement);
    expect(pdf).not.toHaveBeenCalled();
  });

  it('konfirmasi → mengekspor PDF lengkap (excludeSecrets: false)', async () => {
    render(<BackupModal onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Export PDF lengkap/ }));
    await screen.findByText('Ekspor PDF tidak terenkripsi?');
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ekspor PDF lengkap' }));
    // v2.5.0 (audit #18): verifikasi ulang dulu
    expect(await screen.findByText('Ekspor PDF lengkap (tidak terenkripsi)')).toBeInTheDocument();
    expect(pdf).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Master password/), { target: { value: 'pw-uji-123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }));
    await waitFor(() => expect(pdf).toHaveBeenCalledTimes(1));
    expect(pdf.mock.calls[0][0].excludeSecrets).toBe(false);
  });

  it('v2.5.0 (#18): verifikasi ulang dibatalkan → PDF lengkap tidak diekspor', async () => {
    render(<BackupModal onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Export PDF lengkap/ }));
    await screen.findByText('Ekspor PDF tidak terenkripsi?');
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ekspor PDF lengkap' }));
    await screen.findByText('Ekspor PDF lengkap (tidak terenkripsi)');
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Verifikasi ulang' })).getByRole('button', { name: 'Batal' }));
    await waitFor(() => expect(screen.queryByText('Ekspor PDF lengkap (tidak terenkripsi)')).toBeNull());
    expect(pdf).not.toHaveBeenCalled();
  });

  it('"Export PDF (tanpa data rahasia)" langsung mengekspor dengan excludeSecrets: true', async () => {
    render(<BackupModal onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /tanpa data rahasia/ }));
    await waitFor(() => expect(pdf).toHaveBeenCalledTimes(1));
    expect(pdf.mock.calls[0][0].excludeSecrets).toBe(true);
    expect(screen.queryByText('Ekspor PDF tidak terenkripsi?')).not.toBeInTheDocument();
  });
});
