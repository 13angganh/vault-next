/**
 * lib/__tests__/appStore.test.ts — Vault Next
 * Unit test untuk lib/store/appStore.ts.
 *
 * v1.7.0: fokus pertama pada persistence lockout PIN. Sebelumnya
 * pinAttempts/pinLockedUntil hanya di Zustand (in-memory) -- reload
 * halaman atau PWA tab di-kill OS menghapus keduanya tanpa jejak,
 * sehingga rate-limiting 5x-percobaan/5-menit bisa dilewati semata-mata
 * dengan refresh. Test di sini memverifikasi keduanya sekarang bertahan
 * lewat siklus reload (disimulasikan via re-import modul store).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LS_PIN_ATTEMPTS, LS_PIN_LOCKED_UNTIL } from '../storage';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe('appStore — persistence lockout PIN', () => {
  it('setPinLocked menulis pinLockedUntil ke localStorage, bukan hanya state in-memory', async () => {
    const { useAppStore } = await import('../store/appStore');
    const until = Date.now() + 5 * 60 * 1000;

    useAppStore.getState().setPinLocked(until);

    expect(useAppStore.getState().pinLockedUntil).toBe(until);
    expect(Number(localStorage.getItem(LS_PIN_LOCKED_UNTIL))).toBe(until);
  });

  it('incrementPinAttempts menulis counter ke localStorage di setiap panggilan', async () => {
    const { useAppStore } = await import('../store/appStore');

    useAppStore.getState().incrementPinAttempts();
    expect(Number(localStorage.getItem(LS_PIN_ATTEMPTS))).toBe(1);

    useAppStore.getState().incrementPinAttempts();
    expect(Number(localStorage.getItem(LS_PIN_ATTEMPTS))).toBe(2);
  });

  it('lockout bertahan lewat simulasi reload (re-evaluasi modul store dari localStorage)', async () => {
    localStorage.clear(); // pastikan bersih dari sisa counter test lain di file ini

    // Sesi 1: user salah 5x, kena lockout. Modul store ini mungkin sudah
    // di-cache dari test lain di file yang sama (Vitest meng-cache modul
    // per path), jadi state in-memorinya bisa membawa sisa dari test
    // sebelumnya -- reset dulu secara eksplisit sebelum mensimulasikan
    // 5 percobaan baru, supaya test ini murni menguji apa yang tertulis
    // ke localStorage, bukan tercampur riwayat test lain.
    const { useAppStore: storeSesi1 } = await import('../store/appStore');
    storeSesi1.getState().resetPinAttempts();

    const until = Date.now() + 5 * 60 * 1000;
    storeSesi1.getState().incrementPinAttempts();
    storeSesi1.getState().incrementPinAttempts();
    storeSesi1.getState().incrementPinAttempts();
    storeSesi1.getState().incrementPinAttempts();
    storeSesi1.getState().incrementPinAttempts();
    storeSesi1.getState().setPinLocked(until);

    expect(Number(localStorage.getItem(LS_PIN_ATTEMPTS))).toBe(5);
    expect(Number(localStorage.getItem(LS_PIN_LOCKED_UNTIL))).toBe(until);

    // Sesi 2: simulasi reload dengan re-import modul via query cache-bust --
    // ini menjalankan ulang seluruh top-level `create<AppState>((set, get) => ({...}))`
    // block, persis seperti yang terjadi saat browser me-load ulang app.
    // localStorage TIDAK di-clear di antara "sesi" ini -- itulah intinya:
    // browser sungguhan tidak menghapus localStorage saat reload.
    const { useAppStore: storeSesi2 } = await import(
      /* @vite-ignore */ `../store/appStore?t=${Date.now()}`
    );

    // Lockout dan counter harus terbaca dari localStorage saat modul
    // dievaluasi ulang -- bukan reset ke 0, seperti sebelum fix.
    expect(storeSesi2.getState().pinAttempts).toBe(5);
    expect(storeSesi2.getState().pinLockedUntil).toBe(until);
    expect(Date.now() < storeSesi2.getState().pinLockedUntil).toBe(true);
  });

  it('unlock membersihkan pinAttempts/pinLockedUntil di localStorage, bukan hanya di memori', async () => {
    const { useAppStore } = await import('../store/appStore');
    useAppStore.getState().setPinLocked(Date.now() + 5 * 60 * 1000);
    useAppStore.getState().incrementPinAttempts();

    useAppStore.getState().unlock('master-pw-benar');

    expect(useAppStore.getState().pinAttempts).toBe(0);
    expect(useAppStore.getState().pinLockedUntil).toBe(0);
    expect(Number(localStorage.getItem(LS_PIN_ATTEMPTS))).toBe(0);
    expect(Number(localStorage.getItem(LS_PIN_LOCKED_UNTIL))).toBe(0);
  });

  it('resetPinAttempts membersihkan localStorage juga', async () => {
    const { useAppStore } = await import('../store/appStore');
    useAppStore.getState().incrementPinAttempts();
    useAppStore.getState().setPinLocked(Date.now() + 1000);

    useAppStore.getState().resetPinAttempts();

    expect(Number(localStorage.getItem(LS_PIN_ATTEMPTS))).toBe(0);
    expect(Number(localStorage.getItem(LS_PIN_LOCKED_UNTIL))).toBe(0);
  });
});

describe('appStore — kategori & jaringan kustom hanya di memori (v2.5.0, audit v2.4.0 #25)', () => {
  // Riwayat: v1.7.0 menguji bahwa action ini melempar bila localStorage penuh (dulu menulis `vault_cats` polos).
  // v2.5.0: metadata itu tidak lagi ditulis polos sama sekali — persistensi hanya lewat payload terenkripsi (saveVault).
  it('add/set/remove kategori & jaringan tidak menulis vault_cats/vault_networks', async () => {
    const { useAppStore } = await import('../store/appStore');
    localStorage.clear();
    useAppStore.setState({ customCats: [], customNetworks: [] });
    const st = useAppStore.getState();
    st.addCustomCat({ id: 'cat_1', label: 'Test', emoji: 'folder', iconKey: 'folder' });
    st.setCustomCats([{ id: 'cat_2', label: 'Dua', emoji: 'folder', iconKey: 'folder' }]);
    st.removeCustomCat('cat_2');
    st.addCustomNetwork({ id: 'n1', label: 'Solana' });
    st.setCustomNetworks([{ id: 'n2', label: 'Base' }]);
    expect(useAppStore.getState().customNetworks).toEqual([{ id: 'n2', label: 'Base' }]);
    st.removeCustomNetwork('n2');
    expect(localStorage.getItem('vault_cats')).toBeNull();
    expect(localStorage.getItem('vault_networks')).toBeNull();
    expect(useAppStore.getState().customCats).toEqual([]);
  });

  it('lock() mengosongkan kategori & jaringan kustom dari memori', async () => {
    const { useAppStore } = await import('../store/appStore');
    useAppStore.setState({ customCats: [{ id: 'c', label: 'C', emoji: 'folder', iconKey: 'folder' }], customNetworks: [{ id: 'n', label: 'N' }] });
    useAppStore.getState().lock();
    expect(useAppStore.getState().customCats).toEqual([]);
    expect(useAppStore.getState().customNetworks).toEqual([]);
  });
});

