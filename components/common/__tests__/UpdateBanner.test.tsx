/**
 * Audit v2.4.0 #17 (v2.5.0): banner pembaruan — muncul saat SW versi baru menunggu, menampilkan versinya, dan HANYA
 * mengirim SKIP_WAITING setelah pengguna menekan Perbarui.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { UpdateBanner } from '../UpdateBanner';

function fakeWorker(version = 'v9.9.9') {
  return {
    postMessage: vi.fn((msg: { type: string }, ports?: MessagePort[]) => {
      if (msg.type === 'GET_VERSION' && ports?.[0]) ports[0].postMessage({ version });
    }),
  } as unknown as ServiceWorker & { postMessage: ReturnType<typeof vi.fn> };
}

afterEach(() => { delete (window as Window & { __vaultSwWaiting?: unknown }).__vaultSwWaiting; });

describe('UpdateBanner', () => {
  it('tidak tampil tanpa SW yang menunggu', () => {
    render(<UpdateBanner />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('event vault-sw-waiting → banner dengan versi baru; tidak ada SKIP_WAITING sebelum Perbarui ditekan', async () => {
    const w = fakeWorker();
    render(<UpdateBanner />);
    act(() => { window.dispatchEvent(new CustomEvent('vault-sw-waiting', { detail: w })); });
    expect(await screen.findByRole('status')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('v9.9.9'));
    expect(w.postMessage).not.toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    fireEvent.click(screen.getByRole('button', { name: /Perbarui/ }));
    expect(w.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });

  it('worker yang sudah menunggu sebelum aplikasi dimuat juga dikenali; "Nanti" menutup tanpa memperbarui', () => {
    const w = fakeWorker();
    (window as Window & { __vaultSwWaiting?: unknown }).__vaultSwWaiting = w;
    render(<UpdateBanner />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nanti' }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(w.postMessage).not.toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });
});
