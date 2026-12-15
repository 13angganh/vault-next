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
import { purgeLegacySessionSecrets } from '@/lib/bioSession';
import {
  lsGet, lsSet, lsRemove, lsGetJson, lsSetJson,
  saveVaultData, loadVaultData, hasVaultData,
  LS_META, LS_PIN, LS_BACKUP, LS_BKPDATA, LS_PIN_SKIPPED,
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

interface PinStorage {
  encMaster:    string;   // encrypt(masterPw, pin) — untuk standalone PIN unlock
  /**
   * DEPRECATED (v2.3.1) — JANGAN ditulis lagi. Versi lama menyimpan sha256(pin) tanpa salt di sini: itu "oracle"
   * yang membuat PIN 6 digit pulih dalam < 1 detik tanpa PBKDF2, setelah itu encMaster terbuka. Hanya dibaca untuk
   * dibuang (verifyPinAndGetMaster / scrubLegacySecrets).
   */
  hash?:        string;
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

// ─── Setup Pertama Kali ───────────────────────────────────────────────────────

export async function setupVault(payload: SetupPayload): Promise<void> {
  const { masterPw, hint, recoveryPhrase } = payload;

  const meta: VaultMeta = {
    hint,
    recoveryHash:    '', // v2.3.1: tidak lagi menyimpan hash frasa (lihat normalizeMeta)
    recovery:        '',
    encMasterBySeed: recoveryPhrase
      ? await encrypt(masterPw, recoveryPhrase.trim().toLowerCase())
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

// ─── PIN ──────────────────────────────────────────────────────────────────────

/**
 * Setup PIN — simpan encMaster (master password dienkripsi dengan PIN) agar PIN bisa standalone unlock vault.
 * v2.3.1: TANPA hash PIN. PIN 6 digit tetap hanya ~20 bit: siapa pun yang menyalin penyimpanan perangkat masih bisa
 * menebaknya offline lewat PBKDF2 (orde menit pada GPU) — batas ini inheren, bukan bug; lihat README "Keamanan".
 * masterPw wajib diberikan saat setup/ganti PIN.
 */
export async function setupPin(pin: string, masterPw: string): Promise<void> {
  // v2.3.1: tanpa hash PIN — satu-satunya pemeriksa PIN adalah dekripsi encMaster (tag GCM).
  const encMaster = await encrypt(masterPw, pin);
  const stored: PinStorage = { encMaster };
  lsSet(LS_PIN, JSON.stringify(stored));
}

/**
 * Verifikasi PIN.
 * Returns master password jika PIN benar (untuk langsung unlock vault).
 * Throws jika PIN salah.
 */
export async function verifyPinAndGetMaster(pin: string): Promise<string> {
  const raw = lsGet(LS_PIN);
  if (!raw) throw new Error('PIN belum dikonfigurasi');

  let stored: PinStorage;
  try {
    stored = JSON.parse(raw) as PinStorage;
  } catch {
    // Format lama (hanya hash string) — PIN tidak bisa standalone unlock
    throw new Error('Format PIN lama, setup ulang PIN dari Pengaturan');
  }
  if (!stored || typeof stored !== 'object' || typeof stored.encMaster !== 'string' || !stored.encMaster) {
    throw new Error('Format PIN lama, setup ulang PIN dari Pengaturan');
  }

  // v2.3.1: PIN diperiksa HANYA lewat dekripsi (PBKDF2 + tag GCM). Dulu sha256(pin) dibandingkan lebih dulu —
  // jalan pintas yang juga menjadi oracle bagi siapa pun yang membaca localStorage.
  let master: string;
  try {
    master = await decrypt(stored.encMaster, pin);
  } catch {
    throw new Error('PIN salah');
  }

  // Migrasi diam-diam: buang hash PIN warisan setelah PIN terbukti benar (data lain tidak berubah).
  if ('hash' in stored) {
    try { lsSet(LS_PIN, JSON.stringify({ encMaster: stored.encMaster } satisfies PinStorage)); } catch { /* abaikan */ }
  }
  return master;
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

export function hasPinSetup(): boolean {
  return !!lsGet(LS_PIN);
}

export function skipPinSetup(): void {
  lsSet(LS_PIN_SKIPPED, 'true');
}

export function isPinSkipped(): boolean {
  return lsGet(LS_PIN_SKIPPED) === 'true';
}

/** Hapus PIN */
export function removePin(): void {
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

  const normalized = recoveryPhrase.trim().toLowerCase();

  // v2.3.1: TIDAK ada pra-pemeriksaan hash. Frasa hanya 55 bit; hash SHA-256 polos di localStorage membuatnya bisa
  // ditebak dengan kecepatan hash biasa. Kini tebakan wajib melewati PBKDF2 (~700 ribu iterasi) per percobaan, dan
  // tag GCM yang memutuskan benar/salah. Data lama yang masih membawa recoveryHash tetap bisa dipulihkan.
  try {
    return await decrypt(raw.encMasterBySeed, normalized);
  } catch {
    throw new Error('Recovery phrase salah');
  }
}

// ─── Backup Export ────────────────────────────────────────────────────────────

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
): Promise<VaultBackup> {
  const inner: VaultBackupPayload = {
    vault, meta, customCats, lockedIds, recycleBin, lockedCatIds, defaultCatFieldOverrides,
    customNetworks,
  };
  const data = await encrypt(JSON.stringify(inner), masterPw);

  const backup: VaultBackup = {
    format:     'vault2',
    hint:       meta.hint,
    data,
    count:      vault.length,
    exportedAt: new Date().toISOString(),
  };

  lsSet(LS_BACKUP, String(Date.now()));
  lsSet(LS_BKPDATA, JSON.stringify(backup));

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

// ─── Pembersihan rahasia warisan (v2.3.1) ─────────────────────────────────────

/**
 * Membuang rahasia yang ditulis versi lama dan kini terbukti berbahaya, TANPA perlu membuka vault:
 *  1. master password di sessionStorage `vault_ss_mpw` dan localStorage `vault_bio_sess`;
 *  2. `hash` (sha256 PIN) di `vault_pin` — encMaster tetap utuh, PIN lama tetap berlaku;
 *  3. `recoveryHash` di `vault_meta` — encMasterBySeed tetap utuh, frasa lama tetap berlaku.
 * Idempoten dan tidak melempar galat. Dipanggil saat aplikasi dimuat (app/page.tsx), sehingga pengguna lama
 * terlindungi pada pembukaan pertama setelah pembaruan, bahkan sebelum login.
 */
export function scrubLegacySecrets(): void {
  purgeLegacySessionSecrets();

  try {
    const rawPin = lsGet(LS_PIN);
    if (rawPin) {
      const pin = JSON.parse(rawPin) as Partial<PinStorage> | null;
      if (pin && typeof pin === 'object' && 'hash' in pin && typeof pin.encMaster === 'string' && pin.encMaster) {
        lsSet(LS_PIN, JSON.stringify({ encMaster: pin.encMaster } satisfies PinStorage));
      }
    }
  } catch { /* format lama / kuota — biarkan apa adanya */ }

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
