/**
 * Vault Next — Vault Service
 * Operasi tingkat tinggi: simpan, muat, unlock, setup, PIN.
 * Semua crypto lewat lib/crypto.ts, storage lewat lib/storage.ts.
 *
 * FIX Sesi 6B:
 * - setupPin sekarang menyimpan encMasterByPin (PIN bisa standalone unlock vault)
 * - verifyPinAndGetMaster — return master password jika PIN benar
 * - Seed phrase login langsung (bukan hanya reset)
 */

import { encrypt, decrypt, decryptLegacy } from '@/lib/crypto';
import { clearPinLength } from '@/lib/pinLength';
import {
  purgeLegacySessionSecrets, clearBioSessionMemory, rememberForBiometric, QUICK_UNLOCK_MAX_AGE_MS,
} from '@/lib/bioSession';
import { removePrfBlob } from '@/lib/bioPrf';
import { MIN_MASTER_PW_LENGTH } from '@/lib/constants';
import { masterPasswordProblem } from '@/lib/masterPasswordPolicy';
import {
  lsGet, lsSet, lsRemove, lsGetJson, lsSetJson,
  saveVaultData, loadVaultData, hasVaultData, clearAllVaultData,
  LS_KEY, LS_META, LS_PIN, LS_BACKUP, LS_CATS, LS_NETWORKS, LS_BKPDATA, LS_PIN_SKIPPED,
} from '@/lib/storage';
import type {
  VaultEntry, VaultMeta, CustomCategory, CategoryFieldDef, CryptoNetworkOption,
  VaultBackup, VaultBackupPayload,
} from '@/lib/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UnlockPayload {
  vault:      VaultEntry[];
  recycleBin: VaultEntry[];
  meta:       VaultMeta;
  customCats: CustomCategory[];
  lockedIds:  string[];
  lockedCatIds: string[];
  // v1.10.0: lihat catatan lengkap di VaultBackupPayload (lib/types.ts).
  defaultCatFieldOverrides: Record<string, CategoryFieldDef[]>;
  // v1.10.3: daftar nama jaringan crypto custom — pola sama seperti
  // lockedCatIds/defaultCatFieldOverrides di atas.
  customNetworks: CryptoNetworkOption[];
}

export interface SetupPayload {
  masterPw:        string;
  hint:            string;
  recoveryPhrase?: string;
}

// ─── Util: normalisasi VaultMeta dari backup lama ────────────────────────────
// Backup lama (vault-private-offline) mungkin tidak punya field recovery/encMasterBySeed

function normalizeMeta(raw: Partial<VaultMeta>): VaultMeta {
  return {
    hint:            raw.hint            ?? '',
    // v2.3.1: TIDAK dibawa lagi. Hash frasa (SHA-256 tanpa salt) adalah oracle tebakan murah; tag GCM pada
    // encMasterBySeed sudah cukup untuk memverifikasi frasa. Field dipertahankan di tipe demi kompatibilitas skema.
    recoveryHash:    '',
    recovery:        raw.recovery        ?? '',
    encMasterBySeed: raw.encMasterBySeed ?? '',
  };
}

// ─── Normalisasi frasa pemulihan (temuan #8) ──────────────────────────────────

/** Bentuk kanonik: huruf kecil, kata dipisah tepat satu spasi (toleran spasi ganda/tab/newline). */
export function normalizeRecoveryPhrase(phrase: string): string {
  return phrase.trim().toLowerCase().split(/\s+/).filter(Boolean).join(' ');
}

/** Bentuk lama (≤ v2.3.3) — hanya untuk kompatibilitas vault lama. */
function legacyNormalizeRecoveryPhrase(phrase: string): string {
  return phrase.trim().toLowerCase();
}

// ─── Setup Pertama Kali ───────────────────────────────────────────────────────

export async function setupVault(payload: SetupPayload): Promise<void> {
  const { masterPw, hint, recoveryPhrase } = payload;

  const meta: VaultMeta = {
    hint,
    recoveryHash:    '', // v2.3.1: tidak lagi menyimpan hash frasa (lihat normalizeMeta)
    recovery:        '',
    encMasterBySeed: recoveryPhrase
      ? await encrypt(masterPw, normalizeRecoveryPhrase(recoveryPhrase))
      : '',
  };

  const inner: VaultBackupPayload = {
    vault: [], meta, customCats: [], lockedIds: [], recycleBin: [], lockedCatIds: [],
    defaultCatFieldOverrides: {}, customNetworks: [],
  };

  const ciphertext = await encrypt(JSON.stringify(inner), masterPw);
  saveVaultData(ciphertext);
  lsSetJson(LS_META, meta);
}

