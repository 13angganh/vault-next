/**
 * components/ui/__tests__/PanelSheet.test.tsx — Aurum Vault v2.0.0 (Tahap 4)
 *
 * PanelSheet = sheet panel generik (PIN, Kesehatan Password, dll. dibuka sebagai sheet,
 * bukan halaman/collapsible — keputusan Pengaturan v2). Test menjaga perilaku: dialog
 * modal berlabel, isi tetap interaktif, dan tiga cara menutup (tombol, Escape, latar).
 */

import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { PanelSheet, PanelFooter } from '../PanelSheet';

function renderPanel(onClose = vi.fn()) {
  const utils = render(
    <PanelSheet title="Panel Uji" icon={<span data-testid="ikon-panel" />} onClose={onClose}>
      <button type="button">Isi tombol</button>
      <p>Isi paragraf</p>
    </PanelSheet>,
  );
  return { onClose, ...utils };
}

describe('PanelSheet', () => {
  it('dialog modal berlabel judul, memuat ikon dan children, dirender lewat portal ke body', () => {
    const { container } = renderPanel();
    const dialog = screen.getByRole('dialog', { name: 'Panel Uji' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByTestId('ikon-panel')).toBeInTheDocument();
    expect(within(dialog).getByText('Isi paragraf')).toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
    expect(document.body).toContainElement(dialog);
  });

  it('tanpa prop icon tetap merender judul dan isi', () => {
    render(<PanelSheet title="Tanpa Ikon" onClose={() => {}}><p>isi</p></PanelSheet>);
    expect(screen.getByRole('dialog', { name: 'Tanpa Ikon' })).toBeInTheDocument();
    expect(screen.queryByTestId('ikon-panel')).not.toBeInTheDocument();
  });

  it('tombol Tutup memanggil onClose', () => {
    const { onClose } = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mengetuk latar gelap menutup; mengetuk isi panel (termasuk tombol di dalamnya) TIDAK menutup', () => {
    const { onClose } = renderPanel();
    const dialog = screen.getByRole('dialog');

    fireEvent.click(screen.getByText('Isi paragraf'));
    fireEvent.click(screen.getByRole('button', { name: 'Isi tombol' }));
    expect(onClose).not.toHaveBeenCalled();

    const overlay = dialog.parentElement;
    if (!overlay) throw new Error('overlay tidak ditemukan');
    fireEvent.click(overlay);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Escape menutup; tombol lain diabaikan; setelah unmount Escape tidak lagi memanggil onClose', () => {
    const { onClose, unmount } = renderPanel();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'a' });
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

/** v2.5.1: slot footer — aksi panel menempel di bawah sheet (di luar area gulir), seragam di semua panel. */
describe('PanelSheet + PanelFooter (v2.5.1)', () => {
  it('di dalam sheet: aksi dirender di .ps-footer, SAUDARA .modal__body (tidak ikut tergulung), setelah isi', () => {
    render(
      <PanelSheet title="Panel Aksi" onClose={() => {}}>
        <p>Isi panjang</p>
        <PanelFooter>
          <button type="button">Batal</button>
          <button type="button">Simpan</button>
        </PanelFooter>
      </PanelSheet>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Panel Aksi' });
    const body = dialog.querySelector('.modal__body') as HTMLElement;
    const footer = dialog.querySelector('.ps-footer') as HTMLElement;
    expect(footer).not.toBeNull();
    expect(body.contains(footer)).toBe(false);
    expect(footer.parentElement).toBe(body.parentElement);
    expect(body.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(Array.from(footer.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['Batal', 'Simpan']);
    expect(body.querySelector('button')).toBeNull();
  });

  it('panel tanpa aksi: .ps-footer kosong (disembunyikan lewat :empty)', () => {
    render(<PanelSheet title="Tanpa Aksi" onClose={() => {}}><p>Hanya info</p></PanelSheet>);
    const footer = screen.getByRole('dialog').querySelector('.ps-footer') as HTMLElement;
    expect(footer).toBeEmptyDOMElement();
  });

  it('isi footer ikut berganti saat state panel berubah (mis. mode PIN)', () => {
    function Dua() {
      const [m, setM] = useState<'a' | 'b'>('a');
      return (
        <PanelSheet title="Mode" onClose={() => {}}>
          <button type="button" onClick={() => setM('b')}>Ganti</button>
          <PanelFooter>{m === 'a' ? <button type="button">Aksi A</button> : <button type="button">Aksi B</button>}</PanelFooter>
        </PanelSheet>
      );
    }
    render(<Dua />);
    const footer = () => screen.getByRole('dialog').querySelector('.ps-footer') as HTMLElement;
    expect(footer()).toHaveTextContent('Aksi A');
    fireEvent.click(screen.getByText('Ganti'));
    expect(footer()).toHaveTextContent('Aksi B');
    expect(footer()).not.toHaveTextContent('Aksi A');
  });

  it('di luar sheet (panel dirender sendiri): aksi inline di .ps-footer--inline, tetap bisa diklik', () => {
    const onClick = vi.fn();
    const { container } = render(<PanelFooter><button type="button" onClick={onClick}>Aksi</button></PanelFooter>);
    const inline = container.querySelector('.ps-footer.ps-footer--inline') as HTMLElement;
    expect(inline).not.toBeNull();
    fireEvent.click(within(inline).getByText('Aksi'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
