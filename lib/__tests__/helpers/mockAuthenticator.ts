/**
 * lib/__tests__/helpers/mockAuthenticator.ts — Aurum Vault v2.4.0
 *
 * Authenticator WebAuthn PALSU untuk jsdom (WebAuthn nyata tidak ada di sana). Mensimulasikan ekstensi PRF secara
 * DETERMINISTIK dan menolak input yang berbeda:
 *   keluaran PRF = HMAC-SHA-256( kunci = rahasiaPerangkat || credId , data = salt )
 * Jadi credId lain, salt lain, atau "perangkat" lain (rahasiaPerangkat berbeda) menghasilkan keluaran lain — tes dapat
 * membuktikan bahwa kunci blob benar-benar bergantung pada rahasia itu. Authenticator juga mencatat setiap keluaran
 * PRF yang pernah dikembalikan (untuk memeriksa bahwa tidak ada yang bocor ke storage) dan setiap panggilan.
 *
 * BATAS: ini model perilaku, bukan bukti bahwa sensor/OS nyata bekerja (lihat tes Playwright & uji perangkat nyata).
 */
import { createHmac, randomBytes } from 'node:crypto';

export interface MockAuthenticatorOptions {
  /** create(): laporkan prf.enabled === true. Default true. */
  prfEnabledOnCreate?: boolean;
  /** get() dengan eval PRF mengembalikan results.first. Default true. */
  prfResultsOnGet?: boolean;
  /** Panjang keluaran PRF (default 32). */
  resultLength?: number;
  /** Rahasia perangkat; ubah untuk mensimulasikan "perangkat/credential lain". */
  deviceSecret?: Buffer;
}

export interface GetCall {
  allowIds: string[];
  salt: Uint8Array | null;
  userVerification: string | undefined;
  hasPrf: boolean;
  challengeLength: number;
}

export interface MockAuthenticator {
  /** Semua keluaran PRF yang pernah dikembalikan (Buffer 32 byte). */
  outputs: Buffer[];
  getCalls: GetCall[];
  createCalls: Array<{ extensions: unknown }>;
  /** Permintaan get() berikutnya ditolak seolah pengguna membatalkan. */
  cancelNext: () => void;
  setOptions: (o: MockAuthenticatorOptions) => void;
  /** Hitung ulang keluaran PRF yang akan diberikan authenticator (untuk tes). */
  prfFor: (credIdB64: string, salt: Uint8Array) => Buffer;
  restore: () => void;
}

const toB64 = (u8: Uint8Array) => Buffer.from(u8).toString('base64');

function notAllowed(): DOMException {
  return new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError');
}

export function installMockAuthenticator(initial: MockAuthenticatorOptions = {}): MockAuthenticator {
  let opts: Required<MockAuthenticatorOptions> = {
    prfEnabledOnCreate: true, prfResultsOnGet: true, resultLength: 32, deviceSecret: Buffer.from('rahasia-perangkat-uji-A'),
    ...initial,
  };
  const creds = new Set<string>();
  let cancel = false;
  const m: MockAuthenticator = {
    outputs: [], getCalls: [], createCalls: [],
    cancelNext: () => { cancel = true; },
    setOptions: (o) => { opts = { ...opts, ...o }; },
    prfFor: (credIdB64, salt) =>
      createHmac('sha256', Buffer.concat([opts.deviceSecret, Buffer.from(credIdB64, 'base64')])).update(salt).digest(),
    restore: () => { /* diisi di bawah */ },
  };

  const hadCredentials = Object.getOwnPropertyDescriptor(navigator, 'credentials');
  const hadPKC = Object.getOwnPropertyDescriptor(window, 'PublicKeyCredential');

  const credentials = {
    async create(o: { publicKey: { extensions?: { prf?: unknown } } }) {
      m.createCalls.push({ extensions: o.publicKey.extensions });
      const raw = randomBytes(16);
      creds.add(raw.toString('base64'));
      const wantsPrf = !!o.publicKey.extensions?.prf;
      return {
        id: raw.toString('base64url'),
        type: 'public-key',
        rawId: raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
        getClientExtensionResults: () => (wantsPrf && opts.prfEnabledOnCreate ? { prf: { enabled: true } } : {}),
      };
    },
    async get(o: {
      publicKey: {
        challenge: ArrayBuffer | Uint8Array;
        allowCredentials?: Array<{ id: ArrayBuffer | Uint8Array }>;
        userVerification?: string;
        extensions?: { prf?: { eval?: { first?: ArrayBuffer | Uint8Array } } };
      };
    }) {
      const pk = o.publicKey;
      const allow = (pk.allowCredentials ?? []).map((c) => toB64(new Uint8Array(c.id as ArrayBuffer)));
      const first = pk.extensions?.prf?.eval?.first;
      const salt = first ? new Uint8Array(first as ArrayBuffer).slice() : null;
      m.getCalls.push({
        allowIds: allow, salt, userVerification: pk.userVerification, hasPrf: !!pk.extensions?.prf,
        challengeLength: new Uint8Array(pk.challenge as ArrayBuffer).length,
      });
      if (cancel) { cancel = false; throw notAllowed(); }
      const credB64 = allow[0];
      if (!credB64 || !creds.has(credB64)) throw notAllowed(); // credential tidak dikenal oleh authenticator ini
      const rawId = Buffer.from(credB64, 'base64');
      const results: { prf?: { results?: { first: ArrayBuffer } } } = {};
      if (salt && opts.prfResultsOnGet) {
        const h = m.prfFor(credB64, salt);
        const out = Buffer.concat([h, h, h]).subarray(0, opts.resultLength); // > 32 byte hanya untuk menguji penolakan panjang
        const copy = Buffer.from(out);
        m.outputs.push(copy);
        results.prf = { results: { first: copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength) } };
      }
      return {
        id: rawId.toString('base64url'),
        type: 'public-key',
        rawId: rawId.buffer.slice(rawId.byteOffset, rawId.byteOffset + rawId.byteLength),
        getClientExtensionResults: () => results,
      };
    },
  };

  Object.defineProperty(navigator, 'credentials', { value: credentials, configurable: true });
  Object.defineProperty(window, 'PublicKeyCredential', { value: function PublicKeyCredential() {}, configurable: true, writable: true });

  m.restore = () => {
    if (hadCredentials) Object.defineProperty(navigator, 'credentials', hadCredentials); else delete (navigator as unknown as Record<string, unknown>).credentials;
    if (hadPKC) Object.defineProperty(window, 'PublicKeyCredential', hadPKC); else delete (window as unknown as Record<string, unknown>).PublicKeyCredential;
  };
  return m;
}

/** Semua pasangan kunci=nilai di localStorage + sessionStorage, digabung (untuk memindai kebocoran). */
export function dumpAllStorage(): string {
  const out: string[] = [];
  for (const st of [localStorage, sessionStorage]) {
    for (let i = 0; i < st.length; i++) { const k = st.key(i) ?? ''; out.push(`${k}=${st.getItem(k)}`); }
  }
  return out.join('\n');
}

/** Bentuk-bentuk yang mungkin dipakai untuk menyimpan sebuah rahasia (polos, base64, base64url, hex). */
export function secretForms(buf: Uint8Array | string): string[] {
  const b = typeof buf === 'string' ? Buffer.from(buf, 'utf-8') : Buffer.from(buf);
  const b64 = b.toString('base64');
  return [
    typeof buf === 'string' ? buf : '', b64, b64.replace(/=+$/, ''), b.toString('base64url'), b.toString('hex'),
  ].filter(Boolean);
}
