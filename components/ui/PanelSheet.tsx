'use client';

/**
 * Sheet panel generik (bottom sheet di HP) — pola tunggal untuk PIN, Kesehatan Password, Backup, dll.
 *
 * v2.5.1: SLOT FOOTER. Tombol aksi (Batal / Simpan / Hapus …) dulu ikut tergulung di dalam isi panel: di panel yang panjang
 * (Ubah master password) tombol utama baru terlihat setelah menggulir, dan lebar/urutannya berbeda antar panel. Kini setiap
 * panel merender aksinya lewat `<PanelFooter>`; PanelSheet menaruhnya di `.ps-footer` — di luar area gulir, menempel di
 * bawah sheet, selalu terlihat, dengan tata letak yang sama untuk semua panel (lihat styles/redesign.css, ".ps-footer").
 * Di luar PanelSheet (mis. panel dirender sendiri di tes) `PanelFooter` merender aksinya inline di tempat, memakai
 * kelas `.ps-footer` yang sama.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** undefined = tidak di dalam PanelSheet; null = di dalam PanelSheet tetapi slot belum terpasang; elemen = slot siap. */
const FooterSlotContext = createContext<HTMLElement | null | undefined>(undefined);

/**
 * Baris aksi panel. Satu anak → selebar penuh; dua anak → [sekunder | utama] (1fr 1.4fr). Konvensi urutan: aksi
 * sekunder/batal di kiri, aksi utama di kanan.
 */
export function PanelFooter({ children }: { children: ReactNode }) {
  const slot = useContext(FooterSlotContext);
  if (slot === undefined) return <div className="ps-footer ps-footer--inline">{children}</div>;
  if (slot === null) return null;
  return createPortal(children, slot);
}

export function PanelSheet({ title, icon, onClose, children }: { title: string; icon?: ReactNode; onClose: () => void; children: ReactNode }) {
  const [footerEl, setFooterEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="modal-overlay ps-overlay" onClick={onClose}>
      <div className="modal ps-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal__header">
          <span className="modal__title">{icon && <span className="ps-icon">{icon}</span>}{title}</span>
          <button type="button" className="modal__close ibtn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>
        <FooterSlotContext.Provider value={footerEl}>
          <div className="modal__body">{children}</div>
        </FooterSlotContext.Provider>
        {/* kosong → disembunyikan lewat :empty (panel tanpa aksi, mis. Kesehatan password) */}
        <div className="ps-footer" ref={setFooterEl} />
      </div>
    </div>,
    document.body,
  );
}
