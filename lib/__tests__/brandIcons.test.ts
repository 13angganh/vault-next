/**
 * lib/__tests__/brandIcons.test.ts — Aurum Vault v2.2.0 (diperluas v2.3.0: alias brand, pencarian alias, saran logo)
 *
 * MAKSUD. Mengunci pustaka logo brand (lib/brand-icons.ts) pada dua hal yang sebelumnya tidak dijaga test mana pun:
 *  (1) v2.2.0: 24 brand baru (+ Mobile Legends dan Clash of Clans diganti logo asli) ada, sekali saja, di kategori,
 *      jenis (kind), dan fit yang benar, dengan judul persis seperti yang diminta pemilik proyek;
 *  (2) invarian KEAMANAN & KORETNESS markup logo — logo dirender lewat dangerouslySetInnerHTML (BrandGlyph), jadi
 *      body tidak boleh memuat <script>, <style>, kelas CSS, atribut pengendali peristiwa, rujukan jaringan, id harus berawalan slug dan unik
 *      di SELURUH pustaka (id SVG bersifat global di dokumen), dan setiap url(#id) harus menunjuk id yang ada.
 *
 * RIWAYAT. Baru di v2.2.0. Tiap asersi diuji dengan mutasi (lihat LAPORAN) — mis. menyuntik <style> ke Mercusys
 * (sumber aslinya memakai kelas .st0 dan SEMPAT berpotensi bocor ke seluruh halaman) harus menggagalkan test.
 */
import { describe, it, expect } from 'vitest';
import {
  ALL_BRAND_ICONS, BRAND_ICON_CATEGORIES, searchBrandIcons, suggestBrandIcons, normalizeBrandText,
  type BrandIconCategory, type CuratedBrandIcon,
} from '../brand-icons';
import { BRAND_ALIASES } from '../brand-aliases';

const bySlug = (slug: string): CuratedBrandIcon => {
  const b = ALL_BRAND_ICONS.find((x) => x.slug === slug);
  if (!b) throw new Error(`logo ${slug} tidak ada`);
  return b;
};
const categoryOf = (slug: string): BrandIconCategory | undefined =>
  (Object.keys(BRAND_ICON_CATEGORIES) as BrandIconCategory[]).find((c) => BRAND_ICON_CATEGORIES[c].some((b) => b.slug === slug));

/** [slug, judul, kategori, kind, fit] — literal independen dari data. */
const BARU: Array<[string, string, BrandIconCategory, CuratedBrandIcon['kind'], CuratedBrandIcon['fit']]> = [
  ['kimi', 'Kimi AI', 'ai', undefined, undefined],
  ['qwen', 'Qwen AI', 'ai', undefined, undefined],
  ['dola', 'Dola AI', 'ai', 'color', 'full'],
  ['adobeexpress', 'Adobe Express', 'platform', 'color', 'full'],
  ['primevideo', 'Prime Video', 'entertainment', 'color', 'wide'],
  ['visionplus', 'Vision+', 'entertainment', 'color', 'wide'],
  ['jmo', 'JMO (BPJS Ketenagakerjaan)', 'local', 'color', 'wide'],
  ['realme', 'Realme', 'device', 'color', 'full'],
  ['infinix', 'Infinix', 'device', 'color', 'wide'],
  ['huawei', 'Huawei', 'device', undefined, undefined],
  ['totolink', 'Totolink', 'network', 'color', 'full'],
  ['tenda', 'Tenda', 'network', 'color', 'wide'],
  ['mercusys', 'Mercusys', 'network', 'color', 'wide'],
  ['bale', 'Bale by BTN', 'finance', 'color', 'wide'],
  ['terabox', 'TeraBox', 'cloud', 'color', 'full'],
  ['byond', 'BYOND by BSI', 'finance', 'color', 'full'],
  ['krom', 'Krom Bank', 'finance', 'color', 'full'],
  ['blu', 'Blu by BCA', 'finance', 'color', 'wide'],
  ['octo', 'OCTO by CIMB Niaga', 'finance', 'color', 'wide'],
  ['ajaib', 'Ajaib', 'finance', 'color', 'full'],
  ['pluang', 'Pluang', 'finance', 'color', 'full'],
  ['floq', 'FLOQ', 'finance', 'color', 'full'],
  ['triv', 'Triv', 'crypto', 'color', 'wide'],
  ['unich', 'Unich Wallet', 'crypto', 'color', 'full'],
];

