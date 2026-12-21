/**
 * lib/constants.ts — Aurum Vault (nama lama: Vault Next)
 * Konstanta aplikasi yang tersebar di berbagai file.
 * Import dari sini untuk konsistensi.
 */

/** Nama aplikasi */
export const APP_NAME = 'Aurum Vault';
export const APP_TAGLINE = 'Pengelola kata sandi offline';

/** Versi aplikasi — sync dengan package.json
 *
 * Konvensi versioning:
 *  MAJOR (x.0.0) → perubahan arsitektur/breaking: ganti format data, ganti crypto engine, refactor besar
 *  MINOR (0.x.0) → fitur baru, UI/UX upgrade signifikan, multi-bug fix
 *  PATCH (0.0.x) → hotfix satu bug spesifik
 *
 * WAJIB update di DUA tempat secara bersamaan:
 *  1. File ini (APP_VERSION)
 *  2. package.json ("version")
 * Lalu jalankan `npm run sw-version` (otomatis juga saat `npm run build` lewat prebuild)
 * agar CACHE_VER di public/sw.js ikut sinkron; swVersion.test.ts menjaganya.
 *
 * 2.0.0 = MAJOR karena redesain total (merek Aurum Vault), BUKAN karena format data:
 * skema data, kripto, kunci penyimpanan, dan format backup .vault sama dengan v1.11.0
 * sehingga pengguna dan backup lama tetap berfungsi (lihat CHANGELOG.md).
 *
 * 2.1.0 = MINOR: PIN tetap 6 digit (tanpa tombol Buka), layar PIN tanpa scroll, +31 logo brand,
 * teks petunjuk umum dihapus. Data, kripto, kunci penyimpanan, dan format backup tidak berubah.
 *
 * 2.2.0 = MINOR: kartu Bank menampilkan No. Rekening (bankAccountNo) di atas Username agar siap salin, +24 logo brand
 * (186 → 210; Mobile Legends dan Clash of Clans diganti logo asli). Kartu hanya MEMBACA field yang sudah tersimpan sejak
 * v1.10.2: data, kripto, kunci penyimpanan, dan format backup tidak berubah.
 *
 * 2.3.0 = MINOR: perbaikan "data tersimpan tetapi tak terlihat" (field kustom, 2FA email, alamat per jaringan crypto, No.
 * Rekening kini tampil di kartu, dapat dicari, dan ikut ekspor PDF), ekspor PDF tidak lagi gagal total untuk catatan
 * multibaris/emoji/aksara non-Latin, clipboard dibersihkan otomatis untuk data rahasia, tombol Pasang aplikasi, alias &
 * saran logo, dan impor CSV. Skema VaultEntry, kripto, kunci penyimpanan, dan format backup TIDAK berubah.
 *
 * 2.3.1 = PATCH (keamanan, 3 temuan kritis audit v2.3.0): master password tidak lagi ditulis ke sessionStorage/localStorage
 * (sesi sidik jari hanya di memori), hash PIN (sha256) dan hash recovery phrase dihapus dari penyimpanan, dan sisa rahasia
 * lama dibersihkan otomatis saat aplikasi dimuat. Skema VaultEntry, kripto, kunci penyimpanan, dan format backup TIDAK berubah.
 *
 * 2.3.2 = PATCH (keamanan, lanjutan temuan kritis 2): PIN tidak lagi disimpan di disk (hanya memori sesi; `vault_pin` hanya penanda
 * {"session":true}). Setelah aplikasi ditutup/dimuat ulang masuk dengan master password lalu PIN diatur lagi. Skema, kripto, kunci
 * penyimpanan, dan format backup TIDAK berubah.
 *
 * 2.3.3 = PATCH (keamanan, temuan tinggi #4–#7 AUDIT-v2.3.0.md): "Vault baru" tak lagi menimpa vault tanpa konfirmasi ketik HAPUS, DetailView/
 * PasswordGenerator/teks sinkron menyalin lewat lib/clipboard (data rahasia dibersihkan otomatis), ekspor PDF wajib konfirmasi + opsi
 * tanpa field rahasia, master password vault BARU minimal 12 karakter. Skema, kripto, kunci penyimpanan, dan format backup TIDAK berubah.
 *
 * 2.3.5 = PATCH (temuan rendah #13–#16 AUDIT-v2.3.0.md): dua dependensi transitif rentan dinaikkan (npm audit bersih), fitur "Ubah master
 * password" (re-enkripsi atomik, PIN/biometrik sesi direset), "Hapus semua data" di Pengaturan (wipeAllVaultData, menutup celah
 * vault_networks), throttle aktivitas auto-lock + selector sempit di app/page.tsx. Skema, kripto, kunci penyimpanan, dan format
 * backup TIDAK berubah.
 *
 * 2.4.0 = MINOR (fitur): "sidik jari permanen" lewat WebAuthn PRF (lib/bioPrf.ts) — di perangkat yang mendukungnya sidik jari dapat membuka vault
 * setelah aplikasi ditutup dan dibuka lagi. Master password disegel AES-256-GCM dengan kunci turunan rahasia chip keamanan (tidak pernah
 * disimpan) di kunci lama `vault_bio_sess` (blob v2); tanpa dukungan PRF perilaku v2.3.5 (sesi di memori) tetap. PIN tidak berubah. Skema
 * VaultEntry, kripto (lib/crypto.ts), daftar kunci penyimpanan, dan format backup .vault TIDAK berubah.
 *
 * 2.5.0 = MINOR (keamanan, seluruh temuan AUDIT-v2.4.0.md #17–#33): frasa pemulihan 12 kata + "Frasa pemulihan" di Pengaturan (frasa
 * baru tanpa vault baru) + kuis verifikasi; verifikasi ulang untuk tampil/salin seed, ekspor, entri terkunci (dengan batas percobaan);
 * auto-lock maks 1 jam; umur sesi PIN/sidik jari 12 jam + "Kunci penuh"; kebijakan master password; input seed tersamar + cek BIP-39;
 * kategori/jaringan kustom hanya di vault terenkripsi (migrasi otomatis); penyimpanan permanen + peringatan iOS; pembaruan aplikasi
 * atas persetujuan (sw.js cache-first, tanpa skipWaiting otomatis) + ID build; CSP/Permissions-Policy/COOP; tanpa terjemahan halaman;
 * pelindung privasi saat ke latar. Format kripto (lib/crypto.ts), daftar kunci penyimpanan, dan format backup .vault TIDAK berubah;
 * frasa 5 kata lama tetap memulihkan.
 *
 * 2.5.1 = PATCH (kerapian tata letak, tanpa perubahan data/kripto): baris aksi seragam di semua sheet Pengaturan (footer menempel,
 * tombol tunggal selebar penuh, [sekunder | utama]), panel Frasa pemulihan & Ubah master password dirapikan, Kelola kategori tidak
 * lagi melebar melewati layar (tombol kustom terlihat tanpa geser), checkbox/kolom frasa/nama kategori terpotong diperbaiki,
 * Permissions-Policy tanpa direktif `bluetooth` yang tak dikenali.
 *
 * 2.5.2 = PATCH (pemeliharaan): Next.js 16.4.6 → 16.5.3 (stabil terbaru; hanya `next` dan `eslint-config-next` yang naik, React/TypeScript/
 * ESLint tidak berubah). Tanpa perubahan kode aplikasi, data, kripto, atau format backup.
 *
 * ZIP rilis diberi nama: aurum-vault-v{APP_VERSION}.zip (folder akar di dalam zip
 * tetap vault-next-main/ karena nama repo GitHub tetap vault-next).
 */