// ─── Unlock ───────────────────────────────────────────────────────────────────

export async function unlockVault(masterPw: string): Promise<UnlockPayload> {
  const ciphertext = loadVaultData();
  if (!ciphertext) throw new Error('Vault belum dibuat');

  let plain: string;
  try {
    plain = await decrypt(ciphertext, masterPw);
  } catch {
    throw new Error('Password salah');
  }

  const data = JSON.parse(plain) as VaultBackupPayload;
  return {
    vault:      data.vault      ?? [],
    recycleBin: data.recycleBin ?? [],
    meta:       normalizeMeta(data.meta ?? {}),
    customCats: data.customCats ?? [],
    lockedIds:  data.lockedIds  ?? [],
    lockedCatIds: data.lockedCatIds ?? [],
    defaultCatFieldOverrides: data.defaultCatFieldOverrides ?? {},
    customNetworks: data.customNetworks ?? [],
  };
}

// ─── Save ─────────────────────────────────────────────────────────────────────

export async function saveVault(
  masterPw: string,
  vault: VaultEntry[],
  recycleBin: VaultEntry[],
  meta: VaultMeta,
  customCats: CustomCategory[],
  lockedIds: string[],
  // v1.10.0: parameter opsional dengan default [] — supaya SEMUA
  // pemanggilan saveVault yang sudah ada (16 titik di seluruh
  // komponen sebelum fix ini) tetap valid tanpa perlu diedit satu per
  // satu. Hanya titik yang benar-benar mengubah lock kategori (di
  // CategoryManager.tsx) yang perlu mengirim nilai sungguhan.
  lockedCatIds: string[] = [],
  // v1.10.0: sama seperti lockedCatIds di atas — opsional dengan
  // default {}. PENTING: setiap pemanggilan saveVault(store...) yang
  // TIDAK menyertakan parameter ini akan menimpa override field
  // kategori default milik pengguna jadi kosong secara diam-diam —
  // pelajaran dari celah data-loss lockedCatIds yang sempat ditemukan
  // & diperbaiki di 11 titik sebelum fitur ini. Setiap pemanggilan
  // saveVault(store...) di seluruh proyek WAJIB menyertakan
  // store.defaultCatFieldOverrides — diverifikasi dengan script
  // penghitung argumen struktural, bukan grep manual saja.
  defaultCatFieldOverrides: Record<string, CategoryFieldDef[]> = {},
  // v1.10.3: sama seperti lockedCatIds/defaultCatFieldOverrides di
  // atas — opsional dengan default [], pelajaran yang sama diterapkan
  // sejak titik pertama fitur ini dibuat (bukan ditemukan lewat celah
  // data-loss seperti pendahulunya).
  customNetworks: CryptoNetworkOption[] = [],
): Promise<void> {
  const inner: VaultBackupPayload = {
    vault, meta, customCats, lockedIds, recycleBin, lockedCatIds, defaultCatFieldOverrides,
    customNetworks,
  };
  const ciphertext = await encrypt(JSON.stringify(inner), masterPw);
  saveVaultData(ciphertext);
}

// ─── PIN (HANYA SESI — v2.3.2) ────────────────────────────────────────────────

/**
 * PIN 6 digit hanyalah ~20 bit. Versi ≤ 2.3.1 menyimpan master password yang dienkripsi PIN di localStorage
 * (`vault_pin`.encMaster), sehingga siapa pun yang menyalin penyimpanan dapat mencoba seluruh 10^6 PIN offline
 * (orde menit pada GPU, estimasi kasar) lalu mendapat master password. Menghapus hash PIN (v2.3.1) hanya menutup
 * jalan pintas < 1 detik; batas matematisnya tetap. Keputusan pemilik proyek (v2.3.2): PIN HANYA BERLAKU SELAMA
 * HALAMAN/APLIKASI TERBUKA, seperti sesi sidik jari (lib/bioSession.ts):
 *  - blob PIN (encMaster) hanya di variabel modul ini → tidak pernah ada di storage mana pun;
 *  - di localStorage `vault_pin` hanya tersisa PENANDA TANPA RAHASIA `{"session":true}` = "pengguna ingin memakai PIN",
 *    agar setelah restart aplikasi menawarkan membuat PIN lagi (SessionPinPrompt);
 *  - setelah aplikasi ditutup/dimuat ulang, masuk dengan master password (atau frasa pemulihan).
 * Seperti sidik jari, blob ini sengaja TIDAK dihapus oleh lock()/auto-lock: PIN tetap bisa membuka kembali vault yang
 * terkunci otomatis selama halaman yang sama masih terbuka.
 */
