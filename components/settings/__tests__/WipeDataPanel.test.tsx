/**
 * components/settings/__tests__/WipeDataPanel.test.tsx — Aurum Vault v2.3.5 (temuan #15)
 * Penghapusan sungguhan diuji di lib/__tests__/wipeAllVaultData.test.ts; di sini konfirmasi ketik HAPUS dan
 * efek ke store/penyimpanan lewat panel + baris di Pengaturan.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WipeDataPanel } from '../WipeDataPanel';
import { SettingsView } from '../SettingsView';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { useAppStore } from '@/lib/store/appStore';
import { LS_KEY, LS_META, LS_NETWORKS, LS_CATS } from '@/lib/storage';

const tombol = () => screen.getByRole('button', { name: /Hapus semua data/ });
const ketik = (v: string) => fireEvent.change(screen.getByLabelText(/Ketik/), { target: { value: v } });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(LS_KEY, 'ciphertext'); localStorage.setItem(LS_META, '{}');
  localStorage.setItem(LS_NETWORKS, '[{"id":"n"}]'); localStorage.setItem(LS_CATS, '[{"id":"c"}]');
  useAppStore.setState({ isUnlocked: true, masterPw: 'pw', vault: [] });
});

describe('WipeDataPanel', () => {
  it('tombol nonaktif sampai HAPUS diketik; tanpa itu tidak ada yang terhapus', () => {
    const onWiped = vi.fn();
    render(<WipeDataPanel onWiped={onWiped} />);
    expect(tombol()).toBeDisabled();
    ketik('hapus sebagian');
    expect(tombol()).toBeDisabled();
    fireEvent.click(tombol());
    expect(onWiped).not.toHaveBeenCalled();
    expect(localStorage.getItem(LS_KEY)).toBe('ciphertext');
  });

  it('HAPUS (huruf besar/kecil + spasi tepi diabaikan) → semua kunci terhapus termasuk jaringan kustom, vault dikunci', () => {
    const onWiped = vi.fn();
    render(<WipeDataPanel onWiped={onWiped} />);
    ketik('  hapus ');
    expect(tombol()).toBeEnabled();
    fireEvent.click(tombol());
    for (const k of [LS_KEY, LS_META, LS_NETWORKS, LS_CATS]) expect(localStorage.getItem(k)).toBeNull();
    expect(useAppStore.getState().isUnlocked).toBe(false);
    expect(useAppStore.getState().masterPw).toBe('');
    expect(onWiped).toHaveBeenCalledOnce();
  });

  it('Enter pada kolom yang sudah benar juga menghapus; Enter pada kata salah tidak', () => {
    const onWiped = vi.fn();
    render(<WipeDataPanel onWiped={onWiped} />);
    ketik('hapuz'); fireEvent.keyDown(screen.getByLabelText(/Ketik/), { key: 'Enter' });
    expect(onWiped).not.toHaveBeenCalled();
    ketik('HAPUS'); fireEvent.keyDown(screen.getByLabelText(/Ketik/), { key: 'Enter' });
    expect(onWiped).toHaveBeenCalledOnce();
  });
});

describe('SettingsView — baris "Hapus semua data"', () => {
  it('ada di Data & cadangan dan membuka panel konfirmasi (belum menghapus apa pun)', () => {
    document.documentElement.setAttribute('data-theme', 'dark'); // jsdom tak punya matchMedia (lihat SettingsView.test)
    render(<ThemeProvider><SettingsView /></ThemeProvider>);
    const grup = screen.getByRole('heading', { level: 3, name: 'Data & cadangan' }).closest('section') as HTMLElement;
    fireEvent.click(Array.from(grup.querySelectorAll('button')).find((b) => /^Hapus semua data/.test(b.textContent ?? '')) as HTMLElement);
    expect(screen.getByRole('dialog', { name: 'Hapus semua data' })).toBeInTheDocument();
    expect(localStorage.getItem(LS_KEY)).toBe('ciphertext');
  });
});
