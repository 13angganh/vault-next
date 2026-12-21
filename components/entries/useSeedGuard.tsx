'use client';

/**
 * useSeedGuard — Aurum Vault v2.5.0 (audit v2.4.0 #18, #29)
 *
 * Penjaga seed phrase di kartu entri dan tampilan detail:
 *  - MENAMPILKAN seed wajib verifikasi ulang (master password / PIN / sidik jari; berlaku 60 dtk — lib/reauth.ts).
 *    Menyembunyikan tidak perlu verifikasi.
 *  - MENYALIN seed wajib konfirmasi peringatan riwayat clipboard: pembersihan otomatis hanya mengosongkan isi
 *    clipboard saat ini, bukan riwayatnya.
 */
import { useState } from 'react';
import { useAppStore } from '@/lib/store/appStore';
import { useReauth } from '@/components/lock/ReauthDialog';
import { CLIPBOARD_HISTORY_WARNING } from '@/components/lock/RecoveryPhraseQuiz';
import { ConfirmDialog } from '@/components/ui/primitives';

type CopyFn = (text: string | undefined, label: string, sensitive?: boolean) => void;

export function useSeedGuard(entryId: string, seedShow: boolean, copy: CopyFn) {
  const { requireReauth, reauthDialog } = useReauth();
  const [copyText, setCopyText] = useState<string | null>(null);

  const toggleSeed = () => {
    const toggle = () => useAppStore.getState().toggleSeedVisible(entryId);
    if (seedShow) toggle();
    else requireReauth('Tampilkan seed phrase', toggle);
  };

  const copySeed: CopyFn = (text) => { if (text) setCopyText(text); };

  const seedGuardElements = (
    <>
      {reauthDialog}
      {copyText !== null && (
        <ConfirmDialog
          open
          onCancel={() => setCopyText(null)}
          onConfirm={() => { const t = copyText; setCopyText(null); copy(t, 'Seed Phrase', true); }}
          title="Salin seed phrase?"
          message={CLIPBOARD_HISTORY_WARNING}
          confirmLabel="Tetap salin"
          variant="warning"
        />
      )}
    </>
  );

  return { toggleSeed, copySeed, seedGuardElements };
}
