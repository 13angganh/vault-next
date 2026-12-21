/**
 * Audit v2.4.0 #18 (v2.5.0): dialog verifikasi ulang — lockout bersama PIN, masa berlaku, dan pembatalan.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useReauth } from '../ReauthDialog';
import { useAppStore } from '@/lib/store/appStore';
import { clearReauth, isRecentlyVerified } from '@/lib/reauth';

vi.mock('@/lib/vaultService', () => ({ hasPinSetup: vi.fn(() => false), verifyPinAndGetMaster: vi.fn() }));

function Uji({ aksi }: { aksi: () => void }) {
  const { requireReauth, reauthDialog } = useReauth();
  return <><button onClick={() => requireReauth('Aksi rahasia', aksi)}>Mulai</button>{reauthDialog}</>;
}

beforeEach(() => {
  clearReauth();
  localStorage.clear();
  useAppStore.setState({ masterPw: 'pw-benar-12345', pinAttempts: 0, pinLocked: false, pinLockedUntil: 0, biometricEnabled: false });
});

const isi = (v: string) => fireEvent.change(screen.getByLabelText('Master password'), { target: { value: v } });
const lanjut = () => fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }));

describe('useReauth / ReauthDialog', () => {
  it('benar → aksi jalan sekali, masa berlaku aktif; aksi berikutnya langsung tanpa dialog', async () => {
    const aksi = vi.fn();
    render(<Uji aksi={aksi} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mulai' }));
    expect(screen.getByText('Aksi rahasia')).toBeInTheDocument();
    isi('pw-benar-12345'); lanjut();
    await waitFor(() => expect(aksi).toHaveBeenCalledTimes(1));
    expect(isRecentlyVerified()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Mulai' }));
    expect(aksi).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Aksi rahasia')).toBeNull();
  });

  it('batal → aksi tidak jalan', async () => {
    const aksi = vi.fn();
    render(<Uji aksi={aksi} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mulai' }));
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    await waitFor(() => expect(screen.queryByText('Aksi rahasia')).toBeNull());
    expect(aksi).not.toHaveBeenCalled();
  });

  it('5 kali salah → terkunci (lockout PIN bersama), password benar pun ditolak selama terkunci', async () => {
    const aksi = vi.fn();
    render(<Uji aksi={aksi} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mulai' }));
    for (let i = 0; i < 5; i++) {
      isi(`salah-${i}`); lanjut();
      await waitFor(() => expect(useAppStore.getState().pinAttempts).toBe(i + 1));
    }
    expect(useAppStore.getState().pinLockedUntil).toBeGreaterThan(Date.now());
    expect(screen.getByRole('alert')).toHaveTextContent(/Terlalu banyak percobaan/);
    expect(screen.getByLabelText('Master password')).toBeDisabled();
    expect(aksi).not.toHaveBeenCalled();
  });
});
