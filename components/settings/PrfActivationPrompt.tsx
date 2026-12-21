'use client';

/**
 * components/settings/PrfActivationPrompt.tsx — Aurum Vault v2.4.0
 *
 * Prompt "Aktifkan sidik jari permanen" (WebAuthn PRF, lib/bioPrf.ts) yang muncul SETELAH vault terbuka bila: sidik jari
 * sudah terdaftar, belum ada blob v2, belum ditunda, dan PRF belum terbukti tidak didukung untuk credential ini.
 *
 * - "Aktifkan" adalah gestur pengguna yang menjalankan `sealMasterPassword` (satu sentuhan sidik jari). Tidak ada
 *   sentuhan otomatis saat prompt muncul.
 * - "Nanti" menutup sampai halaman dimuat ulang: disimpan di variabel modul lib/bioPrf.ts, TIDAK dipersist, tanpa kunci
 *   penyimpanan baru.
 * - Pendaftaran lama (v2.3.5, tanpa ekstensi prf) yang tidak memberi hasil PRF → pesan khusus dan tidak ditanya lagi di
 *   halaman ini.
 */
import { useState } from 'react';
import { Fingerprint, CheckCircle2, AlertCircle, Loader2, Shield } from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { useAppStore } from '@/lib/store/appStore';
import { lsGet, LS_BIO_CRED_ID } from '@/lib/storage';
import {
  sealMasterPassword, shouldOfferPrfActivation, deferPrfPrompt, markPrfUnsupported, BioPrfUnavailableError,
} from '@/lib/bioPrf';
import { BIO_REGISTERED_PERMANENT, PRF_SYNC_NOTE } from '@/components/lock/BiometricHintModal';

export const PRF_OLD_REGISTRATION_MESSAGE =
  'Perangkat ini belum mendukung sidik jari permanen untuk pendaftaran lama. Hapus sidik jari di Pengaturan lalu daftarkan ulang.';

type Step = 'ask' | 'loading' | 'done' | 'unsupported' | 'error';

export function PrfActivationPrompt() {
  const isUnlocked = useAppStore((s) => s.isUnlocked);
  const masterPw   = useAppStore((s) => s.masterPw);
  const [open, setOpen]   = useState<boolean>(() => shouldOfferPrfActivation());
  const [step, setStep]   = useState<Step>('ask');
  const [errMsg, setErrMsg] = useState('');

  if (!open || !isUnlocked || !masterPw) return null;

  const later = () => { deferPrfPrompt(); setOpen(false); };
  const done  = () => setOpen(false);

  async function activate() {
    const credId = lsGet(LS_BIO_CRED_ID);
    if (!credId) { setOpen(false); return; }
    setStep('loading');
    setErrMsg('');
    try {
      await sealMasterPassword(masterPw, credId);
      setStep('done');
    } catch (err) {
      if (err instanceof BioPrfUnavailableError) {
        markPrfUnsupported(credId);   // jangan tanya lagi di halaman ini
        setStep('unsupported');
        return;
      }
      const e = err as Error;
      setErrMsg(e.name === 'NotAllowedError' ? 'Verifikasi biometrik ditolak atau dibatalkan.' : (e.message || 'Verifikasi gagal.'));
      setStep('error');
    }
  }

  return (
    <div className="bio-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="prf-prompt-title"
      onClick={step === 'ask' ? later : undefined}>
      <div className="bio-modal" onClick={(e) => e.stopPropagation()}>
        <div className="bio-modal__header">
          <div className="bio-modal__header-left">
            <div className="bio-modal__icon"><Fingerprint size={20} /></div>
            <div>
              <div id="prf-prompt-title" className="bio-modal__title">Aktifkan sidik jari permanen</div>
              <div className="bio-modal__subtitle">Sidik jari / Face ID</div>
            </div>
          </div>
        </div>
        <div className="bio-modal__divider" />

        {step === 'ask' && (
          <div className="bio-modal__body">
            <div className="bio-modal__notice bio-modal__notice--teal">
              <Shield size={16} className="bio-modal__notice-icon" />
              Masuk dengan sidik jari setelah aplikasi ditutup dan dibuka lagi. Master password disimpan terenkripsi dengan kunci dari chip keamanan perangkat.
            </div>
            {/* v2.5.0 (audit #27) */}
            <p className="form-hint">{PRF_SYNC_NOTE}</p>
            <Button variant="gold" full onClick={activate}><Fingerprint size={18} /> Aktifkan</Button>
            <Button variant="ghost" full onClick={later}>Nanti</Button>
          </div>
        )}

        {step === 'loading' && (
          <div className="bio-modal__state bio-modal__state--center">
            <Loader2 size={48} className="bio-modal__spinner spin" />
            <p className="bio-modal__state-text">Menunggu sidik jari…</p>
          </div>
        )}

        {step === 'done' && (
          <div className="bio-modal__state bio-modal__state--center">
            <CheckCircle2 size={48} className="bio-modal__state-icon bio-modal__state-icon--teal" />
            <p className="bio-modal__state-text">{BIO_REGISTERED_PERMANENT}</p>
            <Button variant="gold" full onClick={done}>Selesai</Button>
          </div>
        )}

        {step === 'unsupported' && (
          <div className="bio-modal__body">
            <div className="bio-modal__notice bio-modal__notice--warning">
              <AlertCircle size={18} className="bio-modal__notice-icon" />
              <span>{PRF_OLD_REGISTRATION_MESSAGE}</span>
            </div>
            <Button variant="gold" full onClick={done}>Mengerti</Button>
          </div>
        )}

        {step === 'error' && (
          <div className="bio-modal__body">
            <div className="bio-modal__notice bio-modal__notice--error">
              <AlertCircle size={18} className="bio-modal__notice-icon" />
              <span>{errMsg}</span>
            </div>
            <Button variant="gold" full onClick={activate}><Fingerprint size={18} /> Coba Lagi</Button>
            <Button variant="ghost" full onClick={later}>Nanti</Button>
          </div>
        )}
      </div>
    </div>
  );
}
