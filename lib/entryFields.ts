/**
 * lib/entryFields.ts — Aurum Vault v2.3.0
 *
 * SATU sumber kebenaran untuk field entri yang TIDAK ada di tata letak kartu yang di-hardcode, dipakai bersama oleh
 * kartu (EntryCard), pencarian (VaultListView), dan ekspor PDF (exportPdf).
 *
 * LATAR BELAKANG (temuan audit v2.3.0). Sejak v1.10.0 form menyimpan field berikut, tetapi kartu, pencarian, dan ekspor
 * PDF tidak pernah membacanya — data tampak "hilang" di luar form Edit dan tidak ikut backup PDF:
 *   - bankAccountNo (No. Rekening, v1.10.2)
 *   - customFields  (field kustom dari Pengaturan > Edit Kategori, v1.10.0)
 *   - walletNetworks (jaringan + beberapa alamat per jaringan, kategori Crypto, v1.10.3)
 *   - twoFA*        (Verifikasi 2 Langkah kategori Email: telepon/email pemulihan, kode cadangan, 5 opsi v1.10.2)
 *
 * MODUL INI MURNI (tanpa React/DOM/store) agar mudah diuji. Definisi field (label/tipe) dilewatkan pemanggil
 * (hasil getFieldsForCat di EntryForm) lewat tipe struktural FieldDefLike — lib tidak boleh mengimpor components.
 */
import type { VaultEntry } from '@/lib/types';

/** Bentuk minimal dari FieldDef (EntryForm) yang dibutuhkan modul ini. */
export interface FieldDefLike {
  key: string;
  label: string;
  type?: string;
  sensitive?: boolean;
  isCustom?: boolean;
}

/** Satu baris tampilan tambahan pada kartu / PDF. */
export interface ExtraRow {
  /** id stabil untuk key React */
  id: string;
  label: string;
  value: string;
  /** disamarkan sampai tombol mata ditekan; tombol salin memakai kebijakan "sensitif" (clipboard dibersihkan otomatis) */
  sensitive: boolean;
  mono: boolean;
  /** nilai berisi beberapa baris (kode cadangan, field bertipe multi/textarea) */
  multiline: boolean;
  /** false untuk ringkasan murni (mis. "Aktif · Video Selfie") yang tak berguna disalin */
  copyable: boolean;
}

const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

const row = (id: string, label: string, value: string, o: Partial<ExtraRow> = {}): ExtraRow => ({
  id, label, value, sensitive: false, mono: false, multiline: false, copyable: true, ...o,
});

/** Verifikasi 2 Langkah (kategori Email) — hanya bila toggle aktif, sama seperti form yang menyembunyikan bagian ini bila mati. */
function twoFARows(e: VaultEntry): ExtraRow[] {
  if (e.cat !== 'email' || !e.twoFAEnabled) return [];
  const rows: ExtraRow[] = [];
  const aktif = ['Aktif'];
  if (e.twoFAVideoSelfie) aktif.push('Video Selfie');
  if (e.twoFAAuthenticatorApp) aktif.push('Authenticator App');
  if (e.twoFAGoogleCommand) aktif.push('Perintah Google');
  rows.push(row('2fa-status', 'Verifikasi 2 Langkah', aktif.join(' · '), { copyable: false }));
  const primary = clean(e.twoFAPrimaryPhone);
  if (primary) rows.push(row('2fa-primary', 'Nomor Telepon Verifikasi 2 Langkah', primary, { mono: true }));
  const phone = clean(e.twoFAPhone);
  if (phone) rows.push(row('2fa-phone', 'Nomor Telepon Pemulihan', phone, { mono: true }));
  const mail = clean(e.twoFARecoveryEmail);
  if (mail) rows.push(row('2fa-mail', 'Email Pemulihan', mail));
  const key = clean(e.twoFASecurityKey);
  if (key) rows.push(row('2fa-key', 'Kunci Sandi & Kunci Keamanan', key));
  const dev = clean(e.twoFAGoogleCommandDevice);
  if (e.twoFAGoogleCommand && dev) rows.push(row('2fa-device', 'Perangkat Perintah Google', dev));
  const codes = (e.twoFABackupCodes ?? []).map(clean).filter(Boolean);
  if (codes.length) rows.push(row('2fa-codes', 'Kode Cadangan', codes.join('\n'), { sensitive: true, mono: true, multiline: true }));
  return rows;
}