const PIN_PREF_MARKER = JSON.stringify({ session: true });
let pinSession: { encMaster: string; createdAt: number } | null = null;

/** v2.5.0 (audit #26): PIN sesi kedaluwarsa QUICK_UNLOCK_MAX_AGE_MS setelah dibuat (lihat lib/bioSession.ts). */
function livePinSession(now = Date.now()): { encMaster: string; createdAt: number } | null {
  if (pinSession && now - pinSession.createdAt >= QUICK_UNLOCK_MAX_AGE_MS) pinSession = null;
  return pinSession;
}

/** Pesan galat saat PIN dipakai tetapi belum dibuat di sesi ini. LockScreen mencocokkan potongan "PIN belum aktif". */
export const PIN_NOT_ACTIVE_MESSAGE =
  'PIN belum aktif untuk sesi ini. Masuk dengan master password, lalu atur PIN lagi.';

/**
 * Setup PIN untuk SESI INI: master password dienkripsi dengan PIN dan disimpan di memori; di storage hanya
 * penanda preferensi tanpa rahasia. masterPw wajib diberikan saat setup/ganti PIN.
 */
export async function setupPin(pin: string, masterPw: string): Promise<void> {
  const encMaster = await encrypt(masterPw, pin);
  lsSet(LS_PIN, PIN_PREF_MARKER);   // bisa melempar (kuota) → sesi PIN belum terpasang
  pinSession = { encMaster, createdAt: Date.now() };
}

/**
 * Verifikasi PIN.
 * Returns master password jika PIN benar (untuk langsung unlock vault).
 * Throws jika PIN salah atau PIN belum dibuat di sesi ini. Satu-satunya pemeriksa PIN adalah dekripsi
 * (PBKDF2 + tag GCM) — tidak ada hash PIN di mana pun.
 */
export async function verifyPinAndGetMaster(pin: string): Promise<string> {
  const session = livePinSession();
  if (!session) throw new Error(PIN_NOT_ACTIVE_MESSAGE);
  try {
    return await decrypt(session.encMaster, pin);
  } catch {
    throw new Error('PIN salah');
  }
}

/** Verifikasi PIN — return boolean (untuk settings panel) */
export async function verifyPin(pin: string): Promise<boolean> {
  try {
    await verifyPinAndGetMaster(pin);
    return true;
  } catch {
    return false;
  }
}

/** true bila PIN dapat dipakai SEKARANG (sudah dibuat di sesi/halaman ini). */
export function hasPinSetup(): boolean {
  return livePinSession() !== null;
}

/**
 * v2.5.0 (audit #26): "Kunci penuh" — buang SEMUA sesi buka-cepat di memori (PIN sesi + sesi sidik jari) sehingga vault
 * hanya bisa dibuka lagi dengan master password, frasa pemulihan, atau sidik jari permanen (PRF). Penanda preferensi PIN
 * dipertahankan (pengguna ditawari membuat PIN lagi setelah login). Pemanggil menyusul dengan store.lock().
 */
export function endQuickUnlockSessions(): void {
  pinSession = null;
  clearBioSessionMemory();
}

/** true bila pengguna pernah mengaktifkan PIN (penanda tanpa rahasia di storage), walau belum dibuat di sesi ini. */
export function hasPinPreference(): boolean {
  return !!lsGet(LS_PIN);
}

export function skipPinSetup(): void {
  lsSet(LS_PIN_SKIPPED, 'true');
}

export function isPinSkipped(): boolean {
  return lsGet(LS_PIN_SKIPPED) === 'true';
}

