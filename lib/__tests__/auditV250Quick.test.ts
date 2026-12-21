/**
 * Audit v2.4.0 — perbaikan cepat (v2.5.0): #19 penyimpanan permanen, #23 terjemahan, #25 petunjuk di berkas, #30 salinan usang.
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { setupVault, exportBackup, scrubLegacySecrets } from '../vaultService';
import { LS_BKPDATA, LS_BACKUP, LS_META } from '../storage';
import { requestPersistentStorage, checkPersistentStorage, isIosBrowserTab } from '../storagePersistence';
import type { VaultMeta } from '../types';

const T = 90_000;
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('#30 — salinan backup usang (vault_bkp_data)', () => {
  it('exportBackup tidak lagi menulis vault_bkp_data, tetapi tetap mencatat waktu backup', async () => {
    await setupVault({ masterPw: 'Password-Uji-Kuat-123', hint: 'h' });
    const meta = JSON.parse(localStorage.getItem(LS_META) as string) as VaultMeta;
    await exportBackup('Password-Uji-Kuat-123', [], [], meta, [], []);
    expect(localStorage.getItem(LS_BKPDATA)).toBeNull();
    expect(localStorage.getItem(LS_BACKUP)).toBeTruthy();
  }, T);

  it('sisa dari versi lama dibuang saat aplikasi dimuat (scrubLegacySecrets)', () => {
    localStorage.setItem(LS_BKPDATA, '{"format":"vault2","data":"x"}');
    scrubLegacySecrets();
    expect(localStorage.getItem(LS_BKPDATA)).toBeNull();
  });
});

describe('#25 — petunjuk password di amplop berkas backup', () => {
  it('default: hint kosong di amplop; includeHint: true menyertakannya', async () => {
    await setupVault({ masterPw: 'Password-Uji-Kuat-123', hint: 'kucing pertama' });
    const meta = JSON.parse(localStorage.getItem(LS_META) as string) as VaultMeta;
    const tanpa = await exportBackup('Password-Uji-Kuat-123', [], [], meta, [], []);
    expect(tanpa.hint).toBe('');
    const dengan = await exportBackup('Password-Uji-Kuat-123', [], [], meta, [], [], [], {}, [], { includeHint: true });
    expect(dengan.hint).toBe('kucing pertama');
  }, T);
});

describe('#23 — terjemahan halaman dimatikan', () => {
  it('layout memasang translate="no" pada <html> dan meta google=notranslate', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'app/layout.tsx'), 'utf-8');
    expect(src).toMatch(/<html lang="id" translate="no"/);
    expect(src).toMatch(/google: 'notranslate'/);
  });
});

describe('#19 — penyimpanan permanen', () => {
  it('granted bila sudah persisted (persist() tidak dipanggil lagi)', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', { ...navigator, storage: { persisted: vi.fn().mockResolvedValue(true), persist } });
    expect(await requestPersistentStorage()).toBe('granted');
    expect(persist).not.toHaveBeenCalled();
  });

  it('meminta persist() bila belum; ditolak → denied', async () => {
    const persist = vi.fn().mockResolvedValue(false);
    vi.stubGlobal('navigator', { ...navigator, storage: { persisted: vi.fn().mockResolvedValue(false), persist } });
    expect(await requestPersistentStorage()).toBe('denied');
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('API tidak ada / melempar → unsupported, tanpa galat', async () => {
    vi.stubGlobal('navigator', { ...navigator, storage: undefined });
    expect(await requestPersistentStorage()).toBe('unsupported');
    vi.stubGlobal('navigator', { ...navigator, storage: { persisted: () => { throw new Error('x'); } } });
    expect(await checkPersistentStorage()).toBe('unsupported');
  });

  it('isIosBrowserTab: iPhone di tab Safari = true; PWA terpasang = false; Android = false', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', standalone: false });
    expect(isIosBrowserTab()).toBe(true);
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', standalone: true });
    expect(isIosBrowserTab()).toBe(false);
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (Linux; Android 15)' });
    expect(isIosBrowserTab()).toBe(false);
  });
});
