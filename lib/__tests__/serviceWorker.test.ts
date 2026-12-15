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
  const self: any = {
    location: { origin: 'https://app.example.com' },
    addEventListener: (t: string, h: Handler) => { handlers[t] = h; },
    skipWaiting: () => {},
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
  return { handlers, store };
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