/** Hapus PIN (sesi + penanda preferensi). */
export function removePin(): void {
  pinSession = null;
  clearPinLength(); // v2.0.0: lewat modul pinLength (kunci vault_pin_len tidak ditulis ulang sebagai literal)
  lsRemove(LS_PIN);
  lsRemove(LS_PIN_SKIPPED);
}

// ─── Recovery (Seed Phrase) ───────────────────────────────────────────────────

/**
 * Login langsung via seed phrase — return master password.
 * Vault langsung bisa dibuka tanpa reset apapun.
 */
export async function recoverMasterPw(recoveryPhrase: string): Promise<string> {
  const raw = lsGetJson<VaultMeta | null>(LS_META, null);
  if (!raw || !raw.encMasterBySeed) {
    throw new Error('Recovery phrase belum dikonfigurasi di vault ini');
  }

  const normalized = normalizeRecoveryPhrase(recoveryPhrase);
  const legacy = legacyNormalizeRecoveryPhrase(recoveryPhrase);

  // v2.3.1: TIDAK ada pra-pemeriksaan hash. Frasa hanya 55 bit; hash SHA-256 polos di localStorage membuatnya bisa
  // ditebak dengan kecepatan hash biasa. Kini tebakan wajib melewati PBKDF2 (~700 ribu iterasi) per percobaan, dan
  // tag GCM yang memutuskan benar/salah. Data lama yang masih membawa recoveryHash tetap bisa dipulihkan.
  try {
    return await decrypt(raw.encMasterBySeed, normalized);
  } catch {
    // Vault lama dienkripsi dengan normalisasi lama (spasi dalam apa adanya): coba sebagai cadangan.
    if (legacy !== normalized) {
      try {
        return await decrypt(raw.encMasterBySeed, legacy);
      } catch { /* jatuh ke galat di bawah */ }
    }
    throw new Error('Recovery phrase salah');
  }
}

// ─── Ubah master password (temuan #14, v2.3.5) ────────────────────────────────

export interface ChangeMasterPasswordOptions {
  /** Master password saat ini (diverifikasi dengan mendekripsi vault_data yang tersimpan). */
  oldPw: string;
  newPw: string;
  /**
   * Frasa pemulihan yang berlaku. WAJIB bila vault punya `encMasterBySeed` (kecuali `dropRecovery`): blob itu berisi
   * master password yang dienkripsi frasa, jadi hanya pemegang frasa yang bisa memperbaruinya. Bila dibiarkan apa
   * adanya, frasa akan mengembalikan password LAMA yang sudah tidak membuka apa pun.
   */
  recoveryPhrase?: string;
  /** Buang pemulihan lewat frasa (untuk pengguna yang kehilangan frasanya). Setelah itu frasa tidak berlaku lagi. */
  dropRecovery?: boolean;
  /** Petunjuk password baru. `undefined` = pertahankan yang lama; string kosong = tanpa petunjuk. */
  hint?: string;
}

/**
 * Mengganti master password: re-enkripsi `vault_data` (beserta `meta.encMasterBySeed` di dalamnya) dan `vault_meta`
 * dengan password baru. Mengembalikan meta baru agar pemanggil memperbarui store.
 *
 * ATOMIK. Semua kripto (PBKDF2 yang lambat) selesai DULU di memori, termasuk uji buka ulang hasil enkripsi dengan
 * password baru; baru kemudian dua penulisan sinkron ke localStorage. Bila salah satunya gagal (kuota), kunci yang
 * sudah sempat ditulis dikembalikan persis ke nilai semula — vault tetap terbuka dengan password lama.
 *
 * Sesudah sukses:
 *  - PIN sesi dibuang (blob-nya mengenkripsi password LAMA). Penanda preferensi PIN tetap, sehingga pengguna
 *    ditawari membuat PIN lagi (SessionPinPrompt/PINSettingsPanel);
 *  - blob "sidik jari permanen" (v2.4.0, lib/bioPrf.ts) dibuang karena berisi password LAMA; pengguna ditawari
 *    mengaktifkannya lagi pada login berikutnya (credentialId tetap terdaftar);
 *  - sesi biometrik di memori diganti password baru (bila sidik jari terdaftar) atau dikosongkan;
 *  - salinan backup terakhir di penyimpanan (`vault_bkp_data`, terenkripsi password LAMA) dan penanda waktunya dibuang,
 *    supaya password yang bocor tidak tetap membuka isi vault lewat salinan itu. Berkas `.vault` yang pernah
 *    diunduh tidak terjangkau: pengguna perlu membuat backup baru dan membuang yang lama.
 */
