'use client';

/**
 * Vault Next — PINSettingsPanel
 * Sesi B: refactor pakai Button primitive.
 *
 * v2.3.2: PIN HANYA BERLAKU SELAMA APLIKASI TERBUKA (tidak lagi tersimpan di disk — lihat lib/vaultService.ts).
 * Dua keadaan "belum aktif": (1) belum pernah memakai PIN; (2) PIN pernah diaktifkan tetapi aplikasi dibuka ulang
 * sehingga PIN sesi hilang (hasPinPreference) → tawarkan "Buat PIN" lagi atau "Nonaktifkan PIN" (tanpa verifikasi PIN:
 * vault sudah terbuka dengan master password, dan tidak ada PIN yang bisa diverifikasi).
 */

import { useState } from 'react';
import { Lock, Unlock, Plus, Pencil, Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import { setupPin, verifyPin, removePin, hasPinSetup, hasPinPreference } from '@/lib/vaultService';
import { useAppStore } from '@/lib/store/appStore';
import { Button }      from '@/components/ui/primitives';
import { PIN_LENGTH, clearPinLength } from '@/lib/pinLength';

type PINMode = 'idle' | 'setup' | 'change-verify' | 'change-new' | 'remove-verify';

interface PINSettingsPanelProps {
  /** Langsung membuka form "Buat PIN" (dipakai SessionPinPrompt setelah aplikasi dibuka ulang). */
  startInSetup?: boolean;
  /** Dipanggil setelah PIN berhasil dibuat/diganti dan pesan sukses selesai ditampilkan. */
  onDone?: () => void;
}

export function PINSettingsPanel({ startInSetup = false, onDone }: PINSettingsPanelProps = {}) {
  const masterPw  = useAppStore((s) => s.masterPw);
  const pinExists = hasPinSetup();

  const [mode,           setMode]           = useState<PINMode>(startInSetup && !pinExists ? 'setup' : 'idle');
  const [pin,            setPin]            = useState('');
  const [pinConf,        setPinConf]        = useState('');
  const [pinErr,         setPinErr]         = useState('');
  const [pinSuccess,     setPinSuccess]     = useState('');
  const [loading,        setLoading]        = useState(false);
  const [localPinExists, setLocalPinExists] = useState(pinExists);
  // PIN pernah diaktifkan tetapi belum dibuat di sesi ini (aplikasi dibuka ulang)
  const [pendingPref,    setPendingPref]    = useState(!pinExists && hasPinPreference());

  const reset = () => { setMode('idle'); setPin(''); setPinConf(''); setPinErr(''); setPinSuccess(''); };

  const handleSetupSubmit = async () => {
    if (pin.length !== PIN_LENGTH) { setPinErr(`PIN harus ${PIN_LENGTH} digit`); return; }
    if (pin !== pinConf) { setPinErr('PIN tidak cocok'); return; }
    if (!masterPw) { setPinErr('Tidak dapat membaca master password sesi ini'); return; }
    setLoading(true);
    try {
      await setupPin(pin, masterPw); clearPinLength();
      setLocalPinExists(true); setPendingPref(false); setPinSuccess('PIN berhasil dibuat!');
      setTimeout(() => { reset(); onDone?.(); }, 1500);
    } catch { setPinErr('Gagal menyimpan PIN'); } finally { setLoading(false); }
  };

  const handleChangeVerify = async () => {
    if (!pin) { setPinErr('Masukkan PIN lama'); return; }
    setLoading(true);
    try {
      const ok = await verifyPin(pin);
      if (!ok) { setPinErr('PIN salah'); setLoading(false); return; }
      setMode('change-new'); setPin(''); setPinConf(''); setPinErr('');
    } finally { setLoading(false); }
  };

  const handleChangeNew = async () => {
    if (pin.length !== PIN_LENGTH) { setPinErr(`PIN baru harus ${PIN_LENGTH} digit`); return; }
    if (pin !== pinConf) { setPinErr('PIN tidak cocok'); return; }
    if (!masterPw) { setPinErr('Tidak dapat membaca master password sesi ini'); return; }
    setLoading(true);
    try {
      await setupPin(pin, masterPw); clearPinLength();
      setPinSuccess('PIN berhasil diubah!'); setTimeout(() => { reset(); onDone?.(); }, 1500);
    } catch { setPinErr('Gagal menyimpan PIN baru'); } finally { setLoading(false); }
  };

  const handleRemoveVerify = async () => {
    if (!pin) { setPinErr('Masukkan PIN untuk konfirmasi'); return; }
    setLoading(true);
    try {
      const ok = await verifyPin(pin);
      if (!ok) { setPinErr('PIN salah'); setLoading(false); return; }
      removePin(); clearPinLength(); setLocalPinExists(false); setPendingPref(false); setPinSuccess('PIN berhasil dihapus.'); setTimeout(reset, 1500);
    } finally { setLoading(false); }
  };

  // Nonaktifkan PIN yang belum dibuat di sesi ini: tidak ada PIN untuk diverifikasi, vault sudah terbuka dengan master password.
  const handleDisablePending = () => { removePin(); clearPinLength(); setPendingPref(false); setLocalPinExists(false); };

  const isNewMode = mode === 'setup' || mode === 'change-new';
  // PIN baru: tepat 6 digit. PIN lama (verifikasi/hapus): longgar 8 supaya PIN buatan v1 (4–8 digit) tetap bisa diverifikasi lalu diganti ke 6 digit.
  const cap = isNewMode ? PIN_LENGTH : 8;
  const renderPinInputs = (withConfirm = false) => (
    <div className="pin-settings__inputs">
      <div className="form-group">
        <label className="form-label" htmlFor="ps-pin">
          {mode === 'change-verify' ? 'PIN Lama' : mode === 'remove-verify' ? 'PIN (konfirmasi)' : mode === 'change-new' ? 'PIN Baru' : `PIN (${PIN_LENGTH} digit)`}
        </label>
        <input id="ps-pin" className={`input mono ${pinErr ? 'input--error' : ''}`}
          type="password" inputMode="numeric" value={pin}
          onChange={(e) => { setPin(e.target.value.replace(/\D/g, '').slice(0, cap)); setPinErr(''); }}
          placeholder={'•'.repeat(PIN_LENGTH)} autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (mode === 'setup')          handleSetupSubmit();
              if (mode === 'change-verify')  handleChangeVerify();
              if (mode === 'change-new')     handleChangeNew();
              if (mode === 'remove-verify')  handleRemoveVerify();
            }
            if (e.key === 'Escape') reset();
          }}
        />
      </div>
      {withConfirm && (
        <div className="form-group">
          <label className="form-label" htmlFor="ps-pin-conf">Ulangi PIN</label>
          <input id="ps-pin-conf" className={`input mono ${pinErr ? 'input--error' : ''}`}
            type="password" inputMode="numeric" value={pinConf}
            onChange={(e) => { setPinConf(e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH)); setPinErr(''); }}
            placeholder={'•'.repeat(PIN_LENGTH)}
            onKeyDown={(e) => { if (e.key === 'Enter') { if (mode === 'setup') handleSetupSubmit(); if (mode === 'change-new') handleChangeNew(); } }}
          />
        </div>
      )}
      {pinErr    && <p className="form-error">{pinErr}</p>}
      {pinSuccess && <p className="form-hint" style={{ color: 'var(--success)' }}>{pinSuccess}</p>}
    </div>
  );

  const spinner = <Loader2 size={17} style={{ animation: 'spin 1s linear infinite' }} />;

  return (
    <div className="pin-settings">
      {mode === 'idle' && (
        <>
          <div className="pin-settings__status">
            <span className="pin-settings__status-icon">{localPinExists ? <Lock size={20} /> : <Unlock size={20} />}</span>
            <span className="pin-settings__status-text">
              {localPinExists ? 'PIN aktif' : pendingPref ? 'PIN belum diatur untuk sesi ini' : 'PIN belum dikonfigurasi'}
            </span>
          </div>
          <p className="form-hint">
            PIN hanya berlaku selama aplikasi terbuka. Setelah ditutup atau dimuat ulang, masuk dengan master password
            lalu atur PIN lagi.
          </p>
          <div className="pin-settings__actions">
            {!localPinExists ? (
              <>
                <Button variant="primary" onClick={() => { setMode('setup'); setPinErr(''); }} leftIcon={<Plus size={17} />}>
                  Buat PIN
                </Button>
                {pendingPref && (
                  <Button variant="ghost" onClick={handleDisablePending}>Nonaktifkan PIN</Button>
                )}
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => { setMode('change-verify'); setPinErr(''); }} leftIcon={<Pencil size={17} />}>
                  Ganti PIN
                </Button>
                <Button variant="danger" onClick={() => { setMode('remove-verify'); setPinErr(''); }} leftIcon={<Trash2 size={17} />}>
                  Hapus PIN
                </Button>
              </>
            )}
          </div>
        </>
      )}

      {mode === 'setup' && (
        <>
          <h4 className="pin-settings__form-title">Buat PIN Baru</h4>
          {renderPinInputs(true)}
          <div className="pin-settings__form-actions">
            <Button variant="ghost" onClick={reset} disabled={loading}>Batal</Button>
            <Button variant="primary" onClick={handleSetupSubmit} disabled={loading}>
              {loading ? spinner : 'Buat PIN'}
            </Button>
          </div>
        </>
      )}

      {mode === 'change-verify' && (
        <>
          <h4 className="pin-settings__form-title">Verifikasi PIN Lama</h4>
          {renderPinInputs(false)}
          <div className="pin-settings__form-actions">
            <Button variant="ghost" onClick={reset} disabled={loading}>Batal</Button>
            <Button variant="primary" onClick={handleChangeVerify} disabled={loading}>
              {loading ? spinner : 'Lanjut'}
            </Button>
          </div>
        </>
      )}

      {mode === 'change-new' && (
        <>
          <h4 className="pin-settings__form-title">PIN Baru</h4>
          {renderPinInputs(true)}
          <div className="pin-settings__form-actions">
            <Button variant="ghost" onClick={reset} disabled={loading}>Batal</Button>
            <Button variant="primary" onClick={handleChangeNew} disabled={loading}>
              {loading ? spinner : 'Simpan PIN Baru'}
            </Button>
          </div>
        </>
      )}

      {mode === 'remove-verify' && (
        <>
          <h4 className="pin-settings__form-title">Hapus PIN</h4>
          <p className="pin-settings__warn">
            <AlertTriangle size={17} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
            Masukkan PIN untuk mengonfirmasi penghapusan.
          </p>
          {renderPinInputs(false)}
          <div className="pin-settings__form-actions">
            <Button variant="ghost" onClick={reset} disabled={loading}>Batal</Button>
            <Button variant="danger" onClick={handleRemoveVerify} disabled={loading} leftIcon={!loading ? <Trash2 size={17} /> : undefined}>
              {loading ? spinner : 'Hapus PIN'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
