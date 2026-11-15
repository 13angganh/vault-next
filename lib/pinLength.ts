/**
 * Panjang PIN — TETAP 6 digit (v2.1.0). Tidak ada pilihan panjang dan tidak dibaca dari
 * penyimpanan: layar login selalu menampilkan 6 titik dan mengirim otomatis di digit ke-6,
 * Pengaturan hanya menerima 6 digit.
 *
 * Kunci lama `vault_pin_len` (v2.0.0, nilai "4"/"6") tidak lagi dibaca. `clearPinLength`
 * hanya membersihkan sisa kunci itu saat PIN dihapus / vault direset (tanpa migrasi data).
 */
export const PIN_LENGTH = 6;
const LEGACY_KEY = 'vault_pin_len';

export function clearPinLength(): void {
  try { localStorage.removeItem(LEGACY_KEY); } catch { /* abaikan */ }
}