export async function changeMasterPassword(opts: ChangeMasterPasswordOptions): Promise<VaultMeta> {
  const { oldPw, newPw, recoveryPhrase, dropRecovery = false } = opts;

  if (newPw.length < MIN_MASTER_PW_LENGTH) throw new Error(`Password baru minimal ${MIN_MASTER_PW_LENGTH} karakter`);
  // v2.5.0 (audit #21): pertahanan berlapis — aturan yang sama dengan UI.
  const weak = masterPasswordProblem(newPw);
  if (weak) throw new Error(weak.replace(/^Password /, 'Password baru '));
  if (newPw === oldPw) throw new Error('Password baru tidak boleh sama dengan password lama');
  if (opts.hint !== undefined && opts.hint.trim() && opts.hint.toLowerCase().includes(newPw.toLowerCase())) {
    throw new Error('Petunjuk tidak boleh memuat password');
  }

  const oldCipher = loadVaultData();
  if (!oldCipher) throw new Error('Vault belum dibuat');

  let plain: string;
  try {
    plain = await decrypt(oldCipher, oldPw);
  } catch {
    throw new Error('Password lama salah');
  }
  const data = JSON.parse(plain) as VaultBackupPayload;
  const storedMeta = lsGetJson<VaultMeta | null>(LS_META, null);

  // Frasa pemulihan: harus terbukti benar DAN terbukti menyimpan password lama sebelum diganti.
  let encMasterBySeed = '';
  const seedBlob = storedMeta?.encMasterBySeed || data.meta?.encMasterBySeed || '';
  if (seedBlob && !dropRecovery) {
    if (!recoveryPhrase || !recoveryPhrase.trim()) {
      throw new Error('Frasa pemulihan diperlukan untuk memperbarui pemulihan (atau pilih buang pemulihan)');
    }
    const canonical = normalizeRecoveryPhrase(recoveryPhrase);
    const legacy = legacyNormalizeRecoveryPhrase(recoveryPhrase);
    let recovered: string | null = null;
    for (const cand of canonical === legacy ? [canonical] : [canonical, legacy]) {
      try { recovered = await decrypt(seedBlob, cand); break; } catch { /* coba bentuk berikutnya */ }
    }
    if (recovered === null) throw new Error('Frasa pemulihan salah');
    if (recovered !== oldPw) throw new Error('Frasa pemulihan tidak cocok dengan password lama');
    encMasterBySeed = await encrypt(newPw, canonical);
  }

  const newMeta: VaultMeta = {
    hint:            opts.hint !== undefined ? opts.hint.trim() : (storedMeta?.hint ?? data.meta?.hint ?? ''),
    recoveryHash:    '',
    recovery:        '',
    encMasterBySeed,
  };
  const innerJson = JSON.stringify({ ...data, meta: newMeta });
  const newCipher = await encrypt(innerJson, newPw);

  // Jaring pengaman: hasil enkripsi harus benar-benar terbuka dengan password baru SEBELUM menyentuh penyimpanan.
  if ((await decrypt(newCipher, newPw)) !== innerJson) throw new Error('Verifikasi hasil enkripsi gagal; tidak ada yang diubah');

  // Penulisan atomik (dua kunci): rollback kunci yang sudah tertulis bila ada yang gagal.
  writeDataAndMetaAtomically(newCipher, newMeta);

  lsRemove(LS_BKPDATA);
  lsRemove(LS_BACKUP);
  pinSession = null;               // penanda preferensi PIN (LS_PIN) sengaja dipertahankan
  removePrfBlob();                 // v2.4.0: blob sidik jari permanen berisi password LAMA → buang; prompt aktivasi muncul lagi
  clearBioSessionMemory();
  rememberForBiometric(newPw);
  return newMeta;
}

// ─── Buat frasa pemulihan baru (audit v2.4.0 #20, v2.5.0) ─────────────────────

