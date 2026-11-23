/**
 * lib/__tests__/clipboard.test.ts — Aurum Vault v2.3.0
 * Mengunci kebijakan pembersihan clipboard otomatis (lib/clipboard.ts). Timer palsu; clipboard di-stub.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { copyToClipboard, cancelClipboardClear, CLIPBOARD_CLEAR_MS } from '../clipboard';

const writeText = vi.fn();
const readText = vi.fn();
let permission: 'granted' | 'prompt' | 'none' = 'none';

function stub() {
  writeText.mockReset(); writeText.mockResolvedValue(undefined);
  readText.mockReset();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText, readText }, configurable: true });
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: permission === 'none' ? undefined : { query: vi.fn().mockResolvedValue({ state: permission }) },
  });
}
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => { vi.useFakeTimers(); permission = 'none'; stub(); cancelClipboardClear(); });
afterEach(() => { cancelClipboardClear(); vi.useRealTimers(); Reflect.deleteProperty(navigator, 'clipboard'); Reflect.deleteProperty(navigator, 'permissions'); });

describe('copyToClipboard — dasar', () => {
  it('menulis teks apa adanya dan tidak menjadwalkan pembersihan untuk salinan biasa', async () => {
    await copyToClipboard('1234567890');
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith('1234567890');
    await tick(CLIPBOARD_CLEAR_MS * 3);
    expect(writeText).toHaveBeenCalledTimes(1);
  });
  it('bila penulisan gagal: menolak (reject) dan TIDAK menjadwalkan pembersihan', async () => {
    writeText.mockRejectedValueOnce(new Error('ditolak'));
    await expect(copyToClipboard('rahasia', { sensitive: true })).rejects.toThrow('ditolak');
    await tick(CLIPBOARD_CLEAR_MS * 2);
    expect(writeText).toHaveBeenCalledTimes(1);
  });
  it('teks kosong tidak pernah dijadwalkan', async () => {
    await copyToClipboard('', { sensitive: true });
    await tick(CLIPBOARD_CLEAR_MS * 2);
    expect(writeText).toHaveBeenCalledTimes(1);
  });
});

describe('copyToClipboard — pembersihan otomatis data rahasia', () => {
  it('30 detik: belum dibersihkan di 29,9 dtk; dibersihkan tepat sekali di 30 dtk dengan teks kosong', async () => {
    await copyToClipboard('Rahasia-123', { sensitive: true });
    await tick(CLIPBOARD_CLEAR_MS - 100);
    expect(writeText).toHaveBeenCalledTimes(1);
    await tick(100);
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(writeText).toHaveBeenLastCalledWith('');
    await tick(CLIPBOARD_CLEAR_MS * 2);
    expect(writeText).toHaveBeenCalledTimes(2);
  });
  it('salinan rahasia baru menjadwal ulang: yang lama tidak membersihkan salinan yang baru', async () => {
    await copyToClipboard('A', { sensitive: true });
    await tick(20_000);
    await copyToClipboard('B', { sensitive: true });
    await tick(10_000); // t=30 dtk dari A
    expect(writeText).toHaveBeenCalledTimes(2);
    await tick(20_000); // t=30 dtk dari B
    expect(writeText).toHaveBeenCalledTimes(3);
    expect(writeText).toHaveBeenLastCalledWith('');
  });
  it('salinan BIASA sesudah salinan rahasia membatalkan pembersihan (clipboard kini berisi hal lain)', async () => {
    await copyToClipboard('Rahasia', { sensitive: true });
    await tick(10_000);
    await copyToClipboard('0123456789');
    await tick(CLIPBOARD_CLEAR_MS * 2);
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(writeText).toHaveBeenLastCalledWith('0123456789');
  });
  it('ttlMs khusus dihormati (frasa pemulihan 60 dtk)', async () => {
    await copyToClipboard('frasa', { sensitive: true, ttlMs: 60_000 });
    await tick(59_000);
    expect(writeText).toHaveBeenCalledTimes(1);
    await tick(1_000);
    expect(writeText).toHaveBeenLastCalledWith('');
  });
  it('izin baca SUDAH diberikan & isi clipboard berubah (pengguna menyalin hal lain): TIDAK dihapus', async () => {
    permission = 'granted'; stub();
    readText.mockResolvedValue('hal lain');
    await copyToClipboard('Rahasia', { sensitive: true });
    await tick(CLIPBOARD_CLEAR_MS);
    expect(readText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledTimes(1);
  });
  it('izin baca diberikan & isi masih rahasia kita: dihapus', async () => {
    permission = 'granted'; stub();
    readText.mockResolvedValue('Rahasia');
    await copyToClipboard('Rahasia', { sensitive: true });
    await tick(CLIPBOARD_CLEAR_MS);
    expect(writeText).toHaveBeenLastCalledWith('');
  });
  it('izin baca TIDAK diberikan (prompt): tidak pernah membaca clipboard, langsung dikosongkan', async () => {
    permission = 'prompt'; stub();
    await copyToClipboard('Rahasia', { sensitive: true });
    await tick(CLIPBOARD_CLEAR_MS);
    expect(readText).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenLastCalledWith('');
  });
  it('dokumen tidak fokus saat waktunya (penulisan ditolak): tetap tertunda dan diulang saat tab kembali terlihat', async () => {
    await copyToClipboard('Rahasia', { sensitive: true });
    writeText.mockRejectedValueOnce(new DOMException('Document is not focused', 'NotAllowedError'));
    await tick(CLIPBOARD_CLEAR_MS);
    expect(writeText).toHaveBeenCalledTimes(2); // percobaan gagal
    document.dispatchEvent(new Event('visibilitychange'));
    await tick(0);
    expect(writeText).toHaveBeenCalledTimes(3);
    expect(writeText).toHaveBeenLastCalledWith('');
    document.dispatchEvent(new Event('visibilitychange'));
    await tick(0);
    expect(writeText).toHaveBeenCalledTimes(3); // sudah bersih: tidak diulang lagi
  });
  it('kembali terlihat SEBELUM waktunya tidak membersihkan lebih awal', async () => {
    await copyToClipboard('Rahasia', { sensitive: true });
    await tick(5_000);
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    await tick(0);
    expect(writeText).toHaveBeenCalledTimes(1);
  });
});
