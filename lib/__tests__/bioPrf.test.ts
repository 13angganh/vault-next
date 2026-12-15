/**
 * lib/__tests__/bioPrf.test.ts — Aurum Vault v2.4.0
 *
 * "Sidik jari permanen" (WebAuthn PRF). WebAuthn nyata tidak ada di jsdom: authenticator-nya PALSU
 * (helpers/mockAuthenticator.ts) tetapi deterministik dan menolak credId/salt yang berbeda. Tes ini membuktikan logika
 * kripto dan penyimpanan; TIDAK membuktikan bahwa sensor/OS nyata mengembalikan PRF (lihat Playwright & perangkat nyata).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  isPrfBlob, readPrfBlob, hasPrfBlob, removePrfBlob, sealMasterPassword, openMasterPassword,
  encryptPrfBlob, decryptPrfBlob, creationPrfEnabled,
  BioPrfDecryptError, BioPrfUnavailableError, BioPrfNoBlobError,
} from '../bioPrf';
import { LS_BIO_SESSION, LS_BIO_CRED_ID } from '../storage';
import { installMockAuthenticator, dumpAllStorage, secretForms, type MockAuthenticator } from './helpers/mockAuthenticator';

const MASTER = 'Master-Pw-Uji-Rahasia-123!';
let auth: MockAuthenticator;

/** Daftarkan credential di authenticator palsu; kembalikan credId base64 (seperti yang disimpan di LS_BIO_CRED_ID). */
async function register(): Promise<string> {
  const cred = (await navigator.credentials.create({ publicKey: { extensions: { prf: {} } } } as CredentialCreationOptions)) as PublicKeyCredential;
  return Buffer.from(cred.rawId).toString('base64');
}
const rawBlob = () => localStorage.getItem(LS_BIO_SESSION) as string;
const flip = (b64: string, byteIdx = 0) => {
  const b = Buffer.from(b64, 'base64'); b[byteIdx] ^= 0x01; return b.toString('base64');
};
const withBlob = (patch: Record<string, unknown>) =>
  localStorage.setItem(LS_BIO_SESSION, JSON.stringify({ ...JSON.parse(rawBlob()), ...patch }));

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); auth = installMockAuthenticator(); });
afterEach(() => { auth.restore(); });

describe('bioPrf — round trip', () => {
  it('seal lalu open mengembalikan master password yang sama', async () => {
    const cred = await register();
    await sealMasterPassword(MASTER, cred);
    expect(hasPrfBlob()).toBe(true);
    expect(await openMasterPassword()).toBe(MASTER);
  });

  it('bentuk blob: {v:2, salt 32 byte, iv 12 byte, ct, cred} dan HANYA di LS_BIO_SESSION', async () => {
    const cred = await register();
    await sealMasterPassword(MASTER, cred);
    const blob = JSON.parse(rawBlob());
    expect(Object.keys(blob).sort()).toEqual(['cred', 'ct', 'iv', 'salt', 'v']);
    expect(blob.v).toBe(2);
    expect(Buffer.from(blob.salt, 'base64')).toHaveLength(32);
    expect(Buffer.from(blob.iv, 'base64')).toHaveLength(12);
    expect(blob.cred).toBe(cred);
    expect(Buffer.from(blob.ct, 'base64').length).toBe(Buffer.byteLength(MASTER) + 16); // plaintext + tag GCM 16 byte
    expect(readPrfBlob()).toEqual(blob);
  });

  it('salt dan IV acak per penyegelan (dua seal → blob berbeda, keduanya terbuka)', async () => {
    const cred = await register();
    await sealMasterPassword(MASTER, cred); const a = rawBlob();
    await sealMasterPassword(MASTER, cred); const b = rawBlob();
    expect(a).not.toBe(b);
    expect(JSON.parse(a).salt).not.toBe(JSON.parse(b).salt);
    expect(JSON.parse(a).iv).not.toBe(JSON.parse(b).iv);
    expect(await openMasterPassword()).toBe(MASTER);
  });

  it('opsi get PRF: userVerification "required", allowCredentials = credential, salt blob jadi input eval.first, challenge 32 byte', async () => {
    const cred = await register();
    await sealMasterPassword(MASTER, cred);
    const sealCall = auth.getCalls[auth.getCalls.length - 1];
    expect(sealCall.userVerification).toBe('required');
    expect(sealCall.allowIds).toEqual([cred]);
    expect(sealCall.hasPrf).toBe(true);
    expect(sealCall.challengeLength).toBe(32);
    expect(Buffer.from(sealCall.salt as Uint8Array).toString('base64')).toBe(JSON.parse(rawBlob()).salt);
    await openMasterPassword();
    const openCall = auth.getCalls[auth.getCalls.length - 1];
    expect(openCall.allowIds).toEqual([cred]);
    expect(Buffer.from(openCall.salt as Uint8Array).toString('base64')).toBe(JSON.parse(rawBlob()).salt);
  });

  it('seal dan open masing-masing TEPAT satu sentuhan (satu get)', async () => {
    const cred = await register();
    await sealMasterPassword(MASTER, cred);
    expect(auth.getCalls).toHaveLength(1);
    await openMasterPassword();
    expect(auth.getCalls).toHaveLength(2);
  });
});