export const APP_VERSION = '2.5.2';

/** v2.3.3: panjang minimum master password (vault baru dan, sejak v2.3.5, saat mengubah master password). */
export const MIN_MASTER_PW_LENGTH = 12;

/** Auto-lock default timeout (menit) */
export const AUTO_LOCK_DEFAULT_MIN = 5;

/**
 * Auto-lock options — nilai dalam MENIT, sesuai unit yang dipakai store (autoLockMinutes).
 * Jangan gunakan AUTO_LOCK_DEFAULT_MS untuk ini — unit berbeda.
 */
export const AUTOLOCK_OPTIONS_MIN = [
  // v2.5.0 (audit v2.4.0 #18): opsi "Nonaktif" dihapus — vault berisi seed phrase yang tidak pernah terkunci membuat
  // siapa pun yang memegang perangkat bisa mengambil semuanya. Batas terlama 1 jam.
  { label: '1 menit',   value: 1  },
  { label: '5 menit',   value: 5  },
  { label: '10 menit',  value: 10 },
  { label: '30 menit',  value: 30 },
  { label: '1 jam',     value: 60 },
] as const;

/** Batas terlama auto-lock (menit). */
export const AUTOLOCK_MAX_MIN = 60;

/**
 * Nilai auto-lock yang sah. Nilai lama "Nonaktif" (0), negatif, atau di atas batas → 1 jam (paling dekat dengan maksud
 * pengguna yang dulu mematikannya); nilai lain di antara opsi dibulatkan ke opsi terdekat di atasnya.
 */
export function normalizeAutoLockMinutes(m: number): number {
  if (!Number.isFinite(m) || m <= 0 || m > AUTOLOCK_MAX_MIN) return AUTOLOCK_MAX_MIN;
  const opt = AUTOLOCK_OPTIONS_MIN.find((o) => o.value >= m);
  return opt ? opt.value : AUTOLOCK_MAX_MIN;
}

/** @deprecated Gunakan AUTOLOCK_OPTIONS_MIN. AUTO_LOCK_OPTIONS memakai ms (berbeda unit dari store). */
export const AUTO_LOCK_DEFAULT_MS = 5 * 60 * 1000; // 5 menit dalam ms

/** Backup reminder interval (ms) — 24 jam */
export const BACKUP_REMINDER_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Minimum password length */
export const MIN_PASSWORD_LENGTH = 8;

/** Maximum seed phrase words */
export const SEED_PHRASE_WORD_COUNT = 24;

/** LocalStorage keys prefix */
export const STORAGE_PREFIX = 'vault_';

/** Z-index tokens — gunakan ini, jangan hardcode angka di CSS/TSX */
export const Z = {
  base:     0,
  content:  10,
  sticky:   100,
  sidebar:  200,
  dropdown: 300,
  modal:    400,
  toast:    500,
  top:      9999,
} as const;
