# Audit keamanan v2.3.0 — daftar temuan lengkap

Sumber kebenaran untuk pekerjaan perbaikan per kategori. Audit dilakukan baca-saja pada v2.3.0 dengan ancaman utama:
**penyerang yang bisa membaca/menyalin penyimpanan browser** (backup perangkat, malware, ekstensi, forensik, XSS) terhadap vault
yang menyimpan seed phrase crypto. Aplikasi sepenuhnya offline, jadi risiko jaringan kecil; risiko ada di data di perangkat.

Berkas beku (hash dijaga `lib/__tests__/dataCompat.test.ts` Kontrak 1) TIDAK boleh diubah: `lib/storage.ts`, `lib/types.ts`,
`lib/crypto.ts`, `vercel.json`, `next.config.js`, `eslint.config.mjs`, `vitest.config.ts`, `public/sw.js` (kecuali baris `CACHE_VER`).
Literal kunci `vault_*` di sumber dibatasi Kontrak 2: pakai konstanta dari `lib/storage.ts`, jangan menambah literal baru.
> `vercel.json`/`next.config.js`/`sw.js` yang beku berarti temuan 9 dan 12 butuh keputusan: ubah hash Kontrak 1 secara sadar
> (dan jelaskan di CHANGELOG), bukan mengakalinya.

## Status

| # | Tingkat | Temuan | Status |
|---|---|---|---|
| 1 | Kritis | Master password di sessionStorage / `vault_bio_sess` | **Selesai v2.3.1** |
| 2 | Kritis | `vault_pin` berisi sha256(PIN) tanpa salt | **Selesai v2.3.1**; sisa risiko ditutup v2.3.2 (PIN hanya sesi) |
| 3 | Kritis | `recoveryHash` = SHA-256 polos frasa 55 bit | **Selesai v2.3.1** |
| 4–7 | Tinggi | lihat di bawah | **Selesai v2.3.3** |
| 8, 11, 12 | Sedang | lihat di bawah | **Selesai v2.3.4** |
| 9, 10 | Sedang | lihat di bawah | **Sebagian v2.3.4** (sisa: `'unsafe-inline'` diterima sebagai sisa risiko; kategori/jaringan plaintext ditunda) |
| 13 | Rendah | Dependensi rentan | **Selesai v2.3.5** (`npm audit fix` mogok → `npm update` 2 paket; hash lock Kontrak 1 diganti atas persetujuan) |
| 14 | Rendah | Tidak ada "ubah master password" | **Selesai v2.3.5** (`changeMasterPassword`, atomik; PIN/biometrik sesi direset; backup lama di penyimpanan dibuang) |
| 15 | Rendah | `clearAllVaultData` tak dipakai / melewatkan `LS_NETWORKS` | **Selesai v2.3.5** (dibungkus `wipeAllVaultData` + UI "Hapus semua data"; `storage.ts` tidak diubah) |
| 16 | Rendah | Pemborosan render | **Selesai v2.3.5** (throttle 1 dtk + selector sempit) |

## Tinggi (selesai di v2.3.3 — teks asli dipertahankan sebagai riwayat)

**4. Tombol "Vault baru" di layar kunci menimpa vault tanpa pemeriksaan/konfirmasi.**
`components/lock/LockScreen.tsx` ~baris 349 (`goPanel('setup')` → `SetupFlow` → `setupVault` di `LockScreen.tsx` ~baris 154).
`setupVault` menulis `vault_data`/`vault_meta` baru di atas yang lama. Siapa pun yang memegang perangkat yang terkunci (atau salah ketuk)
bisa menghapus vault berisi seed phrase secara permanen (kecuali ada backup). Perbaikan: bila `vault_data` sudah ada, sembunyikan tautan
atau wajibkan konfirmasi eksplisit berlapis (ketik kata tertentu / unduh backup dulu), dan jangan menimpa tanpa itu; tes untuk kedua jalur.

**5. Salin langsung ke clipboard tanpa pembersihan otomatis.**
`components/entries/DetailView.tsx:141` memanggil `navigator.clipboard.writeText` langsung, melewati `lib/clipboard.ts` yang
membersihkan clipboard setelah 30 dtk untuk data rahasia (seed phrase, password, kartu, CVV). Temuan serupa di
`components/ui/PasswordGenerator.tsx:77` (password hasil generator) dan `components/settings/BackupModal.tsx:234` (teks sinkronisasi;
periksa apakah berisi data sensitif). Perbaikan: pakai pembungkus `lib/clipboard.ts` (mode rahasia) di semua tempat; tes bahwa clipboard dikosongkan.

**6. Ekspor PDF berisi seluruh data dalam teks polos tanpa konfirmasi.**
`lib/exportPdf.ts`. Seed phrase, password, nomor kartu keluar ke berkas tak terenkripsi (yang ikut ke folder Unduhan, cloud sync, dll.).
Perbaikan: dialog peringatan eksplisit sebelum ekspor (+ opsi tanpa field rahasia / enkripsi PDF dengan password), dan peringatan menghapus berkas.

**7. Master password minimal hanya 6 karakter.**
`components/lock/SetupFlow.tsx:43` (`pw.length < 6`). Master password adalah satu-satunya penghalang offline terhadap penyalinan storage
(PBKDF2 ~700 ribu iterasi memperlambat, tidak menyelamatkan sandi lemah). Perbaikan: minimal 12 karakter (atau kekuatan minimal via
`PasswordStrengthMeter`), pesan jelas, tanpa memaksa pengguna lama (hanya vault baru); sesuaikan tes dan README.

