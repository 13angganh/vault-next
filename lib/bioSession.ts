/**
 * lib/bioSession.ts — Aurum Vault v2.3.1 (diperbarui v2.4.0)
 *
 * Sesi biometrik HANYA DI MEMORI.
 *
 * LATAR BELAKANG (temuan keamanan kritis). Sebelum v2.3.1 master password ditulis ke sessionStorage (polos) pada
 * setiap pembukaan vault, dan — bila sidik jari didaftarkan — ke localStorage (`vault_bio_sess`) hanya di-XOR
 * dengan `vault_bio_cred` yang tersimpan persis di sebelahnya. Akibatnya enkripsi AES-256-GCM tak berarti bagi
 * siapa pun yang dapat membaca penyimpanan browser (cadangan perangkat, malware, ekstensi, forensik, XSS):
 * `vault_data` + `vault_bio_cred` + `vault_bio_sess` = master password = seluruh isi vault. Verifikasi WebAuthn
 * pun hanya penghalang tampilan; hasil assertion-nya tidak dipakai untuk membuka apa pun.
 *
 * KEBIJAKAN BARU
 *  - Master password untuk biometrik hanya disimpan di variabel modul ini (heap halaman). Tidak pernah masuk
 *    localStorage/sessionStorage/IndexedDB, sehingga tidak ada di salinan penyimpanan mana pun.
 *  - Hilang otomatis saat tab/PWA ditutup atau dimuat ulang. Setelah itu sidik jari baru aktif lagi sesudah
 *    pengguna masuk sekali dengan PIN atau master password.
 *  - Sengaja TIDAK dihapus oleh lock()/auto-lock: sidik jari tetap dapat membuka kembali vault yang terkunci
 *    otomatis selama halaman yang sama masih terbuka (userVerification: 'required' tetap diminta OS).
 *    Bandingkan dengan store.masterPw yang dikosongkan saat lock.
 *  - Dihapus saat registrasi sidik jari dihapus dari Pengaturan (clearBioSession).
 *
 * v2.4.0: sesi memori ini tetap ada dan tetap jalur pertama. Di atasnya, bila perangkat mendukung WebAuthn PRF,
 * master password juga dapat disegel di `vault_bio_sess` sebagai blob terenkripsi (lib/bioPrf.ts) sehingga sidik jari
 * bisa membuka vault setelah aplikasi ditutup. Master password polos tetap TIDAK PERNAH ditulis ke storage.
 */
import { lsGet, lsRemove, LS_BIO_CRED_ID, LS_BIO_SESSION, SS_MASTER_PW } from '@/lib/storage';
import { isPrfBlob } from '@/lib/bioPrf';

/**
 * v2.5.0 (audit v2.4.0 #26): umur maksimum sesi buka-cepat di memori (PIN sesi dan sesi sidik jari). Dulu sesi bertahan
 * selama halaman terbuka — di laptop bisa berhari-hari — sehingga vault yang terkunci otomatis hanya dilindungi PIN
 * 6 digit yang blob-nya ada di memori. Setelah batas ini pengguna masuk lagi dengan master password (atau sidik jari
 * permanen/PRF, yang tidak memakai sesi memori). Dihitung sejak sesi DIBUAT, bukan sejak dipakai terakhir.
 */
export const QUICK_UNLOCK_MAX_AGE_MS = 12 * 60 * 60 * 1000;

let secret: string | null = null;
let createdAt = 0;

/**
 * Simpan master password di memori untuk pembukaan lewat sidik jari. String kosong dianggap tidak ada.
 * Menyetel ulang password yang SAMA tidak memperpanjang umur sesi (dipanggil setiap unlock, termasuk lewat PIN/sidik jari).
 */
export function setBioSession(masterPw: string, now = Date.now()): void {
  if (!masterPw) { secret = null; createdAt = 0; return; }
  if (secret !== masterPw || isExpired(now)) createdAt = now;
  secret = masterPw;
}

function isExpired(now: number): boolean {
  return secret !== null && now - createdAt >= QUICK_UNLOCK_MAX_AGE_MS;
}

/** Master password sesi ini, atau null bila belum ada (mis. setelah halaman dimuat ulang) atau sudah kedaluwarsa. */
export function getBioSession(now = Date.now()): string | null {
  if (isExpired(now)) { secret = null; createdAt = 0; }
  return secret;
}

/** Hapus sesi biometrik dari memori. */
export function clearBioSessionMemory(): void {
  secret = null;
  createdAt = 0;
}

/**
 * Buang sisa master password yang ditulis versi lama: sessionStorage `vault_ss_mpw` (polos) dan localStorage
 * `vault_bio_sess` berformat lama (XOR). Konstanta kunci di lib/storage.ts DEPRECATED — dipertahankan hanya agar sisa ini
 * bisa dihapus (storage.ts beku, dijaga hash di dataCompat.test.ts, sehingga fungsi ini tinggal di sini).
 *
 * v2.4.0: kunci `vault_bio_sess` dipakai ulang untuk blob "sidik jari permanen" (lib/bioPrf.ts): AES-256-GCM dengan
 * kunci turunan keluaran WebAuthn PRF. Blob v2 yang bentuknya sah (JSON object, v === 2, salt/iv/ct/cred bertipe string)
 * TERTAHAN — itu inti fitur, termasuk saat lock(); apa pun selain itu (XOR lama, string acak, JSON lain, blob rusak)
 * tetap dibuang. `sessionStorage[SS_MASTER_PW]` SELALU dibuang.
 * Idempoten; tidak pernah melempar galat.
 */
export function purgeLegacySessionSecrets(): void {
  if (typeof window === 'undefined') return;
  try {
    if (!isPrfBlob(lsGet(LS_BIO_SESSION))) lsRemove(LS_BIO_SESSION);
  } catch { /* abaikan */ }
  try { sessionStorage.removeItem(SS_MASTER_PW); } catch { /* abaikan */ }
}

/**
 * Dipanggil setiap vault berhasil dibuka (PIN, password, recovery, sidik jari, setup): menyimpan master password
 * di memori HANYA bila sidik jari memang sudah didaftarkan — tanpa registrasi tidak ada alasan menahannya.
 */
export function rememberForBiometric(masterPw: string): void {
  if (lsGet(LS_BIO_CRED_ID)) setBioSession(masterPw);
}
