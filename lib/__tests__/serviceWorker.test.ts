/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-non-null-assertion */
/**
 * Temuan #12 (AUDIT-v2.3.0): service worker — cek origin harus eksak, dan precache tidak boleh
 * gagal diam-diam seluruhnya bila satu aset gagal; aset /_next/static yang dirujuk '/' ikut di-precache
 * agar mode offline pertama kali berfungsi.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

type Handler = (e: any) => void;

function loadSw(opts: { fetchImpl: (url: string) => Promise<any> }) {
  const handlers: Record<string, Handler> = {};
  const store = new Map<string, Map<string, any>>();
  const cacheFor = (name: string) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name)!;
    return {
      put: async (req: any, res: any) => { m.set(typeof req === 'string' ? req : req.url, res); },
      match: async (req: any) => m.get(typeof req === 'string' ? req : req.url),
    };
  };
  const skipCalls: number[] = [];
  const self: any = {
    location: { origin: 'https://app.example.com' },
    addEventListener: (t: string, h: Handler) => { handlers[t] = h; },
    skipWaiting: () => { skipCalls.push(Date.now()); },
    clients: { claim: () => {} },
  };
  const ctx: any = {
    self, URL,
    caches: {
      open: async (n: string) => cacheFor(n),
      match: async (req: any) => { for (const [, m] of store) { const v = m.get(typeof req === 'string' ? req : req.url); if (v) return v; } },
      keys: async () => [...store.keys()],
      delete: async () => true,
    },
    fetch: (r: any) => opts.fetchImpl(typeof r === 'string' ? r : r.url),
    Promise, console,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf-8'), ctx);
  return { handlers, store, skipCalls };
}

const res = (body: string) => ({ ok: true, text: async () => body, clone() { return this; } });

describe('public/sw.js — cek origin (temuan #12)', () => {
  it('request ke origin yang hanya berawalan sama (app.example.com.evil.tld) TIDAK dicegat', () => {
    const { handlers } = loadSw({ fetchImpl: async () => res('') });
    let responded = false;
    handlers.fetch({
      request: { method: 'GET', url: 'https://app.example.com.evil.tld/_next/static/x.js', mode: 'cors' },
      respondWith: () => { responded = true; },
    });
    expect(responded).toBe(false);
  });

  it('request same-origin /_next/static tetap dicegat', () => {
    const { handlers } = loadSw({ fetchImpl: async () => res('') });
    let responded = false;
    handlers.fetch({
      request: { method: 'GET', url: 'https://app.example.com/_next/static/x.js', mode: 'cors' },
      respondWith: () => { responded = true; },
    });
    expect(responded).toBe(true);
  });
});

describe('public/sw.js — precache (temuan #12)', () => {
  it('satu aset gagal tidak membatalkan aset lain, dan aset /_next/static dari "/" ikut di-cache', async () => {
    const html = '<script src="/_next/static/chunks/a.js"></script><link href="/_next/static/css/b.css">';
    const { handlers, store } = loadSw({
      fetchImpl: async (url) => {
        if (url.endsWith('/manifest.json')) throw new Error('offline');
        return res(url.endsWith('/') ? html : 'x');
      },
    });
    let done: Promise<unknown> = Promise.resolve();
    handlers.install({ waitUntil: (p: Promise<unknown>) => { done = p; } });
    await done;
    const cached = [...[...store.values()].flatMap((m) => [...m.keys()])];
    expect(cached.some((k) => k.endsWith('/_next/static/chunks/a.js'))).toBe(true);
    expect(cached.some((k) => k.endsWith('/_next/static/css/b.css'))).toBe(true);
    expect(cached.some((k) => k === '/' || k.endsWith('example.com/'))).toBe(true);
  });
});

describe('public/sw.js — pembaruan atas persetujuan (v2.5.0, audit v2.4.0 #17)', () => {
  const waitUntilOf = () => { const ps: Promise<any>[] = []; return { ps, waitUntil: (p: Promise<any>) => { ps.push(p); } }; };

  it('install TIDAK memanggil skipWaiting; hanya pesan SKIP_WAITING dari aplikasi yang memanggilnya', async () => {
    const { handlers, skipCalls } = loadSw({ fetchImpl: async () => res('<html></html>') });
    const ev = waitUntilOf();
    handlers.install(ev);
    await Promise.all(ev.ps);
    expect(skipCalls).toHaveLength(0);
    handlers.message({ data: { type: 'SKIP_WAITING' } });
    expect(skipCalls).toHaveLength(1);
  });

  it('navigasi cache-first: halaman versi terpasang dipakai walau server punya versi lain; network hanya bila belum ada cache', async () => {
    let served = 'LAMA';
    const { handlers } = loadSw({ fetchImpl: async () => res(served) });
    const ev = waitUntilOf();
    handlers.install(ev);
    await Promise.all(ev.ps);

    served = 'BARU-DARI-SERVER';
    let responded: Promise<any> | null = null;
    handlers.fetch({ request: { url: 'https://app.example.com/', method: 'GET', mode: 'navigate' }, respondWith: (p: Promise<any>) => { responded = p; } });
    expect(responded).not.toBeNull();
    expect(await (await responded!).text()).toBe('LAMA');
  });

  it('navigasi tanpa cache (kunjungan pertama) → network', async () => {
    const { handlers } = loadSw({ fetchImpl: async () => res('DARI-NETWORK') });
    let responded: Promise<any> | null = null;
    handlers.fetch({ request: { url: 'https://app.example.com/', method: 'GET', mode: 'navigate' }, respondWith: (p: Promise<any>) => { responded = p; } });
    expect(await (await responded!).text()).toBe('DARI-NETWORK');
  });

  it('GET_VERSION menjawab versi SW lewat port pesan', () => {
    const { handlers } = loadSw({ fetchImpl: async () => res('') });
    const got: any[] = [];
    handlers.message({ data: { type: 'GET_VERSION' }, ports: [{ postMessage: (m: any) => got.push(m) }] });
    expect(got).toHaveLength(1);
    expect(got[0].version).toMatch(/^v\d+\.\d+\.\d+$/);
  });

  it('sw-register.js tidak lagi mengirim SKIP_WAITING otomatis; memberi tahu aplikasi lewat event vault-sw-waiting', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'public/sw-register.js'), 'utf-8');
    expect(src).not.toMatch(/postMessage\(\{\s*type:\s*'SKIP_WAITING'/);
    expect(src).toContain('vault-sw-waiting');
  });
});
