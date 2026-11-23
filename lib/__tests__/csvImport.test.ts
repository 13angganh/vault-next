/**
 * lib/__tests__/csvImport.test.ts — Aurum Vault v2.3.0
 * Mengunci parser CSV (RFC 4180) dan perencanaan impor: format Chrome/Firefox/Bitwarden/1Password/LastPass/umum,
 * pencegahan duplikat, batas, TOTP tidak diimpor, dan kebersihan data.
 */
import { describe, it, expect } from 'vitest';
import { parseCsv, planCsvImport, CSV_MAX_ROWS } from '../csvImport';
import type { VaultEntry } from '../types';

const NOW = 1_700_000_000_000;
const ada = (o: Partial<VaultEntry> = {}): VaultEntry => ({ id: 'x', cat: 'lainnya', name: 'Contoh', fav: false, ...o });
const rencana = (csv: string, existing: VaultEntry[] = [], cat?: string) => {
  const r = planCsvImport(csv, existing, { now: NOW, cat });
  if (!r.ok) throw new Error(`gagal: ${r.error}`);
  return r.plan;
};

describe('parseCsv', () => {
  it('baris dan kolom dasar; baris kosong dilewati; baris akhir tanpa newline tetap terbaca', () => {
    expect(parseCsv('a,b,c\n1,2,3\n\n4,5,6')).toEqual([['a', 'b', 'c'], ['1', '2', '3'], ['4', '5', '6']]);
  });
  it('CRLF dan CR lama diperlakukan sebagai akhir baris', () => {
    expect(parseCsv('a,b\r\n1,2\r\n3,4')).toEqual([['a', 'b'], ['1', '2'], ['3', '4']]);
    expect(parseCsv('a,b\r1,2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it('tanda kutip: koma dan baris baru di dalam kutip dipertahankan; "" menjadi satu kutip', () => {
    expect(parseCsv('n,note\n"Budi, S.","baris1\nbaris2 ""kutip"""')).toEqual([['n', 'note'], ['Budi, S.', 'baris1\nbaris2 "kutip"']]);
  });
  it('BOM UTF-8 di awal dibuang (Excel menyimpannya)', () => {
    expect(parseCsv('\uFEFFname,url\nA,B')[0]).toEqual(['name', 'url']);
  });
  it('titik koma dan tab terdeteksi sebagai pemisah dari baris judul', () => {
    expect(parseCsv('name;url\nA;B')).toEqual([['name', 'url'], ['A', 'B']]);
    expect(parseCsv('name\turl\nA\tB')).toEqual([['name', 'url'], ['A', 'B']]);
  });
  it('titik koma di DALAM kutip tidak mengubah deteksi pemisah koma', () => {
    expect(parseCsv('a,b\n"x;y;z",2')).toEqual([['a', 'b'], ['x;y;z', '2']]);
  });
  it('kutip tak tertutup di akhir berkas ditoleransi (tidak melempar, isi dipertahankan)', () => {
    expect(parseCsv('a,b\n1,"tak tertutup')).toEqual([['a', 'b'], ['1', 'tak tertutup']]);
  });
  it('kolom kosong dan baris tidak rata dipertahankan apa adanya', () => {
    expect(parseCsv('a,b,c\n1,,3\n4')).toEqual([['a', 'b', 'c'], ['1', '', '3'], ['4']]);
  });
  it('berkas kosong → tanpa baris', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('\n\n')).toEqual([]);
  });
});

