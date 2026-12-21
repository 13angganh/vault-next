/**
 * Audit v2.4.0 #20 (v2.5.0): panel Pengaturan → Frasa pemulihan.
 * Frasa baru baru disimpan setelah master password benar DAN kuis 3 kata lulus; frasa yang disimpan = frasa yang tampil.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { RecoveryPhrasePanel } from '../RecoveryPhrasePanel';
import { useAppStore } from '@/lib/store/appStore';
import { regenerateRecoveryPhrase } from '@/lib/vaultService';
import type { VaultMeta } from '@/lib/types';

vi.mock('@/lib/vaultService', () => ({ regenerateRecoveryPhrase: vi.fn() }));
const regen = vi.mocked(regenerateRecoveryPhrase);
const META = { hint: '', recoveryHash: '', recovery: '', encMasterBySeed: 'baru' } as VaultMeta;

const kata = () => within(screen.getByRole('list', { name: 'Frasa pemulihan baru' }))
  .getAllByRole('listitem').map((li) => li.querySelector('.rp-word__val')?.textContent ?? '');

function lulusKuis(frasa: string[], benar = true) {
  for (const input of screen.getAllByRole('textbox', { name: /Kata ke-\d+/ })) {
    const n = Number((input.getAttribute('aria-label') ?? '').replace(/\D+/g, ''));
    fireEvent.change(input, { target: { value: benar ? frasa[n - 1] : 'salah' } });
  }
  fireEvent.click(screen.getByRole('button', { name: /Simpan frasa baru/ }));
}

beforeEach(() => {
  regen.mockReset();
  useAppStore.setState({ masterPw: 'Master-Benar-123!', vaultMeta: { ...META, encMasterBySeed: 'lama' } });
});

describe('RecoveryPhrasePanel', () => {
  it('master password salah → tidak lanjut, tidak ada yang disimpan', () => {
    render(<RecoveryPhrasePanel />);
    fireEvent.change(screen.getByLabelText('Master password'), { target: { value: 'keliru' } });
    fireEvent.click(screen.getByRole('button', { name: /Buat frasa baru/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Master password salah');
    expect(regen).not.toHaveBeenCalled();
  });

  it('alur lengkap: 12 kata → centang → kuis → regenerateRecoveryPhrase(pw, frasa yang tampil) → store diperbarui', async () => {
    regen.mockResolvedValue(META);
    const onDone = vi.fn();
    render(<RecoveryPhrasePanel onDone={onDone} />);
    fireEvent.change(screen.getByLabelText('Master password'), { target: { value: 'Master-Benar-123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Buat frasa baru/ }));

    const frasa = kata();
    expect(frasa).toHaveLength(12);
    expect(screen.getByRole('button', { name: /Verifikasi/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Verifikasi/ }));

    lulusKuis(frasa, false);
    expect(regen).not.toHaveBeenCalled();
    lulusKuis(frasa);

    await waitFor(() => expect(regen).toHaveBeenCalledWith('Master-Benar-123!', frasa.join(' ')));
    expect(await screen.findByText(/Frasa lama tidak berlaku lagi/)).toBeInTheDocument();
    expect(useAppStore.getState().vaultMeta).toEqual(META);
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }));
    expect(onDone).toHaveBeenCalled();
  });

  it('gagal menyimpan → kembali ke daftar kata dengan pesan galat', async () => {
    regen.mockRejectedValue(new Error('Gagal menyimpan data'));
    render(<RecoveryPhrasePanel />);
    fireEvent.change(screen.getByLabelText('Master password'), { target: { value: 'Master-Benar-123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Buat frasa baru/ }));
    const frasa = kata();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Verifikasi/ }));
    lulusKuis(frasa);
    expect(await screen.findByRole('alert')).toHaveTextContent('Gagal menyimpan data');
    expect(kata()).toEqual(frasa);
  });
});
