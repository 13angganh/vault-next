'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { DUR, EASE } from '@/lib/animation';
import { Button } from '@/components/ui/primitives';
import { Sun, Moon, KeyRound, Fingerprint, RefreshCw, ArrowLeft, Plus, Loader2, Eye, EyeOff, Hash } from 'lucide-react';
import { VaultIcon }          from '@/components/common/LoadingScreen';
import { useTheme }           from '@/components/providers/ThemeProvider';
import { PINPad }             from './PINPad';
import { PIN_LENGTH } from '@/lib/pinLength';
import { RecoveryPanel }      from './RecoveryPanel';
import { SetupFlow }          from './SetupFlow';
import { BiometricHintModal, BIO_STALE_MESSAGE } from './BiometricHintModal';
import { lsGet, LS_BIO_CRED_ID } from '@/lib/storage';
import { setBioSession } from '@/lib/bioSession';
import { hasPrfBlob, removePrfBlob } from '@/lib/bioPrf';
import { useAppStore } from '@/lib/store/appStore';
import {
  unlockVault, setupVault, verifyPinAndGetMaster,
  hasPinSetup, recoverMasterPw, hasVaultData, getVaultHint,
} from '@/lib/vaultService';
import { isIosBrowserTab, IOS_TAB_WARNING } from '@/lib/storagePersistence';
import type { UnlockPayload } from '@/lib/vaultService';

function hasBiometricCredential(): boolean {
  if (typeof window === 'undefined') return false;
  // F2-07. v2.4.0: blob sidik jari permanen juga cukup (tombol tampil walau tidak ada sesi memori setelah aplikasi dibuka ulang)
  return (!!lsGet(LS_BIO_CRED_ID) || hasPrfBlob()) && !!window.PublicKeyCredential;
}

type Panel = 'pin' | 'master' | 'seed' | 'recovery' | 'setup' | 'overwrite';

/** v2.3.3: kata yang harus diketik sebelum vault yang sudah ada boleh ditimpa vault baru. */
export const OVERWRITE_CONFIRM_WORD = 'HAPUS';

const MAX_PIN_ATTEMPTS = 5;
const PIN_LOCKOUT_MS   = 5 * 60 * 1000;

interface LockScreenProps {
  onUnlocked: (payload: UnlockPayload, masterPw: string) => void;
}

