'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { LockScreen }    from '@/components/lock/LockScreen';
import { AppShell }      from '@/components/shell/AppShell';
import { UpdateBanner }  from '@/components/common/UpdateBanner';
import { useAppStore }   from '@/lib/store/appStore';
import { rememberForBiometric } from '@/lib/bioSession';
import { scrubLegacySecrets, migrateLegacyPlaintextMetadata } from '@/lib/vaultService';
import { requestPersistentStorage } from '@/lib/storagePersistence';
import { DUR, EASE }     from '@/lib/animation';
import type { UnlockPayload } from '@/lib/vaultService';

const SPLASH_SHOWN_KEY = 'vault_splash_shown';

export default function Page() {
  const [hydrated,    setHydrated]    = useState(false);
  const [splashDone,  setSplashDone]  = useState(false);
  const [skipSplash,  setSkipSplash]  = useState(false);

  // Hanya `isUnlocked` yang menentukan tampilan. Dulu `useAppStore()` tanpa selector berlangganan SELURUH store, sehingga
  // tiap pembaruan (mis. lastActivityAt) me-render ulang halaman (temuan #16). Aksi dibaca lewat getState() saat dipakai.
  const isUnlocked = useAppStore((s) => s.isUnlocked);

  useEffect(() => {
    // v2.3.1: buang rahasia warisan (master password di storage, hash PIN, recoveryHash) pada setiap pemuatan,
    // sebelum login — pengguna lama terlindungi begitu versi ini terpasang.
    try { scrubLegacySecrets(); } catch { /* jangan menghalangi aplikasi */ }
    try {
      const shown = sessionStorage.getItem(SPLASH_SHOWN_KEY);
      if (shown) {
        setSkipSplash(true);
        setSplashDone(true);
      } else {
        sessionStorage.setItem(SPLASH_SHOWN_KEY, '1');
        setSkipSplash(false);
      }
    } catch {
      setSkipSplash(true);
      setSplashDone(true);
    } finally {
      setHydrated(true);
    }
  }, []);

  const handleUnlocked = (payload: UnlockPayload, masterPw: string) => {
    const store = useAppStore.getState();
    // v2.5.0 (audit #25): pindahkan kategori/jaringan kustom polos dari versi lama ke dalam vault terenkripsi, lalu hapus
    // salinan polosnya. Berjalan di latar; item tambahan (bila ada) masuk ke store begitu tersimpan.
    void migrateLegacyPlaintextMetadata(masterPw, payload).then((merged) => {
      if (merged === payload) return;
      const st = useAppStore.getState();
      if (!st.isUnlocked) return;
      st.setCustomCats(merged.customCats);
      st.setCustomNetworks(merged.customNetworks);
    }).catch(() => {});
    store.unlock(masterPw);
    store.setVault(payload.vault);
    store.setRecycleBin(payload.recycleBin);
    store.setVaultMeta(payload.meta);
    store.setLockedIds(payload.lockedIds);
    store.setLockedCatIds(payload.lockedCatIds);
    store.setCustomCats(payload.customCats);
    // v1.10.0: muat override field kategori default — tanpa ini, data
    // tersimpan tapi tidak pernah kembali ke UI setelah reload/unlock
    // ulang (persis kesalahan yang sempat terjadi & diperbaiki untuk
    // lockedCatIds di sesi sebelumnya).
    store.loadDefaultCatFieldOverrides(payload.defaultCatFieldOverrides);
    // v1.10.3: sama alasannya seperti komentar di atas — tanpa ini,
    // daftar jaringan crypto custom yang sudah tersimpan di vault
    // terenkripsi tidak akan pernah tampil lagi di UI setelah
    // reload/unlock ulang, meski datanya aman di disk.
    store.setCustomNetworks(payload.customNetworks);
    // v2.3.1: dulu master password ditulis ke sessionStorage di sini (polos, tidak dihapus saat lock). Kini hanya
    // memori, dan hanya bila sidik jari terdaftar (lib/bioSession.ts).
    rememberForBiometric(masterPw);
    // v2.5.0 (audit #19): minta penyimpanan permanen agar browser tidak menghapus vault saat ruang sempit.
    void requestPersistentStorage();
  };

  // Sebelum hydration: render div kosong transparan untuk cegah flash konten
  // (lebih baik dari null karena tidak ada layout shift yang terlihat)
  if (!hydrated) {
    return (
      <div
        style={{
          position: 'fixed', inset: 0,
          background: 'var(--bg)',
          zIndex: 'calc(var(--z-top) - 1)',
        }}
        aria-hidden="true"
      />
    );
  }

  // Splash aktif
  if (!skipSplash && !splashDone) {
    return <LoadingScreen onComplete={() => setSplashDone(true)} />;
  }

  // v2.5.0 (audit #17): banner pembaruan atas persetujuan, di layar kunci maupun di dalam aplikasi.
  if (isUnlocked) return <><AppShell /><UpdateBanner /></>;

  // LockScreen dengan fade-in halus
  return (
    <>
    <UpdateBanner />
    <AnimatePresence mode="wait">
      <motion.div
        key="lockscreen"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: DUR.normal, ease: EASE.out }}
        style={{ minHeight: '100dvh' }}
      >
        <LockScreen onUnlocked={handleUnlocked} />
      </motion.div>
    </AnimatePresence>
    </>
  );
}
