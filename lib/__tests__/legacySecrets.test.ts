/**
 * lib/__tests__/legacySecrets.test.ts — Aurum Vault v2.3.2
 *
 * Regresi KEAMANAN untuk tiga temuan kritis (audit v2.3.0). Ketiganya sama-sama berbentuk "rahasia yang bisa dibaca
 * dari salinan penyimpanan browser membuat enkripsi AES-256-GCM tak berarti":
 *
 *  1. Master password disimpan di sessionStorage (polos) dan localStorage `vault_bio_sess` (XOR dengan
 *     `vault_bio_cred` yang tersimpan persis di sebelahnya). → kini hanya memori (lib/bioSession.ts).
 *  2. `vault_pin` menyimpan sha256(pin) tanpa salt. PIN 6 digit pulih dalam < 1 detik (460 ms terukur di satu core
 *     CPU), lalu encMaster terbuka → master password. → hash dihapus; PIN hanya bisa diuji lewat PBKDF2 + tag GCM.
 *  3. `vault_meta` menyimpan sha256(frasa pemulihan) (55 bit) tanpa salt = oracle tebakan murah. → hash dihapus.
 *
 * Yang diuji: bentuk data yang DITULIS (tanpa hash), migrasi data lama (hash dibuang, data lain utuh, PIN dan frasa
 * lama tetap berlaku), pembersihan saat aplikasi dimuat, dan sifat "hanya memori" sesi biometrik.
 *
 * v2.3.2 (keputusan produk "pilih a"): PIN 6 digit hanya ~20 bit, jadi apa pun yang diturunkan darinya dan disimpan di disk
 * (hash maupun encMaster) bisa ditebak offline dalam hitungan menit. Karena itu PIN HANYA hidup di memori halaman
 * (seperti sidik jari): di disk hanya ada penanda preferensi {"session":true}. Setelah aplikasi ditutup/dimuat ulang,
 * login memakai master password lalu PIN diatur lagi.
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  setupVault, unlockVault, saveVault, setupPin, verifyPinAndGetMaster, verifyPin, recoverMasterPw, scrubLegacySecrets,
  removePin, hasPinSetup, hasPinPreference, PIN_NOT_ACTIVE_MESSAGE,
} from '../vaultService';
import {
  setBioSession, getBioSession, clearBioSessionMemory, rememberForBiometric, purgeLegacySessionSecrets,
} from '../bioSession';
import { useAppStore } from '../store/appStore';
import type { VaultMeta } from '../types';

const sha256hex = (s: string) => createHash('sha256').update(s).digest('hex');
const SNAP = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures', 'storage-snapshot-v1_11_0.json'), 'utf-8'),
) as { masterPw: string; pin: string; phrase: string; localStorage: Record<string, string> };
const loadSnapshot = () => { for (const [k, v] of Object.entries(SNAP.localStorage)) localStorage.setItem(k, v); };
const pinRaw = () => JSON.parse(localStorage.getItem('vault_pin') ?? 'null') as Record<string, unknown>;
const metaRaw = () => JSON.parse(localStorage.getItem('vault_meta') ?? 'null') as Record<string, string>;
/** Semua pasangan kunci=nilai di kedua storage, digabung. */
const dumpStorage = () => {
  const out: string[] = [];
  for (const st of [localStorage, sessionStorage]) {
    for (let i = 0; i < st.length; i++) { const k = st.key(i) ?? ''; out.push(`${k}=${st.getItem(k)}`); }
  }
  return out.join('\n');
};

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); clearBioSessionMemory(); removePin(); });
afterEach(() => { vi.restoreAllMocks(); });

