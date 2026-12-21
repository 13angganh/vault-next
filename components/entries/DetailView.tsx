'use client';

/**
 * Vault Next — DetailView
 * View detail lengkap satu entri.
 * Desktop: modal overlay; Mobile: full-screen.
 *
 * Semua field, show/hide per field sensitif, copy semua field.
 * Edit / Hapus / Lock / Favorit action.
 * Escape key dismiss.
 *
 * v1.4.0: FieldRow & SeedSection dipindah ke top-level (di luar DetailView)
 * untuk cegah re-creation komponen setiap render — pola yang sama dengan
 * fix SectionWrap di SettingsView (v1.3.6). Delete diganti dari pola
 * double-tap ke ConfirmDialog agar konsisten dengan EntryCard/CategoryManager.
 */

import { useState, useEffect } from 'react';
import { X, Star, Lock, Unlock, Eye, EyeOff, Copy, Pencil, Trash2 } from 'lucide-react';
import { useAppStore }       from '@/lib/store/appStore';
import { saveVault }          from '@/lib/vaultService';
import { copyToClipboard }   from '@/lib/clipboard';
import { EntryIcon }          from '@/components/entries/EntryIcon';
import { ConfirmDialog }      from '@/components/ui/primitives';
import { useSeedGuard }       from '@/components/entries/useSeedGuard';
import { DEFAULT_CATEGORIES } from '@/lib/types';
import type { VaultEntry }    from '@/lib/types';

interface DetailViewProps {
  entry:   VaultEntry;
  onClose: () => void;
  onEdit:  (entry: VaultEntry) => void;
  onCopy:  (text: string, label: string) => void;
}

/* ── FieldRow: top-level component, bukan dideklarasikan di dalam DetailView ──
   Re-creation komponen tiap render = children unmount+mount = berkedip.
   ─────────────────────────────────────────────────────────────────────────── */
interface FieldRowProps {
  label:            string;
  value?:           string;
  sensitive?:       boolean;
  isVisible?:       boolean;
  onToggleVisible?: () => void;
  /** v2.3.3: argumen ke-3 = data rahasia → clipboard dibersihkan otomatis (lib/clipboard) */
  onCopy:           (value: string, label: string, sensitive?: boolean) => void;
  mono?:            boolean;
}