/**
 * Mengganti frasa pemulihan tanpa mengubah master password dan tanpa membuat vault baru. Cocok untuk pengguna yang lupa
 * frasa lamanya (atau masih memakai frasa 5 kata) selama master password masih diingat.
 *
 * Bukti kepemilikan = master password: harus membuka `vault_data` yang tersimpan. Frasa lama TIDAK diperlukan dan
 * sesudahnya tidak berlaku lagi. ATOMIK seperti changeMasterPassword: semua kripto selesai di memori lalu diuji buka,
 * baru dua penulisan sinkron (vault_data + vault_meta) dengan rollback bila salah satunya gagal.
 *
 * `newPhrase` dibuat oleh pemanggil (generateRecoveryPhrase) dan sudah diverifikasi pengguna (kuis) sebelum dipanggil.
 * Mengembalikan meta baru agar pemanggil memperbarui store.
 */
export async function regenerateRecoveryPhrase(masterPw: string, newPhrase: string): Promise<VaultMeta> {
  const canonical = normalizeRecoveryPhrase(newPhrase);
  if (canonical.split(' ').length < 12) throw new Error('Frasa pemulihan baru minimal 12 kata');

  const oldCipher = loadVaultData();
  if (!oldCipher) throw new Error('Vault belum dibuat');
  let plain: string;
  try {
    plain = await decrypt(oldCipher, masterPw);
  } catch {
    throw new Error('Master password salah');
  }
  const data = JSON.parse(plain) as VaultBackupPayload;
  const storedMeta = lsGetJson<VaultMeta | null>(LS_META, null);

  const encMasterBySeed = await encrypt(masterPw, canonical);
  if ((await decrypt(encMasterBySeed, canonical)) !== masterPw) {
    throw new Error('Verifikasi frasa baru gagal; tidak ada yang diubah');
  }
  const newMeta: VaultMeta = {
    hint:            storedMeta?.hint ?? data.meta?.hint ?? '',
    recoveryHash:    '',
    recovery:        '',
    encMasterBySeed,
  };
  const innerJson = JSON.stringify({ ...data, meta: newMeta });
  const newCipher = await encrypt(innerJson, masterPw);
  if ((await decrypt(newCipher, masterPw)) !== innerJson) throw new Error('Verifikasi hasil enkripsi gagal; tidak ada yang diubah');

  writeDataAndMetaAtomically(newCipher, newMeta);
  return newMeta;
}

/** Dua penulisan (vault_data, vault_meta) dengan rollback ke nilai semula bila salah satunya gagal. */
function writeDataAndMetaAtomically(newCipher: string, newMeta: VaultMeta): void {
  const prevData = lsGet(LS_KEY);
  const prevMeta = lsGet(LS_META);
  let wroteData = false;
  let wroteMeta = false;
  try {
    saveVaultData(newCipher);  wroteData = true;
    lsSetJson(LS_META, newMeta); wroteMeta = true;
  } catch (err) {
    const restore = (key: string, prev: string | null) => { if (prev === null) lsRemove(key); else lsSet(key, prev); };
    try {
      if (wroteMeta) restore(LS_META, prevMeta);
      if (wroteData) restore(LS_KEY, prevData);
    } catch {
      throw new Error('Gagal menyimpan dan pemulihan otomatis juga gagal. Segera ekspor backup dari vault yang terbuka.');
    }
    throw err;
  }
}

// ─── Hapus semua data (temuan #15, v2.3.5) ────────────────────────────────────

/**
 * Menghapus SELURUH data vault dari perangkat ini: vault terenkripsi, meta, PIN, biometrik, kategori/jaringan kustom,
 * backup terakhir, dan pengaturan terkait. Tidak bisa dibatalkan.
 *
 * `clearAllVaultData` (lib/storage.ts) beku (hash Kontrak 1) dan tidak menghapus `vault_networks`; fungsi ini
 * membungkusnya dan menutup celah itu tanpa menyentuh berkas beku. Tes `wipeAllVaultData.test.ts` memeriksa SEMUA
 * konstanta kunci di storage.ts, jadi kunci baru yang lupa dihapus akan membuat tes gagal. Preferensi tampilan
 * (tema, gaya navigasi) sengaja dipertahankan. Pemanggil di UI menyusul dengan memuat ulang halaman agar state
 * Zustand yang masih berisi data ikut bersih.
 */
export function wipeAllVaultData(): void {
  clearAllVaultData();
  lsRemove(LS_NETWORKS);      // celah clearAllVaultData
  removePin();                // PIN sesi (memori) + penanda + sisa panjang PIN
  clearBioSessionMemory();
  removePrfBlob();            // v2.4.0: blob sidik jari permanen (purge di bawah sengaja MENAHAN blob v2, jadi hapus eksplisit)
  purgeLegacySessionSecrets();
}

