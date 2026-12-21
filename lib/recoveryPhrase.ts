import { WORDLIST } from '@/lib/wordlist';

/**
 * Jumlah kata recovery phrase (digenerate otomatis, tidak boleh diketik user).
 * v2.5.0 (audit #20): 5 → 12 kata. 5 kata = 55 bit; blob `encMasterBySeed` tersimpan polos di `vault_meta`, sehingga
 * penyalin penyimpanan cukup menebak frasa — berapa pun kuatnya master password. 12 kata = 132 bit (setara dompet BIP-39).
 * Frasa 5 kata lama tetap berlaku (pemulihan tidak bergantung pada jumlah kata); pengguna lama bisa membuat frasa baru di
 * Pengaturan → Frasa pemulihan (regenerateRecoveryPhrase).
 */
export const RECOVERY_WORD_COUNT = 12;

/**
 * Generate recovery phrase: RECOVERY_WORD_COUNT kata Inggris acak dari 2048 kata.
 * Memakai crypto.getRandomValues; 65536 habis dibagi 2048 → tidak ada modulo bias.
 */
export function generateRecoveryPhrase(count: number = RECOVERY_WORD_COUNT): string {
  const buf = new Uint16Array(count);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => WORDLIST[n % WORDLIST.length]).join(' ');
}
