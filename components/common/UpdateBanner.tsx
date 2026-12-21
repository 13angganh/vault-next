'use client';

/**
 * UpdateBanner — Aurum Vault v2.5.0 (audit v2.4.0 #17)
 *
 * Versi baru aplikasi TIDAK lagi dipasang otomatis (public/sw.js menunggu). Banner ini muncul saat service worker versi
 * baru sudah terunduh dan menunggu; pengguna memilih kapan memperbarui. Versi yang akan dipasang ditanyakan langsung ke
 * worker yang menunggu (GET_VERSION), jadi pembaruan yang tidak diharapkan terlihat jelas sebelum dijalankan.
 */
import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { APP_VERSION } from '@/lib/constants';

type WaitingWindow = Window & { __vaultSwWaiting?: ServiceWorker };

function askVersion(worker: ServiceWorker): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const ch = new MessageChannel();
      const t = setTimeout(() => resolve(null), 2000);
      ch.port1.onmessage = (e) => { clearTimeout(t); resolve(typeof e.data?.version === 'string' ? e.data.version : null); };
      worker.postMessage({ type: 'GET_VERSION' }, [ch.port2]);
    } catch {
      resolve(null);
    }
  });
}

export function UpdateBanner() {
  const [worker, setWorker] = useState<ServiceWorker | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const take = (w: ServiceWorker | undefined) => {
      if (!w) return;
      setWorker(w);
      setDismissed(false);
      void askVersion(w).then(setVersion);
    };
    take((window as WaitingWindow).__vaultSwWaiting);
    const onWaiting = (e: Event) => take((e as CustomEvent<ServiceWorker>).detail);
    window.addEventListener('vault-sw-waiting', onWaiting);
    return () => window.removeEventListener('vault-sw-waiting', onWaiting);
  }, []);

  if (!worker || dismissed) return null;

  const update = () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    }
    worker.postMessage({ type: 'SKIP_WAITING' });
  };

  const next = version ? version.replace(/^v/, '') : null;
  return (
    <div className="update-banner" role="status" aria-live="polite">
      <span className="update-banner__text">
        Versi baru tersedia{next ? ` (v${next})` : ''} — terpasang v{APP_VERSION}. Perbarui hanya bila kamu mengharapkan pembaruan.
      </span>
      <button type="button" className="update-banner__btn" onClick={update}>
        <RefreshCw size={14} aria-hidden="true" /> Perbarui
      </button>
      <button type="button" className="update-banner__close" onClick={() => setDismissed(true)} aria-label="Nanti">
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