describe('planCsvImport — format', () => {
  it('Chrome/Edge/Brave: name,url,username,password,note', () => {
    const p = rencana('name,url,username,password,note\nGitHub,https://github.com,budi,rahasia1,catatan A\nTokopedia,https://tokopedia.com,ani,rahasia2,');
    expect(p.format).toBe('Chrome / Edge / Brave');
    expect(p.entries.map((e) => [e.name, e.user, e.pass, e.url, e.note])).toEqual([
      ['GitHub', 'budi', 'rahasia1', 'https://github.com', 'catatan A'],
      ['Tokopedia', 'ani', 'rahasia2', 'https://tokopedia.com', undefined],
    ]);
    expect(p.entries.every((e) => e.cat === 'lainnya' && e.fav === false && e.ts === NOW)).toBe(true);
  });

  it('Firefox: tanpa kolom nama → nama dari domain URL (tanpa www)', () => {
    const p = rencana('url,username,password,httpRealm,formActionOrigin,guid,timeCreated,timeLastUsed,timePasswordChanged\nhttps://www.example.com/login,budi,pw1,,https://www.example.com,{abc},1,2,3');
    expect(p.format).toBe('Firefox');
    expect(p.entries[0].name).toBe('example.com');
    expect(p.entries[0].user).toBe('budi');
  });

  it('Bitwarden: login diimpor (favorit terbaca), catatan aman → kategori note, kartu & identitas dilewati, TOTP tidak diimpor', () => {
    const csv = [
      'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp',
      'Kerja,1,login,Slack,,,0,https://slack.com,budi,pw-slack,otpauth://totp/Slack?secret=ABC',
      ',0,note,Resep,"bumbu: garam",,0,,,,',
      ',0,card,Visa,,,0,,,,',
      ',0,identity,KTP,,,0,,,,',
    ].join('\n');
    const p = rencana(csv);
    expect(p.format).toBe('Bitwarden');
    expect(p.entries.map((e) => [e.name, e.cat, e.fav])).toEqual([['Slack', 'lainnya', true], ['Resep', 'note', false]]);
    expect(p.entries[0].url).toBe('https://slack.com');
    expect(p.skippedUnsupported).toBe(2);
    expect(p.totpIgnored).toBe(true);
    expect(JSON.stringify(p.entries)).not.toContain('otpauth');
  });

  it('1Password: Title/Url/Username/Password/OTPAuth/Notes/Type', () => {
    const p = rencana('Title,Url,Username,Password,OTPAuth,Notes,Type\nNetflix,https://netflix.com,ani,pwn,,tagihan,Login\nVisa,,,,,,Credit Card');
    expect(p.format).toBe('1Password');
    expect(p.entries.map((e) => [e.name, e.note])).toEqual([['Netflix', 'tagihan']]);
    expect(p.skippedUnsupported).toBe(1);
    expect(p.totpIgnored).toBe(false);
  });

  it('LastPass: url,username,password,totp,extra,name,grouping,fav; catatan aman (url http://sn) → kategori note tanpa URL', () => {
    const p = rencana('url,username,password,totp,extra,name,grouping,fav\nhttps://x.com,budi,pw,,ekstra,X,Sosial,1\nhttp://sn,,,,isi rahasia,Catatan Rahasia,,0');
    expect(p.format).toBe('LastPass');
    expect(p.entries[0]).toMatchObject({ name: 'X', fav: true, note: 'ekstra' });
    expect(p.entries[1]).toMatchObject({ name: 'Catatan Rahasia', cat: 'note', note: 'isi rahasia' });
    expect(p.entries[1].url).toBeUndefined();
  });

  it('CSV umum berbahasa Indonesia: Nama, Alamat, Nama Pengguna, Kata Sandi, Catatan', () => {
    const p = rencana('Nama;Alamat;Nama Pengguna;Kata Sandi;Catatan\nBCA;klikbca.com;budi;sandi123;rek utama');
    expect(p.format).toBe('CSV umum');
    expect(p.entries[0]).toMatchObject({ name: 'BCA', url: 'klikbca.com', user: 'budi', pass: 'sandi123', note: 'rek utama' });
  });

  it('kategori tujuan dipakai untuk login; opsi cat dihormati', () => {
    const p = rencana('name,url,username,password\nA,,u,p', [], 'sosmed');
    expect(p.entries[0].cat).toBe('sosmed');
  });
});

