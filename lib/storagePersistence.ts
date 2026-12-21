/**
 * lib/storagePersistence.ts — Aurum Vault v2.5.0 (audit #19)
 *
 * Vault hanya ada di `localStorage` perangkat. Tanpa izin "penyimpanan permanen" browser boleh mengosongkannya saat ruang
 * sempit, dan Safari/iOS menghapus storage situs yang tidak dibuka 7 hari bila aplikasi TIDAK dipasang ke Layar Utama.
 * Bagi pengguna yang menyimpan seed phrase di sini, itu berarti kehilangan aset.
 *
 *  - `requestPersistentStorage()` meminta `navigator.storage.persist()` (tanpa dialog di Chrome/Edge; Firefox bisa bertanya).
 *    Dipanggil setiap vault dibuka (app/page.tsx) — idempoten dan tidak pernah melempar.
 *  - `isIosBrowserTab()` true di iPhone/iPad yang membuka aplikasi dari tab Safari (bukan PWA terpasang).
 * Tidak ada kunci penyimpanan baru (Kontrak 2); status hanya di variabel modul.
 */

export type PersistState = 'granted' | 'denied' | 'unsupported';

let lastState: PersistState | null = null;

/** Status terakhir yang diketahui (null = belum pernah diperiksa di halaman ini). */
export function getLastPersistState(): PersistState | null {
  return lastState;
}

export async function requestPersistentStorage(): Promise<PersistState> {
  try {
    const st = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!st || typeof st.persist !== 'function') return (lastState = 'unsupported');
    if (typeof st.persisted === 'function' && (await st.persisted())) return (lastState = 'granted');
    return (lastState = (await st.persist()) ? 'granted' : 'denied');
  } catch {
    return (lastState = 'unsupported');
  }
}

/** Status sekarang tanpa meminta izin. */
export async function checkPersistentStorage(): Promise<PersistState> {
  try {
    const st = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!st || typeof st.persisted !== 'function') return (lastState = 'unsupported');
    return (lastState = (await st.persisted()) ? 'granted' : 'denied');
  } catch {
    return (lastState = 'unsupported');
  }
}

/** iPhone/iPad (termasuk iPadOS yang mengaku Mac) yang menjalankan aplikasi di tab browser, bukan dari Layar Utama. */
export function isIosBrowserTab(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
  if (!ios) return false;
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
  return !standalone;
}

export const IOS_TAB_WARNING =
  'Di iPhone/iPad, Safari bisa menghapus data situs yang tidak dibuka 7 hari. Pasang aplikasi ke Layar Utama ' +
  '(Bagikan → Tambah ke Layar Utama) dan simpan backup .vault di tempat lain.';
