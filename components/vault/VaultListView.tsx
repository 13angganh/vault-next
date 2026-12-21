'use client';

import React, { useState, forwardRef, useImperativeHandle, useMemo, useCallback, useEffect } from 'react';
import { Search as SearchIcon, Trash2, Lock, X,
  Star, FolderOpen, PackageOpen,
  LayoutGrid, ShieldOff,
} from 'lucide-react';
import { verifyPinAndGetMaster, saveVault } from '@/lib/vaultService';
import { Button, EmptyState, Skeleton, ConfirmDialog } from '@/components/ui/primitives';
import { useAppStore }       from '@/lib/store/appStore';
import { markVerified } from '@/lib/reauth';
import { REAUTH_MAX_ATTEMPTS, REAUTH_LOCKOUT_MS } from '@/components/lock/ReauthDialog';
import { DEFAULT_CATEGORIES } from '@/lib/types';
import { EntryCardMemo as EntryCard } from '@/components/entries/EntryCard';
import { DetailView }        from '@/components/entries/DetailView';
import { EntryForm, getFieldsForCat } from '@/components/entries/EntryForm';
import { entryMatchesQuery } from '@/lib/entryFields';
import { useToast }          from '@/components/ui/Toast';
import type { VaultEntry }   from '@/lib/types';
import type { SortType, FilterType } from '@/lib/store/appStore';
import { CategoryIcon } from '@/components/entries/CategoryIcon';
import { Star as OvStar, LayoutGrid as OvGrid, ArrowUpDown, ChevronDown as VChev } from 'lucide-react';
import { OptionSheet } from '@/components/ui/OptionSheet';

export interface VaultListViewRef {
  openAddForm: () => void;
}

interface VaultListViewProps {
  isVaultLoading?: boolean;
}

/* ── Filter chips: ikon + label per opsi ───────────────────────────────
   Sebelumnya "labels" berisi string dengan emoji ★/🔒 di-hardcode hanya
   untuk fav & locked, sedangkan all & no_pass tidak punya penanda visual
   sama sekali -- tidak konsisten. Sekarang semua 4 opsi pakai ikon Lucide
   yang sama dengan yang sudah dipakai EntryCard untuk badge favorit/
   terkunci (Star, Lock), didefinisikan di luar komponen (module-level)
   agar tidak dibuat ulang tiap render (pola sama dengan IMETA di
   HealthCheckPanel.tsx).
   ─────────────────────────────────────────────────────────────────────── */
const FILTER_META: Record<'all'|'fav'|'locked'|'no_pass', { icon: React.ReactNode; label: string }> = {
  all:     { icon: <LayoutGrid size={12} />,               label: 'Semua' },
  fav:     { icon: <Star size={12} fill="currentColor" />, label: 'Favorit' },
  locked:  { icon: <Lock size={12} />,                     label: 'Terkunci' },
  no_pass: { icon: <ShieldOff size={12} />,                label: 'Tanpa Pass' },
};