describe('pustaka logo v2.2.0 — 24 brand baru', () => {
  it('berjumlah 24 dan setiap slug/judul/kategori/jenis/fit sesuai permintaan', () => {
    expect(BARU).toHaveLength(24);
    for (const [slug, judul, kategori, kind, fit] of BARU) {
      const b = bySlug(slug);
      expect(b.title, `${slug} judul`).toBe(judul);
      expect(categoryOf(slug), `${slug} kategori`).toBe(kategori);
      expect(b.kind, `${slug} kind`).toBe(kind);
      expect(b.fit, `${slug} fit`).toBe(fit);
    }
  });

  it('total pustaka 210; slug dan judul (tanpa membedakan huruf besar/kecil) unik; tiap logo hanya di satu kategori', () => {
    expect(ALL_BRAND_ICONS).toHaveLength(210);
    expect(new Set(ALL_BRAND_ICONS.map((b) => b.slug)).size).toBe(210);
    expect(new Set(ALL_BRAND_ICONS.map((b) => b.title.toLowerCase())).size).toBe(210);
    const jumlahKategori = Object.values(BRAND_ICON_CATEGORIES).reduce((n, arr) => n + arr.length, 0);
    expect(jumlahKategori).toBe(210);
  });

  it('Mobile Legends dan Clash of Clans kini logo asli penuh (bukan gambar garis Arcticons lagi)', () => {
    for (const slug of ['mobilelegends', 'clashofclans']) {
      const b = bySlug(slug);
      expect(b.kind, slug).toBe('color');
      expect(b.fit, slug).toBe('full');
      expect(b.body, slug).toContain('data:image/webp;base64,');
    }
  });

  it('logo gambar WebP (Dola, Adobe Express, Mobile Legends, Clash of Clans): data URI WebP sungguhan 112×112', () => {
    for (const slug of ['dola', 'adobeexpress', 'mobilelegends', 'clashofclans']) {
      const body = bySlug(slug).body ?? '';
      const m = body.match(/^<image href="data:image\/webp;base64,([A-Za-z0-9+/=]+)" width="112" height="112"\/>$/);
      expect(m, `${slug} format <image>`).not.toBeNull();
      const bin = Buffer.from((m as RegExpMatchArray)[1], 'base64');
      expect(bin.subarray(0, 4).toString('ascii'), `${slug} RIFF`).toBe('RIFF');
      expect(bin.subarray(8, 12).toString('ascii'), `${slug} WEBP`).toBe('WEBP');
      expect(bySlug(slug).vb, slug).toBe('0 0 112 112');
    }
  });

  it('logo path tunggal simple-icons (Kimi, Qwen, Huawei): warna resmi dan path tidak kosong', () => {
    expect([bySlug('kimi').hex, bySlug('qwen').hex, bySlug('huawei').hex]).toEqual(['000000', '6950EF', 'FF0000']);
    for (const slug of ['kimi', 'qwen', 'huawei']) {
      expect(bySlug(slug).path.length, slug).toBeGreaterThan(300);
      expect(bySlug(slug).body, slug).toBeUndefined();
    }
  });
});

