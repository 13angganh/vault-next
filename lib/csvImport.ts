/**
 * lib/csvImport.ts — Aurum Vault v2.3.0
 *
 * Impor password dari berkas CSV pengelola password lain (Chrome/Edge/Brave, Firefox, Bitwarden, 1Password, LastPass,
 * atau CSV umum berkolom nama/url/username/password/catatan). MURNI (tanpa DOM/store/jaringan) → mudah diuji; seluruh
 * pemrosesan terjadi di perangkat, tanpa dependensi baru.
 *
 * KEBIJAKAN
 *  - Hanya membuat entri BARU. Entri yang sama (nama + username + URL ternormalisasi) dengan yang sudah ada di brankas,
 *    atau yang berulang di dalam berkas, DILEWATI — impor yang sama dua kali tidak menggandakan data.
 *  - Kolom TOTP/OTP (kunci autentikator) TIDAK diimpor dan dilaporkan (`totpIgnored`): menyimpan seed bersama password
 *    meniadakan pemisahan faktor kedua.
 *  - Bitwarden/1Password bertipe kartu/identitas dilewati dan dihitung (`skippedUnsupported`); catatan aman → kategori `note`.
 *  - Skema VaultEntry TIDAK diubah: hanya field lama (id, cat, name, user, pass, url, note, fav, ts).
 *  - Batas: 5 MB dan 5000 baris per berkas.
 */
import type { VaultEntry } from '@/lib/types';
import { generateId } from '@/lib/utils';

export const CSV_MAX_BYTES = 5 * 1024 * 1024;
export const CSV_MAX_ROWS = 5000;

export type CsvFormat = 'Chrome / Edge / Brave' | 'Firefox' | 'Bitwarden' | '1Password' | 'LastPass' | 'CSV umum';

/* ───────────────────────────── parser RFC 4180 ───────────────────────────── */

/** Pemisah terdeteksi dari baris pertama: koma, titik koma, atau tab (mana yang paling sering di luar tanda kutip). */
function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') inQ = !inQ;
    else if (!inQ && (ch === '\n' || ch === '\r')) break;
    else if (!inQ && ch in counts) counts[ch]++;
  }
  return (Object.keys(counts) as string[]).reduce((a, b) => (counts[b] > counts[a] ? b : a), ',');
}

/**
 * Mem-parsing CSV: BOM dibuang; CRLF/LF/CR; tanda kutip ganda dengan "" sebagai escape; baris baru di dalam tanda kutip
 * dipertahankan; baris yang seluruhnya kosong dilewati. Tanda kutip yang tak tertutup di akhir berkas ditoleransi.
 */
export function parseCsv(input: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const delim = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQ = false;
  const endField = () => { row.push(field); field = ''; };
  const endRow = () => {
    endField();
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false;
      } else field += ch;
    } else if (ch === '"' && field === '') inQ = true;
    else if (ch === delim) endField();
    else if (ch === '\r') { if (text[i + 1] === '\n') i++; endRow(); }
    else if (ch === '\n') endRow();
    else field += ch;
  }
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

/* ───────────────────────────── pemetaan kolom ───────────────────────────── */

const norm = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Sinonim header (sudah ternormalisasi), berurutan = prioritas. */
const SYN = {
  name: ['name', 'title', 'nama', 'item name', 'login name', 'site name', 'nama situs'],
  url: ['url', 'website', 'login uri', 'web site', 'link', 'uri', 'address', 'alamat', 'origin url', 'situs'],
  user: ['username', 'login username', 'user name', 'user', 'login', 'nama pengguna', 'email', 'e mail', 'account', 'akun'],
  pass: ['password', 'login password', 'kata sandi', 'sandi', 'pass', 'passcode'],
  note: ['note', 'notes', 'catatan', 'extra', 'comments', 'comment', 'remarks', 'keterangan'],
  fav: ['favorite', 'favourite', 'fav', 'favorit'],
  type: ['type', 'tipe', 'jenis'],
} as const;
const TOTP_HEADERS = ['totp', 'login totp', 'otp', 'otpauth', 'otp auth', 'one time password', 'authenticator key', 'two factor secret'];

type Col = keyof typeof SYN;

function mapColumns(header: string[]): { idx: Partial<Record<Col, number>>; totp: number[]; hits: number } {
  const h = header.map(norm);
  const idx: Partial<Record<Col, number>> = {};
  for (const col of Object.keys(SYN) as Col[]) {
    for (const s of SYN[col]) {
      const i = h.indexOf(s);
      if (i >= 0) { idx[col] = i; break; }
    }
  }
  const totp = h.map((x, i) => (TOTP_HEADERS.includes(x) ? i : -1)).filter((i) => i >= 0);
  return { idx, totp, hits: Object.keys(idx).length };
}

function detectFormat(header: string[]): CsvFormat {
  const h = header.map(norm);
  const has = (s: string) => h.includes(s);
  if (has('login uri') && has('login username')) return 'Bitwarden';
  if (has('httprealm') || has('formactionorigin')) return 'Firefox';
  if (has('grouping') && has('extra')) return 'LastPass';
  if ((has('title') && (has('otpauth') || has('type'))) || has('onepassword')) return '1Password';
  if (has('name') && has('url') && has('username') && has('password')) return 'Chrome / Edge / Brave';
  return 'CSV umum';
}

