'use client';

/**
 * Vault Next — ChangeMasterPasswordPanel (v2.3.5, temuan #14)
 *
 * Ganti master password tanpa membuat vault baru. Logika (re-enkripsi atomik, reset PIN sesi/biometrik, pembuangan
 * salinan backup lama) ada di `changeMasterPassword` (lib/vaultService.ts); panel ini hanya mengumpulkan input,
 * memvalidasi, lalu memperbarui store setelah sukses.
 *
 * Bila vault punya frasa pemulihan, frasa WAJIB dimasukkan (ia menyimpan master password dan ikut diperbarui).
 * Pengguna yang kehilangan frasa dapat memilih membuang pemulihan lewat frasa.
 */

import { useState } from 'react';
import { KeyRound, AlertTriangle, Loader2, CheckCircle2 } from 'lucide-react';
import { changeMasterPassword } from '@/lib/vaultService';
import { MIN_MASTER_PW_LENGTH } from '@/lib/constants';
import { masterPasswordProblem } from '@/lib/masterPasswordPolicy';
import { useAppStore } from '@/lib/store/appStore';
import { Button } from '@/components/ui/primitives';
import { PanelFooter } from '@/components/ui/PanelSheet';
import { PasswordStrengthMeter } from '@/components/ui/PasswordStrengthMeter';

interface Props {
  /** Dipanggil setelah sukses dan pesan sukses sempat tampil. */
  onDone?: () => void;
  /** Dipanggil saat pengguna menekan Batal (menutup sheet). Bawaan: `onDone`. */
  onCancel?: () => void;
}

export function ChangeMasterPasswordPanel({ onDone, onCancel }: Props = {}) {
  const hasRecovery = useAppStore((s) => !!s.vaultMeta?.encMasterBySeed);
  const currentHint = useAppStore((s) => s.vaultMeta?.hint ?? '');

  const [oldPw,    setOldPw]    = useState('');
  const [newPw,    setNewPw]    = useState('');
  const [confirm,  setConfirm]  = useState('');
  const [phrase,   setPhrase]   = useState('');
  const [drop,     setDrop]     = useState(false);
  const [hint,     setHint]     = useState(currentHint);
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [done,     setDone]     = useState(false);

  const submit = async () => {
    setError('');
    if (!oldPw) { setError('Masukkan password saat ini'); return; }
    // v2.5.0 (audit #21): aturan yang sama dengan pembuatan vault.
    const problem = masterPasswordProblem(newPw);
    if (problem) { setError(problem.replace(/^Password /, 'Password baru ')); return; }
    if (newPw === oldPw) { setError('Password baru tidak boleh sama dengan password lama'); return; }
    if (newPw !== confirm) { setError('Konfirmasi password tidak cocok'); return; }
    if (hasRecovery && !drop && !phrase.trim()) { setError('Masukkan frasa pemulihan, atau pilih buang pemulihan'); return; }

    setLoading(true);
    try {
      const meta = await changeMasterPassword({
        oldPw, newPw,
        recoveryPhrase: hasRecovery && !drop ? phrase : undefined,
        dropRecovery: drop,
        hint,
      });
      // Vault mungkin terkunci otomatis selama PBKDF2 berjalan: jangan menulis password ke store yang sudah dikosongkan.
      const st = useAppStore.getState();
      if (st.isUnlocked) { st.setMasterPw(newPw); st.setVaultMeta(meta); }
      setOldPw(''); setNewPw(''); setConfirm(''); setPhrase('');
      setDone(true);
      setTimeout(() => onDone?.(), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengubah master password');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="pin-settings" role="status">
        <p className="pin-settings__ok">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>Master password berhasil diubah.</span>
        </p>
        <p className="form-hint">
          PIN sesi direset — atur PIN lagi di Pengaturan bila perlu. Salinan backup yang tersimpan di perangkat ini sudah
          dibuang karena masih memakai password lama. Berkas <code>.vault</code> yang pernah Anda unduh tetap terkunci
          dengan password lama: buat backup baru, lalu hapus yang lama.
        </p>
      </div>
    );
  }

  return (
    <div className="pin-settings">
      <p className="pin-settings__warn">
        <AlertTriangle size={17} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
        Seluruh vault dienkripsi ulang dengan password baru. Proses ini beberapa detik; jangan tutup halaman.
      </p>

      <div className="form-group">
        <label className="form-label" htmlFor="cmp-old">Password saat ini</label>
        <input id="cmp-old" className="input" type="password" autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore value={oldPw}
          onChange={(e) => { setOldPw(e.target.value); setError(''); }} disabled={loading} autoFocus />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="cmp-new">Password baru (min. {MIN_MASTER_PW_LENGTH} karakter)</label>
        <input id="cmp-new" className="input" type="password" autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore value={newPw}
          onChange={(e) => { setNewPw(e.target.value); setError(''); }} disabled={loading} />
        <PasswordStrengthMeter password={newPw} />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="cmp-confirm">Ulangi password baru</label>
        <input id="cmp-confirm" className="input" type="password" autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore value={confirm}
          onChange={(e) => { setConfirm(e.target.value); setError(''); }} disabled={loading} />
      </div>

      {hasRecovery && (
        <div className="form-group">
          <label className="form-label" htmlFor="cmp-phrase">Frasa pemulihan</label>
          <textarea id="cmp-phrase" className="input mono input--phrase" rows={3} value={phrase}
            autoCapitalize="off" autoCorrect="off" spellCheck={false}
            placeholder="Ketik frasa pemulihan Anda (5 atau 12 kata)"
            onChange={(e) => { setPhrase(e.target.value); setError(''); }} disabled={loading || drop} />
          <p className="form-hint">Frasa menyimpan password; ia ikut diperbarui agar tetap bisa memulihkan vault ini.</p>
          <label className="rp-ack" style={{ marginTop: 12 }}>
            <input type="checkbox" checked={drop} onChange={(e) => { setDrop(e.target.checked); setError(''); }} disabled={loading} />
            <span>Saya tidak punya frasanya — buang pemulihan lewat frasa</span>
          </label>
          {drop && <p className="form-hint">Setelah itu buat frasa 12 kata baru lewat Pengaturan → Frasa pemulihan.</p>}
        </div>
      )}

      <div className="form-group">
        <label className="form-label" htmlFor="cmp-hint">Petunjuk password baru (opsional)</label>
        <input id="cmp-hint" className="input" type="text" value={hint} maxLength={120}
          onChange={(e) => { setHint(e.target.value); setError(''); }} disabled={loading} />
        <p className="form-hint">Disimpan tanpa enkripsi dan tampil di layar kunci. Jangan tulis password-nya.</p>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {/* v2.5.1: aksi menempel di bawah sheet — dulu satu tombol setengah lebar di ujung isi yang panjang (harus digulir) */}
      <PanelFooter>
        <Button variant="ghost" onClick={() => (onCancel ?? onDone)?.()} disabled={loading}>Batal</Button>
        <Button variant="primary" onClick={submit} disabled={loading} leftIcon={!loading ? <KeyRound size={17} /> : undefined}>
          {loading ? <Loader2 size={17} style={{ animation: 'spin 1s linear infinite' }} /> : 'Ubah Password'}
        </Button>
      </PanelFooter>
    </div>
  );
}
