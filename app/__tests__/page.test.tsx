/**
 * Temuan #16 (AUDIT-v2.3.0): `app/page.tsx` memanggil `useAppStore()` tanpa selector, jadi SETIAP pembaruan store
 * (mis. `lastActivityAt` pada tiap aktivitas pengguna) me-render ulang halaman beserta LockScreen/AppShell.
 * Kini halaman hanya berlangganan `isUnlocked`.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { useAppStore } from '@/lib/store/appStore';

const lockRenders = vi.fn();
const shellRenders = vi.fn();

vi.mock('@/components/lock/LockScreen', () => ({ LockScreen: () => { lockRenders(); return <div data-testid="lock" />; } }));
vi.mock('@/components/shell/AppShell', () => ({ AppShell: () => { shellRenders(); return <div data-testid="shell" />; } }));
vi.mock('@/components/common/LoadingScreen', () => ({ LoadingScreen: () => <div /> }));

import Page from '../page';

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.setItem('vault_splash_shown', '1'); // lewati splash
  useAppStore.setState({ isUnlocked: false, lastActivityAt: 1, searchQuery: '', currentFilter: 'all' });
});

describe('app/page.tsx — selector sempit (#16)', () => {
  it('pembaruan store yang tidak terkait (lastActivityAt, searchQuery) tidak me-render ulang LockScreen', () => {
    render(<Page />);
    const awal = lockRenders.mock.calls.length;
    expect(awal).toBeGreaterThan(0);

    act(() => { useAppStore.getState().touchActivity(); });
    act(() => { useAppStore.getState().setSearchQuery('x'); });
    act(() => { useAppStore.getState().setFilter('fav'); });

    expect(lockRenders.mock.calls.length).toBe(awal);
  });

  it('pembaruan tak terkait tidak me-render ulang AppShell saat vault terbuka', () => {
    useAppStore.setState({ isUnlocked: true });
    render(<Page />);
    const awal = shellRenders.mock.calls.length;
    act(() => { useAppStore.getState().touchActivity(); });
    act(() => { useAppStore.getState().setSearchQuery('y'); });
    expect(shellRenders.mock.calls.length).toBe(awal);
  });

  it('isUnlocked tetap menggerakkan peralihan LockScreen → AppShell', () => {
    const { getByTestId } = render(<Page />);
    expect(getByTestId('lock')).toBeInTheDocument();
    act(() => { useAppStore.getState().unlock('pw'); });
    expect(getByTestId('shell')).toBeInTheDocument();
  });
});