describe('bioPrf — tidak ada rahasia di storage (D1, D2)', () => {
  it('setelah seal: master password tidak ada polos/base64/hex di localStorage maupun sessionStorage; keluaran PRF tidak ada; hanya blob v2', async () => {
    const cred = await register();
    await sealMasterPassword(MASTER, cred);
    const dump = dumpAllStorage();
    for (const f of secretForms(MASTER)) expect(dump).not.toContain(f);
    expect(auth.outputs.length).toBeGreaterThan(0);
    for (const out of auth.outputs) for (const f of secretForms(out)) expect(dump).not.toContain(f);
    expect(isPrfBlob(rawBlob())).toBe(true);
    expect(localStorage.length).toBe(1);        // tak ada kunci lain yang ditulis seal
    expect(sessionStorage.length).toBe(0);
  });

  it('keluaran PRF tidak masuk log konsol', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}));
    try {
      const cred = await register();
      await sealMasterPassword(MASTER, cred);
      await openMasterPassword();
    } finally { spies.forEach((sp) => sp.mockRestore()); }
    const logs = spies.flatMap((sp) => sp.mock.calls.map((c) => c.map(String).join(' ')));
    const all = logs.join('\n');
    for (const out of auth.outputs) for (const f of secretForms(out)) expect(all).not.toContain(f);
    expect(all).not.toContain(MASTER);
  });
});

describe('bioPrf — dekripsi gagal melempar galat khusus (bukan string kosong)', () => {
  async function sealed() { const cred = await register(); await sealMasterPassword(MASTER, cred); return cred; }

  it('ciphertext diubah 1 bit', async () => {
    await sealed();
    withBlob({ ct: flip(JSON.parse(rawBlob()).ct, 3) });
    await expect(openMasterPassword()).rejects.toBeInstanceOf(BioPrfDecryptError);
  });

  it('tag GCM (byte terakhir ciphertext) diubah', async () => {
    await sealed();
    const ct = JSON.parse(rawBlob()).ct;
    withBlob({ ct: flip(ct, Buffer.from(ct, 'base64').length - 1) });
    await expect(openMasterPassword()).rejects.toBeInstanceOf(BioPrfDecryptError);
  });

  it('iv diubah', async () => {
    await sealed();
    withBlob({ iv: flip(JSON.parse(rawBlob()).iv) });
    await expect(openMasterPassword()).rejects.toBeInstanceOf(BioPrfDecryptError);
  });

  it('PRF mengembalikan rahasia lain (perangkat/credential berbeda) → galat khusus', async () => {
    await sealed();
    auth.setOptions({ deviceSecret: Buffer.from('rahasia-perangkat-uji-B') });
    await expect(openMasterPassword()).rejects.toBeInstanceOf(BioPrfDecryptError);
  });

  it('salt diubah → PRF lain → galat khusus', async () => {
    await sealed();
    withBlob({ salt: flip(JSON.parse(rawBlob()).salt) });
    await expect(openMasterPassword()).rejects.toBeInstanceOf(BioPrfDecryptError);
  });

  it('cred diubah: authenticator tidak mengenalnya → pembatalan/penolakan diteruskan, bukan hasil kosong', async () => {
    await sealed();
    withBlob({ cred: flip(JSON.parse(rawBlob()).cred) });
    const r = await openMasterPassword().then(() => 'berhasil', (e: unknown) => e);
    expect(r).not.toBe('berhasil');
    expect((r as Error).name).toBe('NotAllowedError');
  });

  it('AAD mengikat credential: rahasia SAMA tetapi cred pada blob diubah → galat khusus (fungsi murni, tanpa authenticator)', async () => {
    const secret = new Uint8Array(32).map((_, i) => i + 1);
    const salt = new Uint8Array(32).fill(7);
    const blob = await encryptPrfBlob(MASTER, secret, salt, 'Y3JlZC1hc2xp');
    expect(await decryptPrfBlob(blob, secret)).toBe(MASTER);
    await expect(decryptPrfBlob({ ...blob, cred: 'Y3JlZC1sYWlu' }, secret)).rejects.toBeInstanceOf(BioPrfDecryptError);
  });

  it('kunci bergantung pada rahasia PRF: rahasia 1 bit berbeda → galat khusus', async () => {
    const secret = new Uint8Array(32).map((_, i) => i + 1);
    const blob = await encryptPrfBlob(MASTER, secret, new Uint8Array(32), 'Y3JlZA==');
    const other = secret.slice(); other[31] ^= 1;
    await expect(decryptPrfBlob(blob, other)).rejects.toBeInstanceOf(BioPrfDecryptError);
  });

  it('master password kosong tidak disegel', async () => {
    const cred = await register();
    await expect(sealMasterPassword('', cred)).rejects.toThrow();
    expect(hasPrfBlob()).toBe(false);
  });

  it('open tanpa blob → BioPrfNoBlobError dan authenticator tidak disentuh', async () => {
    await expect(openMasterPassword()).rejects.toBeInstanceOf(BioPrfNoBlobError);
    expect(auth.getCalls).toHaveLength(0);
  });

  it('open dibatalkan pengguna: NotAllowedError diteruskan dan blob TIDAK dihapus', async () => {
    await sealed();
    const before = rawBlob();
    auth.cancelNext();
    await expect(openMasterPassword()).rejects.toMatchObject({ name: 'NotAllowedError' });
    expect(rawBlob()).toBe(before);
  });
});

