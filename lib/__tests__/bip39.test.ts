/**
 * Audit v2.4.0 #24 (v2.5.0): pemeriksaan seed phrase BIP-39 (vektor uji resmi Trezor/BIP-39).
 */
import { describe, it, expect } from 'vitest';
import { checkSeedPhrase } from '../bip39';

const A = (n: number) => Array(n).fill('abandon');

describe('checkSeedPhrase', () => {
  it('vektor resmi valid: 12 kata (…about) dan 24 kata (…art)', async () => {
    expect(await checkSeedPhrase([...A(11), 'about'])).toEqual({ unknown: [], checksum: 'ok', count: 12 });
    expect((await checkSeedPhrase([...A(23), 'art'])).checksum).toBe('ok');
    const v = 'legal winner thank year wave sausage worth useful legal winner thank yellow'.split(' ');
    expect((await checkSeedPhrase(v)).checksum).toBe('ok');
  });

  it('huruf besar & spasi tepi dinormalisasi', async () => {
    expect((await checkSeedPhrase([...A(11).map((w) => ` ${w.toUpperCase()} `), 'About'])).checksum).toBe('ok');
  });

  it('checksum salah (12 × abandon) → bad', async () => {
    expect((await checkSeedPhrase(A(12))).checksum).toBe('bad');
  });

  it('kata tak dikenal dilaporkan per posisi; checksum tidak dihitung', async () => {
    const w = [...A(11), 'abuot'];
    w[2] = 'abandn';
    expect(await checkSeedPhrase(w)).toEqual({ unknown: [2, 11], checksum: 'n/a', count: 12 });
  });

  it('jumlah kata bukan 12/15/18/21/24 → n/a; kolom kosong diabaikan', async () => {
    expect((await checkSeedPhrase([...A(11), ''])).checksum).toBe('n/a');
    expect((await checkSeedPhrase(A(13))).checksum).toBe('n/a');
  });
});
