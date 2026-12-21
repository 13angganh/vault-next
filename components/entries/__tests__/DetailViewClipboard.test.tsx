/**
 * components/entries/__tests__/DetailViewClipboard.test.tsx — Aurum Vault v2.3.3 (temuan audit #5)
 *
 * DetailView dulu memanggil navigator.clipboard.writeText langsung sehingga melewati lib/clipboard: password, kartu, CVV,
 * dan seed phrase yang disalin tetap berada di clipboard tanpa batas waktu. Kini semuanya lewat copyToClipboard
 * (data rahasia dibersihkan setelah 30 detik; username/URL/dst. dibiarkan).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { DetailView } from '../DetailView';
import { useAppStore } from '@/lib/store/appStore';
import { cancelClipboardClear, CLIPBOARD_CLEAR_MS } from '@/lib/clipboard';
import type { VaultEntry } from '@/lib/types';

vi.mock('@/lib/vaultService', () => ({ saveVault: vi.fn() }));

const writeText = vi.fn();
const mk = (o: Partial<VaultEntry>): VaultEntry => ({ id: 'e1', cat: 'sosmed', name: 'Contoh', fav: false, ...o } as VaultEntry);
const tampil = (entry: VaultEntry) => {
  const onCopy = vi.fn();
  render(<DetailView entry={entry} onClose={() => {}} onEdit={() => {}} onCopy={onCopy} />);
  return onCopy;
};
const klik = async (name: string) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };
const lewat = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => {
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  useAppStore.setState({ customCats: [], lockedIds: [], pwVisible: {}, seedVisible: {} });
  vi.useFakeTimers();
});
afterEach(() => { cancelClipboardClear(); vi.useRealTimers(); });

describe('DetailView — clipboard dibersihkan otomatis (#5)', () => {
  it('salin Password: dikosongkan setelah 30 detik; onCopy dipanggil', async () => {
    const onCopy = tampil(mk({ pass: 'Rahasia-123' }));
    await klik('Salin Password');
    expect(writeText).toHaveBeenCalledWith('Rahasia-123');
    expect(onCopy).toHaveBeenCalledWith('Rahasia-123', 'Password');
    await lewat(CLIPBOARD_CLEAR_MS);
    expect(writeText).toHaveBeenLastCalledWith('');
    expect(writeText).toHaveBeenCalledTimes(2);
  });

  it('salin CVV dan Nomor Kartu (kategori kartu): dikosongkan', async () => {
    tampil(mk({ cat: 'kartu', cardNo: '4111111111111111', cardCVV: '123' }));
    await klik('Salin CVV');
    await lewat(CLIPBOARD_CLEAR_MS);
    expect(writeText).toHaveBeenLastCalledWith('');
    await klik('Salin Nomor Kartu');
    await lewat(CLIPBOARD_CLEAR_MS);
    expect(writeText).toHaveBeenCalledTimes(4);
    expect(writeText).toHaveBeenLastCalledWith('');
  });

  it('salin Seed Phrase (saat tampil): dikosongkan', async () => {
    useAppStore.setState({ seedVisible: { e1: true } });
    tampil(mk({ cat: 'crypto', seedPhrase: ['satu', 'dua', 'tiga'] }));
    await klik('Salin seed phrase');
    expect(writeText).not.toHaveBeenCalled(); // v2.5.0 (#29): peringatan riwayat clipboard dulu
    await klik('Tetap salin');
    expect(writeText).toHaveBeenCalledWith('satu dua tiga');
    await lewat(CLIPBOARD_CLEAR_MS);
    expect(writeText).toHaveBeenLastCalledWith('');
  });

  it('salin Username (bukan rahasia): clipboard dibiarkan', async () => {
    tampil(mk({ user: 'budi' }));
    await klik('Salin Username');
    await lewat(CLIPBOARD_CLEAR_MS * 3);
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('penulisan clipboard ditolak: onCopy tidak dipanggil dan tidak ada galat tak tertangani', async () => {
    writeText.mockRejectedValueOnce(new Error('ditolak'));
    const onCopy = tampil(mk({ pass: 'x-rahasia-1' }));
    await klik('Salin Password');
    expect(onCopy).not.toHaveBeenCalled();
  });
});
