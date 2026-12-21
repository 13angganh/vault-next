'use client';

/**
 * Vault Next — BiometricModal (WebAuthn penuh)
 *
 * Mode:
 *  'register' — daftarkan credential biometrik baru (dari Pengaturan)
 *  'auth'     — verifikasi sidik jari saat lock screen
 *
 * Alur:
 *  1. Register: WebAuthn navigator.credentials.create() → simpan credentialId
 *  2. Auth: WebAuthn navigator.credentials.get() → onSuccess(masterPw dari storage)
 *
 * v2.4.0 — SIDIK JARI PERMANEN (WebAuthn PRF, lib/bioPrf.ts): bila perangkat mendukung ekstensi PRF, master password juga
 * disegel sebagai blob terenkripsi (kunci dari rahasia chip keamanan; rahasia itu tidak pernah disimpan) sehingga sidik
 * jari dapat membuka vault setelah aplikasi ditutup. Urutan login: (a) sesi memori → tanpa PRF; (b) tanpa sesi memori
 * tetapi ada blob → satu sentuhan PRF; (c) tidak ada keduanya → "Sesi biometrik belum aktif…". Tanpa dukungan PRF
 * perilaku v2.3.5 (hanya sesi memori) tetap persis sama.
 *
 * Penyimpanan sesi (v2.3.1 — perbaikan keamanan kritis):
 *  - Master password untuk sidik jari HANYA di memori halaman (lib/bioSession.ts). TIDAK ada lagi sessionStorage
 *    maupun localStorage `vault_bio_sess` (XOR dengan credentialId) — versi lama membuat master password dapat
 *    dipulihkan siapa pun yang membaca penyimpanan browser, karena kuncinya tersimpan persis di sebelahnya.
 *  - Akibatnya sidik jari aktif setelah masuk sekali (PIN/password) dan berlaku selama halaman/PWA tidak ditutup
 *    atau dimuat ulang. Setelahnya pengguna masuk dengan master password lagi (PIN pun hanya sesi sejak v2.3.2).
 */

import { useState, useEffect, useRef } from 'react';
import { lsGet, lsSet, LS_BIO_CRED_ID } from '@/lib/storage';
import { setBioSession, getBioSession, clearBioSessionMemory, purgeLegacySessionSecrets } from '@/lib/bioSession';
import {
  hasPrfBlob, removePrfBlob, sealMasterPassword, openMasterPassword, creationPrfEnabled, markPrfUnsupported,
  BioPrfUnavailableError, BioPrfDecryptError,
} from '@/lib/bioPrf';
import { Button } from '@/components/ui/primitives';
import { X, Fingerprint, CheckCircle2, AlertCircle, Loader2, Shield } from 'lucide-react';

/* ── Constants ── */
const RP_NAME    = 'Aurum Vault';
const USER_NAME  = 'vault-user';
const USER_ID    = new TextEncoder().encode('vault-next-user-001');

/* ── Sesi biometrik (hanya memori) ── */

/**
 * Hapus sesi biometrik: memori, blob sidik jari permanen (v2.4.0), dan sisa data versi lama di penyimpanan
 * (dipanggil saat sidik jari dihapus di Pengaturan).
 */
export function clearBioSession(): void {
  clearBioSessionMemory();
  removePrfBlob();
  purgeLegacySessionSecrets();
}

/** Pesan saat blob sidik jari permanen tidak lagi cocok (password diganti / credential berubah). */
export const BIO_STALE_MESSAGE = 'Sidik jari perlu diaktifkan ulang. Masuk dengan master password.';
/** Hasil registrasi: mode permanen (PRF) vs sesi (tanpa dukungan PRF). */
export const BIO_REGISTERED_PERMANENT = 'Sidik jari aktif. Anda bisa masuk dengan sidik jari setelah aplikasi ditutup dan dibuka lagi.';
/**
 * v2.5.0 (audit v2.4.0 #27): passkey platform sering tersinkron ke Google Password Manager / iCloud Keychain, sehingga
 * rahasia PRF juga tersedia di perangkat lain pada akun yang sama. residentKey tetap 'preferred' (mengubahnya berisiko
 * mematikan dukungan PRF di sebagian perangkat dan belum bisa diuji di semua platform) — risikonya disampaikan ke pengguna.
 */
