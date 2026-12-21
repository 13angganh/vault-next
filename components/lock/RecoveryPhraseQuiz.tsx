'use client';

/**
 * RecoveryPhraseQuiz + RecoveryWords + CopySecretButton — Aurum Vault v2.5.0 (audit v2.4.0 #20, #29)
 *
 * - RecoveryWords: grid kata bernomor (dipakai SetupFlow dan panel "Frasa pemulihan").
 * - RecoveryPhraseQuiz: sebelum frasa dipakai, pengguna wajib mengetik 3 kata pada posisi acak. Centang "sudah dicatat"
 *   saja tidak membuktikan apa pun; frasa yang salah dicatat = pemulihan gagal tepat saat dibutuhkan.
 * - CopySecretButton: menyalin hanya setelah peringatan riwayat clipboard. Pembersihan otomatis (lib/clipboard) hanya
 *   mengosongkan isi clipboard SAAT INI, bukan riwayatnya (Gboard, Samsung, Windows Win+V, sinkron clipboard).
 */
import { useMemo, useState } from 'react';
import { Copy, Check, ArrowLeft, ShieldCheck } from 'lucide-react';
import { copyToClipboard } from '@/lib/clipboard';
import { Button, ConfirmDialog } from '@/components/ui/primitives';
import { PanelFooter } from '@/components/ui/PanelSheet';

export const QUIZ_WORD_COUNT = 3;

export function RecoveryWords({ phrase, label = 'Recovery phrase' }: { phrase: string; label?: string }) {
  return (
    <div className="rp-words" role="list" aria-label={label} translate="no">
      {phrase.split(' ').map((w, i) => (
        <div key={i} className="rp-word" role="listitem">
          <span className="rp-word__num">{i + 1}</span>
          <span className="rp-word__val">{w}</span>
        </div>
      ))}
    </div>
  );
}

export const CLIPBOARD_HISTORY_WARNING =
  'Clipboard dikosongkan otomatis, tetapi riwayat clipboard (Gboard, Samsung, Windows Win+V, sinkron clipboard ' +
  'antar-perangkat) bisa tetap menyimpan salinannya. Lebih aman ditulis tangan di kertas.';

/** Tombol salin data rahasia dengan konfirmasi riwayat clipboard. */
export function CopySecretButton({ text, ttlMs, className = 'rp-tool', label = 'Salin' }: {
  text: string; ttlMs?: number; className?: string; label?: string;
}) {
  const [ask, setAsk] = useState(false);
  const [copied, setCopied] = useState(false);
  const doCopy = () => {
    setAsk(false);
    copyToClipboard(text, { sensitive: true, ttlMs })
      .then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); })
      .catch(() => {});
  };
  return (
    <>
      <button type="button" className={className} onClick={() => setAsk(true)}>
        {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Tersalin' : label}
      </button>
      <ConfirmDialog open={ask} onCancel={() => setAsk(false)} onConfirm={doCopy} variant="warning"
        title="Salin ke clipboard?" message={CLIPBOARD_HISTORY_WARNING} confirmLabel="Tetap salin" />
    </>
  );
}

/** Posisi acak berbeda (0-based, terurut) memakai crypto.getRandomValues. */
export function pickQuizPositions(wordCount: number, n = QUIZ_WORD_COUNT): number[] {
  const want = Math.min(n, wordCount);
  const picked = new Set<number>();
  const buf = new Uint32Array(1);
  while (picked.size < want) {
    crypto.getRandomValues(buf);
    picked.add(buf[0] % wordCount);
  }
  return [...picked].sort((a, b) => a - b);
}

/**
 * `layout`: 'setup' (bawaan) = gaya layar-kunci/pembuatan vault (input `setup-input`, tombol emas inline);
 *           'sheet' = gaya sheet Pengaturan (input `input`, galat `form-error`, aksi di footer menempel — `PanelFooter`).
 */
export function RecoveryPhraseQuiz({ phrase, onPassed, onBack, passLabel = 'Lanjut', layout = 'setup' }: {
  phrase: string; onPassed: () => void; onBack: () => void; passLabel?: string; layout?: 'setup' | 'sheet';
}) {
  const words = useMemo(() => phrase.split(' '), [phrase]);
  const positions = useMemo(() => pickQuizPositions(words.length), [words.length]);
  const [answers, setAnswers] = useState<string[]>(() => positions.map(() => ''));
  const [error, setError] = useState('');

  const check = () => {
    const ok = positions.every((p, i) => answers[i].trim().toLowerCase() === words[p]);
    if (!ok) { setError('Ada kata yang tidak cocok. Periksa catatanmu, lalu coba lagi.'); return; }
    onPassed();
  };

  if (layout === 'sheet') {
    return (
      <div className="pin-settings">
        <p className="form-hint">Buktikan frasa sudah dicatat dengan benar: ketik kata pada posisi berikut.</p>
        {positions.map((p, i) => (
          <div key={p} className="form-group">
            <label className="form-label" htmlFor={`rpq-${p}`}>Kata ke-{p + 1}</label>
            <input
              id={`rpq-${p}`}
              className="input mono"
              value={answers[i]}
              onChange={(e) => { const next = [...answers]; next[i] = e.target.value; setAnswers(next); setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') check(); }}
              aria-label={`Kata ke-${p + 1}`}
              autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
              translate="no"
            />
          </div>
        ))}
        {error && <p className="form-error" role="alert">{error}</p>}
        <PanelFooter>
          <Button variant="ghost" onClick={onBack} leftIcon={<ArrowLeft size={14} />}>Lihat lagi</Button>
          <Button variant="primary" onClick={check} disabled={answers.some((a) => !a.trim())}>
            {passLabel}
          </Button>
        </PanelFooter>
      </div>
    );
  }

  return (
    <div className="rp-quiz">
      <p className="setup-panel__desc">
        Buktikan frasa sudah dicatat dengan benar: ketik kata pada posisi berikut.
      </p>
      {positions.map((p, i) => (
        <label key={p} className="rp-quiz__row">
          <span className="rp-quiz__num">Kata ke-{p + 1}</span>
          <input
            className="setup-input rp-quiz__input"
            value={answers[i]}
            onChange={(e) => { const next = [...answers]; next[i] = e.target.value; setAnswers(next); setError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') check(); }}
            aria-label={`Kata ke-${p + 1}`}
            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
            translate="no"
          />
        </label>
      ))}
      {error && <div className="setup-error" role="alert">{error}</div>}
      <div className="setup-panel__row">
        <Button variant="ghost" onClick={onBack} leftIcon={<ArrowLeft size={14} />}>Lihat lagi</Button>
        <Button variant="gold" style={{ flex: 1 }} onClick={check} disabled={answers.some((a) => !a.trim())}
          leftIcon={<ShieldCheck size={15} />}>
          {passLabel}
        </Button>
      </div>
    </div>
  );
}