describe('planCsvImport — duplikat, kosong, dan kebersihan', () => {
  const csv = 'name,url,username,password\nGitHub,https://github.com/,budi,p1\nGitHub,http://www.github.com,BUDI,p2\nGitLab,https://gitlab.com,budi,p3\n,,,';

  it('duplikat dalam berkas dilewati (nama+username+URL ternormalisasi: skema, www, garis miring akhir, huruf besar/kecil diabaikan)', () => {
    const p = rencana(csv);
    expect(p.entries.map((e) => e.name)).toEqual(['GitHub', 'GitLab']);
    expect(p.skippedDuplicate).toBe(1);
    expect(p.skippedEmpty).toBe(0); // baris sepenuhnya kosong sudah dibuang parser
  });

  it('duplikat terhadap entri yang SUDAH ada di brankas dilewati; impor ulang berkas yang sama tidak menambah apa pun', () => {
    const pertama = rencana(csv);
    const sudahAda = pertama.entries;
    const kedua = rencana(csv, sudahAda);
    expect(kedua.entries).toEqual([]);
    expect(kedua.skippedDuplicate).toBe(3);
  });

  it('entri berbeda hanya karena username atau URL berbeda TIDAK dianggap duplikat', () => {
    const p = rencana('name,url,username,password\nA,https://a.com,u1,p\nA,https://a.com,u2,p\nA,https://b.com,u1,p');
    expect(p.entries).toHaveLength(3);
  });

  it('baris berisi spasi saja dibuang parser; baris berisi karakter kendali saja dihitung kosong; nama kosong → domain, lalu username, lalu "Tanpa nama"', () => {
    const p = rencana('name,url,username,password,note\n   ,   ,   ,   ,   \n\u0007,,,,\n,https://www.contoh.id/x,,p,\n,,budi,p,\n,,,p,');
    expect(p.totalRows).toBe(4); // baris spasi saja sudah dibuang parser
    expect(p.skippedEmpty).toBe(1);
    expect(p.entries.map((e) => e.name)).toEqual(['contoh.id', 'budi', 'Tanpa nama']);
  });

  it('id unik tiap entri; karakter kendali dibuang; panjang dibatasi; nilai di-trim', () => {
    const panjang = 'x'.repeat(500);
    const p = rencana(`name,url,username,password,note\n"  Nama\u0007Aneh  ",,${panjang},pw,"  isi\u0000catatan  "\nB,,u,p,`);
    expect(new Set(p.entries.map((e) => e.id)).size).toBe(2);
    expect(p.entries[0].name).toBe('NamaAneh');
    expect(p.entries[0].note).toBe('isicatatan');
    expect((p.entries[0].user ?? '').length).toBe(500);
  });

  it('tidak pernah mengubah entri yang ada (array existing tetap)', () => {
    const existing = [ada({ id: 'e1', name: 'GitHub', user: 'budi', url: 'https://github.com' })];
    const salinan = JSON.stringify(existing);
    planCsvImport(csv, existing, { now: NOW });
    expect(JSON.stringify(existing)).toBe(salinan);
  });
});

describe('planCsvImport — penolakan', () => {
  it.each([
    ['berkas kosong', '', 'kosong'],
    ['hanya spasi', '   \n  ', 'kosong'],
    ['hanya baris judul', 'name,url,username,password', 'tidak berisi data'],
    ['kolom tak dikenal', 'foo,bar\n1,2', 'tidak dikenali'],
    ['hanya satu kolom dikenal', 'name,warna\nA,merah', 'tidak dikenali'],
  ])('%s → ditolak dengan pesan jelas', (_n, csv, potongan) => {
    const r = planCsvImport(csv, []);
    expect(r.ok).toBe(false);
    expect(r.ok ? '' : r.error).toContain(potongan);
  });

  it(`lebih dari ${CSV_MAX_ROWS} baris ditolak; tepat ${CSV_MAX_ROWS} diterima`, () => {
    const baris = (n: number) => 'name,url,username,password\n' + Array.from({ length: n }, (_, i) => `n${i},,u${i},p`).join('\n');
    expect(planCsvImport(baris(CSV_MAX_ROWS + 1), []).ok).toBe(false);
    const ok = planCsvImport(baris(CSV_MAX_ROWS), []);
    expect(ok.ok && ok.plan.entries.length).toBe(CSV_MAX_ROWS);
  });
});
