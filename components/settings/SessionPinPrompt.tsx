'use client';

/**
 * components/settings/SessionPinPrompt.tsx — Aurum Vault v2.3.2
 *
 * PIN kini HANYA BERLAKU SELAMA APLIKASI TERBUKA (tidak lagi tersimpan di disk; lihat lib/vaultService.ts). Pengguna
 * yang sebelumnya memakai PIN tetap punya PENANDA preferensi tanpa rahasia (`vault_pin` = {"session":true}); setelah
 * aplikasi dibuka ulang dan masuk dengan master password, komponen ini menawarkan membuat PIN lagi — supaya PIN
 * "hilang" setelah restart tidak terasa seperti galat.
 *
 * Tampil hanya bila: vault terbuka, ada preferensi PIN, dan PIN belum dibuat di sesi ini. "Tutup" (X/Esc/latar)
 * menunda hingga halaman dimuat ulang (disimpan di variabel modul, BUKAN storage). "Nonaktifkan PIN" ada di panel.
 */
import { useCallback, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';
import { hasPinPreference, hasPinSetup } from '@/lib/vaultService';
import { PanelSheet } from '@/components/ui/PanelSheet';
import { PINSettingsPanel } from '@/components/settings/PINSettingsPanel';

/** Ditunda untuk sisa umur halaman ini (sengaja tidak dipersist). */
let postponedThisPage = false;
/** Hanya untuk test: mengembalikan keadaan awal. */
export function __resetSessionPinPrompt(): void { postponedThisPage = false; }

export function SessionPinPrompt() {
  const isUnlocked = useAppStore((s) => s.isUnlocked);
  const [closed, setClosed] = useState(postponedThisPage);
  const close = useCallback(() => { postponedThisPage = true; setClosed(true); }, []);

  if (!isUnlocked || closed || hasPinSetup() || !hasPinPreference()) return null;

  return (
    <PanelSheet title="Atur PIN untuk sesi ini" icon={<KeyRound size={18} />} onClose={close}>
      <PINSettingsPanel startInSetup onDone={close} />
    </PanelSheet>
  );
}
