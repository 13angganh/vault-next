'use client';

/**
 * Vault Next — WipeDataPanel (v2.3.5, temuan #15)
 *
 * "Hapus semua data" yang andal di UI. Memanggil `wipeAllVaultData` (lib/vaultService.ts), yang membungkus
 * `clearAllVaultData` beku dan menutup celahnya (jaringan kustom). Konfirmasi berlapis: peringatan + backup dulu
 * + ketik HAPUS (huruf besar/kecil dan spasi tepi diabaikan, pola yang sama dengan konfirmasi "Vault baru").
 * Setelah selesai halaman dimuat ulang supaya seluruh state dalam memori ikut bersih.
 */

import { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { wipeAllVaultData } from '@/lib/vaultService';
import { useAppStore } from '@/lib/store/appStore';
import { Button } from '@/components/ui/primitives';
import { PanelFooter } from '@/components/ui/PanelSheet';

/** Kata yang harus diketik sebelum data dihapus. */
export const WIPE_CONFIRM_WORD = 'HAPUS';

interface Props {
  /** Dipanggil setelah data terhapus. Bawaan: muat ulang halaman. */
  onWiped?: () => void;
  /** Dipanggil saat pengguna menekan Batal (menutup sheet). */
  onCancel?: () => void;
}

export function WipeDataPanel({ onWiped, onCancel }: Props = {}) {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const ok = typed.trim().toUpperCase() === WIPE_CONFIRM_WORD;

  const wipe = () => {
    if (!ok) return;
    try {
      wipeAllVaultData();
      useAppStore.getState().lock();
    } catch {
      setError('Gagal menghapus sebagian data. Muat ulang halaman lalu coba lagi.');
      return;
    }
    (onWiped ?? (() => window.location.reload()))();
  };

  return (
    <div className="pin-settings">
      <p className="pin-settings__warn">
        <AlertTriangle size={17} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
        Semua entri, sampah, kategori, jaringan kustom, PIN, sidik jari, dan backup di perangkat ini akan dihapus
        PERMANEN. Tanpa berkas backup (<code>.vault</code>) yang sudah Anda unduh, data tidak bisa dipulihkan.
      </p>
      <p className="form-hint">
        Buat backup lebih dulu lewat <strong>Cadangan &amp; sinkronisasi</strong> dan simpan di tempat aman.
      </p>
      <div className="form-group">
        <label className="form-label" htmlFor="wipe-confirm">Ketik <strong>{WIPE_CONFIRM_WORD}</strong> untuk melanjutkan</label>
        <input id="wipe-confirm" className="input mono input--code" type="text" value={typed} autoComplete="off"
          autoCapitalize="characters" spellCheck={false}
          onChange={(e) => { setTyped(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') wipe(); }} />
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {/* v2.5.1: aksi menempel di bawah sheet; Batal menutup tanpa menghapus apa pun */}
      <PanelFooter>
        <Button variant="ghost" onClick={() => onCancel?.()}>Batal</Button>
        <Button variant="danger" onClick={wipe} disabled={!ok} leftIcon={<Trash2 size={17} />}>Hapus Semua</Button>
      </PanelFooter>
    </div>
  );
}
