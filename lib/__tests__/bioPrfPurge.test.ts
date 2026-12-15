/**
 * lib/__tests__/bioPrfPurge.test.ts — Aurum Vault v2.4.0
 *
 * purgeLegacySessionSecrets / scrubLegacySecrets / lock(): blob v2 yang sah (inti fitur "sidik jari permanen") TERTAHAN;
 * sisa format lama (XOR), string acak, dan JSON yang bukan blob v2 dibuang. sessionStorage[SS_MASTER_PW] selalu dibuang.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { purgeLegacySessionSecrets, clearBioSessionMemory } from '../bioSession';
import { scrubLegacySecrets } from '../vaultService';
import { useAppStore } from '../store/appStore';
import { LS_BIO_SESSION, SS_MASTER_PW } from '../storage';

const V2 = JSON.stringify({ v: 2, salt: 'c2FsdA==', iv: 'aXY=', ct: 'Y3Q=', cred: 'Y3JlZA==' });

const BUANG: Array<[string, string]> = [
  ['XOR lama (base64 acak)', 'dGVrcy1yYWhhc2lhLXhvci1sYW1h'],
  ['string acak', 'bukan-json-sama-sekali'],
  ['JSON tanpa v:2', JSON.stringify({ salt: 'a', iv: 'b', ct: 'c', cred: 'd' })],
  ['JSON v:1', JSON.stringify({ v: 1, salt: 'a', iv: 'b', ct: 'c', cred: 'd' })],
  ['JSON v:"2" (string)', JSON.stringify({ v: '2', salt: 'a', iv: 'b', ct: 'c', cred: 'd' })],
  ['JSON dengan salt bukan string', JSON.stringify({ v: 2, salt: 1, iv: 'b', ct: 'c', cred: 'd' })],
  ['JSON dengan iv null', JSON.stringify({ v: 2, salt: 'a', iv: null, ct: 'c', cred: 'd' })],
  ['JSON dengan ct objek', JSON.stringify({ v: 2, salt: 'a', iv: 'b', ct: {}, cred: 'd' })],
  ['JSON dengan cred array', JSON.stringify({ v: 2, salt: 'a', iv: 'b', ct: 'c', cred: [] })],
  ['JSON tanpa cred', JSON.stringify({ v: 2, salt: 'a', iv: 'b', ct: 'c' })],
  ['JSON array', '[]'],
  ['JSON null', 'null'],
  ['JSON string', '"abc"'],
  ['JSON rusak', '{"v":2,'],
];

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); clearBioSessionMemory(); });

describe('purgeLegacySessionSecrets — menahan blob v2, membuang sisanya', () => {
  it('blob v2 yang sah TERTAHAN', () => {
    localStorage.setItem(LS_BIO_SESSION, V2);
    purgeLegacySessionSecrets();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBe(V2);
  });

  it.each(BUANG)('dibuang: %s', (_l, raw) => {
    localStorage.setItem(LS_BIO_SESSION, raw);
    purgeLegacySessionSecrets();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
  });

  it('sessionStorage[SS_MASTER_PW] SELALU dibuang — juga saat blob v2 tertahan', () => {
    localStorage.setItem(LS_BIO_SESSION, V2);
    sessionStorage.setItem(SS_MASTER_PW, 'master-polos-warisan');
    purgeLegacySessionSecrets();
    expect(sessionStorage.getItem(SS_MASTER_PW)).toBeNull();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBe(V2);
  });

  it('idempoten dan tidak pernah melempar (storage kosong, berulang, blob v2, sampah)', () => {
    expect(() => { purgeLegacySessionSecrets(); purgeLegacySessionSecrets(); }).not.toThrow();
    localStorage.setItem(LS_BIO_SESSION, V2);
    expect(() => { purgeLegacySessionSecrets(); purgeLegacySessionSecrets(); }).not.toThrow();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBe(V2);
    localStorage.setItem(LS_BIO_SESSION, '{rusak');
    expect(() => { purgeLegacySessionSecrets(); purgeLegacySessionSecrets(); }).not.toThrow();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
  });
});

describe('scrubLegacySecrets (dipanggil saat aplikasi dimuat)', () => {
  it('blob v2 yang sah dibiarkan', () => {
    localStorage.setItem(LS_BIO_SESSION, V2);
    scrubLegacySecrets();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBe(V2);
  });
  it.each(BUANG)('apa pun selain blob v2 dibuang: %s — tanpa melempar', (_l, raw) => {
    localStorage.setItem(LS_BIO_SESSION, raw);
    expect(() => scrubLegacySecrets()).not.toThrow();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
  });
});

describe('store.lock()', () => {
  it('menahan blob v2 tetapi membuang sisa lama dan sessionStorage[SS_MASTER_PW]', () => {
    localStorage.setItem(LS_BIO_SESSION, V2);
    sessionStorage.setItem(SS_MASTER_PW, 'sisa-lama');
    useAppStore.getState().unlock('master-sesi');
    useAppStore.getState().lock();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBe(V2);
    expect(sessionStorage.getItem(SS_MASTER_PW)).toBeNull();
    expect(useAppStore.getState().masterPw).toBe('');

    localStorage.setItem(LS_BIO_SESSION, 'sisa-xor-lama');
    useAppStore.getState().unlock('master-sesi');
    useAppStore.getState().lock();
    expect(localStorage.getItem(LS_BIO_SESSION)).toBeNull();
  });
});
