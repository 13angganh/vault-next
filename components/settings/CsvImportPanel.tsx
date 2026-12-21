'use client';

/**
 * CsvImportPanel — Aurum Vault v2.3.0
 *
 * Impor password dari CSV pengelola password lain (lihat lib/csvImport.ts untuk aturan & format). Seluruh proses di
 * perangkat. Alur: pilih berkas → ringkasan (format, jumlah siap impor, dilewati) → pilih kategori tujuan → Impor.
 * Penyimpanan memakai pola EntryForm: state memori diubah, vault disimpan terenkripsi, dan bila penyimpanan gagal
 * state di-rollback agar tampilan tidak berbohong tentang apa yang benar-benar tersimpan.
 */
import { useMemo, useRef, useState } from 'react';
import { FolderOpen, Loader2, FileSpreadsheet, ChevronRight } from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';
import { saveVault } from '@/lib/vaultService';
import { DEFAULT_CATEGORIES } from '@/lib/types';
import { planCsvImport, CSV_MAX_BYTES } from '@/lib/csvImport';
import { Button, ErrorState } from '@/components/ui/primitives';
import { PanelFooter } from '@/components/ui/PanelSheet';
import { OptionSheet } from '@/components/ui/OptionSheet';

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(typeof fr.result === 'string' ? fr.result : '');
    fr.onerror = () => reject(fr.error ?? new Error('Gagal membaca berkas'));
    fr.readAsText(file, 'utf-8');
  });
}

export function CsvImportPanel() {
  const vault      = useAppStore((s) => s.vault);
  const customCats = useAppStore((s) => s.customCats);
  const fileRef    = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState('');
  const [text, setText]         = useState('');
  const [cat, setCat]           = useState('lainnya');
  const [sheet, setSheet]       = useState(false);
  const [error, setError]       = useState('');
  const [busy, setBusy]         = useState(false);
  const [done, setDone]         = useState<number | null>(null);

  const categories = useMemo(
    () => [...DEFAULT_CATEGORIES.map((c) => ({ id: c.id, label: c.label })), ...customCats.map((c) => ({ id: c.id, label: c.label }))],
    [customCats],
  );
  const catLabel = categories.find((c) => c.id === cat)?.label ?? 'Lainnya';

  // Dihitung ulang saat teks, isi brankas, atau kategori berubah (id entri dibuat di sini, jadi hanya ikut memo).
  const result = useMemo(() => (text ? planCsvImport(text, vault, { cat }) : null), [text, vault, cat]);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setError(''); setDone(null); setText(''); setFileName('');
    if (!file) return;
    if (file.size > CSV_MAX_BYTES) { setError('Berkas terlalu besar (maksimal 5 MB).'); return; }
    try {
      setText(await readText(file));
      setFileName(file.name);
    } catch {
      setError('Berkas tidak bisa dibaca.');
    }
  };

  const doImport = async () => {
    if (!result || !result.ok || result.plan.entries.length === 0) return;
    const st = useAppStore.getState();
    if (!st.masterPw || !st.vaultMeta) { setError('Sesi tidak aktif — buka brankas dahulu.'); return; }
    const prev = st.vault;
    const baru = result.plan.entries;
    const newVault = [...baru, ...prev];
    setBusy(true); setError('');
    st.setVault(newVault);
    try {
      await saveVault(st.masterPw, newVault, st.recycleBin, st.vaultMeta, st.customCats, st.lockedIds, st.lockedCatIds, st.defaultCatFieldOverrides, st.customNetworks);
      setDone(baru.length);
      setText(''); setFileName('');
    } catch (err) {
      st.setVault(prev); // rollback — memori tidak boleh beda dari yang tersimpan
      setError(err instanceof Error && err.message ? err.message : 'Gagal menyimpan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const plan = result && result.ok ? result.plan : null;

  return (
    <div className="csvimp">
      <div className="backup-file-row">
        <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" onChange={onFile} style={{ display: 'none' }} aria-label="Berkas CSV" />
        <Button variant="ghost" onClick={() => fileRef.current?.click()} leftIcon={<FolderOpen size={14} />}>Pilih berkas CSV</Button>
        <span className="backup-file-name">{fileName || 'Belum ada berkas dipilih'}</span>
      </div>

      {error && <ErrorState title="Tidak bisa diimpor" message={error} className="backup-error-state" />}
      {result && !result.ok && <ErrorState title="Berkas tidak dikenali" message={result.error} className="backup-error-state" />}

      {plan && (
        <>
          <ul className="csvimp__sum" aria-label="Ringkasan impor">
            <li><FileSpreadsheet size={15} /> Format: <b>{plan.format}</b></li>
            <li className="csvimp__ok"><b>{plan.entries.length}</b> entri siap diimpor</li>
            {plan.skippedDuplicate > 0 && <li><b>{plan.skippedDuplicate}</b> duplikat dilewati</li>}
            {plan.skippedEmpty > 0 && <li><b>{plan.skippedEmpty}</b> baris kosong dilewati</li>}
            {plan.skippedUnsupported > 0 && <li><b>{plan.skippedUnsupported}</b> kartu/identitas dilewati</li>}
            {plan.totpIgnored && <li>Kunci autentikator (TOTP) tidak diimpor</li>}
          </ul>

          <button type="button" className="st-row st-row--tap csvimp__cat" onClick={() => setSheet(true)} aria-label={`Kategori tujuan: ${catLabel}`}>
            <span className="st-row__info"><span className="st-row__label">Kategori tujuan</span></span>
            <span className="st-row__value">{catLabel}</span>
            <ChevronRight size={18} className="st-row__chev" />
          </button>

          {/* v2.5.1: aksi utama menempel di bawah sheet, sama seperti panel Pengaturan lain */}
          <PanelFooter>
            <Button variant="primary" onClick={doImport} disabled={busy || plan.entries.length === 0}>
              {busy ? <><Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Mengimpor…</> : `Impor ${plan.entries.length} entri`}
            </Button>
          </PanelFooter>
        </>
      )}

      {done !== null && (
        <p className="backup-success" role="status">
          {done} entri diimpor. Hapus berkas CSV dari perangkat — isinya tidak terenkripsi.
        </p>
      )}

      <OptionSheet
        open={sheet} title="Kategori tujuan" value={cat} onClose={() => setSheet(false)}
        onSelect={(id) => setCat(id)} options={categories.map((c) => ({ id: c.id, label: c.label }))}
      />
    </div>
  );
}
