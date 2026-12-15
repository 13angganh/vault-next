/**
 * components/settings/__tests__/PINSettingsPanel.test.tsx — Aurum Vault v2.1.0
 *
 * Maksud: menjaga panel PIN di Pengaturan (buat / ganti / hapus) dengan PIN TETAP 6 digit:
 *  - PIN baru: tepat 6 digit (tidak ada pemilih 4/6 lagi); input hanya angka dan dibatasi 6;
 *    panel tidak lagi menulis kunci vault_pin_len (sisa v2.0.0 dibersihkan saat PIN dibuat/diganti/dihapus).
 *  - PIN lama (dibuat di v1, panjang 4–8 digit): kolom verifikasi / hapus tetap menerima sampai 8 digit
 *    supaya PIN lama masih bisa dikonfirmasi lalu diganti ke 6 digit.
 *  - Validasi dan pesan galat; PIN salah tidak mengubah apa pun; tombol terkunci saat memproses.
 *  - Panel TIDAK menulis kunci percobaan PIN (vault_pin_attempts / vault_pin_locked_until): kunci-coba
 *    adalah urusan lapisan layanan/layar kunci. Perilaku kunci-coba itu sendiri (U14) TIDAK dikunci di sini.
 *
 * vaultService DI-MOCK (kripto/penyimpanan PIN diuji di vaultService.test.ts & dataCompat.test.ts);
 * pinLength.ts dan localStorage asli. Fake timers hanya untuk jeda 1,5 dtk "berhasil → kembali".
 *
 * Riwayat:
 *  - v2.0.0 (Tahap 4B): file dibuat (sebelumnya panel ini tidak punya test).
 *  - v2.1.0: ditulis ulang untuk PIN tetap 6 digit (pemilih panjang dan kunci vault_pin_len dihapus).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { PINSettingsPanel } from '../PINSettingsPanel';
import { useAppStore } from '@/lib/store/appStore';
import * as svc from '@/lib/vaultService';

vi.mock('@/lib/vaultService', () => ({
  setupPin: vi.fn(),
  verifyPin: vi.fn(),
  removePin: vi.fn(),
  hasPinSetup: vi.fn(),
  hasPinPreference: vi.fn(),
}));
const m = vi.mocked(svc);

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
const click = async (name: string) => { fireEvent.click(screen.getByRole('button', { name })); await flush(); };
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const input = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

function setup(opts: { pin?: boolean; pref?: boolean; sisaLen?: string | null; masterPw?: string } = {}) {
  const { pin = false, pref = false, sisaLen = null, masterPw = 'pw-master' } = opts;
  localStorage.clear();
  if (sisaLen !== null) localStorage.setItem('vault_pin_len', sisaLen); // sisa v2.0.0
  localStorage.setItem('vault_pin_attempts', '2');
  localStorage.setItem('vault_pin_locked_until', '0');
  m.hasPinSetup.mockReturnValue(pin);
  m.hasPinPreference.mockReturnValue(pref);
  m.setupPin.mockResolvedValue(undefined);
  m.verifyPin.mockResolvedValue(true);
  useAppStore.setState({ masterPw });
}
const lockKeysUntouched = () => {
  expect(localStorage.getItem('vault_pin_attempts')).toBe('2');
  expect(localStorage.getItem('vault_pin_locked_until')).toBe('0');
};

beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); localStorage.clear(); });

/* ───────────────────────── status awal ───────────────────────── */
describe('PINSettingsPanel — status awal', () => {
  it('belum ada PIN: "PIN belum dikonfigurasi" + hanya tombol "Buat PIN"', () => {
    setup();
    render(<PINSettingsPanel />);
    expect(screen.getByText('PIN belum dikonfigurasi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buat PIN' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ganti PIN' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hapus PIN' })).not.toBeInTheDocument();
  });

  it('PIN aktif: status singkat "PIN aktif" (tanpa angka panjang dan tanpa kalimat "login cepat tersedia") + Ganti/Hapus, tanpa Buat', () => {
    setup({ pin: true });
    render(<PINSettingsPanel />);
    expect(screen.getByText('PIN aktif')).toBeInTheDocument();
    expect(screen.queryByText(/login cepat tersedia/)).not.toBeInTheDocument();
    expect(screen.queryByText(/digit\)/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ganti PIN' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus PIN' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buat PIN' })).not.toBeInTheDocument();
  });

  it('sisa kunci vault_pin_len (v2.0.0, nilai apa pun) tidak memengaruhi status', () => {
    for (const lama of ['4', '6', '5', 'abc']) {
      setup({ pin: true, sisaLen: lama });
      const { unmount } = render(<PINSettingsPanel />);
      expect(screen.getByText('PIN aktif'), `vault_pin_len="${lama}"`).toBeInTheDocument();
      unmount();
    }
  });
});

