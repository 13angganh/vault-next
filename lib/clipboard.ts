/**
 * lib/clipboard.ts — Aurum Vault v2.3.0
 *
 * Penyalinan ke clipboard dengan PEMBERSIHAN OTOMATIS untuk data rahasia (password, PIN, nomor kartu, CVV, seed phrase,
 * kode cadangan, frasa pemulihan). Sebelum v2.3.0 password yang disalin tetap berada di clipboard tanpa batas waktu —
 * terbaca oleh aplikasi lain, atau tertempel tak sengaja.
 *
 * KEBIJAKAN (best-effort — batasan platform web):
 *  - Hanya salinan bertanda `sensitive` yang dibersihkan; nomor rekening, username, URL, dll. dibiarkan.
 *  - Default 30 detik (CLIPBOARD_CLEAR_MS); pemanggil boleh memberi ttlMs (frasa pemulihan: 60 detik).
 *  - Salinan baru membatalkan jadwal sebelumnya (hanya satu pembersihan tertunda; salinan biasa membatalkannya juga,
 *    karena clipboard sudah berisi hal lain yang tak boleh kita hapus).
 *  - Bila izin baca clipboard SUDAH diberikan, isi dibaca dulu: bila bukan lagi yang kita salin (pengguna menyalin hal
 *    lain), TIDAK dihapus. Tanpa izin itu (default), clipboard dikosongkan langsung — kita tidak meminta izin baca.
 *  - Browser hanya mengizinkan menulis clipboard saat dokumen fokus. Bila gagal (tab di latar), pembersihan tetap
 *    tertunda dan diulang begitu tab kembali terlihat/fokus setelah lewat waktunya.
 *  - TIDAK ada kunci penyimpanan baru dan tidak ada teks tambahan di UI.
 */

export const CLIPBOARD_CLEAR_MS = 30_000;

interface Pending { text: string; due: number }
let pending: Pending | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

export interface CopyOptions {
  /** data rahasia → clipboard dibersihkan otomatis */
  sensitive?: boolean;
  /** waktu sebelum dibersihkan (ms); default CLIPBOARD_CLEAR_MS */
  ttlMs?: number;
}

/** true bila izin baca clipboard SUDAH diberikan (kita tidak pernah memintanya). */
async function canReadClipboard(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query || !navigator.clipboard?.readText) return false;
    const st = await navigator.permissions.query({ name: 'clipboard-read' as PermissionName });
    return st.state === 'granted';
  } catch {
    return false;
  }
}

/** Membatalkan pembersihan yang tertunda (mis. saat salinan biasa menimpa clipboard). */
export function cancelClipboardClear(): void {
  if (timer !== null) { clearTimeout(timer); timer = null; }
  pending = null;
}

/** Menjalankan pembersihan sekarang. true bila selesai/tidak perlu; false bila gagal (mis. dokumen tidak fokus) dan tetap tertunda. */
export async function runClipboardClear(): Promise<boolean> {
  const p = pending;
  if (!p) return true;
  try {
    if (await canReadClipboard()) {
      const sekarang = await navigator.clipboard.readText();
      if (sekarang !== p.text) { if (pending === p) pending = null; return true; }
    }
    await navigator.clipboard.writeText('');
    if (pending === p) pending = null;
    return true;
  } catch {
    return false;
  }
}

function onBackInView(): void {
  if (!pending || Date.now() < pending.due) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  void runClipboardClear();
}

function ensureListeners(): void {
  if (listening || typeof document === 'undefined') return;
  listening = true;
  document.addEventListener('visibilitychange', onBackInView);
  window.addEventListener('focus', onBackInView);
}

/**
 * Menyalin teks. Menolak (reject) bila penulisan gagal — pemanggil menangani seperti sebelumnya.
 */
export async function copyToClipboard(text: string, opts: CopyOptions = {}): Promise<void> {
  await navigator.clipboard.writeText(text);
  cancelClipboardClear();
  if (!opts.sensitive || !text) return;
  const ttl = opts.ttlMs ?? CLIPBOARD_CLEAR_MS;
  pending = { text, due: Date.now() + ttl };
  ensureListeners();
  timer = setTimeout(() => { timer = null; void runClipboardClear(); }, ttl);
}
