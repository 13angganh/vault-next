'use client';

/**
 * lib/hooks/useInstallPrompt.ts — Aurum Vault v2.3.0
 *
 * Status pemasangan PWA untuk baris "Pasang aplikasi" di Pengaturan. Sebelum v2.3.0 event `beforeinstallprompt` tidak
 * ditangani sama sekali, jadi pengguna hanya bisa memasang lewat menu browser.
 *
 * Event dipasang di TINGKAT MODUL (saat modul ini diimpor bersama aplikasi), bukan di dalam hook: browser menembakkan
 * `beforeinstallprompt` sekali saat halaman dimuat — jauh sebelum layar Pengaturan dibuka. Hook hanya membaca hasilnya.
 *
 * Status:
 *  - 'installed'   : sudah berjalan sebagai aplikasi terpasang (display-mode standalone / navigator.standalone) atau baru dipasang
 *  - 'available'   : browser mengizinkan pemasangan langsung (Chrome/Edge/Android) → install() menampilkan dialog bawaan
 *  - 'ios'         : Safari iOS/iPadOS (tak ada API pemasangan) → tampilkan petunjuk "Bagikan → Tambah ke Layar Utama"
 *  - 'unavailable' : lainnya (desktop Firefox, event belum/tidak datang, sudah dipakai) → baris disembunyikan
 */
import { useSyncExternalStore } from 'react';

export type InstallState = 'installed' | 'available' | 'ios' | 'unavailable';
export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
const subscribers = new Set<() => void>();
const emit = () => subscribers.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();               // tahan banner mini bawaan; kita tampilkan lewat tombol sendiri
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installedFlag = true;
    emit();
  });
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mm = typeof window.matchMedia === 'function' ? window.matchMedia('(display-mode: standalone)').matches : false;
  return mm || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return true;
  // iPadOS 13+ menyamar sebagai Mac; bedakan dari Mac sungguhan lewat layar sentuh
  return /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
}

/** Murni & dapat diuji: status saat ini dari kondisi global. */
export function currentInstallState(): InstallState {
  if (installedFlag || isStandalone()) return 'installed';
  if (deferred) return 'available';
  if (isIos()) return 'ios';
  return 'unavailable';
}

function subscribe(cb: () => void): () => void {
  subscribers.add(cb);
  return () => { subscribers.delete(cb); };
}

/** Menampilkan dialog pemasangan bawaan browser. Event hanya bisa dipakai sekali. */
export async function promptInstall(): Promise<InstallOutcome> {
  const ev = deferred;
  if (!ev) return 'unavailable';
  deferred = null;                    // dipakai sekali (aturan browser) — apa pun hasilnya
  emit();
  try {
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    return outcome;
  } catch {
    return 'unavailable';
  }
}

export function useInstallPrompt(): { state: InstallState; install: () => Promise<InstallOutcome> } {
  const state = useSyncExternalStore(subscribe, currentInstallState, () => 'unavailable' as InstallState);
  return { state, install: promptInstall };
}

/** Hanya untuk test: mengembalikan status modul ke awal. */
export function __resetInstallPromptForTests(): void {
  deferred = null;
  installedFlag = false;
  emit();
}
