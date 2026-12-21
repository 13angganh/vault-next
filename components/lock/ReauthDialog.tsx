'use client';

/**
 * ReauthDialog + useReauth — Aurum Vault v2.5.0 (audit v2.4.0 #18)
 *
 * Dialog "Verifikasi ulang" untuk aksi sensitif di vault yang sedang terbuka (lihat lib/reauth.ts). Menerima master
 * password atau PIN sesi; sidik jari bila terdaftar dan aktif. Percobaan salah memakai penghitung & lockout yang SAMA
 * dengan layar kunci (5 kali → 5 menit), jadi dialog ini tidak bisa dipakai untuk menebak PIN tanpa batas.
 *
 * Pemakaian:
 *   const { requireReauth, reauthDialog } = useReauth();
 *   requireReauth('Tampilkan seed phrase', () => toggle());
 *   return <>{...}{reauthDialog}</>;
 */
import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Fingerprint, ShieldCheck } from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';
import { checkReauthSecret, isRecentlyVerified, markVerified } from '@/lib/reauth';
import { hasPinSetup } from '@/lib/vaultService';
import { getBioSession } from '@/lib/bioSession';
import { hasPrfBlob } from '@/lib/bioPrf';
import { Modal, Button } from '@/components/ui/primitives';
import { BiometricHintModal } from '@/components/lock/BiometricHintModal';

export const REAUTH_MAX_ATTEMPTS = 5;
export const REAUTH_LOCKOUT_MS = 5 * 60 * 1000;

interface ReauthDialogProps {
  open: boolean;
  reason: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export function ReauthDialog({ open, reason, onSuccess, onCancel }: ReauthDialogProps) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [bio, setBio] = useState(false);
  const pinLockedUntil = useAppStore((s) => s.pinLockedUntil);
  const biometricEnabled = useAppStore((s) => s.biometricEnabled);
  const biometricCredId = useAppStore((s) => s.biometricCredId);
  const locked = Date.now() < pinLockedUntil;
  const canBio = biometricEnabled && !!biometricCredId && (!!getBioSession() || hasPrfBlob()) &&
    typeof window !== 'undefined' && !!window.PublicKeyCredential;

  const reset = () => { setInput(''); setError(''); setBusy(false); };
  const succeed = () => {
    const st = useAppStore.getState();
    st.resetPinAttempts();
    markVerified();
    reset();
    onSuccess();
  };

  const submit = async () => {
    if (!input || busy || locked) return;
    setBusy(true); setError('');
    const st = useAppStore.getState();
    const ok = await checkReauthSecret(input, st.masterPw);
    if (ok) { succeed(); return; }
    st.incrementPinAttempts();
    const next = useAppStore.getState().pinAttempts;
    if (next >= REAUTH_MAX_ATTEMPTS) {
      st.setPinLocked(Date.now() + REAUTH_LOCKOUT_MS);
      setError('Terlalu banyak percobaan. Coba lagi dalam 5 menit.');
    } else {
      setError(`Salah. ${REAUTH_MAX_ATTEMPTS - next} percobaan tersisa.`);
    }
    setInput('');
    setBusy(false);
  };

  const cancel = () => { reset(); onCancel(); };

  // Dirender ke document.body (portal): hook ini dipakai di dalam kartu entri yang punya transform — tanpa portal,
  // `position: fixed` modal terkunci di dalam kartu dan tergambar di belakangnya.
  if (typeof document === 'undefined') return null;
  return createPortal(
    <>
      <Modal open={open && !bio} onClose={cancel} title="Verifikasi ulang" size="sm">
        <div className="reauth">
          <p className="reauth__reason"><ShieldCheck size={16} aria-hidden="true" /> {reason}</p>
          <p className="form-hint">
            Masukkan master password{hasPinSetup() ? ' atau PIN' : ''} untuk melanjutkan.
          </p>
          <input
            className="input reauth__input"
            type="password"
            aria-label={hasPinSetup() ? 'Master password atau PIN' : 'Master password'}
            value={input}
            autoFocus
            autoComplete="off"
            data-1p-ignore data-lpignore="true" data-bwignore
            disabled={busy || locked}
            onChange={(e) => { setInput(e.target.value); setError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') void submit(); }}
          />
          {(error || locked) && (
            <p className="setup-error" role="alert">{locked ? 'Terlalu banyak percobaan. Coba lagi nanti.' : error}</p>
          )}
          <div className="reauth__actions">
            {canBio && (
              <Button variant="ghost" className="reauth__bio" onClick={() => setBio(true)} leftIcon={<Fingerprint size={16} />} disabled={locked}>
                Sidik jari
              </Button>
            )}
            <Button variant="ghost" onClick={cancel}>Batal</Button>
            <Button variant="primary" onClick={() => void submit()} loading={busy} disabled={!input || busy || locked}>
              Lanjutkan
            </Button>
          </div>
        </div>
      </Modal>
      {open && bio && (
        <BiometricHintModal
          mode="auth"
          onClose={() => setBio(false)}
          onSuccess={(pw) => {
            setBio(false);
            if (pw === useAppStore.getState().masterPw) succeed();
            else setError('Sidik jari tidak cocok dengan vault yang terbuka. Gunakan master password.');
          }}
        />
      )}
    </>,
    document.body,
  );
}

/** Menjalankan `action` langsung bila baru saja diverifikasi; kalau tidak, minta verifikasi dulu. */
export function useReauth() {
  const [pending, setPending] = useState<{ reason: string; action: () => void } | null>(null);

  const requireReauth = useCallback((reason: string, action: () => void) => {
    if (isRecentlyVerified()) { action(); return; }
    setPending({ reason, action });
  }, []);

  // Hanya dirender saat dibutuhkan: hook ini dipakai di setiap kartu entri, jadi dialog tertutup tidak boleh membebani daftar.
  const reauthDialog = pending ? (
    <ReauthDialog
      open
      reason={pending.reason}
      onCancel={() => setPending(null)}
      onSuccess={() => { const p = pending; setPending(null); p.action(); }}
    />
  ) : null;

  return { requireReauth, reauthDialog };
}
