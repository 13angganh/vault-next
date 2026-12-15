/**
 * lib/__tests__/exportPdf.test.ts — Vault Next
 *
 * v1.7.0: README (bagian "Bug fix: fitur Export PDF crash total")
 * mengklaim "Diverifikasi dengan test yang men-spy PDFPage.drawText:
 * seed phrase 24 kata dan wallet address panjang tertulis lengkap tanpa
 * '…'" — tapi audit Aug 2026 menemukan tidak ada file test untuk
 * lib/exportPdf.ts sama sekali. Klaim itu tidak berdasar (pola yang sama
 * dengan temuan EntryForm.test.tsx). Test ini menutup celahnya secara
 * nyata dengan men-spy PDFPage.prototype.drawText persis seperti yang
 * diklaim, memverifikasi kedua fix di changelog v1.6.1:
 *
 * 1. Karakter '⚠'/'★' tidak lagi dikirim ke drawText (diganti '!'/'[FAV]')
 *    — StandardFonts WinAnsi encoding pdf-lib tidak bisa encode keduanya.
 * 2. Value panjang (seed phrase 24 kata, wallet address) tidak lagi
 *    dipotong diam-diam dengan '…' — di-wrap ke beberapa baris dan
 *    muncul UTUH di gabungan semua teks yang ditulis ke halaman.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PDFPage } from 'pdf-lib';
import { exportVaultPdf, entryPdfPairs } from '../exportPdf';
import type { VaultEntry } from '../types';

// exportVaultPdf memicu download file sungguhan (createElement('a'), click()).
// jsdom mendukung URL.createObjectURL/revokeObjectURL secara native, tapi
// kita tetap perlu mencegah a.click() benar-benar menavigasi/error di jsdom.
beforeEach(() => {
  HTMLAnchorElement.prototype.click = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const seedPhrase24Kata = Array.from({ length: 24 }, (_, i) => `katasandi${i + 1}`);
const walletAddressPanjang = '0x' + 'a1b2c3d4e5f6'.repeat(8); // 98 karakter, > batas truncation lama (90)

const dummyEntry: VaultEntry = {
  id: 'e1',
  cat: 'crypto',
  name: 'Dompet Utama',
  fav: true,
  seedPhrase: seedPhrase24Kata,
  walletAddr: walletAddressPanjang,
};

async function captureAllDrawnText(vault: VaultEntry[], extra: Partial<Parameters<typeof exportVaultPdf>[0]> = {}): Promise<string[]> {
  const drawnTexts: string[] = [];
  const spy = vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (
    this: PDFPage,
    text: string,
  ) {
    drawnTexts.push(text);
    return undefined as unknown as void;
  });

  await exportVaultPdf({ vault, customCats: [], appVersion: '1.7.0', ...extra });

  spy.mockRestore();
  return drawnTexts;
}

describe('exportPdf — karakter yang tidak bisa di-encode WinAnsi (v1.6.1 fix, dibuktikan v1.7.0)', () => {
  it('tidak pernah mengirim karakter ⚠ ke drawText — cover page pakai "!" sebagai gantinya', async () => {
    const drawnTexts = await captureAllDrawnText([]);
    const gabungan = drawnTexts.join('');

    expect(gabungan).not.toContain('⚠');
    expect(gabungan).toContain('!  DOKUMEN SENSITIF');
  });

  it('tidak pernah mengirim karakter ★ ke drawText — entri favorit pakai "[FAV]" sebagai gantinya', async () => {
    const drawnTexts = await captureAllDrawnText([dummyEntry]);
    const gabungan = drawnTexts.join('');

    expect(gabungan).not.toContain('★');
    expect(gabungan).toContain('[FAV]');
  });
});

describe('exportPdf — wrapping value panjang, bukan truncation (v1.6.1 fix, dibuktikan v1.7.0)', () => {
  it('seed phrase 24 kata tertulis LENGKAP tanpa "…" — digabung dari beberapa baris hasil wrap', async () => {
    const drawnTexts = await captureAllDrawnText([dummyEntry]);
    const gabungan = drawnTexts.join(' ');

    // Value asli, sebelum wrap, pasti > 90 karakter (batas truncation lama)
    const seedAsli = seedPhrase24Kata.join(' ');
    expect(seedAsli.length).toBeGreaterThan(90);

    // Tidak ada elipsis truncation di manapun
    expect(gabungan).not.toContain('…');

    // Setiap kata dari seed phrase harus muncul utuh di suatu tempat —
    // kalau masih dipotong dengan slice(0,90), kata-kata terakhir
    // (index tinggi) akan hilang total dari output.
    for (const kata of seedPhrase24Kata) {
      expect(gabungan).toContain(kata);
    }
  });

  it('wallet address panjang tertulis LENGKAP tanpa "…"', async () => {
    const drawnTexts = await captureAllDrawnText([dummyEntry]);
    const gabungan = drawnTexts.join('');

    expect(walletAddressPanjang.length).toBeGreaterThan(90); // > batas truncation lama
    expect(gabungan).not.toContain('…');

    // Digabung dari fragmen wrap (wrapText memecah per-karakter untuk
    // field mono seperti wallet address, tanpa spasi pemisah) harus
    // memuat keseluruhan address sebagai substring berurutan.
    expect(gabungan).toContain(walletAddressPanjang);
  });
});

/* ───────── v2.3.0: ekspor tidak lagi gagal total & mencakup field yang dulu tak tercetak ───────── */
describe('exportPdf — teks pengguna yang tak bisa di-encode WinAnsi tidak lagi menggagalkan seluruh ekspor (v2.3.0)', () => {
  const entri = (o: Partial<VaultEntry>): VaultEntry => ({ id: 'x', cat: 'lainnya', name: 'Uji', fav: false, ...o });
  const bukanWinAnsi = /[^\u0020-\u007E\u00A0-\u00FF\u20AC\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u2122\u0160\u0161\u017D\u017E\u0152\u0153\u0178\u0192\u02C6\u02DC\u2020\u2021\u2030\u2039\u203A\u201A\u201E]/;

  it('catatan multibaris + emoji + aksara Arab: ekspor selesai (dulu melempar galat WinAnsi), baris baru jadi spasi', async () => {
    const hasil = await captureAllDrawnText([entri({ name: 'Nama 😀 سلام', note: 'baris-satu\nbaris-dua\tTAB 😀' })]);
    const gabungan = hasil.join(' ');
    expect(gabungan).toContain('baris-satu');
    expect(gabungan).toContain('baris-dua');
    expect(gabungan).toContain('Nama ? ???');
    for (const t of hasil) expect(t, `teks tercetak: ${t}`).not.toMatch(bukanWinAnsi);
    expect(hasil.some((t) => /[\r\n\t]/.test(t))).toBe(false);
  });

  it('catatan panjang (> 200 karakter) tercetak UTUH — dulu dipotong diam-diam di 200 karakter', async () => {
    const panjang = Array.from({ length: 120 }, (_, i) => `kata${i}`).join(' ') + ' PENANDA-AKHIR';
    expect(panjang.length).toBeGreaterThan(600);
    const gabungan = (await captureAllDrawnText([entri({ note: panjang })])).join(' ');
    expect(gabungan).toContain('kata0');
    expect(gabungan).toContain('kata119');
    expect(gabungan).toContain('PENANDA-AKHIR');
  });

  it('No. Rekening bank tercetak dengan labelnya', async () => {
    const gabungan = (await captureAllDrawnText([entri({ cat: 'bank', bankAccountNo: '1234567890' })])).join('|');
    expect(gabungan).toContain('No. Rekening:');
    expect(gabungan).toContain('1234567890');
  });

  it('2FA email, alamat per jaringan crypto, dan field kustom tercetak (berlabel dari definisi kategori)', async () => {
    const hasil = await captureAllDrawnText(
      [
        entri({ id: 'a', cat: 'email', name: 'Gmail', twoFAEnabled: true, twoFAPhone: '0899111', twoFARecoveryEmail: 'pulih@x.id', twoFABackupCodes: ['KODE-1', 'KODE-2'] }),
        entri({ id: 'b', cat: 'crypto', name: 'Dompet', walletNetworks: [{ id: 'n', network: 'Solana', addresses: ['SoLAlamat1'] }] }),
        entri({ id: 'c', cat: 'lainnya', name: 'Klub', customFields: { nohp: '0812-7777' } }),
      ],
      { fieldDefsFor: (cat) => (cat === 'lainnya' ? [{ key: 'nohp', label: 'Nomor HP', isCustom: true }] : []) },
    );
    const g = hasil.join('|');
    for (const s of ['Verifikasi 2 Langkah:', 'Aktif', 'Nomor Telepon Pemulihan:', '0899111', 'Email Pemulihan:', 'pulih@x.id', 'Kode Cadangan:', 'KODE-1', 'KODE-2', 'Solana:', 'SoLAlamat1', 'Nomor HP:', '0812-7777']) {
      expect(g, s).toContain(s);
    }
  });

  it('tanpa fieldDefsFor, field kustom tidak tercetak tetapi ekspor tetap berjalan', async () => {
    const g = (await captureAllDrawnText([entri({ customFields: { nohp: '0812-7777' } })])).join('|');
    expect(g).not.toContain('0812-7777');
  });
});

