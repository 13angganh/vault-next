'use client';

/**
 * Vault Next — SetupFlow
 * Wizard multi-step setup vault pertama kali.
 * Sesi B: refactor pakai Button primitive.
 * Fix STYLE-01: inline style → CSS classes (styles/components/lock.css)
 */

import { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, KeyRound, ArrowRight, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { generateRecoveryPhrase, RECOVERY_WORD_COUNT } from '@/lib/recoveryPhrase';
import { RecoveryWords, RecoveryPhraseQuiz, CopySecretButton } from '@/components/lock/RecoveryPhraseQuiz';
import { Button } from '@/components/ui/primitives';
import { masterPasswordProblem } from '@/lib/masterPasswordPolicy';
import { MIN_MASTER_PW_LENGTH } from '@/lib/constants';

interface SetupFlowProps {
  onComplete: (masterPw: string, hint: string, recoveryPhrase: string) => Promise<void>;
}

/** v2.3.3: panjang minimum master password untuk vault BARU (sebelumnya 6). Sejak v2.3.5 didefinisikan di lib/constants.ts. */
export { MIN_MASTER_PW_LENGTH };

type Step = 'password' | 'hint' | 'recovery' | 'done';

export function SetupFlow({ onComplete }: SetupFlowProps) {
  const [step, setStep]           = useState<Step>('password');
  const [pw, setPw]               = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [showPw, setShowPw]       = useState(false);
  const [showPwC, setShowPwC]     = useState(false);
  const [hint, setHint]           = useState('');
  const [recovery, setRecovery]   = useState('');
  const [saved, setSaved]         = useState(false);
  const goRecovery = () => {
    // v2.3.4 (temuan #10): petunjuk disimpan tanpa enkripsi → tolak bila memuat master password (tanpa beda huruf besar/kecil).
    setError('');
    const h = hint.trim().toLowerCase();
    if (h && h.includes(pw.toLowerCase())) { setError('Petunjuk tidak boleh memuat password'); return; }
    if (!recovery) setRecovery(generateRecoveryPhrase());
    setStep('recovery');
  };
  const regenRecovery = () => { setRecovery(generateRecoveryPhrase()); setSaved(false); setQuizzing(false); };
  // v2.5.0 (audit #29): sebelum lanjut, pengguna wajib lolos kuis 3 kata acak (centang saja tidak membuktikan apa pun).
  const [quizzing, setQuizzing] = useState(false);
  const [error, setError]         = useState('');
  const [loading, setLoading]     = useState(false);

  const pwStrength = getStrength(pw);

  const handlePasswordNext = () => {
    setError('');
    // v2.3.3: master password = satu-satunya penghalang offline bila penyimpanan browser tersalin → minimal 12 karakter.
    // Hanya berlaku untuk vault BARU; vault lama dengan password lebih pendek tetap bisa dibuka (tidak ada pemeriksaan di unlock).
    // v2.5.0 (audit #21): selain panjang, tolak pola yang paling cepat ditebak (kata umum, urutan, kurang beragam).
    const problem = masterPasswordProblem(pw);
    if (problem) { setError(problem); return; }
    if (pw !== pwConfirm) { setError('Password tidak cocok'); return; }
    setStep('hint');
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      await onComplete(pw, hint, recovery);
    } catch {
      setError('Gagal membuat vault. Coba lagi.');
      setLoading(false);
    }
  };

  const stepLabels: Step[] = ['password', 'hint', 'recovery', 'done'];
  const stepIdx = stepLabels.indexOf(step);

  return (
    <div className="setup-flow">

      {/* Progress steps */}
      <div className="setup-steps">
        {stepLabels.map((s, i) => (
          <div key={s} className="setup-step">
            <div className={[
              'setup-step__dot',
              i < stepIdx   ? 'setup-step__dot--done'   : '',
              i === stepIdx ? 'setup-step__dot--active' : '',
            ].filter(Boolean).join(' ')}>
              {i < stepIdx
                ? <CheckCircle2 size={12} style={{ color: 'var(--bg)' }} />
                : (
                  <span className={`setup-step__num${i === stepIdx ? ' setup-step__num--active' : ''}`}>
                    {i + 1}
                  </span>
                )
              }
            </div>
            {i < stepLabels.length - 1 && (
              <div className={`setup-step__line${i < stepIdx ? ' setup-step__line--done' : ''}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step: Password */}
      {step === 'password' && (
        <div className="setup-panel">
          <h3 className="setup-panel__title">Buat Master Password</h3>
          {/* v2.5.0 (audit #22) */}
          <p className="form-hint setup-pm-note">Jangan simpan master password di password manager browser — tersinkron ke akun cloud.</p>
          <div className="setup-panel__fields">
            <div className="setup-panel__field-wrap">
              <input
                type={showPw ? 'text' : 'password'}
                value={pw}
                onChange={(e) => { setPw(e.target.value); setError(''); }}
                placeholder="Master password…"
                autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore
                autoFocus
                className={`setup-input${!!error && pw.length > 0 ? ' setup-input--error' : ''}`}
              />
              <ToggleEye show={showPw} onToggle={() => setShowPw((s) => !s)} />
            </div>

            {pw && (
              <div className="setup-strength">
                <div className="setup-strength__bars">
                  {Array.from({ length: 7 }, (_, i) => (
                    <div
                      key={i}
                      className="setup-strength__bar"
                      style={{ background: i < pwStrength.level ? pwStrength.color : undefined }}
                    />
                  ))}
                </div>
                <span className="setup-strength__label" style={{ color: pwStrength.color }}>
                  {pwStrength.label}
                </span>
              </div>
            )}

            <div className="setup-panel__field-wrap">
              <input
                type={showPwC ? 'text' : 'password'}
                value={pwConfirm}
                onChange={(e) => { setPwConfirm(e.target.value); setError(''); }}
                placeholder="Konfirmasi password…"
                autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore
                onKeyDown={(e) => e.key === 'Enter' && handlePasswordNext()}
                className={`setup-input${!!error && pwConfirm.length > 0 && pw !== pwConfirm ? ' setup-input--error' : ''}`}
              />
              <ToggleEye show={showPwC} onToggle={() => setShowPwC((s) => !s)} />
            </div>

            {error && <ErrMsg msg={error} />}

            <Button
              variant="gold"
              full
              disabled={!pw || !pwConfirm}
              onClick={handlePasswordNext}
              rightIcon={<ArrowRight size={15} />}
              style={{ marginTop: 'var(--space-2)' }}
            >
              Lanjut
            </Button>
          </div>
        </div>
      )}

      {/* Step: Hint */}
      {step === 'hint' && (
        <div className="setup-panel">
          <h3 className="setup-panel__title">
            Petunjuk Password{' '}
            <span className="setup-panel__title-muted">(opsional)</span>
          </h3>
          <p className="setup-panel__desc">
            <strong style={{ color: 'var(--text2)' }}>Jangan tulis password-nya langsung.</strong>{' '}
            Petunjuk disimpan tanpa enkripsi di perangkat dan tampil di layar kunci — siapa pun yang menyalin
            penyimpanan browser bisa membacanya.
          </p>
          <input
            type="text"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            placeholder="Contoh: nama hewan peliharaan + tahun lahir"
            maxLength={100}
            autoFocus
            className="setup-input"
            style={{ marginBottom: 'var(--space-5)' }}
          />
          {error && <ErrMsg msg={error} />}
          <div className="setup-panel__row">
            <Button variant="ghost" onClick={() => setStep('password')} leftIcon={<ArrowLeft size={14} />}>
              Kembali
            </Button>
            <Button variant="gold" style={{ flex: 1 }} onClick={goRecovery} rightIcon={<ArrowRight size={15} />}>
              Lanjut
            </Button>
          </div>
        </div>
      )}

      {/* Step: Recovery */}
      {step === 'recovery' && (
        <div className="setup-panel">
          <h3 className="setup-panel__title">Recovery Phrase</h3>
          {!quizzing ? (
            <>
              <p className="setup-panel__desc">
                Ini satu-satunya cara memulihkan akses jika kamu lupa master password. Tulis {RECOVERY_WORD_COUNT} kata ini
                secara berurutan di kertas dan simpan di tempat aman. Jangan difoto atau dibagikan.
              </p>
              <RecoveryWords phrase={recovery} />
              <div className="rp-tools">
                {/* v2.3.0: dibersihkan otomatis setelah 60 dtk; v2.5.0 (#29): peringatan riwayat clipboard dulu */}
                <CopySecretButton text={recovery} ttlMs={60_000} />
                <button type="button" className="rp-tool" onClick={regenRecovery}>
                  <RefreshCw size={14} />Buat ulang
                </button>
              </div>
              <label className="rp-ack">
                <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
                <span>Saya sudah mencatat {RECOVERY_WORD_COUNT} kata ini di tempat yang aman</span>
              </label>
              <div className="setup-panel__row">
                <Button variant="ghost" onClick={() => setStep('hint')} leftIcon={<ArrowLeft size={14} />}>
                  Kembali
                </Button>
                <Button variant="gold" style={{ flex: 1 }} disabled={!saved} onClick={() => setQuizzing(true)} rightIcon={<ArrowRight size={15} />}>
                  Lanjut
                </Button>
              </div>
            </>
          ) : (
            <RecoveryPhraseQuiz phrase={recovery} onPassed={() => { setQuizzing(false); setStep('done'); }} onBack={() => setQuizzing(false)} />
          )}
        </div>
      )}
      {step === 'done' && (
        <div className="setup-panel setup-panel--center">
          <div className="setup-done-icon">
            <ShieldCheck size={28} style={{ color: 'var(--teal)' }} />
          </div>
          <h3 className="setup-done-title">Vault siap dibuat!</h3>
          <div className="setup-summary">
            {[
              { label: 'Password', value: '••••••' + (pw.length > 6 ? '•'.repeat(pw.length - 6) : '') },
              { label: 'Petunjuk', value: hint || '(tidak diset)' },
              { label: 'Recovery', value: `${RECOVERY_WORD_COUNT} kata (dibuat otomatis)` },
            ].map((item) => (
              <div key={item.label} className="setup-summary__row">
                <span className="setup-summary__label">{item.label}</span>
                <span className="setup-summary__value">{item.value}</span>
              </div>
            ))}
          </div>
          {error && <ErrMsg msg={error} />}
          <div className="setup-panel__row">
            <Button variant="ghost" onClick={() => setStep('recovery')} leftIcon={<ArrowLeft size={14} />} />
            <Button
              variant="gold"
              style={{ flex: 1 }}
              loading={loading}
              onClick={handleFinish}
              leftIcon={!loading ? <KeyRound size={15} /> : undefined}
            >
              {loading ? 'Membuat Vault…' : 'Buat Vault Sekarang'}
            </Button>
          </div>
        </div>
      )}

    </div>
  );
}

/* ── Sub-components ── */

function ToggleEye({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="setup-eye-btn"
      aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
    >
      {show ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  );
}

function ErrMsg({ msg }: { msg: string }) {
  return <div className="setup-error">{msg}</div>;
}

function getStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8)           score++;
  if (pw.length >= 12)          score++;
  if (/[A-Z]/.test(pw))        score++;
  if (/[a-z]/.test(pw))        score++;
  if (/[0-9]/.test(pw))        score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length >= 16)          score++;
  const levels = [
    { label: 'Sangat Lemah',    color: 'var(--str-1)' },
    { label: 'Lemah',           color: 'var(--str-2)' },
    { label: 'Biasa',           color: 'var(--str-3)' },
    { label: 'Cukup',           color: 'var(--str-4)' },
    { label: 'Kuat',            color: 'var(--str-5)' },
    { label: 'Sangat Kuat',     color: 'var(--str-6)' },
    { label: 'Tak Tertandingi', color: 'var(--str-7)' },
  ];
  return { level: Math.min(score + 1, 7), ...levels[Math.min(score, 6)] };
}