// ─── Backup Export ────────────────────────────────────────────────────────────

export interface ExportBackupOptions {
  /** Sertakan petunjuk master password di amplop berkas (tidak terenkripsi). Default: tidak. */
  includeHint?: boolean;
}

export async function exportBackup(
  masterPw: string,
  vault: VaultEntry[],
  recycleBin: VaultEntry[],
  meta: VaultMeta,
  customCats: CustomCategory[],
  lockedIds: string[],
  // v1.10.0: sama seperti saveVault — opsional dengan default agar
  // pemanggilan lama tetap valid tanpa diedit.
  lockedCatIds: string[] = [],
  defaultCatFieldOverrides: Record<string, CategoryFieldDef[]> = {},
  // v1.10.3: sama seperti saveVault — lihat catatan lengkap di sana.
  customNetworks: CryptoNetworkOption[] = [],
  // v2.5.0 (audit #25): opsi amplop berkas backup.
  opts: ExportBackupOptions = {},
): Promise<VaultBackup> {
  const inner: VaultBackupPayload = {
    vault, meta, customCats, lockedIds, recycleBin, lockedCatIds, defaultCatFieldOverrides,
    customNetworks,
  };
  const data = await encrypt(JSON.stringify(inner), masterPw);

  const backup: VaultBackup = {
    format:     'vault2',
    // v2.5.0 (audit #25): amplop berkas TIDAK terenkripsi dan berkas backup jauh lebih mudah berpindah tangan daripada
    // penyimpanan browser → petunjuk hanya disertakan bila diminta. Kunci tetap ada (string kosong) agar bentuk amplop
    // sama dengan v1 (Kontrak 3). Petunjuk tetap ada di dalam payload terenkripsi.
    hint:       opts.includeHint ? meta.hint : '',
    data,
    count:      vault.length,
    exportedAt: new Date().toISOString(),
  };

  lsSet(LS_BACKUP, String(Date.now()));
  // v2.5.0 (audit #30): salinan backup TIDAK lagi ditulis ke `vault_bkp_data` — tidak pernah dibaca, berisi ciphertext usang
  // (termasuk entri yang sudah dihapus) dan memakan kuota dua kali lipat. Sisa lama dibuang oleh scrubLegacySecrets().

  return backup;
}

// ─── Backup Import ────────────────────────────────────────────────────────────

export async function importBackup(
  fileContent: string,
  masterPw: string,
): Promise<UnlockPayload> {
  let backup: VaultBackup;
  try {
    backup = JSON.parse(fileContent) as VaultBackup;
  } catch {
    throw new Error('File backup tidak valid (bukan JSON)');
  }

  if (backup.format !== 'vault2') {
    throw new Error(`Format tidak dikenal: ${(backup as { format?: string }).format ?? 'unknown'}`);
  }

  let plain: string | null = null;

  // Coba format baru (Vault Next) dulu
  try {
    plain = await decrypt(backup.data, masterPw);
  } catch {
    // Format baru gagal — coba format lama (vault-private-offline)
    try {
      plain = await decryptLegacy(backup.data, masterPw);
    } catch {
      throw new Error('Password salah. Pastikan password yang kamu masukkan sama dengan saat backup dibuat.');
    }
  }

  const data = JSON.parse(plain) as VaultBackupPayload;
  return {
    vault:      data.vault      ?? [],
    recycleBin: data.recycleBin ?? [],
    meta:       normalizeMeta(data.meta ?? {}),
    customCats: data.customCats ?? [],
    lockedIds:  data.lockedIds  ?? [],
    lockedCatIds: data.lockedCatIds ?? [],
    defaultCatFieldOverrides: data.defaultCatFieldOverrides ?? {},
    customNetworks: data.customNetworks ?? [],
  };
}

// ─── Metadata polos warisan (audit v2.4.0 #25, v2.5.0) ─────────────────────────