describe('pustaka logo — invarian keamanan & koretnes markup (SELURUH 210 logo)', () => {
  const berbody = ALL_BRAND_ICONS.filter((b) => b.body);

  it('format hex 6 digit huruf besar; accent (bila ada) juga; viewBox body = empat angka dengan lebar/tinggi > 0', () => {
    for (const b of ALL_BRAND_ICONS) {
      expect(b.hex, `${b.slug} hex`).toMatch(/^[0-9A-F]{6}$/);
      if (b.accent !== undefined) expect(b.accent, `${b.slug} accent`).toMatch(/^[0-9A-F]{6}$/);
    }
    for (const b of berbody) {
      const v = (b.vb ?? '').split(' ').map(Number);
      expect(v, `${b.slug} vb`).toHaveLength(4);
      expect(v.every((n) => Number.isFinite(n)), `${b.slug} vb angka`).toBe(true);
      expect(v[2] > 0 && v[3] > 0, `${b.slug} vb ukuran`).toBe(true);
    }
  });

  it('body tidak memuat <script>, <style>, <foreignObject>, kelas CSS, atribut on*, rujukan jaringan, atau javascript:', () => {
    for (const b of berbody) {
      const body = b.body as string;
      expect(body, `${b.slug} <script>`).not.toMatch(/<script/i);
      expect(body, `${b.slug} <style>`).not.toMatch(/<style/i);
      expect(body, `${b.slug} <foreignObject>`).not.toMatch(/<foreignObject/i);
      expect(body, `${b.slug} class=`).not.toMatch(/\sclass=/i);
      expect(body, `${b.slug} on*=`).not.toMatch(/\son[a-z]+\s*=/i);
      expect(body, `${b.slug} javascript:`).not.toMatch(/javascript:/i);
      expect(body, `${b.slug} jaringan`).not.toMatch(/(?:href|src)="https?:/i);
      expect(body, `${b.slug} url(http`).not.toMatch(/url\(\s*['"]?https?:/i);
    }
  });

  it('tiap id SVG berawalan "<slug>-" dan unik di seluruh pustaka (id bersifat global di dokumen)', () => {
    const semua = new Map<string, string>();
    for (const b of berbody) {
      for (const m of (b.body as string).matchAll(/\bid="([^"]+)"/g)) {
        const id = m[1];
        expect(id.startsWith(`${b.slug}-`), `${b.slug}: id "${id}" tanpa awalan slug`).toBe(true);
        expect(semua.has(id), `id ganda "${id}": ${semua.get(id)} & ${b.slug}`).toBe(false);
        semua.set(id, b.slug);
      }
    }
    // Unich Wallet memakai dua gradien: bukti id benar-benar ada (bukan lolos karena tak ada id sama sekali)
    expect([...semua.entries()].filter(([, s]) => s === 'unich').map(([id]) => id).sort()).toEqual(['unich-bg', 'unich-fg']);
  });

  it('setiap url(#id) dan href="#id" menunjuk id yang ada di body yang sama', () => {
    for (const b of berbody) {
      const body = b.body as string;
      const ids = new Set([...body.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
      for (const m of body.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)) {
        const ref = m[1] ?? m[2];
        expect(ids.has(ref), `${b.slug}: rujukan #${ref} tanpa id`).toBe(true);
      }
    }
  });
});

describe('alias brand & pencarian logo (v2.3.0)', () => {
  const slugs = new Set(ALL_BRAND_ICONS.map((b) => b.slug));

  it('setiap kunci alias adalah slug nyata; alias ternormalisasi, tidak kosong, dan unik di seluruh pustaka', () => {
    const lihat = new Map<string, string>();
    for (const [slug, aliases] of Object.entries(BRAND_ALIASES)) {
      expect(slugs.has(slug), `slug alias "${slug}" tidak ada di pustaka`).toBe(true);
      expect(aliases.length, slug).toBeGreaterThan(0);
      for (const a of aliases) {
        expect(a, `${slug}: "${a}" belum ternormalisasi`).toBe(normalizeBrandText(a));
        expect(a.length, `${slug}: alias kosong`).toBeGreaterThan(0);
        expect(lihat.has(a), `alias ganda "${a}": ${lihat.get(a)} & ${slug}`).toBe(false);
        lihat.set(a, slug);
      }
    }
  });

  it('normalizeBrandText: huruf kecil, aksen dibuang, tanda baca jadi spasi', () => {
    expect(normalizeBrandText("Livin' by Mandiri")).toBe('livin by mandiri');
    expect(normalizeBrandText('Balé')).toBe('bale');
    expect(normalizeBrandText('  Vision+  ')).toBe('vision');
    expect(normalizeBrandText('by.U')).toBe('by u');
  });

  it.each([
    ['jamsostek', ['jmo']],
    ['jamsos', ['jmo']],
    ['twitter', ['x']],
    ['tokped', ['tokopedia']],
    ['mlbb', ['mobilelegends']],
    ['bsi', ['byond']],
  ])('searchBrandIcons("%s") menemukan lewat alias', (q, harus) => {
    const hasil = searchBrandIcons(q).map((b) => b.slug);
    for (const slug of harus) expect(hasil, q).toContain(slug);
  });

  it('alias pendek (< 3 huruf) hanya cocok persis; alias ≥ 3 huruf dihitung sebagai substring', () => {
    const slugOf = (q: string) => searchBrandIcons(q).map((b) => b.slug);
    expect(slugOf('ps')).toContain('playstation');          // persis dengan alias "ps"
    expect(slugOf('sp')).not.toContain('shopeepay');        // "sp" = substring alias "spay" TIDAK dihitung (< 3 huruf)
    expect(slugOf('spa')).toContain('shopeepay');           // 3 huruf: substring alias "spay" dihitung
    expect(searchBrandIcons('zzzz')).toEqual([]);
  });

  it('perilaku lama tetap: substring judul/slug dan kueri kosong = seluruh pustaka', () => {
    expect(searchBrandIcons('')).toHaveLength(210);
    expect(searchBrandIcons('  ')).toHaveLength(210);
    expect(searchBrandIcons('mandiri').map((b) => b.slug)).toContain('mandiri');
    expect(searchBrandIcons('BCA').map((b) => b.slug)).toEqual(expect.arrayContaining(['mybca', 'blu']));
  });
});

describe('suggestBrandIcons — saran logo dari nama entri (v2.3.0)', () => {
  const slugsOf = (n: string, limit?: number) => suggestBrandIcons(n, limit).map((b) => b.slug);

  it.each([
    ['Bank Mandiri', ['mandiri']],
    ['BRI #2', ['brimo']],
    ['Bank BRI', ['brimo']],
    ['Twitter', ['x']],
    ['x', ['x']],
    ['Akun Google Drive', ['googledrive', 'google']],
    ['Jamsostek', ['jmo']],
    ['BSI', ['byond']],
    ['Tokped', ['tokopedia']],
    ['Gmail Kantor', ['gmail']],
    ['WA', ['whatsapp']],
    ['ML', ['mobilelegends']],
    ['Balé', ['bale']],
    ['Shopee Pay', ['shopeepay', 'shopee']],
    ['Netflix Premium', ['netflix']],
    ['Mercusys router', ['mercusys']],
  ])('"%s" → %j (urutan = skor tertinggi dulu)', (nama, harapan) => {
    expect(slugsOf(nama)).toEqual(harapan);
  });

  it.each(['Bank', 'Wallet', 'Father', 'Email', 'Akun', '', '   ', '###'])('nama generik/tak dikenal "%s" → tidak ada saran', (nama) => {
    expect(suggestBrandIcons(nama)).toEqual([]);
  });

  it('batas jumlah dihormati dan hasil selalu brand nyata tanpa duplikat', () => {
    const banyak = suggestBrandIcons('Google', 10);
    expect(new Set(banyak.map((b) => b.slug)).size).toBe(banyak.length);
    expect(suggestBrandIcons('Google', 1)).toHaveLength(1);
    expect(suggestBrandIcons('Google', 3).length).toBeLessThanOrEqual(3);
    expect(suggestBrandIcons('Google', 0)).toEqual([]);
  });

  it('nama pendek 1–3 huruf hanya cocok persis (tidak menarik brand yang kebetulan memuat hurufnya)', () => {
    expect(slugsOf('ig')).toEqual(['instagram']);
    expect(slugsOf('ab')).toEqual([]);
    expect(slugsOf('xy')).toEqual([]);
    // "BCA" cocok persis dengan alias myBCA; Blu by BCA (judulnya memuat "bca") TIDAK ikut karena nama ≤ 3 huruf hanya cocok persis
    expect(slugsOf('BCA')).toEqual(['mybca']);
  });
});
