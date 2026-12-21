/**
 * Audit v2.4.0 #25 (v2.5.0): kategori/jaringan kustom polos (`vault_cats`/`vault_networks`) dipindah ke vault terenkripsi.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setupVault, unlockVault, migrateLegacyPlaintextMetadata } from '../vaultService';
import { LS_CATS, LS_NETWORKS, LS_KEY } from '../storage';

const PW = 'Master-Password-Uji-Kuat-7';
const T = 120_000;
const CAT_A = { id: 'cat_a', label: 'Kerja', emoji: 'Briefcase', iconKey: 'Briefcase' };
const CAT_B = { id: 'cat_b', label: 'Tambahan', emoji: 'Folder', iconKey: 'Folder' };

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe('migrateLegacyPlaintextMetadata', () => {
  it('tanpa salinan polos → payload yang sama, tidak menyimpan apa pun', async () => {
    await setupVault({ masterPw: PW, hint: '' });
    const p = await unlockVault(PW);
    const before = localStorage.getItem(LS_KEY);
    expect(await migrateLegacyPlaintextMetadata(PW, p)).toBe(p);
    expect(localStorage.getItem(LS_KEY)).toBe(before);
  }, T);

  it('item yang hanya ada di salinan polos digabung ke vault terenkripsi; salinan polos dihapus', async () => {
    await setupVault({ masterPw: PW, hint: '' });
    localStorage.setItem(LS_CATS, JSON.stringify([CAT_A, CAT_B]));
    localStorage.setItem(LS_NETWORKS, JSON.stringify([{ id: 'n1', label: 'Solana' }]));
    const p = { ...(await unlockVault(PW)), customCats: [CAT_A] };
    const merged = await migrateLegacyPlaintextMetadata(PW, p);
    expect(merged.customCats.map((c) => c.id)).toEqual(['cat_a', 'cat_b']);
    expect(merged.customNetworks).toEqual([{ id: 'n1', label: 'Solana' }]);
    expect(localStorage.getItem(LS_CATS)).toBeNull();
    expect(localStorage.getItem(LS_NETWORKS)).toBeNull();
    const reopened = await unlockVault(PW);
    expect(reopened.customCats.map((c) => c.id)).toEqual(['cat_a', 'cat_b']);
    expect(reopened.customNetworks).toEqual([{ id: 'n1', label: 'Solana' }]);
  }, T);

  it('semua sudah ada di vault → salinan polos langsung dihapus', async () => {
    await setupVault({ masterPw: PW, hint: '' });
    localStorage.setItem(LS_CATS, JSON.stringify([]));
    const p = await unlockVault(PW);
    expect(await migrateLegacyPlaintextMetadata(PW, p)).toBe(p);
    expect(localStorage.getItem(LS_CATS)).toBeNull();
  }, T);

  it('penyimpanan gagal → salinan polos DIPERTAHANKAN (tidak ada yang hilang)', async () => {
    await setupVault({ masterPw: PW, hint: '' });
    localStorage.setItem(LS_CATS, JSON.stringify([CAT_B]));
    const p = await unlockVault(PW);
    const asli = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === LS_KEY) throw new DOMException('penuh', 'QuotaExceededError');
      return asli.call(this, k, v);
    });
    const merged = await migrateLegacyPlaintextMetadata(PW, p);
    vi.restoreAllMocks();
    expect(merged.customCats.map((c) => c.id)).toEqual(['cat_b']);
    expect(localStorage.getItem(LS_CATS)).not.toBeNull();
  }, T);
});