export const PRF_SYNC_NOTE =
  'Bila passkey ini tersinkron ke akun Google/Apple, keamanan login sidik jari permanen ikut bergantung pada akun itu — ' +
  'lindungi akun tersebut dengan verifikasi 2 langkah.';
export const BIO_REGISTERED_SESSION = 'Sidik jari aktif selama aplikasi terbuka. Perangkat ini belum mendukung login sidik jari setelah aplikasi ditutup.';

/* ── Helpers ── */
// Chunked, bukan spread sekaligus — lihat catatan yang sama di lib/crypto.ts
function bufToB64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function b64ToBuf(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

function isWebAuthnSupported(): boolean {
  return typeof window !== 'undefined' &&
    !!window.PublicKeyCredential &&
    !!navigator.credentials;
}

/* ── Types ── */
interface BiometricHintModalProps {
  onClose:    () => void;
  mode?:      'register' | 'auth';
  masterPw?:  string;
  /**
   * Master password untuk membuka vault. `source === 'prf'` HANYA bila berasal dari blob sidik jari permanen (didekripsi
   * lewat PRF): pemanggil perlu tahu agar blob usang (password lama) bisa dibuang bila vault tidak terbuka. Jalur sesi
   * memori memanggil dengan SATU argumen seperti v2.3.5.
   */
  onSuccess?: (masterPw: string, source?: 'prf') => void;
}

export function BiometricHintModal({
  onClose,
  mode = 'auth',
  masterPw,
  onSuccess,
}: BiometricHintModalProps) {
  const [step,    setStep]    = useState<'idle' | 'loading' | 'success' | 'error' | 'session_expired'>('idle');
  const [errMsg,  setErrMsg]  = useState('');
  const [permanent, setPermanent] = useState(false);
  // credential yang sudah dibuat pada percobaan pendaftaran ini — "Coba Lagi" setelah pembatalan PRF hanya mengulang
  // penyegelan, tidak membuat credential kedua.
  const pending = useRef<{ credId: string; prf: boolean } | null>(null);
  const supported = isWebAuthnSupported();

  /* Auto-trigger auth saat modal dibuka dalam mode auth */
  useEffect(() => {
    if (mode !== 'auth' || !supported) return;
    // (a) sesi memori, atau (b) blob sidik jari permanen. Tidak ada keduanya → (c).
    const hasSS = !!getBioSession() || hasPrfBlob();
    if (!hasSS) {
      setErrMsg('Sesi biometrik belum aktif. Masuk sekali dengan master password — sidik jari aktif kembali setelahnya.');
      setStep('session_expired');
      return;
    }
    handleAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Register ── */
  async function handleRegister() {
    if (!masterPw) { setErrMsg('Master password diperlukan'); return; }
    setStep('loading');
    setErrMsg('');
    try {
      if (!pending.current) {
        const challenge = crypto.getRandomValues(new Uint8Array(32)) as Uint8Array<ArrayBuffer>;
        const credential = await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: RP_NAME },
            user: { id: USER_ID, name: USER_NAME, displayName: 'Pengguna Vault' },
            pubKeyCredParams: [
              { type: 'public-key', alg: -7  },
              { type: 'public-key', alg: -257 },
            ],
            authenticatorSelection: {
              authenticatorAttachment: 'platform',
              userVerification: 'required',
              residentKey: 'preferred',
            },
            timeout: 60000,
            // v2.4.0: minta dukungan PRF. Hanya `prf.enabled === true` yang berarti didukung.
            extensions: { prf: {} },
          } as PublicKeyCredentialCreationOptions,
        }) as PublicKeyCredential | null;

        if (!credential) throw new Error('Pendaftaran dibatalkan');

        const credId = bufToB64(credential.rawId);
        lsSet(LS_BIO_CRED_ID, credId);
        removePrfBlob();           // blob milik credential sebelumnya (bila ada) tidak berlaku untuk credential baru
        setBioSession(masterPw);   // hanya di memori (v2.3.1)
        pending.current = { credId, prf: creationPrfEnabled(credential) };
      }

      // v2.4.0: satu get PRF tambahan (sentuhan kedua) untuk rahasia + menulis blob. Hasil PRF dari create TIDAK
      // diandalkan (sebagian authenticator tidak mengembalikannya saat create).
      const { credId, prf } = pending.current;
      let sealed = false;
      if (prf) {
        try {
          await sealMasterPassword(masterPw, credId);
          sealed = true;
        } catch (e) {
          if (!(e instanceof BioPrfUnavailableError)) throw e;   // pembatalan dll. → galat, bisa dicoba lagi
        }
      }
      if (!sealed) markPrfUnsupported(credId);
      setPermanent(sealed);
      pending.current = null;
      setStep('success');
    } catch (err: unknown) {
      const e = err as Error;
      if (e.name === 'NotAllowedError') {
        setErrMsg('Permintaan biometrik ditolak atau dibatalkan.');
      } else if (e.name === 'NotSupportedError') {
        setErrMsg('Perangkat tidak mendukung biometrik platform.');
      } else {
        setErrMsg(e.message || 'Pendaftaran gagal.');
      }
      setStep('error');
    }
  }

  /* ── Auth ── */
  async function handleAuth() {
    setStep('loading');
    setErrMsg('');
    try {
      const credId = lsGet(LS_BIO_CRED_ID);
      if (!credId && !hasPrfBlob()) throw new Error('Belum ada sidik jari terdaftar. Daftarkan di Pengaturan terlebih dahulu.');

      const memPw = getBioSession();
      if (!memPw) {
        // (b) tanpa sesi memori: blob sidik jari permanen → satu sentuhan PRF (hasPrfBlob salah → (c)).
        if (!hasPrfBlob()) throw new Error('session_expired');
        const pw = await openMasterPassword();
        setStep('success');
        setTimeout(() => {
          onSuccess?.(pw, 'prf');
          onClose();
        }, 600);
        return;
      }

      // (a) sesi memori: verifikasi sidik jari seperti v2.3.5 (tanpa PRF)
      if (!credId) throw new Error('Belum ada sidik jari terdaftar. Daftarkan di Pengaturan terlebih dahulu.');
      const challenge = crypto.getRandomValues(new Uint8Array(32)) as Uint8Array<ArrayBuffer>;
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ type: 'public-key', id: b64ToBuf(credId) }],
          userVerification: 'required',
          timeout: 60000,
        },
      }) as PublicKeyCredential | null;

      if (!assertion) throw new Error('Verifikasi dibatalkan.');

      /* Ambil master pw dari memori (hilang bila halaman dimuat ulang) */
      const pw = getBioSession();
      if (!pw) {
        throw new Error('session_expired');
      }

      setStep('success');
      setTimeout(() => {
        onSuccess?.(pw);
        onClose();
      }, 600);
    } catch (err: unknown) {
      const e = err as Error;
      if (err instanceof BioPrfDecryptError) {
        // Blob tidak bisa dibuka dengan rahasia PRF saat ini (usang/rusak/diubah): tidak akan pernah berhasil → buang.
        removePrfBlob();
        setErrMsg(BIO_STALE_MESSAGE);
        setStep('session_expired');
        return;
      }
      if (e.name === 'NotAllowedError') {
        setErrMsg('Verifikasi biometrik ditolak atau dibatalkan.');
      } else if (e.message === 'session_expired') {
        setErrMsg('Sesi biometrik belum aktif. Masuk sekali dengan master password terlebih dahulu — sidik jari akan aktif kembali setelahnya.');
        setStep('session_expired');
        return;
      } else if (err instanceof BioPrfUnavailableError) {
        setErrMsg('Verifikasi gagal.');   // PRF hilang pada credential; blob dibiarkan (bukan keputusan menghapus)
      } else {
        setErrMsg(e.message || 'Verifikasi gagal.');
      }
      setStep('error');
    }
  }

  /* ── Render — v1.4.0: ganti 35 inline style blocks dengan className CSS ── */
  return (
    <div
      className="bio-modal-overlay"
      onClick={step !== 'loading' ? onClose : undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bio-modal-title"
    >
      <div className="bio-modal" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="bio-modal__header">
          <div className="bio-modal__header-left">
            <div className="bio-modal__icon">
              <Fingerprint size={20} />
            </div>
            <div>
              <div id="bio-modal-title" className="bio-modal__title">
                {mode === 'register' ? 'Daftarkan Biometrik' : 'Verifikasi Biometrik'}
              </div>
              <div className="bio-modal__subtitle">Sidik jari / Face ID</div>
            </div>
          </div>
          {step !== 'loading' && (
            <button className="ibtn" onClick={onClose} aria-label="Tutup">
              <X size={18} />
            </button>
          )}
        </div>

        <div className="bio-modal__divider" />

        {/* Tidak didukung */}
        {!supported && (
          <div className="bio-modal__state bio-modal__state--center">
            <AlertCircle size={36} className="bio-modal__state-icon bio-modal__state-icon--warning" />
            <p className="bio-modal__state-text">
              Browser atau perangkat ini tidak mendukung autentikasi biometrik.
              Gunakan Chrome/Safari terbaru di Android atau iOS.
            </p>
            <Button variant="ghost" full onClick={onClose}>Mengerti</Button>
          </div>
        )}

        {/* Idle — register */}
        {supported && mode === 'register' && step === 'idle' && (
          <div className="bio-modal__body">
            <div className="bio-modal__notice bio-modal__notice--teal">
              <Shield size={16} className="bio-modal__notice-icon" />
              Sidik jari aktif selama aplikasi tetap terbuka. Setelah ditutup atau dimuat ulang, masuk dulu dengan master password.
            </div>
            <Button variant="gold" full onClick={handleRegister}>
              <Fingerprint size={18} /> Daftarkan Sidik Jari
            </Button>
            <Button variant="ghost" full onClick={onClose}>Batal</Button>
          </div>
        )}

        {/* Idle — auth */}
        {supported && mode === 'auth' && step === 'idle' && (
          <div className="bio-modal__state bio-modal__state--center">
            <p className="bio-modal__state-text">Menunggu verifikasi biometrik…</p>
          </div>
        )}

        {/* Loading */}
        {step === 'loading' && (
          <div className="bio-modal__state bio-modal__state--center">
            <div className="bio-modal__spinner-wrap">
              <div className="bio-modal__spinner-bg">
                <Fingerprint size={32} />
              </div>
              <Loader2 size={64} className="bio-modal__spinner spin" />
            </div>
            <p className="bio-modal__state-text">
              {mode === 'register' ? 'Menunggu sidik jari…' : 'Verifikasi sidik jari…'}
            </p>
          </div>
        )}

        {/* Success */}
        {step === 'success' && (
          <div className="bio-modal__state bio-modal__state--center">
            <CheckCircle2 size={48} className="bio-modal__state-icon bio-modal__state-icon--teal" />
            <p className="bio-modal__state-label">
              {mode === 'register' ? 'Sidik jari terdaftar!' : 'Verifikasi berhasil!'}
            </p>
            {mode === 'register' && (
              <>
                <p className="bio-modal__state-text">{permanent ? BIO_REGISTERED_PERMANENT : BIO_REGISTERED_SESSION}</p>
                {permanent && <p className="bio-modal__state-text bio-modal__sync-note">{PRF_SYNC_NOTE}</p>}
                <Button variant="gold" full onClick={onClose}>Selesai</Button>
              </>
            )}
          </div>
        )}

        {/* Session expired */}
        {step === 'session_expired' && (
          <div className="bio-modal__body">
            <div className="bio-modal__notice bio-modal__notice--warning">
              <Fingerprint size={18} className="bio-modal__notice-icon" />
              <span>{errMsg}</span>
            </div>
            <Button variant="gold" full onClick={onClose}>Masuk dengan Master Password</Button>
          </div>
        )}

        {/* Error */}
        {step === 'error' && (
          <div className="bio-modal__body">
            <div className="bio-modal__notice bio-modal__notice--error">
              <AlertCircle size={18} className="bio-modal__notice-icon" />
              <span>{errMsg}</span>
            </div>
            {mode === 'auth' && (
              <Button variant="gold" full onClick={handleAuth}><Fingerprint size={18} /> Coba Lagi</Button>
            )}
            {mode === 'register' && (
              <Button variant="gold" full onClick={handleRegister}><Fingerprint size={18} /> Coba Lagi</Button>
            )}
            <Button variant="ghost" full onClick={onClose}>Tutup</Button>
          </div>
        )}
      </div>
    </div>
  );
}
