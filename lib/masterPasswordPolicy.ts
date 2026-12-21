/**
 * lib/masterPasswordPolicy.ts — Aurum Vault v2.5.0 (audit v2.4.0 #21)
 *
 * Master password adalah satu-satunya penghalang offline bila penyimpanan browser tersalin, dan PBKDF2 murah di GPU.
 * Sebelumnya hanya panjang ≥ 12 yang diperiksa, sehingga `password12345` atau `aaaaaaaaaaaa` lolos. Aturan di sini
 * menolak pola yang paling cepat ditebak tanpa memaksa format tertentu — frasa sandi panjang (beberapa kata) tetap boleh.
 *
 * Hanya untuk master password BARU (pembuatan vault, ubah master password). Vault lama tetap terbuka dengan password
 * lamanya; tidak ada pemeriksaan saat unlock.
 */
import { MIN_MASTER_PW_LENGTH } from '@/lib/constants';

/** Kata dasar yang paling sering dipakai (Inggris + Indonesia). Dibandingkan setelah angka/simbol dibuang. */
const COMMON_WORDS = new Set([
  'password', 'passw', 'pass', 'qwerty', 'qwertyuiop', 'asdfgh', 'asdfghjkl', 'zxcvbn', 'admin', 'administrator',
  'letmein', 'welcome', 'iloveyou', 'monkey', 'dragon', 'master', 'secret', 'login', 'abc', 'abcdef',
  'sandi', 'katasandi', 'rahasia', 'bismillah', 'indonesia', 'sayang', 'cinta', 'aku', 'akucintakamu', 'vault',
  'aurum', 'aurumvault', 'masterpassword', 'passwordku', 'sandiku', 'rahasiaku', 'bitcoin', 'crypto', 'wallet',
]);

const SEQUENCES = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function charTypes(pw: string): number {
  return [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
}

/** Bagian terpanjang `pw` yang merupakan potongan urutan keyboard/alfabet/angka (maju atau mundur). */
function longestSequenceRun(pw: string): number {
  const s = pw.toLowerCase();
  let best = 0;
  for (const seq of SEQUENCES) {
    for (const ref of [seq, [...seq].reverse().join('')]) {
      let run = 1;
      for (let i = 1; i < s.length; i++) {
        const prev = ref.indexOf(s[i - 1]);
        run = prev >= 0 && ref[prev + 1] === s[i] ? run + 1 : 1;
        if (run > best) best = run;
      }
    }
  }
  return best;
}

/**
 * Pesan galat bila `pw` tidak layak sebagai master password, atau `null` bila diterima.
 * Aturan: panjang minimal; tidak hanya satu jenis karakter yang berulang; minimal 6 karakter berbeda; bukan kata umum
 * (+ angka/simbol); tidak didominasi urutan (abcdef, 123456, qwerty); dan beragam: ≥ 3 jenis karakter, ATAU frasa sandi
 * ≥ 16 karakter dengan ≥ 3 kata, ATAU ≥ 20 karakter.
 */
export function masterPasswordProblem(pw: string): string | null {
  if (pw.length < MIN_MASTER_PW_LENGTH) return `Password minimal ${MIN_MASTER_PW_LENGTH} karakter`;
  if (new Set(pw).size < 6) return 'Password terlalu berulang — pakai lebih banyak karakter berbeda';
  const base = pw.toLowerCase().replace(/[^a-z]/g, '');
  if (base.length === 0) return 'Password tidak boleh hanya angka/simbol';
  if (COMMON_WORDS.has(base)) return 'Password terlalu umum — mudah ditebak';
  if (longestSequenceRun(pw) >= Math.max(6, Math.ceil(pw.length * 0.6))) {
    return 'Password didominasi urutan (mis. abcdef, 123456, qwerty) — mudah ditebak';
  }
  const words = pw.trim().split(/[\s\-_.]+/).filter((w) => w.length >= 3);
  const passphrase = pw.length >= 16 && words.length >= 3;
  if (charTypes(pw) < 3 && !passphrase && pw.length < 20) {
    return 'Password kurang beragam — campur huruf besar, huruf kecil, angka, dan simbol, atau pakai frasa beberapa kata (≥ 16 karakter)';
  }
  return null;
}