/* ───────────────────────── buat PIN ───────────────────────── */
describe('PINSettingsPanel — buat PIN', () => {
  async function openSetup(sisaLen: string | null = null) {
    setup({ sisaLen });
    render(<PINSettingsPanel />);
    await click('Buat PIN');
  }

  it('formulir: judul, kolom "PIN (6 digit)" + "Ulangi PIN", TANPA pemilih panjang 4/6', async () => {
    await openSetup();
    expect(screen.getByRole('heading', { name: 'Buat PIN Baru' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByText('Disarankan')).not.toBeInTheDocument();
    expect(screen.queryByText('Lebih cepat')).not.toBeInTheDocument();
    expect(screen.queryByText(/4 digit/)).not.toBeInTheDocument();
    expect(input('PIN (6 digit)')).toHaveAttribute('type', 'password');
    expect(input('PIN (6 digit)')).toHaveAttribute('inputmode', 'numeric');
    expect(input('PIN (6 digit)').getAttribute('placeholder')).toBe('••••••');
    expect(input('Ulangi PIN')).toHaveAttribute('type', 'password');
    expect(input('Ulangi PIN').getAttribute('placeholder')).toBe('••••••');
  });

  it('input hanya menerima angka dan dibatasi tepat 6 digit (kedua kolom)', async () => {
    await openSetup();
    type('PIN (6 digit)', 'a1b2c3d4e5f6g7h8');
    expect(input('PIN (6 digit)').value).toBe('123456');
    type('Ulangi PIN', '9 8-7x6w5v4u3');
    expect(input('Ulangi PIN').value).toBe('987654');
    type('PIN (6 digit)', '12345678');
    expect(input('PIN (6 digit)').value).toBe('123456');
  });

  it('validasi: kurang dari 6 → "PIN harus 6 digit"; tidak cocok → "PIN tidak cocok"; tidak ada yang tersimpan', async () => {
    await openSetup();
    type('PIN (6 digit)', '1234');
    type('Ulangi PIN', '1234');
    await click('Buat PIN');
    expect(screen.getByText('PIN harus 6 digit')).toBeInTheDocument();

    type('PIN (6 digit)', '123456');
    expect(screen.queryByText('PIN harus 6 digit')).not.toBeInTheDocument(); // galat hilang saat mengetik
    type('Ulangi PIN', '123457');
    await click('Buat PIN');
    expect(screen.getByText('PIN tidak cocok')).toBeInTheDocument();
    type('Ulangi PIN', '123456');
    expect(screen.queryByText('PIN tidak cocok')).not.toBeInTheDocument(); // galat hilang saat mengetik di Ulangi PIN juga

    expect(m.setupPin).not.toHaveBeenCalled();
  });

  it('PIN 4 dan 5 digit DITOLAK (tidak ada lagi PIN pendek)', async () => {
    for (const pendek of ['1234', '12345']) {
      vi.clearAllMocks();
      setup();
      const { unmount } = render(<PINSettingsPanel />);
      await click('Buat PIN');
      type('PIN (6 digit)', pendek);
      type('Ulangi PIN', pendek);
      await click('Buat PIN');
      expect(screen.getByText('PIN harus 6 digit'), pendek).toBeInTheDocument();
      expect(m.setupPin).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('master password sesi kosong: "Tidak dapat membaca master password sesi ini", setupPin tidak dipanggil', async () => {
    setup({ masterPw: '' });
    render(<PINSettingsPanel />);
    await click('Buat PIN');
    type('PIN (6 digit)', '123456');
    type('Ulangi PIN', '123456');
    await click('Buat PIN');
    expect(screen.getByText('Tidak dapat membaca master password sesi ini')).toBeInTheDocument();
    expect(m.setupPin).not.toHaveBeenCalled();
  });

  it('berhasil: setupPin(PIN, masterPw), pesan sukses, lalu kembali ke status aktif setelah 1,5 dtk; vault_pin_len tidak ditulis', async () => {
    await openSetup();
    type('PIN (6 digit)', '123456');
    type('Ulangi PIN', '123456');
    await click('Buat PIN');
    expect(m.setupPin).toHaveBeenCalledTimes(1);
    expect(m.setupPin).toHaveBeenCalledWith('123456', 'pw-master');
    expect(localStorage.getItem('vault_pin_len')).toBeNull();
    expect(screen.getByText('PIN berhasil dibuat!')).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1499); });
    expect(screen.getByText('PIN berhasil dibuat!')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.getByText('PIN aktif')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ganti PIN' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus PIN' })).toBeInTheDocument();
    lockKeysUntouched();
  });

  it('berhasil membuat PIN membersihkan sisa kunci vault_pin_len dari v2.0.0', async () => {
    await openSetup('4');
    expect(localStorage.getItem('vault_pin_len')).toBe('4');
    type('PIN (6 digit)', '246802');
    type('Ulangi PIN', '246802');
    await click('Buat PIN');
    expect(m.setupPin).toHaveBeenCalledWith('246802', 'pw-master');
    expect(localStorage.getItem('vault_pin_len')).toBeNull();
  });

  it('setupPin gagal: "Gagal menyimpan PIN"; sisa kunci TIDAK dibersihkan; status tetap "belum dikonfigurasi"', async () => {
    await openSetup('4');
    m.setupPin.mockRejectedValueOnce(new Error('boom'));
    type('PIN (6 digit)', '123456');
    type('Ulangi PIN', '123456');
    await click('Buat PIN');
    expect(screen.getByText('Gagal menyimpan PIN')).toBeInTheDocument();
    expect(localStorage.getItem('vault_pin_len')).toBe('4');
    await click('Batal');
    expect(screen.getByText('PIN belum dikonfigurasi')).toBeInTheDocument();
  });

  it('saat memproses: tombol Batal terkunci dan tombol "Buat PIN" berganti spinner (tak bisa dikirim dua kali)', async () => {
    await openSetup();
    let resolve: () => void = () => {};
    m.setupPin.mockReturnValueOnce(new Promise<void>((r) => { resolve = r; }));
    type('PIN (6 digit)', '123456');
    type('Ulangi PIN', '123456');
    await click('Buat PIN');
    expect(screen.getByRole('button', { name: 'Batal' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Buat PIN' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button').filter((b) => (b as HTMLButtonElement).disabled).length).toBeGreaterThanOrEqual(2);
    await act(async () => { resolve(); await Promise.resolve(); });
    expect(screen.getByText('PIN berhasil dibuat!')).toBeInTheDocument();
    expect(m.setupPin).toHaveBeenCalledTimes(1);
  });

  it('Enter di kolom Ulangi PIN mengirim formulir (setupPin dipanggil sekali)', async () => {
    await openSetup();
    type('PIN (6 digit)', '123456');
    type('Ulangi PIN', '123456');
    fireEvent.keyDown(input('Ulangi PIN'), { key: 'Enter' });
    await flush();
    expect(m.setupPin).toHaveBeenCalledTimes(1);
  });

  it('Escape di kolom PIN membatalkan: kembali ke status, tidak ada yang tersimpan', async () => {
    await openSetup();
    type('PIN (6 digit)', '123456');
    fireEvent.keyDown(input('PIN (6 digit)'), { key: 'Escape' });
    expect(screen.getByText('PIN belum dikonfigurasi')).toBeInTheDocument();
    expect(m.setupPin).not.toHaveBeenCalled();
  });
});

/* ───────────────────────── ganti PIN ───────────────────────── */
describe('PINSettingsPanel — ganti PIN', () => {
  async function openChange(sisaLen: string | null = null) {
    setup({ pin: true, sisaLen });
    render(<PINSettingsPanel />);
    await click('Ganti PIN');
  }

  it('langkah 1 "Verifikasi PIN Lama": kosong → "Masukkan PIN lama"', async () => {
    await openChange();
    expect(screen.getByRole('heading', { name: 'Verifikasi PIN Lama' })).toBeInTheDocument();
    await click('Lanjut');
    expect(screen.getByText('Masukkan PIN lama')).toBeInTheDocument();
    expect(m.verifyPin).not.toHaveBeenCalled();
  });

  it('PIN lama salah: "PIN salah", tetap di langkah 1, tidak ada perubahan tersimpan', async () => {
    await openChange('6');
    m.verifyPin.mockResolvedValueOnce(false);
    type('PIN Lama', '000000');
    await click('Lanjut');
    expect(m.verifyPin).toHaveBeenCalledWith('000000');
    expect(screen.getByText('PIN salah')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Verifikasi PIN Lama' })).toBeInTheDocument();
    expect(m.setupPin).not.toHaveBeenCalled();
    expect(localStorage.getItem('vault_pin_len')).toBe('6'); // tidak disentuh
    lockKeysUntouched();
  });

  it('PIN lama benar: lanjut ke "PIN Baru" dengan kolom kosong dan Ulangi PIN, tanpa pemilih panjang', async () => {
    await openChange();
    type('PIN Lama', '123456');
    await click('Lanjut');
    expect(screen.getByRole('heading', { name: 'PIN Baru' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(input('PIN Baru').value).toBe('');
    expect(input('Ulangi PIN').value).toBe('');
    expect(input('PIN Baru').getAttribute('placeholder')).toBe('••••••');
  });

  it('kolom verifikasi PIN lama menerima sampai 8 digit (PIN buatan v1 bisa 4–8 digit) dan hanya angka', async () => {
    await openChange();
    expect(input('PIN Lama').getAttribute('placeholder')).toBe('••••••');
    type('PIN Lama', '12345678901');
    expect(input('PIN Lama').value).toBe('12345678');
    type('PIN Lama', '12ab34');
    expect(input('PIN Lama').value).toBe('1234');
  });

  it('PIN lama 4 digit (buatan v1) bisa diverifikasi lalu diganti ke 6 digit', async () => {
    await openChange();
    type('PIN Lama', '1234');
    await click('Lanjut');
    expect(m.verifyPin).toHaveBeenCalledWith('1234');
    expect(screen.getByRole('heading', { name: 'PIN Baru' })).toBeInTheDocument();
    type('PIN Baru', '654321');
    type('Ulangi PIN', '654321');
    await click('Simpan PIN Baru');
    expect(m.setupPin).toHaveBeenCalledWith('654321', 'pw-master');
  });

  it('PIN baru berhasil: setupPin(PIN baru, masterPw), "PIN berhasil diubah!", sisa vault_pin_len dibersihkan, lalu kembali', async () => {
    await openChange('4');
    type('PIN Lama', '1234');
    await click('Lanjut');
    type('PIN Baru', '135790');
    type('Ulangi PIN', '135790');
    await click('Simpan PIN Baru');
    expect(m.setupPin).toHaveBeenCalledTimes(1);
    expect(m.setupPin).toHaveBeenCalledWith('135790', 'pw-master');
    expect(localStorage.getItem('vault_pin_len')).toBeNull();
    expect(screen.getByText('PIN berhasil diubah!')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1499); });
    expect(screen.getByText('PIN berhasil diubah!')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.getByText('PIN aktif')).toBeInTheDocument();
    lockKeysUntouched();
  });

  it('PIN baru dibatasi tepat 6 digit: "PIN baru harus 6 digit", "PIN tidak cocok", gagal simpan → "Gagal menyimpan PIN baru"', async () => {
    await openChange('4');
    type('PIN Lama', '1234');
    await click('Lanjut');
    type('PIN Baru', '12345678');
    expect(input('PIN Baru').value).toBe('123456'); // dibatasi 6
    type('PIN Baru', '123');
    type('Ulangi PIN', '123');
    await click('Simpan PIN Baru');
    expect(screen.getByText('PIN baru harus 6 digit')).toBeInTheDocument();

    type('PIN Baru', '123456');
    type('Ulangi PIN', '654321');
    await click('Simpan PIN Baru');
    expect(screen.getByText('PIN tidak cocok')).toBeInTheDocument();

    m.setupPin.mockRejectedValueOnce(new Error('boom'));
    type('Ulangi PIN', '123456');
    await click('Simpan PIN Baru');
    expect(screen.getByText('Gagal menyimpan PIN baru')).toBeInTheDocument();
    expect(localStorage.getItem('vault_pin_len')).toBe('4'); // gagal simpan → tidak ada yang berubah
  });

  it('master password sesi kosong saat menyimpan PIN baru: galat tampil, setupPin tidak dipanggil', async () => {
    await openChange();
    type('PIN Lama', '123456');
    await click('Lanjut');
    act(() => { useAppStore.setState({ masterPw: '' }); });
    type('PIN Baru', '123456');
    type('Ulangi PIN', '123456');
    await click('Simpan PIN Baru');
    expect(screen.getByText('Tidak dapat membaca master password sesi ini')).toBeInTheDocument();
    expect(m.setupPin).not.toHaveBeenCalled();
  });

  it('Batal di langkah mana pun kembali ke status tanpa mengubah PIN', async () => {
    await openChange();
    await click('Batal');
    expect(screen.getByText('PIN aktif')).toBeInTheDocument();
    expect(m.setupPin).not.toHaveBeenCalled();
  });
});

/* ───────────────────────── hapus PIN ───────────────────────── */
describe('PINSettingsPanel — hapus PIN', () => {
  async function openRemove(sisaLen: string | null = null) {
    setup({ pin: true, sisaLen });
    render(<PINSettingsPanel />);
    await click('Hapus PIN');
  }

  it('formulir: judul, peringatan konfirmasi, kolom "PIN (konfirmasi)"', async () => {
    await openRemove();
    expect(screen.getByRole('heading', { name: 'Hapus PIN' })).toBeInTheDocument();
    expect(screen.getByText('Masukkan PIN untuk mengonfirmasi penghapusan.')).toBeInTheDocument();
    expect(input('PIN (konfirmasi)')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });

  it('kosong → "Masukkan PIN untuk konfirmasi"; PIN salah → "PIN salah"; keduanya TIDAK menghapus apa pun', async () => {
    await openRemove('6');
    await click('Hapus PIN');
    expect(screen.getByText('Masukkan PIN untuk konfirmasi')).toBeInTheDocument();

    m.verifyPin.mockResolvedValueOnce(false);
    type('PIN (konfirmasi)', '000000');
    await click('Hapus PIN');
    expect(m.verifyPin).toHaveBeenCalledWith('000000');
    expect(screen.getByText('PIN salah')).toBeInTheDocument();
    expect(m.removePin).not.toHaveBeenCalled();
    expect(localStorage.getItem('vault_pin_len')).toBe('6'); // tidak disentuh
    lockKeysUntouched();
  });

  it('PIN benar: removePin dipanggil sekali, sisa vault_pin_len dihapus, pesan sukses, lalu status "belum dikonfigurasi" + tombol Buat PIN', async () => {
    await openRemove('6');
    type('PIN (konfirmasi)', '123456');
    await click('Hapus PIN');
    expect(m.removePin).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('vault_pin_len')).toBeNull();
    expect(screen.getByText('PIN berhasil dihapus.')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1499); });
    expect(screen.getByText('PIN berhasil dihapus.')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.getByText('PIN belum dikonfigurasi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buat PIN' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hapus PIN' })).not.toBeInTheDocument();
    lockKeysUntouched();
  });

  it('menghapus PIN lama 8 digit (buatan v1) juga berhasil dan tidak membuat kunci vault_pin_len', async () => {
    await openRemove();
    type('PIN (konfirmasi)', '12345678');
    expect(input('PIN (konfirmasi)').value).toBe('12345678');
    await click('Hapus PIN');
    expect(m.removePin).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('vault_pin_len')).toBeNull();
  });

  it('Batal kembali ke status tanpa menghapus', async () => {
    await openRemove();
    await click('Batal');
    expect(screen.getByText('PIN aktif')).toBeInTheDocument();
    expect(m.removePin).not.toHaveBeenCalled();
  });
});

/* ───────────────────────── pintasan keyboard ───────────────────────── */
describe('PINSettingsPanel — pintasan keyboard', () => {
  it('Enter di kolom PIN utama mengirim formulir pada mode buat / verifikasi ganti / hapus', async () => {
    // buat
    setup();
    const r1 = render(<PINSettingsPanel />);
    await click('Buat PIN');
    type('PIN (6 digit)', '123456');
    type('Ulangi PIN', '123456');
    fireEvent.keyDown(input('PIN (6 digit)'), { key: 'Enter' });
    await flush();
    expect(m.setupPin).toHaveBeenCalledTimes(1);
    r1.unmount();

    // verifikasi PIN lama
    vi.clearAllMocks();
    setup({ pin: true });
    const r2 = render(<PINSettingsPanel />);
    await click('Ganti PIN');
    type('PIN Lama', '123456');
    fireEvent.keyDown(input('PIN Lama'), { key: 'Enter' });
    await flush();
    expect(m.verifyPin).toHaveBeenCalledWith('123456');
    expect(screen.getByRole('heading', { name: 'PIN Baru' })).toBeInTheDocument();
    r2.unmount();

    // hapus
    vi.clearAllMocks();
    setup({ pin: true });
    render(<PINSettingsPanel />);
    await click('Hapus PIN');
    type('PIN (konfirmasi)', '123456');
    fireEvent.keyDown(input('PIN (konfirmasi)'), { key: 'Enter' });
    await flush();
    expect(m.removePin).toHaveBeenCalledTimes(1);
  });

  it('PIN baru (mode ganti): Enter di kolom PIN Baru dan di kolom Ulangi PIN sama-sama menyimpan', async () => {
    for (const field of ['PIN Baru', 'Ulangi PIN']) {
      vi.clearAllMocks();
      setup({ pin: true });
      const { unmount } = render(<PINSettingsPanel />);
      await click('Ganti PIN');
      type('PIN Lama', '123456');
      await click('Lanjut');
      type('PIN Baru', '654321');
      type('Ulangi PIN', '654321');
      fireEvent.keyDown(input(field), { key: 'Enter' });
      await flush();
      expect(m.setupPin).toHaveBeenCalledTimes(1);
      expect(m.setupPin).toHaveBeenCalledWith('654321', 'pw-master');
      unmount();
    }
  });

  it('tombol selain Enter/Escape tidak mengirim apa pun', async () => {
    setup();
    render(<PINSettingsPanel />);
    await click('Buat PIN');
    type('PIN (6 digit)', '123456');
    type('Ulangi PIN', '123456');
    fireEvent.keyDown(input('PIN (6 digit)'), { key: 'a' });
    fireEvent.keyDown(input('Ulangi PIN'), { key: 'Tab' });
    await flush();
    expect(m.setupPin).not.toHaveBeenCalled();
  });

  it.each<['change-verify' | 'remove-verify' | 'change-new', string]>([
    ['change-verify', 'PIN Lama'],
    ['remove-verify', 'PIN (konfirmasi)'],
    ['change-new', 'PIN Baru'],
  ])('Escape di mode %s membatalkan dan kembali ke status (PIN tetap aktif)', async (mode, label) => {
    setup({ pin: true });
    render(<PINSettingsPanel />);
    if (mode === 'remove-verify') await click('Hapus PIN');
    else await click('Ganti PIN');
    if (mode === 'change-new') { type('PIN Lama', '123456'); await click('Lanjut'); }
    type(label, '1234');
    fireEvent.keyDown(input(label), { key: 'Escape' });
    expect(screen.getByText('PIN aktif')).toBeInTheDocument();
    expect(m.setupPin).not.toHaveBeenCalled();
    expect(m.removePin).not.toHaveBeenCalled();
  });
});

/* ───────────────────────── v2.3.2: PIN hanya berlaku selama sesi ───────────────────────── */
describe('PINSettingsPanel — PIN hanya sesi (v2.3.2)', () => {
  it('petunjuk "PIN hanya berlaku selama aplikasi terbuka…" selalu tampil', () => {
    setup();
    render(<PINSettingsPanel />);
    expect(screen.getByText(/PIN hanya berlaku selama aplikasi terbuka/)).toBeInTheDocument();
  });

  it('ada penanda preferensi tapi PIN sesi belum dibuat: status "PIN belum diatur untuk sesi ini" + tombol "Buat PIN" dan "Nonaktifkan PIN"', () => {
    setup({ pref: true });
    render(<PINSettingsPanel />);
    expect(screen.getByText('PIN belum diatur untuk sesi ini')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buat PIN' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nonaktifkan PIN' })).toBeInTheDocument();
  });

  it('tanpa penanda: tombol "Nonaktifkan PIN" TIDAK ada', () => {
    setup();
    render(<PINSettingsPanel />);
    expect(screen.queryByRole('button', { name: 'Nonaktifkan PIN' })).not.toBeInTheDocument();
  });

  it('"Nonaktifkan PIN": removePin dipanggil TANPA verifikasi PIN (tidak ada rahasia di disk), status kembali "belum dikonfigurasi"', async () => {
    setup({ pref: true });
    render(<PINSettingsPanel />);
    await click('Nonaktifkan PIN');
    expect(m.removePin).toHaveBeenCalledTimes(1);
    expect(m.verifyPin).not.toHaveBeenCalled();
    expect(screen.getByText('PIN belum dikonfigurasi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nonaktifkan PIN' })).not.toBeInTheDocument();
  });

  it('startInSetup: langsung membuka formulir "Buat PIN Baru"', () => {
    setup({ pref: true });
    render(<PINSettingsPanel startInSetup />);
    expect(screen.getByRole('heading', { name: 'Buat PIN Baru' })).toBeInTheDocument();
  });

  it('onDone dipanggil setelah pesan sukses 1,5 dtk (bukan sebelumnya)', async () => {
    setup({ pref: true });
    const onDone = vi.fn();
    render(<PINSettingsPanel startInSetup onDone={onDone} />);
    type('PIN (6 digit)', '123456');
    type('Ulangi PIN', '123456');
    await click('Buat PIN');
    expect(m.setupPin).toHaveBeenCalledWith('123456', 'pw-master');
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(1500); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