function FieldRow({
  label, value, sensitive = false, isVisible, onToggleVisible, onCopy, mono = false,
}: FieldRowProps) {
  if (!value) return null;
  const display = sensitive && !isVisible ? '••••••••' : value;
  return (
    <div className="detail-field">
      <span className="detail-field__label">{label}</span>
      <div className="detail-field__row">
        <span className={`detail-field__value ${mono ? 'mono' : ''}`}>{display}</span>
        <div className="detail-field__btns">
          {sensitive && (
            <button className="ibtn" onClick={onToggleVisible} aria-label={isVisible ? 'Sembunyikan' : 'Tampilkan'}>
              {isVisible ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          )}
          <button className="ibtn" onClick={() => onCopy(value, label, sensitive)} aria-label={`Salin ${label}`} title="Salin">
            <Copy size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── SeedSection: top-level component ── */
interface SeedSectionProps {
  seedPhrase?:     string[];
  seedShow:        boolean;
  onToggleVisible: () => void;
  onCopy:          (value: string, label: string, sensitive?: boolean) => void;
}

function SeedSection({ seedPhrase, seedShow, onToggleVisible, onCopy }: SeedSectionProps) {
  if (!seedPhrase?.length) return null;
  const words = seedPhrase;
  return (
    <div className="detail-field">
      <div className="detail-field__label-row">
        <span className="detail-field__label">Seed Phrase ({words.length} kata)</span>
        <div className="detail-field__btns">
          <button className="ibtn" onClick={onToggleVisible} aria-label={seedShow ? 'Sembunyikan' : 'Tampilkan'}>
            {seedShow ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
          {seedShow && (
            <button className="ibtn" onClick={() => onCopy(words.join(' '), 'Seed Phrase', true)} aria-label="Salin seed phrase">
              <Copy size={14} />
            </button>
          )}
        </div>
      </div>
      {seedShow ? (
        <div className="detail-seed-grid">
          {words.map((w, i) => (
            <span key={i} className="detail-seed-word mono">
              <span className="detail-seed-word__num">{i + 1}.</span> {w}
            </span>
          ))}
        </div>
      ) : (
        <span className="detail-field__value">{'•'.repeat(Math.min(words.length * 4, 40))}</span>
      )}
    </div>
  );
}

export function DetailView({ entry, onClose, onEdit, onCopy }: DetailViewProps) {
  const store      = useAppStore();
  const customCats = store.customCats;
  const lockedIds  = store.lockedIds;
  const pwVisible  = store.pwVisible;
  const seedVisible = store.seedVisible;

  const isLocked = lockedIds.includes(entry.id);
  const pwShow   = pwVisible[entry.id]   ?? false;
  const seedShow = seedVisible[entry.id] ?? false;

  // v1.4.0: ganti pola double-tap delConfirm -> ConfirmDialog (konsisten dgn EntryCard)
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const allCats  = [...DEFAULT_CATEGORIES, ...customCats];
  const catInfo  = allCats.find((c) => c.id === entry.cat) ?? { id: entry.cat, label: entry.cat };

  // v2.3.3 (#5): lewat lib/clipboard (bukan navigator.clipboard langsung) agar data rahasia dibersihkan otomatis.
  const copy = (text: string | undefined, label: string, sensitive = false) => {
    if (!text) return;
    copyToClipboard(text, { sensitive }).then(() => onCopy(text, label)).catch(() => {});
  };
  // v2.5.0 (audit #18, #29): tampilkan seed = verifikasi ulang; salin seed = peringatan riwayat clipboard.
  const { toggleSeed, copySeed, seedGuardElements } = useSeedGuard(entry.id, seedShow, copy);

  const handleFav = async () => {
    const updated = store.vault.map((e) =>
      e.id === entry.id ? { ...e, fav: !e.fav } : e,
    );
    store.setVault(updated);
    if (store.autoSaveEnabled) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      await saveVault(store.masterPw, updated, store.recycleBin, store.vaultMeta!, store.customCats, store.lockedIds, store.lockedCatIds, store.defaultCatFieldOverrides, store.customNetworks);
    }
  };

  const handleToggleLock = async () => {
    // Hitung newLocked dulu dari closure yang konsisten — hindari race condition
    const newLocked = lockedIds.includes(entry.id)
      ? lockedIds.filter((id) => id !== entry.id)
      : [...lockedIds, entry.id];
    // Update store
    store.setLockedIds(newLocked);
    // Selalu simpan locked state — ini data penting, tidak tergantung autoSave
    try {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      await saveVault(store.masterPw, store.vault, store.recycleBin, store.vaultMeta!, store.customCats, newLocked, store.lockedCatIds, store.defaultCatFieldOverrides, store.customNetworks);
    } catch {
      // Rollback jika save gagal
      store.setLockedIds(lockedIds);
    }
  };

  const doDelete = async () => {
    const newVault = store.vault.filter((e) => e.id !== entry.id);
    const newBin   = [...store.recycleBin, { ...entry, ts: Date.now() }];
    store.setVault(newVault);
    store.setRecycleBin(newBin);
    if (store.autoSaveEnabled) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      await saveVault(store.masterPw, newVault, newBin, store.vaultMeta!, store.customCats, store.lockedIds, store.lockedCatIds, store.defaultCatFieldOverrides, store.customNetworks);
    }
    onClose();
  };

  const handleDelete = () => setConfirmDelete(true);

  // ── All fields by category ────────────────────────────────────────────

  const renderAllFields = () => {
    const pw = (
      <FieldRow key="pass" label="Password" value={entry.pass} sensitive isVisible={pwShow} onToggleVisible={() => store.togglePwVisible(entry.id)} onCopy={copy} mono />
    );

    switch (entry.cat) {
      case 'email':
        return <>
          {entry.emailAddr && <FieldRow label="Alamat Email" value={entry.emailAddr} onCopy={copy} />}
          <FieldRow label="Username" value={entry.user} onCopy={copy} />
          {pw}
          <FieldRow label="URL" value={entry.url} onCopy={copy} />
          <FieldRow label="Catatan" value={entry.note} onCopy={copy} />
        </>;
      case 'kartu':
        return <>
          <FieldRow label="Nomor Kartu" value={entry.cardNo} sensitive isVisible={pwShow} onToggleVisible={() => store.togglePwVisible(entry.id)} onCopy={copy} mono />
          <FieldRow label="Nama Pemegang" value={entry.cardHolder} onCopy={copy} />
          <FieldRow label="Masa Berlaku" value={entry.cardExpiry} onCopy={copy} />
          <FieldRow label="CVV" value={entry.cardCVV} sensitive isVisible={pwShow} onToggleVisible={() => store.togglePwVisible(entry.id)} onCopy={copy} mono />
          <FieldRow label="PIN Kartu" value={entry.pass} sensitive isVisible={pwShow} onToggleVisible={() => store.togglePwVisible(entry.id)} onCopy={copy} mono />
          <FieldRow label="Catatan" value={entry.note} onCopy={copy} />
        </>;
      case 'wifi':
        return <>
          <FieldRow label="Nama Jaringan (SSID)" value={entry.wifiSSID ?? entry.user} onCopy={copy} />
          <FieldRow label="Password Wi-Fi" value={entry.wifiPass ?? entry.pass} sensitive isVisible={pwShow} onToggleVisible={() => store.togglePwVisible(entry.id)} onCopy={copy} mono />
          <FieldRow label="Catatan" value={entry.note} onCopy={copy} />
        </>;
      case 'crypto':
        return <>
          <FieldRow label="Username" value={entry.user} onCopy={copy} />
          {pw}
          <FieldRow label="Network" value={entry.network} onCopy={copy} />
          <FieldRow label="Alamat Wallet" value={entry.walletAddr} onCopy={copy} mono />
          <FieldRow label="Password Wallet" value={entry.walletPw} sensitive isVisible={pwShow} onToggleVisible={() => store.togglePwVisible(entry.id)} onCopy={copy} mono />
          <SeedSection
            seedPhrase={entry.seedPhrase}
            seedShow={seedShow}
            onToggleVisible={toggleSeed}
            onCopy={copySeed}
          />
          <FieldRow label="URL" value={entry.url} onCopy={copy} />
          <FieldRow label="Catatan" value={entry.note} onCopy={copy} />
        </>;
      default:
        return <>
          <FieldRow label="Username" value={entry.user} onCopy={copy} />
          {pw}
          <FieldRow label="URL" value={entry.url} onCopy={copy} />
          <FieldRow label="Catatan" value={entry.note} onCopy={copy} />
        </>;
    }
  };

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <>
    <div className="modal-overlay detail-overlay" role="dialog" aria-modal="true" aria-label={`Detail: ${entry.name}`} onClick={onClose}>
      <div className="modal detail-modal" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="detail-header">
          {/* v1.11.0: EntryIcon — lihat catatan yang sama di EntryCard.tsx */}
          <EntryIcon entry={entry} customCats={customCats} size="lg" />
          <div className="detail-header__info">
            <h2 className="detail-header__name">{entry.name}</h2>
            <span className="detail-header__cat">{catInfo.label}</span>
          </div>
          <div className="detail-header__badges">
            {entry.fav   && <span aria-label="Favorit"><Star size={14} fill="currentColor" style={{ color: 'var(--gold)' }} /></span>}
            {isLocked    && <span aria-label="Terkunci"><Lock size={14} /></span>}
          </div>
          <button className="ibtn detail-header__close" onClick={onClose} aria-label="Tutup"><X size={16} /></button>
        </div>

        {/* Body */}
        <div className="detail-body">
          {renderAllFields()}

          {entry.ts && (
            <p className="detail-ts">
              Terakhir diperbarui: {new Date(entry.ts).toLocaleString('id-ID')}
            </p>
          )}
        </div>

        {/* Action bar */}
        <div className="detail-actions">
          <button className="detail-action-btn" onClick={() => onEdit(entry)} title="Edit">
            <Pencil size={14} /> Edit
          </button>
          <button className="detail-action-btn" onClick={handleToggleLock} title={isLocked ? 'Lepas kunci' : 'Kunci'}>
            {isLocked ? <><Unlock size={14} /> Lepas</> : <><Lock size={14} /> Kunci</>}
          </button>
          <button
            className={`detail-action-btn ${entry.fav ? 'detail-action-btn--fav-active' : ''}`}
            onClick={handleFav}
            title={entry.fav ? 'Hapus favorit' : 'Tambah favorit'}
          >
            <Star size={14} fill={entry.fav ? 'currentColor' : 'none'} /> Favorit
          </button>
          <button
            className="detail-action-btn detail-action-btn--delete"
            onClick={handleDelete}
            title="Hapus"
          >
            <Trash2 size={14} /> Hapus
          </button>
        </div>
      </div>
    </div>

    {seedGuardElements}

    {/* ── Confirm: Hapus Entri ── */}
    <ConfirmDialog
      open={confirmDelete}
      onCancel={() => setConfirmDelete(false)}
      onConfirm={() => { setConfirmDelete(false); doDelete(); }}
      title="Pindahkan ke Sampah?"
      message={<>Entri <strong>{entry.name}</strong> akan dipindahkan ke sampah. Bisa dipulihkan nanti.</>}
      confirmLabel="Pindahkan"
      variant="danger"
    />
    </>
  );
}
