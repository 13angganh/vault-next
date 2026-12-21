'use client';

/**
 * Vault Next — AutoLockManager
 * Invisible component: track aktivitas user, trigger lock saat idle.
 * Mount satu kali di dalam AppShell saat vault terbuka.
 */

import { useEffect, useRef, useCallback } from 'react';
import { useAppStore } from '@/lib/store/appStore';

/** Seed phrase otomatis disembunyikan setelah jeda ini (ms). */
export const SEED_AUTOHIDE_MS = 30_000;

/**
 * Jeda minimum antar pembaruan penanda aktivitas di store (ms). `mousemove`/`scroll` menembak puluhan kali per detik;
 * tanpa throttle tiap kejadian menulis ke store dan memicu render ulang pelanggan (temuan #16). Batas auto-lock
 * terkecil adalah 1 menit, jadi selisih ≤ 1 dtk tidak berarti.
 */
export const ACTIVITY_THROTTLE_MS = 1000;

/** v2.5.0 (audit #32): kelas pada <html> yang mengaburkan halaman saat aplikasi ke latar belakang. */
export const PRIVACY_SHIELD_CLASS = 'privacy-shield';

export function AutoLockManager() {
  const autoLockMinutes = useAppStore((s) => s.autoLockMinutes);
  const lastActivityAt  = useAppStore((s) => s.lastActivityAt);
  const touchActivity   = useAppStore((s) => s.touchActivity);
  const lock            = useAppStore((s) => s.lock);
  const isUnlocked      = useAppStore((s) => s.isUnlocked);
  const anySeedVisible  = useAppStore((s) => Object.values(s.seedVisible).some(Boolean));
  const hideAllSeeds    = useAppStore((s) => s.hideAllSeeds);
  const clearAllVisible = useAppStore((s) => s.clearAllVisible);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!isUnlocked || autoLockMinutes <= 0) return;

    timerRef.current = setTimeout(() => {
      lock();
    }, autoLockMinutes * 60 * 1000);
  }, [isUnlocked, autoLockMinutes, lock]);

  // Reset timer setiap ada aktivitas
  useEffect(() => {
    resetTimer();
  }, [lastActivityAt, resetTimer]);

  // Event listener untuk detect aktivitas
  useEffect(() => {
    if (!isUnlocked) return;

    const events = ['click', 'keydown', 'touchstart', 'mousemove', 'scroll'];
    // Aktivitas pertama langsung tercatat; berikutnya dilewati sampai ACTIVITY_THROTTLE_MS berlalu.
    let lastTouch = 0;
    const handler = () => {
      const now = Date.now();
      if (now - lastTouch < ACTIVITY_THROTTLE_MS) return;
      lastTouch = now;
      touchActivity();
    };

    events.forEach((e) => window.addEventListener(e, handler, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, handler));
  }, [isUnlocked, touchActivity]);

  // Cleanup timer saat unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Seed phrase yang sedang ditampilkan disembunyikan otomatis (temuan #11).
  useEffect(() => {
    if (!anySeedVisible) return;
    const t = setTimeout(hideAllSeeds, SEED_AUTOHIDE_MS);
    return () => clearTimeout(t);
  }, [anySeedVisible, hideAllSeeds]);

  // Pindah ke latar belakang → sembunyikan seed seketika; saat kembali/fokus → periksa idle berdasarkan
  // jam dinding, karena timer di tab latar belakang bisa tertahan/dibekukan (temuan #11).
  useEffect(() => {
    if (!isUnlocked) return;

    const checkIdle = () => {
      if (autoLockMinutes <= 0) return;
      const idleMinutes = (Date.now() - useAppStore.getState().lastActivityAt) / 1000 / 60;
      if (idleMinutes >= autoLockMinutes) lock();
    };
    // v2.5.0 (audit v2.4.0 #32): web tidak bisa memasang FLAG_SECURE, dan OS mengambil thumbnail "aplikasi terbaru"
    // saat aplikasi ditinggalkan. Kelas dipasang LANGSUNG ke DOM (tanpa menunggu render React) agar halaman sudah buram
    // sebelum thumbnail diambil; semua password/seed yang tampil juga disembunyikan.
    const root = document.documentElement;
    const anySecretVisible = () => {
      const st = useAppStore.getState();
      return Object.values(st.seedVisible).some(Boolean) || Object.values(st.pwVisible).some(Boolean);
    };
    const shield = () => root.classList.add(PRIVACY_SHIELD_CLASS);
    const unshield = () => root.classList.remove(PRIVACY_SHIELD_CLASS);
    const handleVisibilityChange = () => {
      if (document.hidden) { shield(); clearAllVisible(); return; }
      unshield();
      checkIdle();
    };
    const handleBlur = () => { if (anySecretVisible()) shield(); };
    const handleFocus = () => { unshield(); checkIdle(); };
    const handlePageHide = () => { shield(); clearAllVisible(); };
    const handlePageShow = () => { if (!document.hidden) unshield(); checkIdle(); };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      unshield();
    };
  }, [isUnlocked, autoLockMinutes, lock, clearAllVisible]);

  return null; // invisible
}
