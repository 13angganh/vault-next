/**
 * lib/__tests__/pinLength.test.ts — Aurum Vault v2.1.0
 *
 * Panjang PIN TETAP 6 digit (permintaan pemilik proyek: "6 digit sebagai default dan tetap").
 * Sebelumnya (v2.0.0) ada kunci vault_pin_len ("4" | "6") dan jalur PIN lama dengan papan 8 digit +
 * tombol Buka — bug: papan 8 titik, tetapi memasukkan 6 digit tetap lolos. Kini tidak ada pilihan
 * panjang dan tidak ada yang dibaca dari penyimpanan. Kunci lama hanya dibersihkan (clearPinLength).
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as pinLengthModule from '@/lib/pinLength';
import { PIN_LENGTH, clearPinLength } from '@/lib/pinLength';

beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.restoreAllMocks(); });

describe('pinLength — tetap 6 digit', () => {
  it('PIN_LENGTH = 6 (literal independen)', () => {
    expect(PIN_LENGTH).toBe(6);
  });

  it('tidak ada lagi pembaca/penulis panjang: hanya PIN_LENGTH dan clearPinLength yang diekspor', () => {
    expect(Object.keys(pinLengthModule).sort()).toEqual(['PIN_LENGTH', 'clearPinLength']);
  });

  it('nilai di kunci lama vault_pin_len (v2.0.0) TIDAK memengaruhi panjang', () => {
    for (const lama of ['4', '6', '5', '8', '', 'abc']) {
      localStorage.setItem('vault_pin_len', lama);
      expect(PIN_LENGTH, `vault_pin_len="${lama}"`).toBe(6);
    }
  });

  it('clearPinLength menghapus sisa kunci lama vault_pin_len dan tidak menyentuh kunci lain', () => {
    localStorage.setItem('vault_pin_len', '4');
    localStorage.setItem('vault_pin', 'x');
    clearPinLength();
    expect(localStorage.getItem('vault_pin_len')).toBeNull();
    expect(localStorage.getItem('vault_pin')).toBe('x');
  });

  it('localStorage rusak/ditolak (mode privat) tidak pernah melempar galat', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('ditolak'); });
    expect(() => clearPinLength()).not.toThrow();
  });
});
