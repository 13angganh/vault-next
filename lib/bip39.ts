/**
 * lib/bip39.ts — Aurum Vault v2.5.0 (audit v2.4.0 #24)
 *
 * Pemeriksaan seed phrase terhadap standar BIP-39 (daftar kata Inggris + checksum) saat entri crypto disimpan.
 * Salah ketik satu kata tersimpan diam-diam dan baru ketahuan saat dompet harus dipulihkan — terlambat. Hasilnya hanya
 * PERINGATAN, tidak memblokir: ada dompet yang tidak memakai BIP-39 (Electrum, Monero, dll.).
 * Tidak ada data yang dikirim ke mana pun; SHA-256 lewat WebCrypto lokal.
 */
import { WORDLIST } from '@/lib/wordlist';

const INDEX = new Map(WORDLIST.map((w, i) => [w, i]));
export const BIP39_LENGTHS = [12, 15, 18, 21, 24] as const;

export interface SeedCheck {
  /** Posisi (0-based) kata yang tidak ada di daftar BIP-39. */
  unknown: number[];
  /** 'ok' / 'bad' bila checksum bisa dihitung; 'n/a' bila jumlah kata bukan 12/15/18/21/24 atau ada kata tak dikenal. */
  checksum: 'ok' | 'bad' | 'n/a';
  /** Jumlah kata yang terisi. */
  count: number;
}

export function normalizeSeedWord(w: string): string {
  return w.trim().toLowerCase();
}

export async function checkSeedPhrase(rawWords: string[]): Promise<SeedCheck> {
  const words = rawWords.map(normalizeSeedWord).filter(Boolean);
  const unknown: number[] = [];
  rawWords.forEach((w, i) => { const n = normalizeSeedWord(w); if (n && !INDEX.has(n)) unknown.push(i); });
  if (unknown.length || !(BIP39_LENGTHS as readonly number[]).includes(words.length)) {
    return { unknown, checksum: 'n/a', count: words.length };
  }
  const bits = words.map((w) => (INDEX.get(w) as number).toString(2).padStart(11, '0')).join('');
  const entBits = (bits.length * 32) / 33;
  const csBits = bits.length - entBits;
  const entropy = new Uint8Array(entBits / 8);
  for (let i = 0; i < entropy.length; i++) entropy[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', entropy));
  const hashBits = Array.from(hash, (b) => b.toString(2).padStart(8, '0')).join('').slice(0, csBits);
  entropy.fill(0);
  return { unknown, checksum: hashBits === bits.slice(entBits) ? 'ok' : 'bad', count: words.length };
}
