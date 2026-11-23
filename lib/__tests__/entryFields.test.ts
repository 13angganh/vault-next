/**
 * lib/__tests__/entryFields.test.ts — Aurum Vault v2.3.0
 *
 * Mengunci lib/entryFields.ts: baris tambahan (2FA, jaringan crypto, field kustom) dan teks yang boleh dicari.
 * Asersi utama keamanan: haystack pencarian TIDAK PERNAH memuat rahasia (password, kartu, CVV, seed, kode cadangan,
 * field kustom bertipe password/multi).
 */
import { describe, it, expect } from 'vitest';
import { extraEntryRows, entrySearchHaystack, entryMatchesQuery, type FieldDefLike } from '../entryFields';
import type { VaultEntry } from '../types';

const base = (o: Partial<VaultEntry>): VaultEntry => ({ id: 'e1', cat: 'lainnya', name: 'Contoh', fav: false, ...o });
const defs: FieldDefLike[] = [
  { key: 'user', label: 'Username' },
  { key: 'nohp', label: 'Nomor HP', isCustom: true },
  { key: 'pin', label: 'PIN Rahasia', type: 'password', sensitive: true, isCustom: true },
  { key: 'kodes', label: 'Kode', type: 'multi', isCustom: true },
  { key: 'cat', label: 'Catatan Panjang', type: 'textarea', isCustom: true },
];

describe('extraEntryRows — Verifikasi 2 Langkah (kategori Email)', () => {
  const email = base({
    cat: 'email', twoFAEnabled: true, twoFAVideoSelfie: true, twoFAAuthenticatorApp: true, twoFAGoogleCommand: true,
    twoFAGoogleCommandDevice: 'Samsung S24', twoFAPrimaryPhone: '0811111', twoFAPhone: '0822222',
    twoFARecoveryEmail: 'pulih@contoh.com', twoFASecurityKey: 'YubiKey 5C', twoFABackupCodes: ['111111', ' 222222 ', ''],
  });

  it('semua baris muncul berurutan dengan label persis seperti di form', () => {
    expect(extraEntryRows(email, []).map((r) => [r.label, r.value])).toEqual([
      ['Verifikasi 2 Langkah', 'Aktif · Video Selfie · Authenticator App · Perintah Google'],
      ['Nomor Telepon Verifikasi 2 Langkah', '0811111'],
      ['Nomor Telepon Pemulihan', '0822222'],
      ['Email Pemulihan', 'pulih@contoh.com'],
      ['Kunci Sandi & Kunci Keamanan', 'YubiKey 5C'],
      ['Perangkat Perintah Google', 'Samsung S24'],
      ['Kode Cadangan', '111111\n222222'],
    ]);
  });

  it('ringkasan tidak bisa disalin; kode cadangan sensitif+multibaris; nomor telepon monospasi', () => {
    const rows = extraEntryRows(email, []);
    expect(rows[0].copyable).toBe(false);
    const kode = rows[rows.length - 1];
    expect([kode.sensitive, kode.mono, kode.multiline, kode.copyable]).toEqual([true, true, true, true]);
    expect(rows[1].mono).toBe(true);
    expect(rows.slice(1, -1).every((r) => !r.sensitive)).toBe(true);
  });

  it('toggle 2FA mati → tidak ada baris 2FA sama sekali (data tersimpan tetapi disembunyikan, sama seperti form)', () => {
    expect(extraEntryRows({ ...email, twoFAEnabled: false }, [])).toEqual([]);
  });

  it('perangkat Perintah Google tidak tampil bila Perintah Google mati; opsi mati tidak masuk ringkasan', () => {
    const rows = extraEntryRows({ ...email, twoFAGoogleCommand: false, twoFAVideoSelfie: false }, []);
    expect(rows.find((r) => r.label === 'Perangkat Perintah Google')).toBeUndefined();
    expect(rows[0].value).toBe('Aktif · Authenticator App');
  });

  it('hanya untuk kategori email (kategori lain dengan sisa field 2FA tidak menampilkannya)', () => {
    expect(extraEntryRows({ ...email, cat: 'bank' }, [])).toEqual([]);
  });
});