/* ───────────────────────── Temuan 2 — PIN hanya sesi ───────────────────────── */
const MARKER = '{"session":true}';
describe('PIN — hanya di memori sesi (temuan kritis 2, v2.3.2)', () => {
  it('setupPin menulis HANYA penanda {"session":true}: tidak ada hash, encMaster, maupun master password di storage mana pun', async () => {
    await setupVault({ masterPw: 'Pw-Uji-1!', hint: '' });
    await setupPin('739214', 'Pw-Uji-1!');
    expect(localStorage.getItem('vault_pin')).toBe(MARKER);
    expect(dumpStorage()).not.toContain(sha256hex('739214'));
    expect(dumpStorage()).not.toContain('Pw-Uji-1!');
    expect(localStorage.getItem('vault_pin')).not.toMatch(/[0-9a-f]{64}/);
    expect(localStorage.getItem('vault_pin')).not.toContain('encMaster');
  }, 60000);

  it('PIN benar membuka master password selama sesi; PIN salah → "PIN salah"', async () => {
    await setupVault({ masterPw: 'Pw-Uji-2!', hint: '' });
    await setupPin('135790', 'Pw-Uji-2!');
    expect(hasPinSetup()).toBe(true);
    expect(await verifyPinAndGetMaster('135790')).toBe('Pw-Uji-2!');
    await expect(verifyPinAndGetMaster('000000')).rejects.toThrow('PIN salah');
    expect(await verifyPin('135790')).toBe(true);
    expect(await verifyPin('111111')).toBe(false);
  }, 120000);

  it('"muat ulang halaman": penanda tersisa di disk tetapi PIN TIDAK aktif — verifikasi ditolak dengan pesan khusus', async () => {
    await setupVault({ masterPw: 'Pw-Uji-2b!', hint: '' });
    await setupPin('135790', 'Pw-Uji-2b!');
    // simulasi halaman baru: memori hilang, penanda tetap
    const penanda = localStorage.getItem('vault_pin') as string;
    removePin();
    localStorage.setItem('vault_pin', penanda);
    expect(hasPinSetup()).toBe(false);
    expect(hasPinPreference()).toBe(true);
    await expect(verifyPinAndGetMaster('135790')).rejects.toThrow(PIN_NOT_ACTIVE_MESSAGE);
    expect(await verifyPin('135790')).toBe(false);
  }, 60000);

  it('removePin menghapus PIN sesi sekaligus penanda', async () => {
    await setupVault({ masterPw: 'Pw-Uji-2c!', hint: '' });
    await setupPin('135790', 'Pw-Uji-2c!');
    removePin();
    expect(hasPinSetup()).toBe(false);
    expect(hasPinPreference()).toBe(false);
    expect(localStorage.getItem('vault_pin')).toBeNull();
  }, 60000);

  it('data PIN LAMA ({hash, encMaster}) TIDAK pernah didekripsi lagi — scrub menggantinya dengan penanda', async () => {
    loadSnapshot();
    expect(pinRaw().hash).toBeTruthy();                       // prasyarat: memang format lama
    expect(hasPinSetup()).toBe(false);                        // blob lama tidak dianggap PIN yang aktif
    await expect(verifyPinAndGetMaster(SNAP.pin)).rejects.toThrow(PIN_NOT_ACTIVE_MESSAGE);
    scrubLegacySecrets();
    expect(localStorage.getItem('vault_pin')).toBe(MARKER);
    expect(localStorage.getItem('vault_pin')).not.toContain('encMaster'); // (encMasterBySeed di vault_meta adalah hal lain)
  }, 60000);

  it.each<[string, string]>([
    ['hex polos (format v1 paling lama: hanya hash)', 'c23f7d1c3027b39985312b815ad18c098e94c607d971040790d92193400551e0'],
    ['JSON tanpa encMaster', '{"hash":"abc"}'],
    ['JSON dengan encMaster bukan string', '{"encMaster":123}'],
    ['JSON null', 'null'],
    ['sampah', '%%%bukan-json'],
  ])('rekaman PIN lama/rusak (%s) → diganti penanda, bukan crash', async (_l, raw) => {
    localStorage.setItem('vault_pin', raw);
    expect(() => scrubLegacySecrets()).not.toThrow();
    expect(localStorage.getItem('vault_pin')).toBe(MARKER);
    await expect(verifyPinAndGetMaster('123456')).rejects.toThrow(PIN_NOT_ACTIVE_MESSAGE);
  });
});

