/**
 * lib/bioPrf.ts — Aurum Vault v2.4.0
 *
 * "Sidik jari permanen" lewat WebAuthn PRF extension.
 *
 * IDE. Chip keamanan perangkat menghasilkan rahasia 32 byte dari sidik jari + credential; rahasia itu TIDAK PERNAH
 * keluar dari perangkat dan TIDAK PERNAH disimpan. Master password dienkripsi (AES-256-GCM) dengan kunci yang
 * diturunkan dari rahasia itu; hanya blob terenkripsi yang disimpan, di kunci `LS_BIO_SESSION` (kunci lama dipakai
 * ulang — Kontrak 2 melarang kunci baru). Penyalin penyimpanan tanpa perangkat + sidik jari tidak bisa membukanya.
 *
 * ATURAN KERAS (jangan dilonggarkan):
 *  - Master password TIDAK PERNAH ditulis ke storage dalam bentuk polos/base64/XOR/atau dienkripsi dengan kunci yang
 *    juga tersimpan. Satu-satunya bentuk yang sah: blob v2 di bawah.
 *  - Keluaran PRF hanya hidup di variabel lokal fungsi selama enkripsi/dekripsi lalu di-nol-kan: tidak masuk
 *    storage, variabel modul, state React, ataupun log.
 *  - Dukungan PRF dideteksi saat runtime. Bila tidak ada, TIDAK ada blob ditulis dan perilaku v2.3.5 (sesi di
 *    memori, lib/bioSession.ts) tetap utuh.
 *
 * FORMAT BLOB (JSON, hanya `v:2` yang dianggap blob baru):
 *   {"v":2,"salt":"<b64 32 byte>","iv":"<b64 12 byte>","ct":"<b64 ciphertext+tag>","cred":"<b64 credentialId>"}
 *  - `salt` = masukan PRF (`prf.eval.first`) — acak per penyegelan, bukan salt HKDF.
 *  - kunci  = HKDF-SHA-256(keluaran PRF 32 byte, salt = kosong, info = "aurum-vault/bio-prf/v2") → AES-GCM 256 bit,
 *             non-extractable. PBKDF2 tidak perlu: keluaran PRF sudah acak 256 bit.
 *  - AES-256-GCM, IV acak 12 byte per enkripsi, additionalData = UTF-8("aurum-vault|v2|" + cred) → blob terikat pada
 *    credential-nya; mengubah `cred` membuat dekripsi gagal.
 *
 * BATAS YANG JUJUR: bergantung dukungan perangkat/browser; passkey yang disinkronkan ke akun cloud berarti rahasia
 * PRF juga tersedia di perangkat lain pada akun itu; malware yang berjalan di halaman yang sedang terbuka tidak
 * tercakup (master password ada di memori halaman saat vault terbuka).
 */
import { lsGet, lsSet, lsRemove, LS_BIO_SESSION, LS_BIO_CRED_ID } from '@/lib/storage';

export const PRF_BLOB_VERSION = 2;
const HKDF_INFO = 'aurum-vault/bio-prf/v2';
const AAD_PREFIX = 'aurum-vault|v2|';
const PRF_SALT_BYTES = 32;
const PRF_OUTPUT_BYTES = 32;
const IV_BYTES = 12;

export interface PrfBlob {
  v: 2;
  salt: string;
  iv: string;
  ct: string;
  cred: string;
}

/** PRF tidak tersedia untuk credential ini (ekstensi tak didukung / hasil hilang / panjang bukan 32 byte). */
export class BioPrfUnavailableError extends Error {
  constructor(message = 'PRF tidak tersedia untuk credential ini') { super(message); this.name = 'BioPrfUnavailableError'; }
}
/** Dekripsi gagal: tag salah, blob diubah, credential/rahasia berbeda, atau blob tidak bisa dibaca. */
export class BioPrfDecryptError extends Error {
  constructor(message = 'Blob sidik jari tidak dapat didekripsi') { super(message); this.name = 'BioPrfDecryptError'; }
}
/** Tidak ada blob v2 yang sah di penyimpanan. */
export class BioPrfNoBlobError extends Error {
  constructor(message = 'Belum ada sidik jari permanen') { super(message); this.name = 'BioPrfNoBlobError'; }
}