/* ── Skeleton placeholder — 3 kartu saat vault sedang decrypt ── */
function VaultSkeletonList() {
  return (
    <div className="vault-entries vault-skeleton-list" aria-busy="true" aria-label="Memuat entri…">
      {[0, 1, 2].map((i) => (
        <div key={i} className="entry-card vault-skeleton-card">
          <div className="vault-skeleton-row">
            <Skeleton circle width={36} height={36} />
            <div className="vault-skeleton-text">
              <Skeleton width="55%" height={13} style={{ marginBottom: 6 }} />
              <Skeleton width="35%" height={10} />
            </div>
            <Skeleton width={16} height={16} style={{ borderRadius: 4 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export const VaultListView = forwardRef<VaultListViewRef, VaultListViewProps>(
  function VaultListView({ isVaultLoading = false }, ref) {
    const vault         = useAppStore((s) => s.vault);
    const recycleBin    = useAppStore((s) => s.recycleBin);
    const customCats    = useAppStore((s) => s.customCats);
    const catOverrides  = useAppStore((s) => s.defaultCatFieldOverrides);
    // v2.0.0 (Tahap 3): lockedIds dilanggan lewat selector agar memo daftar ikut berubah
    // (sebelumnya dibaca lewat getState() di dalam memo tanpa masuk dependensi -> daftar "Terkunci" basi).
    const lockedIds     = useAppStore((s) => s.lockedIds);
    const currentFilter = useAppStore((s) => s.currentFilter);
    const searchQuery   = useAppStore((s) => s.searchQuery);
    const sortBy        = useAppStore((s) => s.sortBy);
    const setFilter     = useAppStore((s) => s.setFilter);
    const setSortBy     = useAppStore((s) => s.setSortBy);

    const [detailEntry,      setDetailEntry]      = useState<VaultEntry | null>(null);
    const [editEntry,        setEditEntry]        = useState<VaultEntry | null>(null);
    const [sheet,            setSheet]            = useState<null | 'cat' | 'sort'>(null);
    const [activeFilter,     setActiveFilter]     = useState<'all'|'fav'|'locked'|'no_pass'>('all');
    const [confirmEmptyBin,  setConfirmEmptyBin]  = useState(false);
    const [showAddForm,      setShowAddForm]      = useState(false);
    const [unlockEntry,      setUnlockEntry]      = useState<VaultEntry | null>(null);
    const [unlockInput,      setUnlockInput]      = useState('');
    const [unlockError,      setUnlockError]      = useState('');
    const [unlockLoading,    setUnlockLoading]    = useState(false);
    // Skeleton muncul sebentar saat pertama load agar ada transisi halus
    const [showSkeleton,     setShowSkeleton]     = useState(isVaultLoading);

    useEffect(() => {
      if (isVaultLoading) {
        setShowSkeleton(true);
      } else {
        // Tunda sedikit agar animasi shimmer terlihat jika data sudah ada
        const t = setTimeout(() => setShowSkeleton(false), 300);
        return () => clearTimeout(t);
      }
    }, [isVaultLoading]);

    const { showToast, ToastContainer } = useToast();

    useImperativeHandle(ref, () => ({
      openAddForm: () => setShowAddForm(true),
    }));

    const allCats = useMemo(() => [
      ...DEFAULT_CATEGORIES,
      ...customCats.map((c) => ({ id: c.id, label: c.label })),
    ], [customCats]);

    const filterLabel = useMemo(() => {
      if (currentFilter === 'all') return 'Semua Entri';
      if (currentFilter === 'fav') return 'Favorit';
      if (currentFilter === 'bin') return 'Sampah';
      const cat = allCats.find((c) => c.id === currentFilter);
      return cat ? cat.label : currentFilter;
    }, [currentFilter, allCats]);

    const isRecycleBin = currentFilter === 'bin';
    // v2.0.0 (Tahap 4B): chip cepat hanya ditampilkan di luar Sampah dan saat TIDAK mencari. Sebelumnya
    // activeFilter tetap menyaring daftar walau chipnya tersembunyi (mis. chip "Favorit" aktif lalu buka
    // Sampah -> "Sampah kosong" padahal berisi; atau cari saat chip aktif -> hasil tersaring tanpa petunjuk).
    const chipsVisible = !isRecycleBin && !searchQuery;

    const entries = useMemo(() => {
      let list = isRecycleBin ? recycleBin : vault;
      if (currentFilter === 'fav') list = vault.filter((e) => e.fav);
      else if (currentFilter !== 'all' && currentFilter !== 'bin') {
        list = vault.filter((e) => e.cat === currentFilter);
      }
      if (searchQuery.trim()) {
        // v2.3.0: pencarian lewat entryMatchesQuery (lib/entryFields) — selain nama/user/url/catatan/SSID/pemegang/email kini juga
        // No. Rekening, alamat & jaringan crypto, kontak 2FA, dan field kustom BIASA. Rahasia (password, kartu, seed, kode
        // cadangan, field kustom bertipe password/multi) tetap tidak pernah dicari.
        const q = searchQuery.trim().toLowerCase();
        list = list.filter((e) => entryMatchesQuery(e, q, getFieldsForCat(e.cat, customCats, catOverrides)));
      }
      // Quick filter (hanya bila chipnya tampil; lihat chipsVisible)
    const quick = chipsVisible ? activeFilter : 'all';
    if (quick==='fav')     list=list.filter(e=>e.fav);
    if (quick==='locked')  list=list.filter(e=>lockedIds.includes(e.id));
    if (quick==='no_pass') list=list.filter(e=>!e.pass&&!e.wifiPass&&!e.cardNo);
    // Sort
    const copy=[...list];
    switch(sortBy){
      case 'name_asc':  copy.sort((a,b)=>a.name.localeCompare(b.name,'id')); break;
      case 'name_desc': copy.sort((a,b)=>b.name.localeCompare(a.name,'id')); break;
      case 'newest':    copy.sort((a,b)=>(b.ts??0)-(a.ts??0)); break;
      case 'oldest':    copy.sort((a,b)=>(a.ts??0)-(b.ts??0)); break;
      case 'fav_first': copy.sort((a,b)=>(b.fav?1:0)-(a.fav?1:0)); break;
      case 'cat_group':  copy.sort((a,b)=>a.cat.localeCompare(b.cat,'id')||a.name.localeCompare(b.name,'id')); break;
    }
    return copy;
    }, [vault, recycleBin, currentFilter, searchQuery, isRecycleBin, chipsVisible, sortBy, activeFilter, lockedIds, customCats, catOverrides]);

    const handleCopy    = useCallback((_t: string, label: string) => showToast(`${label} disalin!`), [showToast]);

    const handleUnlockSubmit = useCallback(async () => {
      if (!unlockEntry || !unlockInput.trim()) return;
      // v2.5.0 (audit #18): percobaan salah memakai penghitung & lockout yang sama dengan layar kunci — dulu tanpa batas,
      // sehingga PIN 6 digit bisa ditebak terus-menerus dari vault yang terbuka.
      if (Date.now() < useAppStore.getState().pinLockedUntil) {
        setUnlockError('Terlalu banyak percobaan. Coba lagi dalam 5 menit.');
        return;
      }
      setUnlockLoading(true);
      setUnlockError('');
      try {
        const store = useAppStore.getState();
        let valid = false;
        if (unlockInput === store.masterPw) {
          valid = true;
        } else {
          try {
            await verifyPinAndGetMaster(unlockInput);
            valid = true;
          } catch {
            valid = false;
          }
        }
        if (!valid) {
          store.incrementPinAttempts();
          const n = useAppStore.getState().pinAttempts;
          if (n >= REAUTH_MAX_ATTEMPTS) {
            store.setPinLocked(Date.now() + REAUTH_LOCKOUT_MS);
            setUnlockError('PIN atau master password salah. Terlalu banyak percobaan — coba lagi dalam 5 menit.');
          } else {
            setUnlockError('PIN atau master password salah');
          }
          setUnlockLoading(false);
          return;
        }
        store.resetPinAttempts();
        markVerified();
        const newLockedIds = store.lockedIds.filter((id) => id !== unlockEntry.id);
        store.setLockedIds(newLockedIds);
        store.toggleExpanded(unlockEntry.id);
        // Simpan ke disk — tanpa ini, perubahan hilang saat app ditutup/dibuka lagi
        try {
          if (store.vaultMeta) {
            await saveVault(
              store.masterPw,
              store.vault,
              store.recycleBin,
              store.vaultMeta,
              store.customCats,
              newLockedIds,
              store.lockedCatIds,
              store.defaultCatFieldOverrides,
              store.customNetworks,
            );
          }
        } catch {
          // Gagal simpan — rollback store agar konsisten dengan disk
          store.setLockedIds(store.lockedIds);
          showToast('Gagal menyimpan perubahan, coba lagi', 'error');
        }
        setUnlockEntry(null);
        setUnlockInput('');
        setUnlockError('');
      } catch {
        setUnlockError('Gagal memverifikasi, coba lagi');
      } finally {
        setUnlockLoading(false);
      }
    }, [unlockEntry, unlockInput, showToast]);

    const handleDetail = useCallback((e: VaultEntry) => setDetailEntry(e), []);
    const handleRequestUnlock = useCallback((e: VaultEntry) => { setUnlockEntry(e); setUnlockInput(''); setUnlockError(''); }, []);
    const handleEdit    = useCallback((entry: VaultEntry) => { setDetailEntry(null); setEditEntry(entry); }, []);
    const handleSaved   = useCallback(() => showToast('Entri disimpan'), [showToast]);

    const handleEmptyBin = useCallback(async () => {
      const store = useAppStore.getState();
      const prevRecycleBin = store.recycleBin; // untuk rollback jika saveVault gagal
      store.setRecycleBin([]);
      if (store.autoSaveEnabled && store.vaultMeta) {
        try {
          await saveVault(store.masterPw, store.vault, [], store.vaultMeta, store.customCats, store.lockedIds, store.lockedCatIds, store.defaultCatFieldOverrides, store.customNetworks);
        } catch {
          // v1.7.0: sebelumnya catch {} kosong — state memori sudah
          // terlanjur "sampah dikosongkan" meski gagal tersimpan ke disk,
          // dan toast sukses di bawah tetap tampil apa pun hasilnya. README
          // v1.6.0 mengklaim alur ini sudah dapat toast error+rollback,
          // tapi kode aktualnya tidak — diperbaiki sekarang, pola sama
          // dengan rollback lockedIds di handleUnlockSubmit di atas.
          store.setRecycleBin(prevRecycleBin);
          showToast('Gagal mengosongkan sampah, coba lagi', 'error');
          return;
        }
      }
      showToast('Sampah dikosongkan');
    }, [showToast]);

    /* ── Contextual empty state per filter ── */
    const renderEmptyState = () => {
      if (searchQuery) {
        return (
          <EmptyState
            icon={<SearchIcon size={40} strokeWidth={1.2} />}
            title="Tidak ada hasil"
            description={`Tidak ditemukan entri untuk "${searchQuery}"`}
          />
        );
      }
      if (currentFilter === 'bin') {
        return (
          <EmptyState
            icon={<Trash2 size={40} strokeWidth={1.2} />}
            title="Sampah kosong"
          />
        );
      }
      // v2.0.0 (Tahap 3): chip cepat aktif -> pesan sesuai chip (sebelumnya jatuh ke "Vault masih kosong" / "Kategori X kosong")
      if (activeFilter === 'fav') {
        return <EmptyState icon={<Star size={40} strokeWidth={1.4} />} title="Belum ada favorit" />;
      }
      if (activeFilter === 'locked') {
        return <EmptyState icon={<Lock size={40} strokeWidth={1.4} />} title="Belum ada entri terkunci" />;
      }
      if (activeFilter === 'no_pass') {
        return <EmptyState icon={<ShieldOff size={40} strokeWidth={1.4} />} title="Semua entri punya password" />;
      }
      if (currentFilter === 'fav') {
        return (
          <EmptyState
            icon={<Star size={40} strokeWidth={1.2} />}
            title="Belum ada favorit"
          />
        );
      }
      if (currentFilter !== 'all') {
        const cat = allCats.find((c) => c.id === currentFilter);
        return (
          <EmptyState
            icon={<FolderOpen size={40} strokeWidth={1.2} />}
            title={`Kategori ${cat?.label ?? currentFilter} kosong`}
            action={
              <Button variant="primary" size="sm" onClick={() => setShowAddForm(true)}>
                + Tambah Entri
              </Button>
            }
          />
        );
      }
      return (
        <EmptyState
          icon={<PackageOpen size={40} strokeWidth={1.2} />}
          title="Vault masih kosong"
          action={
            <Button variant="primary" onClick={() => setShowAddForm(true)}>
              + Tambah Entri Pertama
            </Button>
          }
        />
      );
    };

    // Jika form aktif → tampilkan form penuh, menggantikan list
    if (showAddForm) {
      return (
        <EntryForm
          onClose={() => setShowAddForm(false)}
          onSaved={handleSaved}
        />
      );
    }
    if (editEntry) {
      return (
        <EntryForm
          entry={editEntry}
          onClose={() => setEditEntry(null)}
          onSaved={handleSaved}
        />
      );
    }

    return (
      <>
        {/* ── Header: sticky, tidak ikut scroll ── */}
        <div className="vault-list-header vlh">
          <div className="vlh-top">
            <div>
              <h2 className="vault-list-title">{filterLabel}</h2>
              <p className="vault-list-subtitle">
                {searchQuery ? `${entries.length} hasil untuk "${searchQuery}"` : `${entries.length} entri`}
              </p>
            </div>
            {isRecycleBin && recycleBin.length > 0 && (
              <button className="vault-empty-bin-btn" onClick={() => setConfirmEmptyBin(true)} aria-label="Kosongkan semua sampah">Kosongkan</button>
            )}
          </div>
          {!isRecycleBin && (
            <div className="vlh-bar">
              <button type="button" className="vlh-pick" onClick={() => setSheet('cat')} aria-haspopup="dialog">
                <span className="vlh-pick__ico">
                  {currentFilter === 'all' || currentFilter === 'fav'
                    ? (currentFilter === 'fav' ? <OvStar size={18} /> : <OvGrid size={18} />)
                    : <CategoryIcon catId={currentFilter} customCats={customCats} size="sm" />}
                </span>
                <span className="vlh-pick__txt">
                  <small>Kategori</small>
                  <b>{currentFilter === 'all' ? 'Semua kategori' : currentFilter === 'fav' ? 'Favorit' : (allCats.find((c) => c.id === currentFilter)?.label ?? currentFilter)}</b>
                </span>
                <VChev size={18} />
              </button>
              <button type="button" className="vlh-sort" onClick={() => setSheet('sort')} aria-haspopup="dialog" aria-label="Urutkan entri">
                <ArrowUpDown size={18} /><span>{SORT_LABELS[sortBy]}</span>
              </button>
            </div>
          )}
          {chipsVisible && (
            <div className="vlh-chips" role="group" aria-label="Filter cepat">
              {(['fav', 'locked', 'no_pass'] as const).map((val) => {
                const { icon, label } = FILTER_META[val];
                const on = activeFilter === val;
                return (
                  <button key={val} type="button" className={`vlh-chip${on ? ' vlh-chip--on' : ''}`} aria-pressed={on}
                    onClick={() => setActiveFilter(on ? 'all' : val)}>
                    {icon}{label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="vault-entries-scroll">
          {showSkeleton ? (
            <VaultSkeletonList />
          ) : entries.length === 0 ? (
            <div className="vault-empty-wrap">
              {renderEmptyState()}
            </div>
          ) : (
            <div className="vault-entries">
              {sortBy === 'cat_group' ? (
                // Mode per kategori: tampilkan sub-header kategori di antara grup
                (() => {
                  const items: React.ReactNode[] = [];
                  let lastCat = '';
                  entries.forEach((entry) => {
                    if (entry.cat !== lastCat) {
                      const cat = allCats.find(c => c.id === entry.cat);
                      items.push(
                        <div key={`cat-${entry.cat}`} className="vault-cat-group-header">
                          <span className="vault-cat-group-label">{cat?.label ?? entry.cat}</span>
                        </div>
                      );
                      lastCat = entry.cat;
                    }
                    items.push(
                      <div className="vault-entry-item" key={entry.id}>
                        <EntryCard
                          entry={entry}
                          isRecycleBin={isRecycleBin}
                          onEdit={handleEdit}
                          onDetail={handleDetail}
                          onCopy={handleCopy}
                          onRequestUnlock={handleRequestUnlock}
                        />
                      </div>
                    );
                  });
                  return items;
                })()
              ) : (
                entries.map((entry) => (
                  <div className="vault-entry-item" key={entry.id}>
                    <EntryCard
                      entry={entry}
                      isRecycleBin={isRecycleBin}
                      onEdit={handleEdit}
                      onDetail={handleDetail}
                      onCopy={handleCopy}
                      onRequestUnlock={handleRequestUnlock}
                    />
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <OptionSheet open={sheet === 'cat'} title="Pilih kategori" value={currentFilter === 'fav' ? 'all' : currentFilter} onClose={() => setSheet(null)}
          onSelect={(id) => setFilter(id as FilterType)}
          options={[{ id: 'all', label: 'Semua kategori', icon: <OvGrid size={20} />, meta: vault.length },
            ...allCats.map((c) => ({ id: c.id, label: c.label, icon: <CategoryIcon catId={c.id} customCats={customCats} size="sm" />, meta: vault.filter((e) => e.cat === c.id).length }))]} />
        <OptionSheet open={sheet === 'sort'} title="Urutkan entri" value={sortBy} onClose={() => setSheet(null)}
          onSelect={(id) => setSortBy(id as SortType)}
          options={(Object.keys(SORT_LABELS) as SortType[]).map((k) => ({ id: k, label: SORT_LABELS[k] }))} />
        <ToastContainer />

        {/* ── Unlock Modal — di root VaultListView, bebas dari overflow clip ── */}
        {unlockEntry && (
          <div
            className="vl-unlock-overlay"
            onClick={() => { setUnlockEntry(null); setUnlockInput(''); setUnlockError(''); }}
          >
            <div className="vl-unlock-card" onClick={(e) => e.stopPropagation()}>
              <div className="vl-unlock-header">
                <span className="vl-unlock-icon" aria-hidden="true"><Lock size={24} /></span>
                <span className="vl-unlock-title">Buka Entri</span>
                <button className="vl-unlock-close" aria-label="Tutup" onClick={() => { setUnlockEntry(null); setUnlockInput(''); }}>
                  <X size={18} />
                </button>
              </div>
              <p className="vl-unlock-name">{unlockEntry.name}</p>
              <p className="vl-unlock-desc">Masukkan PIN atau Master Password</p>
              <input
                type="password"
                className="input vl-unlock-input"
                placeholder="PIN atau Master Password"
                value={unlockInput}
                autoFocus
                onChange={(e) => { setUnlockInput(e.target.value); setUnlockError(''); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleUnlockSubmit();
                  if (e.key === 'Escape') { setUnlockEntry(null); setUnlockInput(''); }
                }}
                disabled={unlockLoading}
              />
              {unlockError && <p className="vl-unlock-error">{unlockError}</p>}
              <div className="vl-unlock-actions">
                <Button variant="ghost"
                  onClick={() => { setUnlockEntry(null); setUnlockInput(''); setUnlockError(''); }}
                  disabled={unlockLoading}>
                  Batal
                </Button>
                <Button variant="primary"
                  onClick={handleUnlockSubmit}
                  loading={unlockLoading}
                  disabled={unlockLoading || !unlockInput.trim()}>
                  {unlockLoading ? 'Memverifikasi…' : 'Buka'}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal: render di luar scroll area (fixed overlay) ── */}
        {detailEntry && (
          <DetailView
            entry={detailEntry}
            onClose={() => setDetailEntry(null)}
            onEdit={handleEdit}
            onCopy={handleCopy}
          />
        )}

      <ConfirmDialog
        open={confirmEmptyBin}
        onCancel={() => setConfirmEmptyBin(false)}
        onConfirm={() => { setConfirmEmptyBin(false); handleEmptyBin(); }}
        title="Kosongkan Semua Sampah?"
        message={`${recycleBin.length} entri akan dihapus permanen dan tidak bisa dipulihkan.`}
        confirmLabel="Kosongkan Semua"
        variant="danger"
      />

      </>
    );
  }
);


const SORT_LABELS: Record<SortType, string> = { default: 'Default', fav_first: 'Favorit dulu', name_asc: 'Nama A–Z', name_desc: 'Nama Z–A', newest: 'Terbaru', oldest: 'Terlama', cat_group: 'Per kategori' };
