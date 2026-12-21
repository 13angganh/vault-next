/**
 * Audit v2.4.0 #21 (v2.5.0): kebijakan master password baru.
 */
import { describe, it, expect } from 'vitest';
import { masterPasswordProblem } from '../masterPasswordPolicy';

describe('masterPasswordProblem', () => {
  it.each([
    ['pendek', 'Ab1!xyz', /minimal 12/],
    ['berulang', 'aaaaaaaaaaaa', /berulang/],
    ['hanya angka', '918273645091', /hanya angka/],
    ['kata umum + angka', 'password12345', /terlalu umum/],
    ['kata umum Indonesia + simbol', 'Rahasia!!2024', /terlalu umum/],
    ['urutan alfabet', 'abcdefghijkl', /urutan/],
    ['urutan keyboard', 'qwertyuiop12', /umum|urutan/],
    ['kurang beragam', 'kudalautbiru', /kurang beragam/],
  ])('ditolak: %s', (_n, pw, re) => {
    expect(masterPasswordProblem(pw)).toMatch(re);
  });

  it.each([
    ['campuran 12 karakter', 'Kuda-Batu-7x'],
    ['frasa sandi 3+ kata ≥ 16', 'kuda laut biru senja'],
    ['panjang ≥ 20 satu jenis', 'kudalautbirusenjahari'],
    ['contoh tes lama', 'rahasia-uji-12'],
    ['password tes lain', 'Password-Baru-Sangat-Kuat-456'],
  ])('diterima: %s', (_n, pw) => {
    expect(masterPasswordProblem(pw)).toBeNull();
  });
});