/* ── Helper byte/base64 (chunked, seperti lib/crypto.ts) ── */
const enc = new TextEncoder();
const dec = new TextDecoder();

function bytesToB64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let bin = '';
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}
function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(n));
}

/* ── Validasi bentuk blob ── */

function isBlobShape(o: unknown): o is PrfBlob {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
  const b = o as Record<string, unknown>;
  return b.v === PRF_BLOB_VERSION &&
    typeof b.salt === 'string' && typeof b.iv === 'string' && typeof b.ct === 'string' && typeof b.cred === 'string';
}

/** true bila `raw` (isi mentah storage) adalah blob v2 yang bentuknya sah. Tidak pernah melempar. */
export function isPrfBlob(raw: string | null | undefined): boolean {
  if (typeof raw !== 'string' || !raw) return false;
  try { return isBlobShape(JSON.parse(raw)); } catch { return false; }
}

/** Blob v2 yang tersimpan, atau null bila tidak ada / rusak. Tidak pernah melempar. */
export function readPrfBlob(): PrfBlob | null {
  const raw = lsGet(LS_BIO_SESSION);
  if (!raw) return null;
  try {
    const o: unknown = JSON.parse(raw);
    return isBlobShape(o) ? o : null;
  } catch { return null; }
}

export function hasPrfBlob(): boolean { return readPrfBlob() !== null; }

/** Hapus blob v2 (credId dan flag aktif tidak disentuh). */
export function removePrfBlob(): void { lsRemove(LS_BIO_SESSION); }

/* ── Kripto murni (tanpa WebAuthn; dapat dites unit) ── */

async function deriveBlobKey(prfOutput: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', prfOutput as BufferSource, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(HKDF_INFO) },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

const aadFor = (cred: string): Uint8Array<ArrayBuffer> => enc.encode(AAD_PREFIX + cred);

/** Enkripsi master password dengan kunci turunan `prfOutput`. `salt` = masukan PRF yang menghasilkan `prfOutput`. */
export async function encryptPrfBlob(
  masterPw: string, prfOutput: Uint8Array, salt: Uint8Array, cred: string,
): Promise<PrfBlob> {
  const key = await deriveBlobKey(prfOutput);
  const iv = randomBytes(IV_BYTES);
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aadFor(cred) }, key, enc.encode(masterPw),
  );
  return { v: PRF_BLOB_VERSION, salt: bytesToB64(salt), iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(ct)), cred };
}

/** Dekripsi blob. Melempar BioPrfDecryptError untuk APA PUN kegagalan — tidak pernah mengembalikan string kosong. */
export async function decryptPrfBlob(blob: PrfBlob, prfOutput: Uint8Array): Promise<string> {
  try {
    const key = await deriveBlobKey(prfOutput);
    const iv = b64ToBytes(blob.iv);
    if (iv.length !== IV_BYTES) throw new Error('iv');
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: aadFor(blob.cred) }, key, b64ToBytes(blob.ct),
    );
    const text = dec.decode(plain);
    if (!text) throw new Error('kosong');
    return text;
  } catch {
    throw new BioPrfDecryptError();
  }
}

/* ── WebAuthn ── */

/**
 * Evaluasi PRF: satu `navigator.credentials.get` (satu sentuhan sidik jari). Mengembalikan 32 byte, ATAU melempar
 * BioPrfUnavailableError (hasil hilang / bukan 32 byte). Penolakan/pembatalan (NotAllowedError dll.) diteruskan apa adanya.
 * Pemanggil WAJIB me-nol-kan hasilnya (`.fill(0)`) setelah dipakai.
 */
async function evalPrf(credId: string, salt: Uint8Array): Promise<Uint8Array> {
  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [{ type: 'public-key', id: b64ToBytes(credId) }],
      userVerification: 'required',
      timeout: 60000,
      extensions: { prf: { eval: { first: salt as BufferSource } } },
    } as PublicKeyCredentialRequestOptions,
  })) as PublicKeyCredential | null;
  if (!assertion) throw new Error('Verifikasi dibatalkan.');

  const ext = assertion.getClientExtensionResults() as { prf?: { results?: { first?: ArrayBuffer | ArrayBufferView } } };
  const first = ext.prf?.results?.first;
  if (!first) throw new BioPrfUnavailableError();
  const out = ArrayBuffer.isView(first)
    ? new Uint8Array(first.buffer, first.byteOffset, first.byteLength).slice()
    : new Uint8Array(first).slice();
  if (out.length !== PRF_OUTPUT_BYTES) { out.fill(0); throw new BioPrfUnavailableError(); }
  return out;
}