/* ───────────────────────── Temuan 3 — hash recovery ───────────────────────── */
describe('Recovery phrase — tanpa hash (temuan kritis 3)', () => {
  it('setupVault tidak menyimpan recoveryHash di vault_meta maupun di dalam payload terenkripsi', async () => {
    const frasa = 'alpha bravo charlie delta echo';
    await setupVault({ masterPw: 'Pw-Uji-3!', hint: 'h', recoveryPhrase: frasa });
    expect(metaRaw().recoveryHash).toBe('');
    expect(dumpStorage()).not.toContain(sha256hex(frasa));
    const dalam = await unlockVault('Pw-Uji-3!');
    expect(dalam.meta.recoveryHash).toBe('');
    expect(await recoverMasterPw(frasa)).toBe('Pw-Uji-3!');
  }, 120000);

  it('frasa salah ditolak oleh tag GCM dengan pesan "Recovery phrase salah" (tanpa pra-pemeriksaan hash)', async () => {
    await setupVault({ masterPw: 'Pw-Uji-4!', hint: '', recoveryPhrase: 'satu dua tiga empat lima' });
    await expect(recoverMasterPw('satu dua tiga empat enam')).rejects.toThrow('Recovery phrase salah');
  }, 120000);

  it('vault lama yang masih membawa recoveryHash: frasa lama tetap memulihkan master password', async () => {
    loadSnapshot();
    expect(metaRaw().recoveryHash).toBeTruthy();
    expect(await recoverMasterPw(SNAP.phrase)).toBe(SNAP.masterPw);
  }, 120000);

  it('recoveryHash warisan di dalam backup/vault TIDAK terbawa lagi setelah unlock → simpan ulang', async () => {
    await setupVault({ masterPw: 'Pw-Uji-5!', hint: '' });
    const meta: VaultMeta = { hint: '', recoveryHash: 'hash-warisan-yang-berbahaya', recovery: '', encMasterBySeed: '' };
    await saveVault('Pw-Uji-5!', [], [], meta, [], []);
    const p = await unlockVault('Pw-Uji-5!');
    expect(p.meta.recoveryHash).toBe('');
    await saveVault('Pw-Uji-5!', [], [], p.meta, [], []);
    expect((await unlockVault('Pw-Uji-5!')).meta.recoveryHash).toBe('');
  }, 120000);
});

/* ───────────────────────── scrubLegacySecrets ───────────────────────── */
describe('scrubLegacySecrets — membersihkan rahasia warisan tanpa perlu login', () => {
  it('membuang PIN lama (hash + encMaster), recoveryHash, vault_bio_sess dan vault_ss_mpw; data lain utuh; master password & frasa lama tetap berlaku', async () => {
    loadSnapshot();
    localStorage.setItem('vault_bio_cred', 'cred-abc');
    localStorage.setItem('vault_bio_sess', 'xor-rahasia');
    sessionStorage.setItem('vault_ss_mpw', SNAP.masterPw);
    const seedSebelum = metaRaw().encMasterBySeed;
    const dataSebelum = localStorage.getItem('vault_data');

    scrubLegacySecrets();

    expect(localStorage.getItem('vault_pin')).toBe(MARKER);
    expect(metaRaw().recoveryHash).toBe('');
    expect(metaRaw().encMasterBySeed).toBe(seedSebelum);
    expect(localStorage.getItem('vault_bio_sess')).toBeNull();
    expect(sessionStorage.getItem('vault_ss_mpw')).toBeNull();
    expect(localStorage.getItem('vault_bio_cred')).toBe('cred-abc'); // credentialId bukan rahasia vault — tidak disentuh
    expect(localStorage.getItem('vault_data')).toBe(dataSebelum);
    expect(dumpStorage()).not.toContain(SNAP.masterPw);

    expect(await recoverMasterPw(SNAP.phrase)).toBe(SNAP.masterPw);
    expect((await unlockVault(SNAP.masterPw)).vault.length).toBeGreaterThan(0);
  }, 180000);

  it('idempoten dan tidak melempar galat: storage kosong, JSON rusak, hex polos', () => {
    expect(() => scrubLegacySecrets()).not.toThrow();
    localStorage.setItem('vault_pin', 'c23f7d1c3027b39985312b815ad18c098e94c607d971040790d92193400551e0');
    localStorage.setItem('vault_meta', '{bukan json');
    expect(() => { scrubLegacySecrets(); scrubLegacySecrets(); }).not.toThrow();
    expect(localStorage.getItem('vault_meta')).toBe('{bukan json'); // data tak dikenal tidak ditimpa
    expect(localStorage.getItem('vault_pin')).toBe(MARKER); // hex lama dibuang
  });

  it('penanda PIN yang sudah benar tidak ditulis ulang', async () => {
    await setupVault({ masterPw: 'Pw-Uji-6!', hint: '' });
    await setupPin('246810', 'Pw-Uji-6!');
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    scrubLegacySecrets();
    expect(spy.mock.calls.filter(([k]) => k === 'vault_pin' || k === 'vault_meta')).toHaveLength(0);
  }, 60000);
});