/**
 * Versi ≤ 2.4.0 menyimpan kategori kustom (`vault_cats`) dan jaringan crypto kustom (`vault_networks`) TANPA enkripsi
 * di samping payload terenkripsi — membocorkan "orang ini punya wallet X" kepada siapa pun yang menyalin penyimpanan.
 * Dipanggil sekali setelah vault terbuka: item yang hanya ada di salinan polos (mis. dibuat saat simpan otomatis mati)
 * digabung ke payload, payload disimpan, BARU salinan polos dihapus. Bila penyimpanan gagal, salinan polos dibiarkan
 * agar tidak ada yang hilang (dicoba lagi pada unlock berikutnya). Tidak pernah melempar.
 *
 * Mengembalikan payload yang sudah digabung (atau payload asli bila tidak ada yang perlu digabung).
 */
export async function migrateLegacyPlaintextMetadata(masterPw: string, payload: UnlockPayload): Promise<UnlockPayload> {
  const rawCats = lsGet(LS_CATS);
  const rawNets = lsGet(LS_NETWORKS);
  if (rawCats === null && rawNets === null) return payload;

  const legacyCats = lsGetJson<CustomCategory[]>(LS_CATS, []);
  const legacyNets = lsGetJson<CryptoNetworkOption[]>(LS_NETWORKS, []);
  const catIds = new Set(payload.customCats.map((c) => c.id));
  const netIds = new Set(payload.customNetworks.map((n) => n.id));
  const extraCats = Array.isArray(legacyCats) ? legacyCats.filter((c) => c && typeof c.id === 'string' && !catIds.has(c.id)) : [];
  const extraNets = Array.isArray(legacyNets) ? legacyNets.filter((n) => n && typeof n.id === 'string' && !netIds.has(n.id)) : [];

  let merged = payload;
  if (extraCats.length || extraNets.length) {
    merged = {
      ...payload,
      customCats: [...payload.customCats, ...extraCats],
      customNetworks: [...payload.customNetworks, ...extraNets],
    };
    try {
      await saveVault(masterPw, merged.vault, merged.recycleBin, merged.meta, merged.customCats, merged.lockedIds,
        merged.lockedCatIds, merged.defaultCatFieldOverrides, merged.customNetworks);
    } catch {
      return merged; // salinan polos dipertahankan; coba lagi nanti
    }
  }
  lsRemove(LS_CATS);
  lsRemove(LS_NETWORKS);
  return merged;
}

// ─── Pembersihan rahasia warisan (v2.3.1) ─────────────────────────────────────

/**
 * Membuang rahasia yang ditulis versi lama dan kini terbukti berbahaya, TANPA perlu membuka vault:
 *  1. master password di sessionStorage `vault_ss_mpw` dan localStorage `vault_bio_sess`;
 *  2. SELURUH isi `vault_pin` yang bukan penanda sesi — termasuk `encMaster` (master password terenkripsi PIN 6 digit
 *     yang bisa ditebak offline), `hash` (sha256 PIN) dan format v1 paling lama (hex polos). Diganti penanda tanpa
 *     rahasia `{"session":true}`; pengguna diminta membuat PIN lagi setelah login (v2.3.2);
 *  3. `recoveryHash` di `vault_meta` — encMasterBySeed tetap utuh, frasa lama tetap berlaku.
 * Idempoten dan tidak melempar galat. Dipanggil saat aplikasi dimuat (app/page.tsx), sehingga pengguna lama
 * terlindungi pada pembukaan pertama setelah pembaruan, bahkan sebelum login.
 */
export function scrubLegacySecrets(): void {
  purgeLegacySessionSecrets();

  try {
    const rawPin = lsGet(LS_PIN);
    if (rawPin !== null && rawPin !== PIN_PREF_MARKER) lsSet(LS_PIN, PIN_PREF_MARKER);
  } catch { /* kuota — biarkan apa adanya */ }

  // v2.5.0 (audit #30): salinan backup usang yang ditulis versi lama (tidak pernah dibaca).
  lsRemove(LS_BKPDATA);

  try {
    const meta = lsGetJson<VaultMeta | null>(LS_META, null);
    if (meta && typeof meta === 'object' && meta.recoveryHash) {
      lsSetJson(LS_META, { ...meta, recoveryHash: '' });
    }
  } catch { /* abaikan */ }
}

// ─── Util ─────────────────────────────────────────────────────────────────────

export { hasVaultData };

export function getVaultHint(): string {
  const raw = lsGetJson<VaultMeta | null>(LS_META, null);
  return raw?.hint ?? '';
}