/** Pada hasil `credentials.create` dengan `extensions:{prf:{}}`: true HANYA bila `prf.enabled === true`. */
export function creationPrfEnabled(credential: PublicKeyCredential): boolean {
  try {
    const ext = credential.getClientExtensionResults() as { prf?: { enabled?: unknown } };
    return ext.prf?.enabled === true;
  } catch { return false; }
}

/**
 * Segel master password: satu get PRF (satu sentuhan sidik jari) lalu tulis blob v2 ke LS_BIO_SESSION.
 * Melempar BioPrfUnavailableError bila PRF tidak tersedia (TIDAK ada yang ditulis, blob lama tidak ditimpa);
 * pembatalan pengguna diteruskan. Blob baru diuji buka dulu (dengan rahasia yang sama) sebelum ditulis.
 */
export async function sealMasterPassword(masterPw: string, credId: string): Promise<void> {
  if (!masterPw) throw new Error('Master password kosong');
  if (!credId) throw new Error('Belum ada sidik jari terdaftar');
  const salt = randomBytes(PRF_SALT_BYTES);
  const secret = await evalPrf(credId, salt);
  try {
    const blob = await encryptPrfBlob(masterPw, secret, salt, credId);
    if ((await decryptPrfBlob(blob, secret)) !== masterPw) throw new BioPrfDecryptError();
    lsSet(LS_BIO_SESSION, JSON.stringify(blob));
  } finally {
    secret.fill(0);
  }
}

/**
 * Buka master password dari blob v2: satu get PRF (satu sentuhan) lalu dekripsi. Melempar:
 *  - BioPrfNoBlobError    — tidak ada blob v2 yang sah (authenticator tidak disentuh);
 *  - BioPrfUnavailableError — credential tidak lagi memberi PRF;
 *  - BioPrfDecryptError   — blob/rahasia tidak cocok (usang, rusak, diubah);
 *  - galat WebAuthn (NotAllowedError dst.) — pengguna membatalkan/sensor gagal; blob TIDAK dihapus di sini.
 * Credential yang dipakai = `cred` di dalam blob (yang juga diikat lewat AAD).
 */
export async function openMasterPassword(): Promise<string> {
  const blob = readPrfBlob();
  if (!blob) throw new BioPrfNoBlobError();
  let salt: Uint8Array;
  try { salt = b64ToBytes(blob.salt); } catch { throw new BioPrfDecryptError(); }
  const secret = await evalPrf(blob.cred, salt);
  try {
    return await decryptPrfBlob(blob, secret);
  } finally {
    secret.fill(0);
  }
}

/* ── Status prompt "Aktifkan sidik jari permanen" (variabel modul — SENGAJA tidak dipersist, tanpa kunci baru) ── */

let deferredThisPage = false;
let unsupportedCredId: string | null = null;

/** Pengguna menekan "Nanti": jangan tawarkan lagi sampai halaman dimuat ulang. */
export function deferPrfPrompt(): void { deferredThisPage = true; }
/** PRF terbukti tidak didukung untuk credential ini (pada halaman ini): jangan tanya lagi. */
export function markPrfUnsupported(credId: string): void { unsupportedCredId = credId; }
export function isPrfKnownUnsupported(credId: string | null): boolean { return !!credId && unsupportedCredId === credId; }
/** Hanya untuk test. */
export function __resetPrfPromptState(): void { deferredThisPage = false; unsupportedCredId = null; }

/**
 * Tawarkan pengaktifan hanya bila sidik jari terdaftar, belum ada blob v2 yang sah, belum ditunda ("Nanti"), dan PRF
 * belum terbukti tidak didukung untuk credential ini. (Pemanggil juga mensyaratkan vault sedang terbuka.)
 */
export function shouldOfferPrfActivation(): boolean {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
  const cred = lsGet(LS_BIO_CRED_ID);
  if (!cred || deferredThisPage || isPrfKnownUnsupported(cred)) return false;
  return !hasPrfBlob();
}