/* ───────────────────────── Temuan 1 — sesi biometrik di memori ───────────────────────── */
describe('bioSession — hanya memori (temuan kritis 1)', () => {
  it('set/get/clear; string kosong dianggap tidak ada', () => {
    expect(getBioSession()).toBeNull();
    setBioSession('rahasia');
    expect(getBioSession()).toBe('rahasia');
    setBioSession('');
    expect(getBioSession()).toBeNull();
    setBioSession('lagi');
    clearBioSessionMemory();
    expect(getBioSession()).toBeNull();
  });

  it('TIDAK PERNAH menulis ke localStorage/sessionStorage (spy pada Storage.prototype.setItem)', () => {
    localStorage.setItem('vault_bio_cred', 'cred-abc');
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    setBioSession('master-rahasia');
    rememberForBiometric('master-rahasia');
    expect(spy).not.toHaveBeenCalled();
    expect(dumpStorage()).not.toContain('master-rahasia');
  });

  it('rememberForBiometric: menyimpan di memori hanya bila sidik jari terdaftar (vault_bio_cred ada)', () => {
    rememberForBiometric('tanpa-kredensial');
    expect(getBioSession()).toBeNull();
    localStorage.setItem('vault_bio_cred', 'cred-abc');
    rememberForBiometric('dengan-kredensial');
    expect(getBioSession()).toBe('dengan-kredensial');
  });

  it('purgeLegacySessionSecrets menghapus sisa versi lama dan aman dipanggil berulang', () => {
    sessionStorage.setItem('vault_ss_mpw', 'x');
    localStorage.setItem('vault_bio_sess', 'y');
    purgeLegacySessionSecrets();
    purgeLegacySessionSecrets();
    expect(sessionStorage.getItem('vault_ss_mpw')).toBeNull();
    expect(localStorage.getItem('vault_bio_sess')).toBeNull();
  });

  it('store.lock() menghapus sisa master password di storage (versi lama tidak pernah menghapusnya) dan mengosongkan masterPw', () => {
    sessionStorage.setItem('vault_ss_mpw', 'sisa-lama');
    localStorage.setItem('vault_bio_sess', 'sisa-lama-xor');
    useAppStore.getState().unlock('master-sesi');
    expect(useAppStore.getState().masterPw).toBe('master-sesi');
    useAppStore.getState().lock();
    expect(useAppStore.getState().masterPw).toBe('');
    expect(useAppStore.getState().isUnlocked).toBe(false);
    expect(sessionStorage.getItem('vault_ss_mpw')).toBeNull();
    expect(localStorage.getItem('vault_bio_sess')).toBeNull();
  });
});
