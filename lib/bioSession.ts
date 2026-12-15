/**
 * lib/bioSession.ts — Aurum Vault v2.3.1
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
 */
import { lsGet, lsRemove, LS_BIO_CRED_ID, LS_BIO_SESSION, SS_MASTER_PW } from '@/lib/storage';

let secret: string | null = null;

/** Simpan master password di memori untuk pembukaan lewat sidik jari. String kosong dianggap tidak ada. */
export function setBioSession(masterPw: string): void {
  secret = masterPw ? masterPw : null;
}

/** Master password sesi ini, atau null bila belum ada (mis. setelah halaman dimuat ulang). */
export function getBioSession(): string | null {
  return secret;
}

/** Hapus sesi biometrik dari memori. */
export function clearBioSessionMemory(): void {
  secret = null;
}

/**
 * Buang sisa master password yang ditulis versi lama: sessionStorage `vault_ss_mpw` (polos) dan localStorage
 * `vault_bio_sess` (XOR). Konstanta kunci di lib/storage.ts DEPRECATED — dipertahankan hanya agar sisa ini bisa
 * dihapus (storage.ts beku, dijaga hash di dataCompat.test.ts, sehingga fungsi ini tinggal di sini).
 * Idempoten; tidak pernah melempar galat.
 */
export function purgeLegacySessionSecrets(): void {
  if (typeof window === 'undefined') return;
  lsRemove(LS_BIO_SESSION);
  try { sessionStorage.removeItem(SS_MASTER_PW); } catch { /* abaikan */ }
}

/**
 * Dipanggil setiap vault berhasil dibuka (PIN, password, recovery, sidik jari, setup): menyimpan master password
 * di memori HANYA bila sidik jari memang sudah didaftarkan — tanpa registrasi tidak ada alasan menahannya.
 */
export function rememberForBiometric(masterPw: string): void {
  if (lsGet(LS_BIO_CRED_ID)) setBioSession(masterPw);
}