/* ───────────────────────────── normalisasi nilai ───────────────────────────── */

const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const clip = (s: string | undefined, max: number): string => (s ?? '').replace(CTRL, '').trim().slice(0, max);

function hostOf(url: string): string {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`);
    return u.hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

/** Kunci perbandingan URL: tanpa skema, www, dan garis miring akhir; huruf kecil. */
function urlKey(url: string): string {
  return url.toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
}
const dedupeKey = (e: { name: string; user?: string; url?: string }): string =>
  [e.name.toLowerCase().trim(), (e.user ?? '').toLowerCase().trim(), urlKey(e.url ?? '')].join('\u0001');

const truthy = (v: string | undefined): boolean => ['1', 'true', 'yes', 'ya', 'y'].includes((v ?? '').trim().toLowerCase());

/* ───────────────────────────── rencana impor ───────────────────────────── */

export interface CsvPlan {
  format: CsvFormat;
  /** entri baru yang siap ditambahkan (id sudah dibuat) */
  entries: VaultEntry[];
  totalRows: number;
  skippedDuplicate: number;
  skippedEmpty: number;
  skippedUnsupported: number;
  /** ada kolom TOTP/OTP yang sengaja tidak diimpor */
  totpIgnored: boolean;
}
export type CsvPlanResult = { ok: true; plan: CsvPlan } | { ok: false; error: string };

export interface PlanOptions {
  /** kategori untuk entri login (default `lainnya`) */
  cat?: string;
  /** waktu untuk field ts (disuntik agar dapat diuji) */
  now?: number;
}

/**
 * Menyusun rencana impor dari teks CSV terhadap entri yang sudah ada. Tidak mengubah apa pun.
 */
export function planCsvImport(text: string, existing: VaultEntry[], opts: PlanOptions = {}): CsvPlanResult {
  if (!text || !text.trim()) return { ok: false, error: 'Berkas kosong.' };
  const rows = parseCsv(text);
  if (rows.length < 2) return { ok: false, error: 'Berkas tidak berisi data (hanya satu baris atau kurang).' };
  const header = rows[0];
  const body = rows.slice(1);
  if (body.length > CSV_MAX_ROWS) return { ok: false, error: `Terlalu banyak baris (${body.length}); batas ${CSV_MAX_ROWS} per berkas. Pecah berkas lalu impor bertahap.` };

  const { idx, totp, hits } = mapColumns(header);
  if ((idx.pass === undefined && idx.user === undefined && idx.url === undefined) || hits < 2) return { ok: false, error: 'Kolom tidak dikenali. Pastikan baris pertama berisi judul kolom seperti name, url, username, password.' };

  const cat = opts.cat ?? 'lainnya';
  const now = opts.now ?? Date.now();
  const seen = new Set(existing.map(dedupeKey));
  const get = (r: string[], c: Col): string => (idx[c] === undefined ? '' : r[idx[c] as number] ?? '');

  const plan: CsvPlan = {
    format: detectFormat(header), entries: [], totalRows: body.length,
    skippedDuplicate: 0, skippedEmpty: 0, skippedUnsupported: 0, totpIgnored: totp.length > 0 && body.some((r) => totp.some((i) => (r[i] ?? '').trim() !== '')),
  };

  for (const r of body) {
    const type = norm(get(r, 'type'));
    let rowCat = cat;
    if (type) {
      if (/\b(note|secure note|catatan)\b/.test(type) && !get(r, 'pass') && !get(r, 'user')) rowCat = 'note';
      else if (/\b(card|credit card|identity|kartu|identitas|bank account|passport|driver)\b/.test(type)) { plan.skippedUnsupported++; continue; }
    }
    let url = clip(get(r, 'url'), 2000);
    // LastPass menandai catatan aman dengan URL palsu "http://sn" — jadikan catatan, bukan login dengan URL aneh.
    if (url.toLowerCase().replace(/\/+$/, '') === 'http://sn') { url = ''; rowCat = 'note'; }
    const user = clip(get(r, 'user'), 500);
    const pass = clip(get(r, 'pass'), 2000);
    const note = clip(get(r, 'note'), 20000);
    let name = clip(get(r, 'name'), 200);
    if (!name && !user && !pass && !url && !note) { plan.skippedEmpty++; continue; }
    if (!name) name = hostOf(url) || user || 'Tanpa nama';

    const entry: VaultEntry = { id: '', cat: rowCat, name, fav: truthy(get(r, 'fav')), ts: now };
    if (user) entry.user = user;
    if (pass) entry.pass = pass;
    if (url) entry.url = url;
    if (note) entry.note = note;

    const key = dedupeKey(entry);
    if (seen.has(key)) { plan.skippedDuplicate++; continue; }
    seen.add(key);
    entry.id = generateId();
    plan.entries.push(entry);
  }
  return { ok: true, plan };
}