describe('bioPrf — PRF tidak tersedia: tidak ada blob ditulis', () => {
  it.each<[string, () => void]>([
    ['get tidak mengembalikan results.first', () => auth.setOptions({ prfResultsOnGet: false })],
    ['panjang keluaran 16 byte', () => auth.setOptions({ resultLength: 16 })],
    ['panjang keluaran 64 byte (bukan 32)', () => auth.setOptions({ resultLength: 64 })],
  ])('seal: %s → BioPrfUnavailableError, blob lama tak berubah/tidak ada', async (_l, setup) => {
    const cred = await register();
    setup();
    await expect(sealMasterPassword(MASTER, cred)).rejects.toBeInstanceOf(BioPrfUnavailableError);
    expect(hasPrfBlob()).toBe(false);
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
  });

  it('seal yang gagal tidak menimpa blob lama yang masih sah', async () => {
    const cred = await register();
    await sealMasterPassword(MASTER, cred);
    const before = rawBlob();
    auth.setOptions({ prfResultsOnGet: false });
    await expect(sealMasterPassword('lain-lagi-12345', cred)).rejects.toBeInstanceOf(BioPrfUnavailableError);
    expect(rawBlob()).toBe(before);
  });

  it('open: PRF hilang pada credential → BioPrfUnavailableError, blob tidak dihapus', async () => {
    const cred = await register();
    await sealMasterPassword(MASTER, cred);
    const before = rawBlob();
    auth.setOptions({ prfResultsOnGet: false });
    await expect(openMasterPassword()).rejects.toBeInstanceOf(BioPrfUnavailableError);
    expect(rawBlob()).toBe(before);
  });

  it('creationPrfEnabled: hanya true bila prf.enabled === true', async () => {
    const mk = (r: unknown) => ({ getClientExtensionResults: () => r }) as unknown as PublicKeyCredential;
    expect(creationPrfEnabled(mk({ prf: { enabled: true } }))).toBe(true);
    expect(creationPrfEnabled(mk({ prf: { enabled: false } }))).toBe(false);
    expect(creationPrfEnabled(mk({ prf: {} }))).toBe(false);
    expect(creationPrfEnabled(mk({}))).toBe(false);
    expect(creationPrfEnabled(mk({ prf: { enabled: 'true' } }))).toBe(false);
    expect(creationPrfEnabled({} as unknown as PublicKeyCredential)).toBe(false);
  });
});

describe('bioPrf — isPrfBlob / readPrfBlob / removePrfBlob', () => {
  const ok = { v: 2, salt: 'a', iv: 'b', ct: 'c', cred: 'd' };
  it('menerima hanya objek v===2 dengan salt/iv/ct/cred bertipe string', () => {
    expect(isPrfBlob(JSON.stringify(ok))).toBe(true);
    for (const bad of [
      null, '', 'acak-bukan-json', '[]', 'null', '"str"', '123',
      JSON.stringify({ ...ok, v: 1 }), JSON.stringify({ ...ok, v: '2' }), JSON.stringify({ salt: 'a', iv: 'b', ct: 'c', cred: 'd' }),
      JSON.stringify({ ...ok, salt: 1 }), JSON.stringify({ ...ok, iv: null }), JSON.stringify({ ...ok, ct: {} }), JSON.stringify({ ...ok, cred: [] }),
      JSON.stringify({ v: 2, salt: 'a', iv: 'b', ct: 'c' }),
    ]) expect(isPrfBlob(bad)).toBe(false);
  });

  it('blob rusak dianggap tidak ada, tidak melempar', () => {
    for (const bad of ['{rusak', 'null', '{"v":2}', 'xor-lama']) {
      localStorage.setItem(LS_BIO_SESSION, bad);
      expect(() => readPrfBlob()).not.toThrow();
      expect(readPrfBlob()).toBeNull();
      expect(hasPrfBlob()).toBe(false);
    }
  });

  it('removePrfBlob menghapus HANYA blob (credId tetap), idempoten', () => {
    localStorage.setItem(LS_BIO_SESSION, JSON.stringify(ok));
    localStorage.setItem(LS_BIO_CRED_ID, 'cred');
    removePrfBlob(); removePrfBlob();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
    expect(localStorage.getItem(LS_BIO_CRED_ID)).toBe('cred');
  });
});
