'use client';

/**
 * RecoveryPhrasePanel — Aurum Vault v2.5.0 (audit v2.4.0 #20)
 *
 * "Buat frasa pemulihan baru" tanpa membuat vault baru dan tanpa mengganti master password. Untuk pengguna yang lupa
 * frasa lamanya atau masih memakai frasa 5 kata (55 bit). Alur: master password → frasa 12 kata baru ditampilkan →
 * kuis 3 kata → baru disimpan (regenerateRecoveryPhrase, atomik). Sebelum kuis lulus TIDAK ada yang berubah, jadi frasa
 * lama tetap berlaku bila pengguna membatalkan di tengah jalan.
 */
import { useState } from 'react';
import { RefreshCw, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';
import { regenerateRecoveryPhrase } from '@/lib/vaultService';
import { generateRecoveryPhrase, RECOVERY_WORD_COUNT } from '@/lib/recoveryPhrase';
import { RecoveryWords, RecoveryPhraseQuiz, CopySecretButton } from '@/components/lock/RecoveryPhraseQuiz';
import { Button } from '@/components/ui/primitives';

type Step = 'auth' | 'show' | 'quiz' | 'done';

export function RecoveryPhrasePanel({ onDone }: { onDone?: () => void }) {
  const setVaultMeta = useAppStore((s) => s.setVaultMeta);
  const hasRecovery  = useAppStore((s) => !!s.vaultMeta?.encMasterBySeed);
  const [step, setStep]       = useState<Step>('auth');
  const [pw, setPw]           = useState('');
  const [phrase, setPhrase]   = useState('');
  const [saved, setSaved]     = useState(false);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  const start = () => {
    // Master password diverifikasi saat menyimpan (harus membuka vault_data); di sini hanya cocokkan dengan sesi agar
    // salah ketik ketahuan sebelum pengguna menulis 12 kata.
    if (pw !== useAppStore.getState().masterPw) { setError('Master password salah'); return; }
    setError(''); setPhrase(generateRecoveryPhrase()); setSaved(false); setStep('show');
  };

  const commit = async () => {
    setLoading(true); setError('');
    try {
      const meta = await regenerateRecoveryPhrase(pw, phrase);
      setVaultMeta(meta);
      setPw(''); setPhrase('');
      setStep('done');
    } catch (e) {
      setError((e as Error).message || 'Gagal menyimpan frasa baru');
      setStep('show');
    } finally {
      setLoading(false);
    }
  };

  if (step === 'done') {
    return (
      <div className="setup-panel setup-panel--center">
        <ShieldCheck size={28} style={{ color: 'var(--teal)' }} />
        <p className="form-hint" style={{ color: 'var(--success)' }}>
          Frasa pemulihan baru ({RECOVERY_WORD_COUNT} kata) aktif. Frasa lama tidak berlaku lagi.
        </p>
        <p className="form-hint">Unduh backup .vault baru: backup lama masih memakai frasa lama.</p>
        <Button variant="gold" onClick={onDone}>Selesai</Button>
      </div>
    );
  }

  if (step === 'quiz') {
    return (
      <div className="setup-panel">
        {error && <div className="setup-error" role="alert">{error}</div>}
        <RecoveryPhraseQuiz phrase={phrase} onBack={() => setStep('show')}
          onPassed={() => { void commit(); }} passLabel={loading ? 'Menyimpan…' : 'Simpan frasa baru'} />
      </div>
    );
  }

  if (step === 'show') {
    return (
      <div className="setup-panel">
        <p className="setup-panel__desc">
          Tulis {RECOVERY_WORD_COUNT} kata ini berurutan di kertas. Frasa baru BELUM aktif sampai kamu lolos verifikasi
          berikutnya; sampai saat itu frasa lama tetap berlaku.
        </p>
        <RecoveryWords phrase={phrase} label="Frasa pemulihan baru" />
        <div className="rp-tools">
          <CopySecretButton text={phrase} ttlMs={60_000} />
          <button type="button" className="rp-tool" onClick={() => { setPhrase(generateRecoveryPhrase()); setSaved(false); }}>
            <RefreshCw size={14} />Buat ulang
          </button>
        </div>
        <label className="rp-ack">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          <span>Saya sudah mencatat {RECOVERY_WORD_COUNT} kata ini di tempat yang aman</span>
        </label>
        {error && <div className="setup-error" role="alert">{error}</div>}
        <Button variant="gold" disabled={!saved} onClick={() => setStep('quiz')} rightIcon={<ArrowRight size={15} />}>
          Verifikasi
        </Button>
      </div>
    );
  }

  return (
    <div className="setup-panel">
      <p className="form-hint">
        {hasRecovery
          ? 'Ganti frasa pemulihan dengan frasa baru 12 kata. Frasa lama tidak perlu diingat dan tidak berlaku lagi setelahnya.'
          : 'Vault ini belum punya frasa pemulihan. Buat frasa 12 kata agar vault bisa dibuka bila master password terlupa.'}
        {' '}Master password dan isi vault tidak berubah.
      </p>
      <label className="form-label" htmlFor="rpp-pw">Master password</label>
      <input id="rpp-pw" className="input" type="password" value={pw} autoComplete="off"
        data-1p-ignore data-lpignore="true" data-bwignore
        onChange={(e) => { setPw(e.target.value); setError(''); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && pw) start(); }} />
      {error && <div className="setup-error" role="alert">{error}</div>}
      <Button variant="gold" disabled={!pw} onClick={start} rightIcon={<ArrowRight size={15} />}>
        Buat frasa baru
      </Button>
    </div>
  );
}