## Sedang (belum dikerjakan)

**8. Normalisasi recovery phrase rapuh.** `lib/vaultService.ts` ~baris 71 (`setupVault`) dan ~245 (`recoverMasterPw`) hanya `trim().toLowerCase()`.
Spasi ganda, tab, atau newline (mis. tempel dari catatan) membuat frasa benar dianggap salah. Perbaikan: `split(/\s+/).join(' ')` di KEDUA sisi,
dan **harus tetap kompatibel** dengan frasa lama yang disimpan dengan normalisasi lama (coba bentuk lama sebagai cadangan). Jaga Kontrak 4.

**9. CSP/header keamanan hanya di `vercel.json`, dengan `script-src 'unsafe-inline'`.** `vercel.json` baris ~46. Tidak berlaku di hosting
lain/`next start`/lokal, dan `unsafe-inline` melemahkan perlindungan XSS (XSS = akses ke storage + memori). Berkas beku: perlu keputusan sadar
mengubah hash Kontrak 1. Pertimbangkan nonce/hash Next.js atau `headers()` di `next.config.js`.

**10. Metadata plaintext di localStorage.** Kategori kustom (`vault_cats`), jaringan crypto kustom (`vault_networks`), dan `hint` master
password di `vault_meta` tidak terenkripsi. Kategori/jaringan membocorkan "orang ini punya wallet X" dan hint bisa membantu menebak master password.
Perbaikan: pindahkan ke dalam payload terenkripsi (butuh migrasi data lama dan Kontrak 4), atau peringatkan di UI bahwa hint tidak boleh berisi bagian password.

**11. Seed phrase tidak otomatis disembunyikan; input kata tanpa `autoCorrect`; auto-lock hanya diperiksa saat tab kembali aktif.**
Tampilan seed (`components/entries/DetailView.tsx`, `EntryCard.tsx`, `EntryForm.tsx`) tidak punya timer sembunyi otomatis. Kolom kata di
form tidak diberi `autoCorrect="off" autoCapitalize="off" spellCheck={false}` (keyboard bisa belajar/menyimpan kata seed).
`components/shell/AutoLockManager.tsx`: pemeriksaan idle menyandarkan diri pada timer + `visibilitychange`; periksa bahwa timer tidak
tertahan saat tab di latar belakang dan kunci tetap berlaku.

**12. Service worker.** `public/sw.js:55` memakai `url.origin.startsWith(self.location.origin)` (cocok juga untuk `https://app.example.com.evil.tld`);
seharusnya `url.origin !== self.location.origin`. Precache hanya `/` dan manifest (`addAll` baris ~24, galat ditelan), jadi mode offline pertama
kali bisa gagal. Berkas beku kecuali `CACHE_VER`: perlu keputusan mengubah hash Kontrak 1.

### Keputusan pemilik (2026-12-15) untuk sisa #9 dan #10

- **#9:** `script-src 'unsafe-inline'` **diterima sebagai sisa risiko**. Header kini juga dikirim lewat `next.config.js` (v2.3.4).
- **#10:** pemindahan `vault_cats`/`vault_networks` ke payload terenkripsi **ditunda sebagai pekerjaan terpisah** (butuh migrasi dan Kontrak 4).
  Yang sudah selesai: peringatan hint tak-terenkripsi dan penolakan hint yang memuat password.

## Rendah (selesai di v2.3.5 — teks asli dipertahankan sebagai riwayat)

**13. Dependensi rentan** (`npm audit --omit=dev`): `source-map-js` (high, DoS event-loop) dan `baseline-browser-mapping` (moderate, DoS).
Perbaikan: `npm audit fix` lalu jalankan seluruh tes dan build; pastikan lockfile berubah minimal.

**14. Tidak ada fitur "ubah master password".** Pengguna yang master password-nya bocor/lemah harus membuat vault baru + impor manual.
Perbaikan: re-enkripsi `vault_data` dan `encMasterBySeed` (dan atur ulang PIN/biometrik sesi) dengan password baru, atomik (tulis semua atau tidak sama sekali).

**15. `clearAllVaultData` (`lib/storage.ts`) tidak dipakai di aplikasi dan tidak menghapus `LS_NETWORKS`.** Hanya dipakai tes. Berkas beku: jangan diubah
tanpa keputusan Kontrak 1; alternatif: hapus pemakaiannya atau bungkus di lapisan lain. Sebaiknya "reset/hapus semua data" yang andal ada di UI.

**16. Performa/pemborosan render.** `components/shell/AutoLockManager.tsx` memperbarui store (`lastActivityAt`) pada setiap `mousemove`
(baris ~39–42; perlu throttle) dan `app/page.tsx:21` berlangganan seluruh store (`useAppStore()` tanpa selector) sehingga setiap pembaruan
me-render ulang halaman. Perbaikan: throttle ~1 dtk dan selector sempit.

## Catatan untuk yang mengerjakan

- Kerjakan per kategori, satu commit per temuan bila memungkinkan, tes (termasuk tes regresi yang gagal sebelum perbaikan) dulu.
- Verifikasi di browser nyata (Playwright/Chromium sudah terpasang) untuk alur UI: build produksi (`npm run build`, `npx next start`).
- Naikkan versi bila perilaku berubah: `lib/constants.ts`, `package.json`, `package-lock.json` (2 field root), `npm run sw-version`,
  `AttributionPanel.test.tsx`; catat di `CHANGELOG.md` dan `README.md`.
- Jangan membuat PR kecuali diminta. Jangan memperluas lingkup ke kategori lain dalam satu chat.