/** Jaringan + alamat (kategori Crypto): satu baris per alamat agar tiap alamat bisa disalin sendiri. */
function networkRows(e: VaultEntry): ExtraRow[] {
  if (e.cat !== 'crypto') return [];
  const rows: ExtraRow[] = [];
  for (const net of e.walletNetworks ?? []) {
    const addrs = (net.addresses ?? []).map(clean).filter(Boolean);
    const name = clean(net.network) || 'Jaringan';
    addrs.forEach((a, i) => rows.push(row(`net-${net.id}-${i}`, addrs.length > 1 ? `${name} ${i + 1}` : name, a, { mono: true })));
  }
  return rows;
}

/** Field kustom (Pengaturan > Edit Kategori): hanya definisi isCustom, nilai dari entry.customFields[key]. */
function customRows(e: VaultEntry, defs: FieldDefLike[]): ExtraRow[] {
  const rows: ExtraRow[] = [];
  for (const d of defs) {
    if (!d.isCustom) continue;
    const v = clean(e.customFields?.[d.key]);
    if (!v) continue;
    const secret = d.sensitive === true || d.type === 'password';
    rows.push(row(`cf-${d.key}`, d.label, v, {
      sensitive: secret,
      mono: secret || d.type === 'multi',
      multiline: d.type === 'multi' || d.type === 'textarea' || v.includes('\n'),
    }));
  }
  return rows;
}

/**
 * Baris tambahan untuk kartu & PDF, berurutan: 2FA → jaringan crypto → field kustom.
 * (No. Rekening ditangani langsung di kartu/PDF karena posisinya spesifik.)
 */
export function extraEntryRows(e: VaultEntry, defs: FieldDefLike[]): ExtraRow[] {
  return [...twoFARows(e), ...networkRows(e), ...customRows(e, defs)];
}

/**
 * Seluruh teks yang boleh dicari. TIDAK pernah memuat rahasia: password, Wi-Fi pass, nomor kartu, CVV, PIN, password
 * wallet, seed phrase, kode cadangan, dan field kustom bertipe password. Field kustom bertipe multi juga dikecualikan
 * (biasanya kode/kunci). Alamat wallet publik dan nomor rekening boleh dicari (dipakai mencocokkan "yang mana").
 */
export function entrySearchHaystack(e: VaultEntry, defs: FieldDefLike[]): string[] {
  const out: unknown[] = [
    e.name, e.user, e.url, e.note, e.wifiSSID, e.cardHolder, e.emailAddr,
    e.bankAccountNo, e.walletAddr, e.network,
    e.twoFAPhone, e.twoFAPrimaryPhone, e.twoFARecoveryEmail,
  ];
  for (const net of e.walletNetworks ?? []) {
    out.push(net.network);
    for (const a of net.addresses ?? []) out.push(a);
  }
  for (const d of defs) {
    if (!d.isCustom || d.sensitive === true || d.type === 'password' || d.type === 'multi') continue;
    out.push(e.customFields?.[d.key]);
  }
  return out.map(clean).filter(Boolean);
}

/** true bila q (sudah huruf kecil & di-trim) ada di salah satu teks yang boleh dicari. */
export function entryMatchesQuery(e: VaultEntry, q: string, defs: FieldDefLike[]): boolean {
  if (!q) return true;
  return entrySearchHaystack(e, defs).some((s) => s.toLowerCase().includes(q));
}