describe('extraEntryRows — jaringan & alamat Crypto', () => {
  const crypto = base({
    cat: 'crypto',
    walletNetworks: [
      { id: 'n1', network: 'Ethereum', addresses: ['0xAAA'] },
      { id: 'n2', network: 'Solana', addresses: ['SoL1', ' ', 'SoL2'] },
      { id: 'n3', network: '', addresses: ['0xBBB'] },
      { id: 'n4', network: 'Kosong', addresses: [] },
    ],
  });
  it('satu baris per alamat; jaringan beralamat banyak diberi nomor; nama kosong → "Jaringan"; alamat kosong dilewati', () => {
    expect(extraEntryRows(crypto, []).map((r) => [r.label, r.value, r.mono, r.sensitive])).toEqual([
      ['Ethereum', '0xAAA', true, false],
      ['Solana 1', 'SoL1', true, false],
      ['Solana 2', 'SoL2', true, false],
      ['Jaringan', '0xBBB', true, false],
    ]);
  });
  it('hanya untuk kategori crypto', () => {
    expect(extraEntryRows({ ...crypto, cat: 'lainnya' }, [])).toEqual([]);
  });
});

describe('extraEntryRows — field kustom', () => {
  const e = base({ customFields: { nohp: '0812', pin: '9876', kodes: 'a\nb', cat: 'baris1\nbaris2', hantu: 'tanpa definisi' } });
  it('hanya definisi isCustom dengan nilai terisi; nilai tanpa definisi tidak tampil; urutan mengikuti definisi', () => {
    expect(extraEntryRows(e, defs).map((r) => r.label)).toEqual(['Nomor HP', 'PIN Rahasia', 'Kode', 'Catatan Panjang']);
  });
  it('bertipe password → sensitif+mono; multi → mono+multibaris; textarea → multibaris; teks biasa → polos', () => {
    const r = Object.fromEntries(extraEntryRows(e, defs).map((x) => [x.label, x]));
    expect([r['Nomor HP'].sensitive, r['Nomor HP'].mono, r['Nomor HP'].multiline]).toEqual([false, false, false]);
    expect([r['PIN Rahasia'].sensitive, r['PIN Rahasia'].mono]).toEqual([true, true]);
    expect([r['Kode'].sensitive, r['Kode'].mono, r['Kode'].multiline]).toEqual([false, true, true]);
    expect(r['Catatan Panjang'].multiline).toBe(true);
  });
  it('nilai kosong/spasi dan definisi bawaan (isCustom salah) tidak menghasilkan baris', () => {
    expect(extraEntryRows(base({ user: 'x', customFields: { nohp: '   ' } }), defs)).toEqual([]);
  });
});

describe('entrySearchHaystack / entryMatchesQuery', () => {
  const e = base({
    cat: 'bank', name: 'Bank Mandiri', user: 'budi', bankAccountNo: '1234567890', pass: 'RAHASIA-PASS', wifiPass: 'RAHASIA-WIFI',
    cardNo: '4111111111111111', cardCVV: '737', walletPw: 'RAHASIA-WALLET', seedPhrase: ['rahasia-seed'],
    twoFABackupCodes: ['RAHASIA-KODE'], walletAddr: '0xPUBLIK', network: 'Arbitrum',
    walletNetworks: [{ id: 'n', network: 'Solana', addresses: ['SoLPublik'] }],
    twoFAPrimaryPhone: '0811', customFields: { nohp: '0812-CUSTOM', pin: 'RAHASIA-PIN', kodes: 'RAHASIA-MULTI' },
  });
  const hay = entrySearchHaystack(e, defs).join('|');

  it('memuat nomor rekening, alamat publik, jaringan, telepon, dan field kustom biasa', () => {
    for (const s of ['1234567890', '0xPUBLIK', 'Arbitrum', 'Solana', 'SoLPublik', '0811', '0812-CUSTOM', 'Bank Mandiri', 'budi']) {
      expect(hay, s).toContain(s);
    }
  });
  it('TIDAK PERNAH memuat rahasia (password, wifi, kartu, CVV, wallet pw, seed, kode cadangan, kustom password/multi)', () => {
    expect(hay).not.toMatch(/RAHASIA|4111111111111111|737/);
  });
  it('entryMatchesQuery: tanpa membedakan huruf besar/kecil; q kosong = cocok; rahasia tidak ditemukan', () => {
    expect(entryMatchesQuery(e, '1234567', defs)).toBe(true);
    expect(entryMatchesQuery(e, '0812-custom', defs)).toBe(true);
    expect(entryMatchesQuery(e, 'solana', defs)).toBe(true);
    expect(entryMatchesQuery(e, '', defs)).toBe(true);
    expect(entryMatchesQuery(e, 'rahasia', defs)).toBe(false);
    expect(entryMatchesQuery(e, '4111', defs)).toBe(false);
  });
});