describe('exportPdf — opsi tanpa field rahasia (v2.3.3, temuan audit #6)', () => {
  const lengkap: VaultEntry = {
    id: 'e2', cat: 'crypto', name: 'Dompet', fav: false,
    user: 'budi', pass: 'PasswordRahasia1', url: 'https://contoh.id', note: 'catatan biasa',
    walletAddr: '0xALAMATPUBLIK', walletPw: 'PwDompetRahasia', seedPhrase: ['alfa', 'bravo', 'charlie'],
    cardNo: '4111111111111111', cardCVV: '987', wifiPass: 'WifiRahasia',
    bankAccountNo: '1234567890',
  };

  it('entryPdfPairs bawaan memuat semua field, termasuk yang rahasia (perilaku lama tidak berubah)', () => {
    const label = entryPdfPairs(lengkap).map(([l]) => l);
    for (const l of ['Password', 'Wallet PW', 'Seed', 'No. Kartu', 'CVV', 'WiFi Pass']) expect(label).toContain(l);
  });

  it('entryPdfPairs(excludeSecrets) membuang HANYA field rahasia; alamat wallet, rekening, username, URL, catatan tetap', () => {
    const pairs = entryPdfPairs(lengkap, [], true);
    const label = pairs.map(([l]) => l);
    for (const l of ['Password', 'Wallet PW', 'Seed', 'No. Kartu', 'CVV', 'WiFi Pass']) expect(label).not.toContain(l);
    for (const l of ['Username', 'URL', 'Catatan', 'Wallet', 'No. Rekening']) expect(label).toContain(l);
  });

  it('exportVaultPdf({ excludeSecrets }) tidak menulis satu pun nilai rahasia ke halaman; tanpa opsi, semuanya tertulis', async () => {
    const aman = (await captureAllDrawnText([lengkap], { excludeSecrets: true })).join(' ');
    for (const r of ['PasswordRahasia1', 'PwDompetRahasia', 'alfa', '4111111111111111', '987', 'WifiRahasia']) expect(aman).not.toContain(r);
    expect(aman).toContain('0xALAMATPUBLIK');
    expect(aman).toContain('TIDAK disertakan');

    const penuh = (await captureAllDrawnText([lengkap])).join(' ');
    for (const r of ['PasswordRahasia1', 'PwDompetRahasia', 'alfa', '4111111111111111', 'WifiRahasia']) expect(penuh).toContain(r);
    expect(penuh).toContain('Hapus setelah dipakai');
  });
});