export function LockScreen({ onUnlocked }: LockScreenProps) {
  const { theme, toggleTheme } = useTheme();

  const initialPanel = (): Panel => {
    if (!hasVaultData()) return 'setup';
    if (hasPinSetup())   return 'pin';
    return 'master';
  };

  const [panel,         setPanel]         = useState<Panel>(initialPanel);
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState('');
  const [showBiometric, setShowBiometric] = useState(false);

  // F2-12: PIN state dari appStore (tidak duplikat)
  const pinBuf         = useAppStore((s) => s.pinBuffer);
  const pinAttempts    = useAppStore((s) => s.pinAttempts);
  const pinLockedUntil = useAppStore((s) => s.pinLockedUntil);
  const appendPin      = useAppStore((s) => s.appendPin);
  const clearPin       = useAppStore((s) => s.clearPin);
  const incrementPinAttempts = useAppStore((s) => s.incrementPinAttempts);
  const _resetPinAttempts    = useAppStore((s) => s.resetPinAttempts);
  const setPinLocked         = useAppStore((s) => s.setPinLocked);
  const [lockRemain,     setLockRemain]     = useState(0);

  const [masterInput, setMasterInput] = useState('');
  const [masterShow,  setMasterShow]  = useState(false);
  const [seedInput,   setSeedInput]   = useState('');
  // v2.3.3 (#4): "Vault baru" pada perangkat yang SUDAH berisi vault menimpa vault lama secara permanen.
  const [overwriteInput, setOverwriteInput] = useState('');
  const overwriteOk = useRef(false);

  const hint           = getVaultHint();
  const iosTab         = isIosBrowserTab(); // v2.5.0 (audit #19)
  const pinLocked      = Date.now() < pinLockedUntil;
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!pinLocked) { setLockRemain(0); return; }
    const tick = () => {
      const r = Math.ceil((pinLockedUntil - Date.now()) / 1000);
      setLockRemain(r <= 0 ? 0 : r);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [pinLockedUntil, pinLocked]);

  const goPanel = useCallback((p: Panel) => {
    setPanel(p); setError(''); setLoading(false);
    clearPin(); setMasterInput(''); setSeedInput(''); setOverwriteInput('');
    if (p !== 'setup') overwriteOk.current = false; // izin menimpa hanya berlaku selama alur pembuatan vault baru
  }, [clearPin]);

  const doUnlockWithMaster = useCallback(async (masterPw: string) => {
    setLoading(true); setError('');
    try {
      const payload = await unlockVault(masterPw);
      // v2.3.1: master password TIDAK ditulis ke penyimpanan apa pun. Cache sesi sidik jari (hanya memori) diisi
      // oleh app/page.tsx (handleUnlocked) untuk SEMUA jalur masuk lewat rememberForBiometric().
      onUnlocked(payload, masterPw);
    } catch (e) {
      setError((e as Error).message ?? 'Password salah');
      setLoading(false);
    }
  }, [onUnlocked]);

  /**
   * v2.4.0: login sidik jari. Sumber 'prf' = master password hasil dekripsi blob sidik jari permanen: bila TIDAK membuka
   * vault, blob itu usang (mis. password sudah diganti) → buang, minta aktifkan ulang, dan jangan menghitungnya sebagai
   * percobaan salah. Sumber memori memakai jalur master password biasa (perilaku v2.3.5).
   */
  const doUnlockWithBiometric = useCallback(async (pw: string, source?: 'prf') => {
    if (source !== 'prf') { await doUnlockWithMaster(pw); return; }
    setLoading(true); setError('');
    try {
      const payload = await unlockVault(pw);
      setBioSession(pw); // kunci otomatis berikutnya di halaman ini memakai sesi memori, tanpa PRF lagi
      onUnlocked(payload, pw);
    } catch (e) {
      const msg = (e as Error).message ?? '';
      if (msg === 'Password salah') {   // satu-satunya galat unlockVault untuk kunci yang tidak cocok
        removePrfBlob();
        setError(BIO_STALE_MESSAGE);
      } else {
        setError(msg || BIO_STALE_MESSAGE);
      }
      setLoading(false);
    }
  }, [doUnlockWithMaster, onUnlocked]);

  const handleMasterSubmit = () => {
    if (!masterInput.trim()) { setError('Masukkan master password'); return; }
    doUnlockWithMaster(masterInput);
  };

  const handlePinSubmit = useCallback(async () => {
    if (pinLocked) { setError(`PIN dikunci. Coba lagi dalam ${lockRemain} detik.`); return; }
    if (pinBuf.length !== PIN_LENGTH) { setError(`PIN harus ${PIN_LENGTH} digit`); return; }
    setLoading(true); setError('');
    try {
      const masterPw = await verifyPinAndGetMaster(pinBuf);
      clearPin();
      await doUnlockWithMaster(masterPw);
      // loading akan tetap true sampai komponen unmount saat vault terbuka — ini normal
    } catch (e) {
      clearPin();
      const msg = (e as Error).message ?? 'PIN salah';
      if (msg.includes('PIN belum aktif')) {
        // v2.3.2: PIN hanya berlaku selama aplikasi terbuka (tidak lagi tersimpan di disk). Kasus ini hanya terjadi
        // bila tab PIN sempat tampil lalu sesi PIN hilang; percobaan TIDAK dihitung.
        goPanel('master'); // goPanel mengosongkan galat — set pesan SETELAHNYA agar tampil (v2.1.0: sebelumnya terhapus)
        setError('PIN belum aktif untuk sesi ini. Masuk dengan master password, lalu atur PIN lagi.');
      } else {
        incrementPinAttempts();
        const next = pinAttempts + 1;
        if (next >= MAX_PIN_ATTEMPTS) {
          setPinLocked(Date.now() + PIN_LOCKOUT_MS);
          setError('Terlalu banyak percobaan. PIN dikunci 5 menit.');
        } else {
          setError(`PIN salah. ${MAX_PIN_ATTEMPTS - next} percobaan tersisa.`);
        }
      }
      setLoading(false);
    }
  }, [pinBuf, pinLocked, lockRemain, pinAttempts, incrementPinAttempts, setPinLocked, clearPin, doUnlockWithMaster, goPanel]);

  const handleRecoverySubmit = async (phrase: string) => {
    setLoading(true); setError('');
    try {
      const masterPw = await recoverMasterPw(phrase);
      const payload  = await unlockVault(masterPw);
      onUnlocked(payload, masterPw);
    } catch (e) {
      setError((e as Error).message ?? 'Recovery gagal');
      setLoading(false);
    }
  };

  // handleSeedLogin: alias ke handleRecoverySubmit (seed panel pakai textarea lokal)
  const handleSeedLogin = () => {
    if (!seedInput.trim()) { setError('Masukkan recovery phrase'); return; }
    handleRecoverySubmit(seedInput.trim());
  };

  const handleSetupComplete = async (masterPw: string, hintStr: string, recovery: string) => {
    // v2.3.3 (#4): pertahanan berlapis — jangan pernah menulis di atas vault yang ada tanpa konfirmasi eksplisit.
    if (hasVaultData() && !overwriteOk.current) throw new Error('Vault sudah ada');
    await setupVault({ masterPw, hint: hintStr, recoveryPhrase: recovery });
    const payload = await unlockVault(masterPw);
    onUnlocked(payload, masterPw);
  };

  const confirmOverwrite = () => {
    if (overwriteInput.trim().toUpperCase() !== OVERWRITE_CONFIRM_WORD) return;
    overwriteOk.current = true;
    goPanel('setup');
  };
  // Tautan "Vault baru": vault kosong langsung ke pembuatan; vault yang sudah ada wajib lewat konfirmasi.
  const startNewVault = () => goPanel(hasVaultData() ? 'overwrite' : 'setup');

  const hasPin   = hasPinSetup();
  const showTabs = panel === 'pin' || panel === 'master' || panel === 'seed';
  const tabs: { id: Panel; label: string; icon: React.ReactNode }[] = [
    ...(hasPin ? [{ id: 'pin' as Panel, label: 'PIN', icon: <Hash size={14} /> }] : []),
    { id: 'master', label: 'Password', icon: <KeyRound size={14} /> },
    { id: 'seed',   label: 'Seed',     icon: <RefreshCw size={14} /> },
  ];

  return (
    <>
      <div className={`ls ls2${panel === 'setup' || panel === 'recovery' || panel === 'overwrite' ? ' ls2--tall' : ''}${panel === 'pin' ? ' ls2--pin' : ''}`}>
        <div className="ls2-sp" aria-hidden="true" />
        <button className="ls-theme-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="ls2-hero">
          <div className="ls2-logo">
            <VaultIcon size={88} />
          </div>
          <h1 className="ls2-title"><span>Aurum</span> Vault</h1>
        </div>

        {showTabs && (
          <div className="ls2-tabs" role="tablist" aria-label="Metode masuk">
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-selected={panel === t.id}
                className={`ls2-tab${panel === t.id ? ' ls2-tab--on' : ''}`} onClick={() => goPanel(t.id)}>
                {t.icon}<span>{t.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="ls-card ls2-card">
          <AnimatePresence mode="wait" initial={false}>
          {panel === 'pin' && (
            <motion.div className="ls-panel" key="panel-pin"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={prefersReduced ? {} : { opacity: 1, y: 0 }}
              exit={prefersReduced ? {} : { opacity: 0, y: -8 }}
              transition={{ duration: DUR.normal, ease: EASE.out }}>
              <PINPad
                value={pinBuf}
                maxLen={PIN_LENGTH}
                label=""
                onDigit={(d) => {
                  if (!pinLocked && !loading && pinBuf.length < PIN_LENGTH) {
                    appendPin(d);
                    setError('');
                  }
                }}
                onDelete={() => {
                  if (!pinLocked && !loading) {
                    useAppStore.setState({ pinBuffer: pinBuf.slice(0, -1) });
                    setError('');
                  }
                }}
                onSubmit={handlePinSubmit}
                disabled={loading}
                locked={pinLocked}
                lockedLabel={`Dikunci ${lockRemain} detik lagi…`}
                error={error}
              />
            </motion.div>
          )}

          {/* ── Master Password ── */}
          {panel === 'master' && (
            <motion.div className="ls-panel" key="panel-master"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={prefersReduced ? {} : { opacity: 1, y: 0 }}
              exit={prefersReduced ? {} : { opacity: 0, y: -8 }}
              transition={{ duration: DUR.normal, ease: EASE.out }}>
              <div className="ls-section-title">Master Password</div>

              {hint && (
                <div className="ls-hint">
                  <span className="ls-hint__label">Petunjuk:</span> {hint}
                </div>
              )}

              <div className="ls-field">
                <div className="ls-pw-wrap">
                  <input
                    className="ls-input"
                    type={masterShow ? 'text' : 'password'}
                    value={masterInput}
                    onChange={(e) => { setMasterInput(e.target.value); setError(''); }}
                    onKeyDown={(e) => e.key === 'Enter' && handleMasterSubmit()}
                    placeholder="Masukkan master password…"
                    autoFocus
                    // v2.5.0 (audit #22): jangan undang password manager browser menyimpan master password (tersinkron ke cloud)
                    autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore
                    disabled={loading}
                  />
                  <button className="ls-pw-toggle" type="button"
                    onClick={() => setMasterShow((v) => !v)}
                    aria-label={masterShow ? 'Sembunyikan' : 'Tampilkan'}>
                    {masterShow ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {error && <p className="ls-error">{error}</p>}
              </div>
              <Button variant="gold" full onClick={handleMasterSubmit} disabled={loading || !masterInput}>
                {loading
                  ? <><Loader2 size={14} className="spin" /> Membuka…</>
                  : 'Buka Vault'}
              </Button>
            </motion.div>
          )}

          {/* ── Seed Phrase ── */}
          {panel === 'seed' && (
            <motion.div className="ls-panel" key="panel-seed"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={prefersReduced ? {} : { opacity: 1, y: 0 }}
              exit={prefersReduced ? {} : { opacity: 0, y: -8 }}
              transition={{ duration: DUR.normal, ease: EASE.out }}>
              <div className="ls-section-title">Masuk via Seed Phrase</div>

              <div className="ls-field">
                <label className="ls-label">Recovery Phrase (pisahkan spasi)</label>
                <textarea
                  className="ls-textarea"
                  value={seedInput}
                  onChange={(e) => { setSeedInput(e.target.value); setError(''); }}
                  placeholder="kata1 kata2 kata3 kata4 kata5…"
                  rows={3}
                  autoFocus
                  autoCorrect="off"
                  autoCapitalize="off"
                  autoComplete="off"
                  spellCheck={false}
                  inputMode="text"
                  enterKeyHint="done"
                  disabled={loading}
                />
                {error && <p className="ls-error">{error}</p>}
              </div>
              <Button variant="gold" full onClick={handleSeedLogin} disabled={loading || !seedInput.trim()}>
                {loading
                  ? <><Loader2 size={14} className="spin" /> Membuka…</>
                  : 'Buka Vault'}
              </Button>
            </motion.div>
          )}

          {/* ── Recovery ── */}
          {panel === 'recovery' && (
            <motion.div className="ls-panel" key="panel-recovery"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={prefersReduced ? {} : { opacity: 1, y: 0 }}
              exit={prefersReduced ? {} : { opacity: 0, y: -8 }}
              transition={{ duration: DUR.normal, ease: EASE.out }}>
              <RecoveryPanel
                onSubmit={handleRecoverySubmit}
                onBack={() => goPanel(hasPinSetup() ? 'pin' : 'master')}
                loading={loading}
                error={error}
              />
            </motion.div>
          )}

          {/* ── Konfirmasi menimpa vault yang ada (#4) ── */}
          {panel === 'overwrite' && (
            <motion.div className="ls-panel" key="panel-overwrite"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={prefersReduced ? {} : { opacity: 1, y: 0 }}
              exit={prefersReduced ? {} : { opacity: 0, y: -8 }}
              transition={{ duration: DUR.normal, ease: EASE.out }}>
              <div className="ls-section-title">Hapus vault ini?</div>
              <p className="ls-hint">
                Membuat vault baru akan <strong>menghapus permanen</strong> seluruh data di perangkat ini, termasuk seed phrase dan
                password. Tanpa file backup, data tidak bisa dipulihkan. Bila Anda hanya lupa password, pakai &quot;Lupa password?&quot;.
              </p>
              <div className="ls-field">
                <label className="ls-label" htmlFor="ls-overwrite-word">Ketik {OVERWRITE_CONFIRM_WORD} untuk melanjutkan</label>
                <input
                  id="ls-overwrite-word"
                  className="ls-input"
                  type="text"
                  value={overwriteInput}
                  onChange={(e) => setOverwriteInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && confirmOverwrite()}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                />
              </div>
              <Button variant="danger" full onClick={confirmOverwrite}
                disabled={overwriteInput.trim().toUpperCase() !== OVERWRITE_CONFIRM_WORD}>
                Hapus &amp; buat vault baru
              </Button>
            </motion.div>
          )}

          {/* ── Setup Baru ── */}
          {panel === 'setup' && (
            <motion.div className="ls-panel" key="panel-setup"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={prefersReduced ? {} : { opacity: 1, y: 0 }}
              exit={prefersReduced ? {} : { opacity: 0, y: -8 }}
              transition={{ duration: DUR.normal, ease: EASE.out }}>
              <SetupFlow onComplete={handleSetupComplete} />
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {showTabs && hasBiometricCredential() && (
          <button className="ls2-bio" onClick={() => setShowBiometric(true)} aria-label="Buka dengan sidik jari">
            <Fingerprint size={20} /><span>Masuk dengan sidik jari</span>
          </button>
        )}

        <div className="ls2-links">
          {panel === 'recovery' || panel === 'setup' || panel === 'overwrite' ? (
            <button className="ls2-link" onClick={() => goPanel(hasPinSetup() ? 'pin' : 'master')}>
              <ArrowLeft size={13} /> Kembali ke login
            </button>
          ) : (
            <>
              <button className="ls2-link" onClick={() => goPanel('recovery')}><RefreshCw size={13} /> Lupa password?</button>
              <button className="ls2-link" onClick={startNewVault}><Plus size={13} /> Vault baru</button>
            </>
          )}
        </div>

        {/* v2.5.0 (audit #19): Safari iOS menghapus data situs yang tidak dibuka 7 hari bila tidak dipasang ke Layar Utama. */}
        {iosTab && <p className="ls-hint ls-ios-warn" role="note">{IOS_TAB_WARNING}</p>}

        <div className="ls2-sp" aria-hidden="true" />
      </div>
      {showBiometric && (
        <BiometricHintModal
          mode="auth"
          onClose={() => setShowBiometric(false)}
          onSuccess={async (pw, source) => { setShowBiometric(false); await doUnlockWithBiometric(pw, source); }}
        />
      )}
    </>
  );
}
