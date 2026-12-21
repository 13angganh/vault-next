/**
 * lib/reauth.ts — Aurum Vault v2.5.0 (audit v2.4.0 #18)
 *
 * Verifikasi ulang sebelum aksi paling sensitif di vault yang SUDAH terbuka: menampilkan seed phrase, mengekspor backup
 * atau PDF lengkap, teks sinkron, dan membuka entri terkunci. Tanpanya siapa pun yang memegang perangkat selama jendela
 * auto-lock bisa mengambil semua seed dalam beberapa ketukan.
 *
 *  - Bukti: master password, PIN sesi (bila aktif), atau sidik jari (komponen ReauthDialog).
 *  - Masa berlaku singkat (REAUTH_GRACE_MS) agar beberapa aksi berturut-turut tidak meminta berkali-kali.
 *  - Hanya di variabel modul: hilang saat lock/auto-lock (appStore.lock memanggil clearReauth) dan saat halaman ditutup.
 *  - Percobaan salah dihitung bersama penghitung PIN layar kunci (dilakukan ReauthDialog), jadi PIN 6 digit tidak bisa
 *    ditebak tanpa batas lewat dialog ini.
 */
import { hasPinSetup, verifyPinAndGetMaster } from '@/lib/vaultService';

export const REAUTH_GRACE_MS = 60_000;

let verifiedUntil = 0;

export function isRecentlyVerified(now = Date.now()): boolean {
  return now < verifiedUntil;
}

export function markVerified(now = Date.now()): void {
  verifiedUntil = now + REAUTH_GRACE_MS;
}

export function clearReauth(): void {
  verifiedUntil = 0;
}

/** Perbandingan string tanpa keluar lebih awal pada karakter pertama yang berbeda. */
function sameString(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/**
 * true bila `input` adalah master password sesi ini, atau PIN sesi yang membuka master password yang SAMA.
 * Tidak pernah melempar.
 */
export async function checkReauthSecret(input: string, masterPw: string): Promise<boolean> {
  if (!input || !masterPw) return false;
  if (sameString(input, masterPw)) return true;
  if (/^\d{4,8}$/.test(input) && hasPinSetup()) {
    try {
      return sameString(await verifyPinAndGetMaster(input), masterPw);
    } catch {
      return false;
    }
  }
  return false;
}
