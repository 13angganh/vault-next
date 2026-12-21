/* ── --vh CSS variable setter ────────────────────────────────────────────────
 * Mencegah keyboard-induced layout shift dan autohide di iOS/Android PWA.
 * Harus berjalan sesegera mungkin (sebelum pertama render).
 */
(function () {
  function setVH() {
    // visualViewport lebih akurat dari window.innerHeight saat keyboard muncul
    var h = window.visualViewport
      ? window.visualViewport.height
      : window.innerHeight;
    document.documentElement.style.setProperty('--vh', (h * 0.01) + 'px');
  }

  setVH();

  // Listen resize dari visualViewport (keyboard muncul/hilang di mobile)
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', setVH);
  } else {
    window.addEventListener('resize', setVH);
  }

  // Orientasi berubah → recalculate
  window.addEventListener('orientationchange', function () {
    setTimeout(setVH, 100);
  });
})();

/* ── Service Worker Registration ─────────────────────────────────────────── */
/* v2.5.0 (audit v2.4.0 #17): pembaruan atas persetujuan. SW baru yang selesai dipasang TIDAK lagi diaktifkan otomatis
 * (dulu SKIP_WAITING dikirim begitu terpasang). Aplikasi diberi tahu lewat event `vault-sw-waiting` (detail = worker yang
 * menunggu) dan menampilkan banner; baru setelah pengguna menekan Perbarui aplikasi mengirim SKIP_WAITING. */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker
      .register('/sw.js')
      .then(function (reg) {
        function announce(worker) {
          if (!worker || !navigator.serviceWorker.controller) return; // pemasangan pertama: tidak ada yang diganti
          window.__vaultSwWaiting = worker;
          window.dispatchEvent(new CustomEvent('vault-sw-waiting', { detail: worker }));
        }
        if (reg.waiting) announce(reg.waiting);

        // Cek update di background — wrapped try/catch agar tidak crash saat offline
        try { reg.update(); } catch (_) {}

        reg.addEventListener('updatefound', function () {
          var newSW = reg.installing;
          if (!newSW) return;
          newSW.addEventListener('statechange', function () {
            if (newSW.state === 'installed') announce(newSW);
          });
        });
      })
      .catch(function (err) {
        console.warn('SW registration failed:', err);
      });
  });
}
