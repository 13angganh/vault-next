/**
 * lib/__tests__/panelLayout.test.ts — Aurum Vault v2.5.1
 *
 * Ketidakrapian yang dilaporkan pengguna setelah v2.5.0 (Pengaturan → Ubah master password / Frasa pemulihan, Kelola kategori):
 *  - tombol konfirmasi di bawah panel setengah lebar (satu anak di grid 2 kolom) dan baru terlihat setelah menggulir;
 *  - kolom frasa pemulihan bergaya PIN (huruf besar, renggang, rata tengah) karena `.pin-settings .input.mono` terlalu lebar;
 *  - checkbox melebar dan teksnya terdorong ke kanan;
 *  - Kelola kategori: satu nama kategori kustom panjang melebarkan SELURUH daftar (kolom grid `auto` mengikuti min-content
 *    teks tanpa-bungkus: baris 502px di layar 360px) sehingga tombol Edit/Hapus di luar layar dan harus digeser;
 *    tombol "Tambah Kategori" `position: sticky` melayang menimpa baris.
 *
 * jsdom tidak menghitung tata letak, jadi kontraknya dijaga pada level CSS + struktur komponen. Pengukuran piksel nyata
 * (lebar tombol, luapan horizontal, posisi footer di 3 ukuran layar) dilakukan di browser sungguhan saat rilis.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf-8');
const css = read('styles/redesign.css');
const settingsCss = read('styles/components/settings.css');

/** Isi (di antara kurung kurawal) aturan pertama yang selectornya persis `selector`. */
function rule(source: string, selector: string): string {
  const esc = selector.replace(/[.*+?^${}()|[\]\\>:~,]/g, '\\$&');
  const re = new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`, 'm');
  const m = source.match(re);
  if (!m) throw new Error(`Aturan CSS "${selector}" tidak ditemukan`);
  return m[1];
}

describe('baris aksi seragam (.ps-footer / .cat-manager__footer)', () => {
  it('satu aturan bersama: grid [sekunder 1fr | utama 1.4fr], flex:none (tidak ikut gulir), padding aman safe-area', () => {
    const body = rule(css, '.ps-footer,.cat-manager__footer');
    expect(body).toContain('display:grid');
    expect(body).toContain('grid-template-columns:1fr 1.4fr');
    expect(body).toContain('flex:none');
    expect(body).toContain('env(safe-area-inset-bottom');
  });

  it('SATU tombol = selebar penuh (bukan setengah) — pelajaran dari tombol "Ubah Master Password" dan "Hapus semua data"', () => {
    expect(rule(css, '.ps-footer>:only-child,.cat-manager__footer>:only-child')).toContain('grid-column:1/-1');
  });

  it('tombol di footer: lebar penuh kolom, tinggi minimal seragam 52px, boleh menyusut (min-width:0)', () => {
    const body = rule(css, '.ps-footer .btn,.cat-manager__footer .btn');
    expect(body).toContain('width:100%');
    expect(body).toContain('min-width:0');
    expect(body).toContain('min-height:52px');
  });

  it('layar ≤ 340px (320px): padding footer & tombol dirapatkan agar label tidak membungkus', () => {
    const m = css.match(/@media \(max-width:340px\)\{([\s\S]*?)\n\}/);
    if (!m) throw new Error('blok @media 340px tidak ditemukan');
    expect(m[1]).toContain('.ps-footer .btn,.cat-manager__footer .btn{padding:0 8px;font-size:14px}');
  });

  it('footer kosong disembunyikan (panel tanpa aksi, mis. Kesehatan password, tidak punya bilah kosong)', () => {
    expect(rule(css, '.ps-footer:empty')).toContain('display:none');
  });
});

describe('PanelSheet: slot footer di luar area gulir', () => {
  const sheet = read('components/ui/PanelSheet.tsx');

  it('.ps-footer dirender SETELAH .modal__body (saudara, bukan anak area gulir)', () => {
    const iBody = sheet.indexOf('className="modal__body"');
    const iFoot = sheet.indexOf('className="ps-footer"');
    expect(iBody).toBeGreaterThan(-1);
    expect(iFoot).toBeGreaterThan(iBody);
    // </div> penutup modal__body muncul sebelum footer
    expect(sheet.slice(iBody, iFoot)).toMatch(/<\/div>/);
  });

  it('semua panel Pengaturan berformulir memakai PanelFooter (bukan kelas aksi lama di dalam isi)', () => {
    for (const f of [
      'components/settings/ChangeMasterPasswordPanel.tsx',
      'components/settings/RecoveryPhrasePanel.tsx',
      'components/settings/WipeDataPanel.tsx',
      'components/settings/PINSettingsPanel.tsx',
      'components/settings/CsvImportPanel.tsx',
    ]) {
      const src = read(f);
      expect(src, f).toContain('<PanelFooter>');
      expect(src, f).not.toMatch(/pin-settings__(form-)?actions/);
    }
  });

  it('Kelola kategori: tombol utama/aksi form di .cat-manager__footer, tidak lagi sticky/inline di dalam isi', () => {
    const src = read('components/settings/CategoryManager.tsx');
    expect((src.match(/className="cat-manager__footer"/g) ?? []).length).toBe(3); // daftar, form tambah/edit, editor field
    expect(src).not.toContain('cat-manager-form__actions');
    expect(src).not.toContain('cat-manager__add-btn');
    expect(css).not.toMatch(/\.cat-manager__add-btn/);
    expect(settingsCss).not.toMatch(/\.cat-manager__add-btn/);
  });
});

describe('gaya PIN tidak bocor ke kolom lain', () => {
  it('tidak ada lagi selector `.pin-settings .input.mono` (terlalu lebar); gaya kode hanya untuk kolom PIN & .input--code', () => {
    expect(css).not.toMatch(/\.pin-settings\s+\.input\.mono\s*\{/);
    const body = rule(css, '.pin-settings__inputs .input.mono,.pin-settings .input--code');
    expect(body).toContain('letter-spacing:.4em');
    expect(body).toContain('text-align:center');
  });

  it('kolom frasa pemulihan (.input--phrase): monospasi biasa, rata kiri, tanpa letter-spacing lebar', () => {
    const body = rule(css, '.pin-settings textarea.input--phrase');
    expect(body).toContain('text-align:left');
    expect(body).not.toContain('letter-spacing:.4em');
    expect(read('components/settings/ChangeMasterPasswordPanel.tsx')).toContain('input--phrase');
  });

  it('kolom konfirmasi HAPUS tetap bergaya kode lewat kelas eksplisit .input--code', () => {
    expect(read('components/settings/WipeDataPanel.tsx')).toContain('input--code');
  });

  it('kotak centang di panel memakai .rp-ack (ukuran tetap 20px + teks di sebelahnya), bukan label form-hint flex', () => {
    expect(rule(css, '.rp-ack input')).toContain('width:20px');
    const cmp = read('components/settings/ChangeMasterPasswordPanel.tsx');
    expect(cmp).toContain('className="rp-ack"');
    expect(cmp).not.toMatch(/<label className="form-hint"/);
  });

  it('BackupModal: kotak centang "Sertakan petunjuk" memakai .rp-ack (dulu melebar & mendorong teks ke kanan); label tombol panjang boleh membungkus', () => {
    const src = read('components/settings/BackupModal.tsx');
    expect(src).toContain('className="rp-ack backup-hint-opt"');
    expect(src).not.toMatch(/<label className="form-hint/);
    expect(rule(css, '.backup-action-btn')).toContain('white-space:normal');
  });

  it('akar masalah checkbox: ui.css membatalkan `input { width: 100% }` untuk checkbox & radio', () => {
    const ui = read('styles/components/ui.css');
    const body = rule(ui, 'input[type="checkbox"], input[type="radio"]');
    expect(body).toContain('width: auto');
    expect(body).toContain('flex: none');
  });

  it('jarak antar kolom satu sumber: .form-group langsung di .pin-settings tidak menambah margin-bottom di atas gap grid', () => {
    expect(rule(css, '.pin-settings>.form-group')).toContain('margin-bottom:0');
  });
});

describe('Kelola kategori: daftar tidak boleh lebih lebar dari layar', () => {
  it('kolom grid daftar = minmax(0,1fr) (bukan `auto` yang mengikuti min-content nama kategori)', () => {
    expect(rule(css, '.cat-manager__list')).toContain('grid-template-columns:minmax(0,1fr)');
    expect(rule(css, '.cat-manager__list>*')).toContain('min-width:0');
  });

  it('baris kustom (4 tombol) dua lapis di layar ≤ 520px: nama di atas, empat tombol sama lebar di bawah', () => {
    const m = css.match(/@media \(max-width:520px\)\{([\s\S]*?)\n\}/);
    if (!m) throw new Error('blok @media 520px tidak ditemukan');
    const block = m[1];
    expect(block).toContain('.cat-manager__item--custom{display:grid');
    expect(block).toContain('grid-column:1/-1');
    expect(block).toContain('repeat(4,minmax(0,1fr))');
  });

  it('layar ≤ 400px: lencana "Default" disembunyikan agar nama kategori bawaan tidak terpotong ("So…", "Cry…")', () => {
    const m = css.match(/@media \(max-width:400px\)\{([\s\S]*?)\n\}/);
    if (!m) throw new Error('blok @media 400px tidak ditemukan');
    expect(m[1]).toContain('.cat-manager__item-badge{display:none}');
  });

  it('baris kustom diberi kelas --custom di komponen; baris bawaan tidak', () => {
    const src = read('components/settings/CategoryManager.tsx');
    expect(src).toContain('cat-manager__item cat-manager__item--custom');
    expect(src).toContain('cat-manager__item cat-manager__item--default');
  });
});
