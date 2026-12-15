/**
 * components/settings/__tests__/SessionPinPrompt.test.tsx — Aurum Vault v2.3.2
 *
 * Penawaran "Atur PIN untuk sesi ini": muncul HANYA bila vault terbuka + ada penanda preferensi PIN + PIN sesi
 * belum dibuat. Menutup menunda sampai halaman dimuat ulang (variabel modul, bukan storage).
 * vaultService di-mock; PINSettingsPanel asli ikut dirender.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { SessionPinPrompt, __resetSessionPinPrompt } from '../SessionPinPrompt';
import { useAppStore } from '@/lib/store/appStore';
import * as svc from '@/lib/vaultService';

vi.mock('@/lib/vaultService', () => ({
  setupPin: vi.fn(), verifyPin: vi.fn(), removePin: vi.fn(), hasPinSetup: vi.fn(), hasPinPreference: vi.fn(),
}));
const m = vi.mocked(svc);

function atur(o: { unlocked?: boolean; pref?: boolean; session?: boolean }) {
  const { unlocked = true, pref = true, session = false } = o;
  m.hasPinPreference.mockReturnValue(pref);
  m.hasPinSetup.mockReturnValue(session);
  useAppStore.setState({ isUnlocked: unlocked, masterPw: 'pw-master' });
}

beforeEach(() => { vi.clearAllMocks(); __resetSessionPinPrompt(); localStorage.clear(); });

describe('SessionPinPrompt', () => {
  it('terbuka + ada penanda + belum ada PIN sesi → tampil dengan formulir Buat PIN', () => {
    atur({});
    render(<SessionPinPrompt />);
    expect(screen.getByRole('dialog', { name: 'Atur PIN untuk sesi ini' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Buat PIN Baru' })).toBeInTheDocument();
  });

  it.each<[string, { unlocked?: boolean; pref?: boolean; session?: boolean }]>([
    ['vault terkunci', { unlocked: false }],
    ['tidak ada preferensi PIN', { pref: false }],
    ['PIN sesi sudah aktif', { session: true }],
  ])('tidak tampil: %s', (_l, o) => {
    atur(o);
    render(<SessionPinPrompt />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('menutup menunda untuk sisa halaman: render ulang tidak memunculkannya lagi; reset (muat ulang) memunculkannya', () => {
    atur({});
    const { unmount } = render(<SessionPinPrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();

    render(<SessionPinPrompt />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.length).toBe(0); // penundaan TIDAK dipersist
  });

  it('setelah PIN dibuat panel menutup sendiri (onDone)', async () => {
    vi.useFakeTimers();
    atur({});
    m.setupPin.mockResolvedValue(undefined);
    render(<SessionPinPrompt />);
    fireEvent.change(screen.getByLabelText('PIN (6 digit)'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('Ulangi PIN'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buat PIN' }));
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
    expect(m.setupPin).toHaveBeenCalledWith('123456', 'pw-master');
    await act(async () => { vi.advanceTimersByTime(1500); });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    vi.useRealTimers();
  });
});
