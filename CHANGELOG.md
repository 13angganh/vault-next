# Changelog

Format: terbaru di atas. Versi mengikuti `lib/constants.ts` (`APP_VERSION`) dan `package.json`.
Mulai v2.0.0 changelog dipisah dari `README.md` (sebelumnya menumpuk 1.400 baris di README).

---

## v2.5.2 — Next.js 16.4.6 → 16.5.3 (2026-12-22)

**PATCH (pemeliharaan).** Permintaan pemilik: "update next.js ke versi terbaru latest stable". Versi stabil terbaru npm saat ini 16.5.3
(`latest`; `rc`/`preview`/`canary` tidak dipakai). Tanpa perubahan kode aplikasi, data, kripto, daftar kunci penyimpanan, atau format backup.

### Yang berubah
- `package.json`: hanya `next` `16.4.6` → `16.5.3` dan `eslint-config-next` `^16.4.6` → `^16.5.3`. React 19.2.4, TypeScript 5.9.3, ESLint 9.39
  memenuhi peer dependency Next 16.5.3 (`react ^19`, `typescript <6.1`, `eslint >=9`, Node ≥ 20.9) sehingga TIDAK ikut dinaikkan.
- `package-lock.json`: keluarga Next (`next`, `@next/*`, `@swc/helpers`, `eslint-config-next`), paket baru **`@next/safe-image-optimization*`**
  (biner opsional per platform yang kini disertakan Next 16.5; aplikasi tidak memakai `next/image`), serta patch transitif yang ikut
  terselesaikan: `sharp` 0.35.5 → 0.35.6 dan biner pendampingnya, `@emnapi/runtime`, `fastq`. `npm audit`: 0 kerentanan. Di lingkungan ini
  npm 10 macet pada bug `edgesOut` (seperti v2.5.0), jadi pemasangan memakai npm 11.

### Diperiksa (panduan bawaan `node_modules/next/dist/docs`)
- Catatan 16.5 yang menyentuh proyek: `experimental.lockDistDir` dihapus (tidak dipakai; `next.config.js` hanya `optimizePackageImports`),
  `turbopackGc` aktif bawaan, `next dev` menyinkronkan blok aturan agen di `AGENTS.md` setiap start (berkas itu sudah ter-commit).
  Tanpa API yang berubah untuk kode kita; tanpa codemod yang perlu dijalankan.
- Struktur dokumentasi bawaan berubah (`docs/01-app/…` → `docs/app/…`); teks `AGENTS.md` tetap benar (`node_modules/next/dist/docs/`).
- `next build`: tanpa peringatan atau deprecation baru; kompilasi Turbopack lebih cepat (6,1 → 4,3 dtk).

### Kontrak & tes
- Kontrak 1 (diperbarui secara sadar, alasan tertulis di tes): hash baseline `package-lock.json`, versi `next`/`eslint-config-next` yang dikunci.
  Hash `package.json` setelah versi Next dibatalkan tetap identik dengan v1.11.0 (tidak ada dependensi lain yang berubah).
- Typecheck, lint, 1560 tes lulus; build produksi dan alur end-to-end diuji ulang di browser (lihat bawah).

---

## v2.5.1 — Kerapian tata letak Pengaturan & Kelola kategori (2026-12-21)

**PATCH (tampilan).** Menindaklanjuti laporan pengguna setelah v2.5.0: panel **Frasa pemulihan** dan **Ubah master password** tidak
rapi (terutama tombol konfirmasi di bawah) dan **Kelola kategori** bagian Custom "harus digeser dulu agar tombolnya terlihat". Seluruh
masalah diukur dulu di browser sungguhan (layar 320/360/412/1280 px), baru diperbaiki; data, kripto, daftar kunci penyimpanan, dan format
backup TIDAK berubah.

### Akar masalah (terukur)
- **Tombol konfirmasi setengah lebar & di ujung isi yang panjang.** Tombol tunggal berada di `.pin-settings__form-actions` (grid 2 kolom):
  154px dari baris 318px. Di "Ubah master password" isi setinggi 1040px dalam sheet 509px, jadi tombolnya baru terlihat setelah menggulir.
  Panel lain (PIN, Hapus data, CSV, Kelola kategori) menaruh aksi di tempat, lebar, dan urutan yang berbeda-beda.
- **Kelola kategori melebihi layar.** Kolom grid daftar bertipe `auto` melebar mengikuti teks tanpa-bungkus (min-content) nama kategori
  kustom: baris **502px di layar 360px**, sehingga tombol Edit/Hapus ada di luar layar. Selain itu "Tambah Kategori" `position: sticky`
  melayang menimpa baris, dan nama kategori bawaan terpotong ("So…", "Ga…", "Cry…", "Cat…") karena lencana "Default" + 2 tombol.
- **Gaya PIN bocor.** `.pin-settings .input.mono` (huruf 22px, renggang, rata tengah, tinggi 58px) ikut mengenai kolom frasa pemulihan.
- **Checkbox melebar.** `input { width: 100% }` global ikut mengenai checkbox: kotak selebar baris dan teks labelnya terdorong ke kanan
  (Ubah master password dan kotak "Sertakan petunjuk" di Backup).
- **Peringatan konsol** `Unrecognized feature: 'bluetooth'` dari header `Permissions-Policy` v2.5.0 (kesalahan saya).

### Perubahan
- **Satu pola baris aksi untuk semua sheet Pengaturan** (`PanelSheet` + `PanelFooter`, `.ps-footer`): menempel di bawah sheet di luar area gulir
  (selalu terlihat), `[sekunder | utama]` berkolom 1 : 1,4, satu tombol = selebar penuh, tinggi tombol 52px, aman untuk safe-area. Dipakai:
  Ubah master password (kini ada Batal), Frasa pemulihan (semua langkah), Hapus semua data (kini ada Batal; "Hapus Semua"), PIN (semua mode),
  Impor CSV, kuis frasa. Di luar sheet (mis. `SessionPinPrompt`) aksi dirender inline dengan kelas yang sama. `.pin-settings__form-actions`
  dan `.cat-manager-form__actions` dihapus.
- **Frasa pemulihan** dibangun ulang dengan pola `.pin-settings` yang sama dengan panel lain (dulu kelas layar-kunci `setup-panel`):
  jarak, label, galat, dan pesan sukses seragam.
- **Ubah master password**: kolom frasa `.input--phrase` (monospasi biasa, rata kiri), checkbox `.rp-ack`, jarak antar kolom satu sumber
  (gap grid, bukan margin ditambah gap), label tombol "Ubah Password".
- **Kelola kategori**: kolom grid `minmax(0,1fr)`; baris kustom dua lapis di layar ≤ 520px (nama di atas, empat tombol sama lebar di
  bawah); lencana "Default" disembunyikan di ≤ 400px; "Tambah Kategori" dan aksi form/editor field pindah ke `.cat-manager__footer`
  (menempel, pola yang sama).
- **Dialog Verifikasi ulang** memakai pola aksi yang sama (varian `primary`, "Sidik jari" selebar penuh di atas).
- **Akar checkbox**: `ui.css` membatalkan `width: 100%` untuk checkbox/radio. **Backup**: label tombol panjang boleh membungkus.
- **Layar 320px**: padding footer/tombol dirapatkan sehingga semua label tombol tetap satu baris.
- **Header**: `bluetooth=()` dibuang dari `Permissions-Policy` (`next.config.js`, `vercel.json`; hash Kontrak 1 diperbarui dengan alasan).

### Tes
- Baru: `panelLayout.test.ts` (kontrak CSS/struktur: footer seragam, tombol tunggal selebar penuh, gaya PIN tidak bocor, grid kategori,
  checkbox), `panelActions.test.tsx` (aksi di footer lewat SettingsView, Batal menutup tanpa mengubah apa pun, tiap langkah frasa),
  tambahan di `PanelSheet.test.tsx`. Label diperbarui: "Ubah Password", "Hapus Semua".
- Verifikasi browser (Playwright, 4 ukuran layar): footer selalu terlihat, tak ada luapan horizontal, tak ada label tombol membungkus/terpotong
  pada 320 px, baris kategori kustom 328px di layar 360px (dulu 502px).

---

## v2.5.0 — Perbaikan seluruh temuan audit v2.4.0 (2026-12-21)

**MINOR (keamanan).** Menutup temuan #17–#33 di `AUDIT-v2.4.0.md` (fokus seed phrase & data penting). Format kripto
(`lib/crypto.ts`), daftar 19 kunci penyimpanan, dan format backup `.vault` TIDAK berubah; frasa pemulihan 5 kata lama tetap
memulihkan. Tanpa dependensi baru. Berkas beku yang diubah secara sadar (hash Kontrak 1 diperbarui, lihat bawah): `public/sw.js`,
`next.config.js`, `vercel.json`, `package-lock.json`.

### Tinggi
- **#17 Pembaruan aplikasi atas persetujuan.** `public/sw.js`: navigasi cache-first (halaman versi terpasang; network hanya bila belum
  ada di cache) dan TIDAK `skipWaiting` saat install. `public/sw-register.js` tidak lagi mengirim `SKIP_WAITING` otomatis; aplikasi
  menerima event `vault-sw-waiting` dan menampilkan **banner "Versi baru tersedia (vX.Y.Z)"** (`components/common/UpdateBanner.tsx`,
  versi ditanyakan ke SW lewat pesan `GET_VERSION`) di layar kunci maupun di dalam aplikasi; baru setelah pengguna menekan
  **Perbarui** versi baru dijalankan. **ID build** (commit) tampil di kaki Pengaturan (`NEXT_PUBLIC_BUILD_ID` dari `next.config.js`).
  2FA GitHub/Vercel dan proteksi deploy diatur pemilik proyek.
- **#18 Verifikasi ulang untuk aksi sensitif** (`lib/reauth.ts`, `components/lock/ReauthDialog.tsx`): master password, PIN sesi,
  atau sidik jari; berlaku 60 dtk; dihapus saat lock. Wajib untuk: menampilkan seed (kartu & detail), membuka kata seed tersimpan di
  form Edit, unduh backup `.vault`, teks sinkron, dan PDF lengkap. Percobaan salah memakai penghitung & lockout layar kunci (5× → 5
  menit) — termasuk modal **Buka Entri** yang dulu tanpa batas. Opsi auto-lock **"Nonaktif" dihapus** (maks 1 jam; nilai lama 0 → 1 jam).
- **#19 Kehilangan data.** `navigator.storage.persist()` setiap unlock (`lib/storagePersistence.ts`); status penyimpanan permanen,
  backup terakhir, dan peringatan tab Safari iOS di Kesehatan password; peringatan iOS juga di layar kunci. Pengingat backup tetap muncul
  (maks sekali sehari) bila vault berisi entri tetapi BELUM PERNAH dibackup, walau pengingat "Nonaktif". PDF tanpa data rahasia tidak lagi
  dihitung sebagai backup.

### Sedang
- **#20 Frasa pemulihan 12 kata** (132 bit; dulu 5 kata/55 bit) untuk vault baru. **Pengaturan → Frasa pemulihan**: buat frasa 12 kata
  baru cukup dengan master password — tanpa vault baru, tanpa frasa lama, isi vault & master password tidak berubah
  (`regenerateRecoveryPhrase`, atomik). Frasa lama tidak berlaku lagi setelahnya.
- **#21 Kebijakan master password** (`lib/masterPasswordPolicy.ts`): selain ≥ 12 karakter, tolak kata umum (+ angka/simbol), urutan
  (abcdef/123456/qwerty), karakter berulang, dan kurang beragam (kecuali frasa sandi ≥ 16 karakter/3 kata atau ≥ 20 karakter). Berlaku
  untuk vault baru dan ubah master password; vault lama tidak dipaksa.
- **#22** Kolom master password tidak lagi mengundang password manager browser (`autoComplete="off"` + atribut abaikan 1Password/
  LastPass/Bitwarden) + catatan di setup.
- **#23** `<html translate="no">` + `<meta name="google" content="notranslate">`.
- **#24** Kolom kata seed tersamar (`type="password"` → keyboard incognito) dengan tombol tampilkan; mode Teks dianggap menampilkan.
  Pemeriksaan **BIP-39** (daftar kata + checksum, `lib/bip39.ts`) sebagai peringatan, tidak memblokir.
- **#25** Kategori & jaringan kustom hanya di payload terenkripsi: `vault_cats`/`vault_networks` tidak lagi dibaca/ditulis; salinan polos
  lama digabung ke vault lalu dihapus saat unlock (`migrateLegacyPlaintextMetadata`; dipertahankan bila penyimpanan gagal). Petunjuk
  password tidak lagi ikut amplop berkas `.vault` kecuali dicentang (kunci `hint` tetap ada, string kosong — Kontrak 3).
- **#26** Sesi PIN & sidik jari di memori kedaluwarsa 12 jam setelah dibuat (`QUICK_UNLOCK_MAX_AGE_MS`); **Pengaturan → Kunci penuh
  sekarang** membuang keduanya.

### Rendah
- **#27** Catatan passkey tersinkron (akun Google/Apple) saat mengaktifkan sidik jari permanen. `residentKey` tetap `preferred`.
- **#28** Impor/sinkron mempertahankan meta (petunjuk + frasa pemulihan) milik vault yang terbuka.
- **#29** Kuis 3 kata acak sebelum frasa pemulihan dipakai (setup & frasa baru); menyalin frasa/seed meminta konfirmasi peringatan
  riwayat clipboard.
- **#30** `vault_bkp_data` tidak ditulis lagi; sisa lama dibuang saat aplikasi dimuat.
- **#31** CSP tanpa Google Fonts + `worker-src`/`manifest-src`; `Permissions-Policy` dan `Cross-Origin-Opener-Policy`; `sw-register.js`
  juga tanpa cache di `next.config.js`.
- **#32** Halaman dikaburkan seketika saat aplikasi ke latar (kelas `privacy-shield` pada `<html>`) dan password/seed yang tampil
  disembunyikan; saat jendela kehilangan fokus dikaburkan bila ada rahasia yang tampil.
- **#33** `npm audit`: 0 kerentanan (produksi dan pengembangan). Dinaikkan di dalam rentang `package.json` yang sudah ada (package.json
  tidak berubah selain `version`): `semver` 7.8.6/6.3.2, `vitest`/`@vitest/ui` 4.1.12, `vite` 8.4.5, `tsx`, `esbuild`, `@babel/core`,
  `@typescript-eslint/*`, `brace-expansion`, `minimatch`, `cross-spawn`, `js-yaml`, `undici`, `zod`, `fflate`. `npm audit fix`/`npm update`
  (npm 10) mogok (`edgesOut`), jadi sebagian di-resolve dengan npm 11.

### Kontrak & tes
- Kontrak 1: hash `public/sw.js`, `next.config.js`, `vercel.json`, dan baseline `package-lock.json` diganti secara sadar (alasan di atas).
- Kontrak 3: amplop backup tetap `format, hint, data, count, exportedAt`; `hint` default string kosong.
- Kontrak 5: frasa vault baru 12 kata (dulu 5); enkripsi `encMasterBySeed` tidak berubah.
- Tes baru: `auditV250Quick`, `regenerateRecoveryPhrase`, `reauthAndSessions`, `masterPasswordPolicy`, `bip39`,
  `legacyMetadataMigration`, `ReauthDialog`, `RecoveryPhrasePanel`, `UpdateBanner`, tambahan di `serviceWorker`, `securityHeaders`,
  `SetupFlow`, `EntryCard`, `EntryForm`, `vaultListUnlock`, `AutoLockManager`, `BackupModalPdf`.

### Tidak dikerjakan (keputusan)
- Argon2id menggantikan PBKDF2: butuh dependensi WASM baru (bertentangan dengan #17 dan kontrak "tanpa dependensi baru") dan migrasi
  format kripto; ditunda. `script-src 'unsafe-inline'` tetap sisa risiko yang sudah diterima (#9).

---

## v2.4.0 — Sidik jari permanen (WebAuthn PRF) (2026-12-15)

**MINOR (fitur).** Sebelumnya sidik jari hanya aktif selama halaman terbuka: master password di memori (`lib/bioSession.ts`) hilang saat
aplikasi ditutup/dimuat ulang — disengaja (temuan kritis #1 v2.3.1: master password di disk membuat enkripsi tak berarti). Kini, di
perangkat yang mendukung **WebAuthn PRF extension**, setelah aplikasi ditutup lalu dibuka lagi cukup satu sentuhan sidik jari — tanpa
mengetik master password atau frasa pemulihan. **PIN tidak berubah** (tetap hanya sesi). Skema `VaultEntry`, kripto (`lib/crypto.ts`),
format `vault_data`/`vault_meta`/backup `.vault`, dan daftar 19 kunci penyimpanan TIDAK berubah; tanpa dependensi baru; tanpa mengubah
berkas beku (hash Kontrak 1 tidak berubah; `public/sw.js` hanya baris `CACHE_VER` lewat `npm run sw-version`).

### Cara kerja
- Chip keamanan perangkat menghasilkan rahasia 32 byte dari sidik jari + credential. Rahasia itu tidak pernah keluar dari perangkat dan
  **tidak pernah disimpan** (hanya variabel lokal selama satu enkripsi/dekripsi, lalu di-nol-kan; bukan storage, memori global, state
  React, atau log). Master password dienkripsi **AES-256-GCM** dengan kunci **HKDF-SHA-256**(rahasia, salt kosong, info
  `aurum-vault/bio-prf/v2`); IV acak 12 byte per enkripsi; additionalData = `"aurum-vault|v2|" + credentialId` (blob terikat pada credential).
- Blob disimpan di kunci lama `vault_bio_sess` (konstanta `LS_BIO_SESSION`; **kunci baru dilarang** Kontrak 2):
  `{"v":2,"salt":"<b64 32 byte>","iv":"<b64 12 byte>","ct":"<b64 ciphertext+tag>","cred":"<b64 credentialId>"}`. `salt` = masukan PRF
  (`prf.eval.first`). Master password tidak pernah ditulis polos/base64/XOR atau dienkripsi dengan kunci yang juga tersimpan.
- Modul baru **`lib/bioPrf.ts`** (memakai `crypto.subtle` langsung karena `lib/crypto.ts` beku): `isPrfBlob`, `readPrfBlob`, `hasPrfBlob`,
  `removePrfBlob`, `sealMasterPassword` (satu get PRF + tulis blob), `openMasterPassword` (satu get PRF + dekripsi), kripto murni
  `encryptPrfBlob`/`decryptPrfBlob`, dan galat khusus `BioPrfDecryptError` / `BioPrfUnavailableError` / `BioPrfNoBlobError` (dekripsi
  yang gagal tidak pernah mengembalikan string kosong).

### Perubahan
- **Registrasi** (Pengaturan → Sidik jari): `create` membawa `extensions:{prf:{}}`. Hanya `prf.enabled === true` yang dianggap didukung;
  lalu SATU get PRF tambahan (sentuhan kedua — `results.first` dari `create` tidak diandalkan) menulis blob. Selain itu: tanpa blob,
  alur v2.3.5 (sesi di memori) utuh, pesan netral: "Sidik jari aktif selama aplikasi terbuka. Perangkat ini belum mendukung login
  sidik jari setelah aplikasi ditutup." Mode permanen: "Sidik jari aktif. Anda bisa masuk dengan sidik jari setelah aplikasi ditutup
  dan dibuka lagi." Bila sentuhan PRF dibatalkan, credential tetap terdaftar dan "Coba Lagi" hanya mengulang penyegelan.
- **Login** (`BiometricHintModal`, `LockScreen`): (a) ada sesi memori → dipakai seperti sebelumnya, TANPA PRF; (b) tanpa sesi memori tetapi ada
  blob v2 → satu sentuhan PRF, hasilnya dibuka lewat jalur unlock yang sama lalu `setBioSession` (kunci otomatis berikutnya di halaman itu
  tak meminta PRF lagi); (c) tidak ada keduanya → "Sesi biometrik belum aktif…". Tombol sidik jari (`ls2-bio`) tetap satu-satunya pemicu —
  tidak ada sentuhan otomatis saat layar kunci muncul — dan tampil walau tidak ada sesi memori bila ada blob. Hasil dekripsi yang GAGAL
  membuka vault (blob usang) → blob dibuang, "Sidik jari perlu diaktifkan ulang. Masuk dengan master password.", hitungan percobaan
  tidak bertambah. PRF dibatalkan/gagal → pesan galat yang sudah ada, blob tidak dihapus.
- **Aktivasi untuk pengguna lama** (`PrfActivationPrompt`, dipasang di `AppShell`): setelah vault terbuka, bila sidik jari terdaftar tetapi belum
  ada blob v2 dan PRF belum terbukti tidak didukung, tampil SATU kali per halaman "Aktifkan sidik jari permanen". "Aktifkan" (gestur pengguna)
  menjalankan `sealMasterPassword`; "Nanti" menunda sampai halaman dimuat ulang (variabel modul, tidak dipersist). Pendaftaran lama tanpa
  hasil PRF → "Perangkat ini belum mendukung sidik jari permanen untuk pendaftaran lama. Hapus sidik jari di Pengaturan lalu daftarkan ulang."
  dan tidak ditanya lagi di halaman itu.
- **Siklus hidup blob:** `changeMasterPassword` membuang blob (berisi password lama; sesi memori diganti password baru; prompt aktivasi muncul
  lagi); "Hapus registrasi sidik jari" membuang blob + credId + flag + sesi memori; `wipeAllVaultData`/`clearAllVaultData` membuang blob.
- **`purgeLegacySessionSecrets`** (dipanggil `lock()` dan `scrubLegacySecrets` saat aplikasi dimuat) kini menghapus `vault_bio_sess` HANYA bila
  isinya BUKAN blob v2 yang sah (JSON object, `v === 2`, `salt`/`iv`/`ct`/`cred` bertipe string); sisa format XOR lama, string acak, dan blob
  rusak tetap dibuang dan tidak pernah membuat crash. `sessionStorage[vault_ss_mpw]` tetap selalu dibuang.
- **Pengaturan:** baris Sidik jari menampilkan "Aktif permanen" (blob v2 ada) atau "Aktif selama sesi" (hanya terdaftar).

### Perubahan perilaku
- `vault_bio_sess` yang di v2.3.1–v2.3.5 selalu dibuang kini dapat berisi blob v2 yang sengaja DIPERTAHANKAN (termasuk saat vault dikunci).
- Di perangkat yang mendukung PRF, pengguna lama ditawari mengaktifkan sidik jari permanen setelah login; tanpa dukungan PRF perilaku v2.3.5 tetap.

### Batas yang masih ada (jujur)
- **Dukungan PRF bergantung perangkat, OS, dan browser.** Tanpa itu aplikasi kembali ke sesi-memori v2.3.5. Pada perangkat yang tidak mendukung
  PRF, prompt aktivasi tampil lagi setiap halaman dimuat sampai pengguna menekan "Aktifkan" lalu mendapat pesan tidak didukung (status itu sengaja
  tidak dipersist: kunci penyimpanan baru dilarang).
- **Passkey yang disinkronkan ke akun cloud** (iCloud Keychain, Google Password Manager, dll.) berarti rahasia PRF juga tersedia di perangkat lain pada
  akun itu; keamanan blob lalu setara dengan akun cloud + sidik jari/PIN perangkat tersebut.
- **Malware yang berjalan di halaman yang sedang terbuka** tidak tercakup (master password ada di memori halaman saat vault terbuka; skrip juga
  dapat memicu sentuhan sidik jari saat pengguna menyetujui).
- Kunci blob hanya setara kekuatan rahasia PRF + pengamanan perangkat; master password lemah tetap lemah bagi yang menyalin `vault_data`.
- Belum diuji di perangkat nyata (Android/iOS, sensor sungguhan) — hanya authenticator virtual Chromium dan tes unit; lihat Pengujian.

### Pengujian
- Dibuat gagal lebih dulu, lalu implementasi. Tes baru (97): `bioPrf` (27: round trip, tidak ada rahasia di storage, kegagalan dekripsi — bit ciphertext/IV/
  cred/salt/rahasia PRF lain, AAD, PRF tidak tersedia), `bioPrfPurge` (33: purge/scrub/`lock()`), `bioPrfLifecycle` (5), `LockScreenPrf` (11: urutan (a)/(b)/(c),
  blob usang, pembatalan), `BiometricPrfRegister` (7), `PrfActivationPrompt` (10), `SettingsViewPrf` (4). Authenticator palsu
  (`lib/__tests__/helpers/mockAuthenticator.ts`) deterministik (HMAC rahasia-perangkat + credId + salt) dan menolak credId/salt yang berbeda.
- Mutasi yang terdeteksi: master password ditulis polos, keluaran PRF disimpan, AAD dihapus di kedua sisi, purge menghapus blob v2, `changeMasterPassword`
  tidak menghapus blob.
- Browser nyata: Chromium 158 + CDP `WebAuthn.addVirtualAuthenticator` (`hasPrf`, `hasUserVerification`, `isUserVerified`, presence otomatis,
  `ctap2`, `internal`) pada build produksi (`next start`): 31 pemeriksaan lulus, termasuk skenario fallback tanpa PRF; tanpa galat konsol.
- Total: 81 berkas / 1454 tes (sebelumnya 74 / 1357); Kontrak 1, 2, dan 4 `dataCompat.test.ts` tetap lulus tanpa mengubah daftar kunci atau hash.

---

## v2.3.5 — Temuan rendah #13–#16 (2026-12-15)

**PATCH (keamanan + perawatan).** Mengerjakan temuan **rendah #13–#16** dari `AUDIT-v2.3.0.md`; tes regresi gagal lebih dulu, satu commit per
temuan. Skema `VaultEntry`, kripto (`lib/crypto.ts`), kunci penyimpanan, dan format backup `.vault` TIDAK berubah; tanpa dependensi baru
(`package.json` tidak berubah). `lib/storage.ts` dan berkas beku lain tidak disentuh.

**Keputusan sadar mengubah hash Kontrak 1 (disetujui pemilik):** hanya baseline `package-lock.json` di `lib/__tests__/dataCompat.test.ts`
(temuan #13). Hash lama: `55893dac…b8857`; hash baru: `10518f8d…74f87`.

### Diperbaiki
- **#13 Dependensi rentan.** `source-map-js` 1.2.1 → 1.3.0 (GHSA-68fv-2mgg-jv7q, high) dan `baseline-browser-mapping` 2.10.25 → 2.11.44
  (GHSA-w5vr-8v7q-w6rv, moderate); keduanya transitif, di dalam rentang semver yang ada. `npm audit fix` gagal dengan galat internal npm 10.9.9
  (`Cannot read properties of null (reading 'edgesOut')`), jadi dipakai `npm update source-map-js baseline-browser-mapping --package-lock-only`
  → hanya 2 entri lock yang berubah. `npm audit --omit=dev`: 0 kerentanan. Tes baru `dependencyAudit.test.ts` mengunci versi minimum.
- **#14 Ubah master password** (Pengaturan → Keamanan → "Ubah master password"). `changeMasterPassword()` di `lib/vaultService.ts`:
  memverifikasi password lama dengan mendekripsi `vault_data`; bila vault punya frasa pemulihan, frasa WAJIB dimasukkan (terbukti benar dan
  memang menyimpan password lama) lalu `encMasterBySeed` dienkripsi ulang — atau pengguna yang kehilangan frasa memilih membuang pemulihan;
  seluruh payload + `vault_meta` dienkripsi ulang, dan hasilnya diuji buka dengan password baru SEBELUM penyimpanan disentuh. **Atomik:**
  dua penulisan (`vault_data`, `vault_meta`); bila yang kedua gagal (mis. kuota), yang pertama dikembalikan persis → vault lama tetap terbuka.
  Sesudahnya: PIN sesi dibuang (penanda preferensi dipertahankan agar PIN bisa dibuat lagi), sesi sidik jari di memori diganti password baru
  (atau dikosongkan bila sidik jari tak terdaftar), dan **salinan backup terakhir di penyimpanan (`vault_bkp_data` + penanda waktu) dibuang**
  karena masih terenkripsi password lama — kalau tidak, password yang bocor tetap membuka seluruh isi vault lewat salinan itu. Password baru
  ≥ 12 karakter, berbeda dari yang lama; petunjuk tak boleh memuat password. `MIN_MASTER_PW_LENGTH` dipindah ke `lib/constants.ts`
  (`SetupFlow` tetap mengekspornya).
- **#15 `clearAllVaultData` tidak dipakai dan melewatkan `vault_networks`.** Berkas `lib/storage.ts` beku, jadi dibungkus di lapisan layanan:
  `wipeAllVaultData()` memanggilnya lalu menghapus `LS_NETWORKS`, PIN sesi + penanda, sesi biometrik, dan sisa rahasia lama (tema
  dipertahankan). UI: baris "Hapus semua data" (Pengaturan → Data & cadangan) → panel peringatan + anjuran backup + konfirmasi ketik
  **HAPUS**, lalu halaman dimuat ulang. Tes penjaga memeriksa SEMUA konstanta `LS_`/`SS_` di `storage.ts`, sehingga kunci baru yang lupa
  dihapus membuat tes gagal.
- **#16 Pemborosan render.** `AutoLockManager` kini mencatat aktivitas paling sering sekali per 1 dtk (`ACTIVITY_THROTTLE_MS`; aktivitas pertama
  langsung) — sebelumnya satu pembaruan store per `mousemove`/`scroll`. `app/page.tsx` hanya berlangganan `isUnlocked` (aksi dibaca lewat
  `useAppStore.getState()`), jadi pembaruan store lain tidak lagi me-render ulang `LockScreen`/`AppShell`.

### Batas yang diketahui / tidak dikerjakan
- Berkas `.vault` yang pernah diunduh tetap dienkripsi dengan password LAMA dan tidak terjangkau aplikasi: setelah mengubah password,
  buat backup baru dan hapus yang lama. Salinan sinkron teks yang pernah dibagikan sama.
- Mengubah password tidak membuat frasa pemulihan baru; frasa yang sama tetap berlaku (kini menghasilkan password baru). Pengguna yang
  membuang pemulihan tidak punya jalur frasa lagi (belum ada fitur "buat frasa pemulihan" setelah setup).
- Temuan #9 (`'unsafe-inline'`) diterima sebagai sisa risiko dan #10 (kategori/jaringan plaintext) ditunda — tidak berubah.

### Pengujian
- Tes baru: `changeMasterPassword` (15, termasuk atomik dan vault lama tetap terbuka), `ChangeMasterPasswordPanel` (11), `wipeAllVaultData` (4),
  `WipeDataPanel` (4), `AutoLockThrottle` (4), `app/page` (3), `dependencyAudit` (2).

---

## v2.3.4 — Temuan sedang #8–#12 (2026-12-15)

**PATCH (keamanan).** Mengerjakan temuan **sedang #8–#12** dari `AUDIT-v2.3.0.md`, tes gagal lebih dulu. Skema, kripto, kunci
penyimpanan, dan format backup TIDAK berubah; tanpa dependensi baru.

**Keputusan sadar mengubah hash Kontrak 1 (disetujui pemilik):** `next.config.js` (menambah `headers()`, temuan #9) dan `public/sw.js`
(temuan #12). `vercel.json` tidak diubah. Hash baru di `lib/__tests__/dataCompat.test.ts`.

### Diperbaiki
- **#8 Normalisasi recovery phrase.** `normalizeRecoveryPhrase` (huruf kecil + `split(/\s+/)` → satu spasi) dipakai di `setupVault` DAN
  `recoverMasterPw`. Frasa lama (dienkripsi dengan `trim().toLowerCase()`) tetap pulih: bentuk lama dicoba sebagai cadangan.
- **#9 Header keamanan.** CSP, nosniff, DENY, Referrer-Policy kini juga dikirim lewat `headers()` di `next.config.js` (berlaku di `next start`,
  hosting lain, lokal), identik dengan `vercel.json` (dijaga `securityHeaders.test.ts`). **Belum selesai:** `script-src 'unsafe-inline'`
  masih ada — halaman statis Next memakai skrip inline hidrasi; menghapusnya butuh hash per-build atau render dinamis ber-nonce
  (butuh keputusan terpisah).
- **#10 Metadata plaintext (sebagian).** Petunjuk password kini diberi peringatan "disimpan tanpa enkripsi" dan DITOLAK bila memuat master
  password. **Belum:** `vault_cats`/`vault_networks` tetap plaintext di localStorage — memindahkannya butuh migrasi dan mengubah
  alur muat sebelum unlock (risiko kehilangan data bila auto-simpan mati); perlu keputusan terpisah.
- **#11 Seed & auto-lock.** Seed yang ditampilkan disembunyikan otomatis setelah 30 dtk dan seketika saat tab ke latar belakang; kolom
  kata per-kata mematikan `autoCorrect`/`autoCapitalize`; idle diperiksa ulang lewat jam dinding saat `focus`/`pageshow`/tab kembali
  sehingga auto-lock tetap berlaku walau timer tertahan.
- **#12 Service worker.** Cek origin kini `!==` (sebelumnya `startsWith`, cocok untuk `app.example.com.evil.tld`). Precache per-aset
  (satu gagal tidak membatalkan lainnya) dan aset `/_next/static` yang dirujuk `/` ikut di-cache untuk mode offline pertama kali.

---

## v2.3.3 — Temuan tinggi #4–#7: Vault baru, clipboard, ekspor PDF, master password (2026-12-15)

**PATCH (keamanan).** Mengerjakan temuan **tinggi #4–#7** dari `AUDIT-v2.3.0.md`. Skema `VaultEntry`, kripto (`lib/crypto.ts`), kunci
penyimpanan, dan format backup `.vault` TIDAK berubah; tanpa dependensi baru. Berkas beku tidak disentuh.

### Diperbaiki
- **#4 "Vault baru" menimpa vault tanpa konfirmasi.** Di layar kunci, tautan itu langsung membuka pembuatan vault dan `setupVault` menulis
  di atas `vault_data`/`vault_meta` — siapa pun yang memegang perangkat (atau salah ketuk) bisa menghapus vault berisi seed phrase.
  Kini, bila sudah ada vault, tautan membuka panel konfirmasi: harus mengetik **HAPUS** (huruf besar/kecil dan spasi tepi diabaikan) sebelum
  alur pembuatan terbuka; "Kembali ke login" membatalkan dan konfirmasi tidak "diingat". Lapis kedua: `handleSetupComplete` menolak
  menulis bila vault ada dan konfirmasi belum diberikan. Perangkat tanpa vault tidak berubah (langsung ke pembuatan).
- **#5 Salin ke clipboard tanpa pembersihan.** `DetailView` (password, PIN/CVV/nomor kartu, password wallet/Wi-Fi, seed phrase) dan
  `PasswordGenerator` memanggil `navigator.clipboard.writeText` langsung sehingga melewati `lib/clipboard.ts`. Kini keduanya memakai
  `copyToClipboard` (rahasia → dikosongkan setelah 30 dtk; username/URL/dst. tidak). Teks sinkron (`BackupModal`) adalah backup TERENKRIPSI,
  jadi tidak ditandai rahasia, tetapi disalin lewat pembungkus agar tidak terhapus oleh jadwal pembersihan milik salinan rahasia sebelumnya.
  Kegagalan menulis clipboard kini tidak lagi menjadi penolakan Promise tak tertangani di ketiga tempat.
- **#6 Ekspor PDF berisi semua data polos tanpa konfirmasi.** Tombol "Export PDF" kini dua: **"Export PDF (tanpa data rahasia)"** (langsung;
  tanpa password, PIN/CVV/nomor kartu, password wallet/Wi-Fi, seed phrase, kode cadangan, dan field rahasia kustom — alamat wallet,
  username, URL, catatan, nomor rekening tetap) dan **"Export PDF lengkap (tidak terenkripsi)"** yang wajib melewati dialog peringatan
  (isi polos, masuk Unduhan/cloud sync, hapus berkas setelah dipakai, saran memakai `.vault`). Sampul PDF mencatat mode dan mengingatkan
  menghapus berkas. `exportVaultPdf({ excludeSecrets })` dan `entryPdfPairs(e, defs, excludeSecrets)` baru.
- **#7 Master password minimal hanya 6 karakter.** Vault BARU kini wajib ≥ **12 karakter** (`MIN_MASTER_PW_LENGTH` di `SetupFlow`).
  Vault lama dengan password lebih pendek tetap terbuka normal (tidak ada pemeriksaan di jalur unlock; tidak ada fitur ganti password).

### Batas yang diketahui / tidak dikerjakan
- **PDF tetap TIDAK terenkripsi** pada mode lengkap: `pdf-lib` tidak mendukung enkripsi dan menambah dependensi bertentangan dengan kontrak
  "tanpa dependensi baru". Mitigasinya adalah opsi tanpa rahasia + peringatan eksplisit. Enkripsi PDF dengan password dapat dipertimbangkan terpisah.
- Panjang 12 hanya dipaksa saat membuat vault; belum ada alur "ubah master password" (temuan #14), jadi vault lama yang lemah belum bisa
  dinaikkan tanpa membuat vault baru + impor backup.
- Temuan sedang (#8–#12) dan rendah (#13–#16) belum dikerjakan.

### Pengujian
- Tes baru/diubah: `LockScreen` (+5, konfirmasi menimpa), `DetailViewClipboard` (baru, 5), `BackupModalPdf` (baru, 3), `PasswordGenerator` (+1), `exportPdf` (+3),
  `SetupFlow` (batas 12), dan `AttributionPanel` (versi). Tes regresi ditulis dan dibuktikan GAGAL pada kode lama (sumber dikembalikan sementara: 11 tes baru/diubah gagal, lalu lulus lagi).

---

## v2.3.2 — PIN hanya berlaku selama aplikasi terbuka (2026-12-15)

**PATCH (keamanan, lanjutan temuan kritis 2) + perubahan perilaku yang disengaja.** Skema `VaultEntry`, kripto (`lib/crypto.ts`), kunci
penyimpanan, dan format backup `.vault` TIDAK berubah; tanpa dependensi baru. Berkas beku tidak disentuh.

### Latar
v2.3.1 menghapus hash PIN, tetapi `vault_pin` masih membungkus master password dengan PIN 6 digit (~20 bit). Penyerang yang menyalin
penyimpanan tetap bisa menebak 10⁶ PIN offline (estimasi kasar orde menit pada GPU, tidak diukur). Tidak ada perbaikan matematis untuk PIN 6
digit selama rahasianya ada di disk, jadi keputusan produk (pilihan a): **PIN tidak lagi disimpan di disk.**

### Berubah
- **PIN hanya di memori sesi** (seperti sidik jari). `vault_pin` kini hanya penanda `{"session":true}`; tidak ada hash, `encMaster`, maupun
  master password. Selama halaman terbuka, PIN tetap bisa membuka kunci otomatis/manual. Setelah ditutup atau dimuat ulang: masuk dengan master password.
- **`scrubLegacySecrets`** mengganti blob PIN lama (`{hash, encMaster}`, hex v1, atau sampah) dengan penanda. PIN lama tidak pernah didekripsi lagi.
- **`SessionPinPrompt` (baru):** setelah masuk dengan master password pada pengguna yang sebelumnya memakai PIN, aplikasi menawarkan "Atur PIN untuk
  sesi ini". Menutupnya menunda sampai halaman dimuat ulang (tidak dipersist).
- **Pengaturan → PIN:** status "PIN belum diatur untuk sesi ini", tombol "Nonaktifkan PIN" (tanpa verifikasi; tidak ada rahasia di disk), dan
  petunjuk perilaku. Layar kunci: bila PIN belum aktif, dialihkan ke panel master password dengan petunjuk; percobaan tidak bertambah.
- Salin teks sidik jari: "Masuk sekali dengan master password…" (tombol "Masuk dengan Master Password").

### Pengujian
- `legacySecrets.test.ts`, `dataCompat.test.ts` (Kontrak 4), `PINSettingsPanel.test.tsx`, `SettingsView.test.tsx`, `LockScreen.test.tsx`,
  `BiometricHintModal.test.tsx` disesuaikan; `SessionPinPrompt.test.tsx` baru. 4 mutasi (PIN `encMaster` ditulis lagi ke disk, scrub tidak mengganti blob lama,
  `removePin` tidak menghapus sesi, `hasPinSetup` membaca disk) terdeteksi.

### Belum dikerjakan (temuan audit lain, kategori tinggi/sedang/rendah)
Daftar LENGKAP temuan tinggi/sedang/rendah (lokasi, skenario, saran perbaikan) ada di [`AUDIT-v2.3.0.md`](AUDIT-v2.3.0.md).

---

## v2.3.1 — Keamanan: master password, hash PIN, dan hash recovery tidak lagi bisa dibaca dari penyimpanan (2026-12-15)

**PATCH (keamanan, 3 temuan kritis audit v2.3.0).** Skema `VaultEntry`, kripto (`lib/crypto.ts`), kunci penyimpanan, dan format
backup `.vault` TIDAK berubah; tanpa dependensi baru. Berkas beku (`lib/storage.ts`, `lib/types.ts`, `lib/crypto.ts`) tidak disentuh.
Ketiganya berbentuk sama: rahasia yang bisa dibaca dari salinan penyimpanan browser membuat AES-256-GCM tak berarti.

### Diperbaiki
- **Master password tersimpan di penyimpanan browser.** Setiap pembukaan vault menulisnya polos ke `sessionStorage` (`vault_ss_mpw`), dan
  bila sidik jari didaftarkan juga ke `localStorage` (`vault_bio_sess`) hanya di-XOR dengan `vault_bio_cred` yang tersimpan persis di
  sebelahnya. `vault_data` + dua kunci itu = master password = seluruh vault. `lock()` pun tidak menghapusnya, jadi auto-lock memberi rasa
  aman palsu. **Kini sesi sidik jari hanya di memori halaman** (`lib/bioSession.ts`); tidak ada tulisan master password ke storage mana pun.
- **Hash PIN (`sha256(pin)`, tanpa salt) di `vault_pin`.** PIN 6 digit pulih dalam 460 ms di satu core CPU (terukur), lalu `encMaster`
  terbuka. Hash dihapus; PIN kini hanya bisa diuji lewat PBKDF2 + tag GCM. PIN yang salah kini menghasilkan pesan tunggal "PIN salah".
- **Hash recovery phrase (`recoveryHash`) di `vault_meta`.** SHA-256 polos dari frasa 55 bit = oracle tebakan murah (estimasi kasar: orde
  hari pada satu GPU). Tidak lagi ditulis; pemulihan hanya memakai dekripsi `encMasterBySeed`. Pesan galat frasa salah kini tunggal:
  "Recovery phrase salah".
- **Migrasi otomatis & diam-diam** (`scrubLegacySecrets`, dipanggil saat aplikasi dimuat, sebelum login): membuang `vault_ss_mpw`,
  `vault_bio_sess`, `hash` di `vault_pin`, dan `recoveryHash` di `vault_meta`. Data lain tidak berubah; PIN dan frasa lama tetap berlaku.
  `lock()` juga membersihkan sisa itu.

### Perubahan perilaku (disengaja)
- **Sidik jari tidak lagi bertahan setelah aplikasi ditutup atau dimuat ulang.** Setelahnya masuk sekali dengan PIN/master password, lalu
  sidik jari aktif lagi. Selama halaman yang sama terbuka, sidik jari masih dapat membuka kembali vault yang terkunci otomatis.

### Batas yang masih ada (jujur)
- **PIN 6 digit tetap dapat ditebak offline** oleh siapa pun yang menyalin penyimpanan (estimasi kasar: orde menit pada GPU, tidak diukur):
  `vault_pin` masih membungkus master password dengan PIN. Menghapus hash menutup jalan pintas < 1 detik, bukan keterbatasan 10⁶ kemungkinan.
  Penutup sebenarnya butuh keputusan produk (PIN hanya per sesi, atau rahasia terikat perangkat) — lihat README → Keamanan.

### Pengujian
- `lib/__tests__/legacySecrets.test.ts` (baru). 8 mutasi (hash PIN/recovery ditulis lagi, tulis ke sessionStorage/localStorage dari modal, store,
  dan layar kunci, scrub/lock tidak membersihkan, pesan galat) semuanya terdeteksi.
- Disesuaikan karena kontraknya memang berubah: `BiometricHintModal.test.tsx`, `LockScreen.test.tsx`, `dataCompat.test.ts` (Kontrak 5:
  "hash frasa sama dengan v1" → "tidak ada hash"; pembuktian bahwa DATA LAMA tetap terbaca dipertahankan), `AttributionPanel.test.tsx` (versi).

### Belum dikerjakan (temuan audit lain)
Rincian lengkap per temuan: [`AUDIT-v2.3.0.md`](AUDIT-v2.3.0.md). Ringkas: tombol "Vault baru" menimpa vault; salin dari DetailView tak dibersihkan clipboard; ekspor PDF tanpa enkripsi/konfirmasi; minimal master password
6 karakter; CSP/header hanya di `vercel.json`; `startsWith` di service worker; recovery phrase gagal bila ada spasi ganda.

---

## v2.3.0 — Data tak lagi "hilang" di luar form, clipboard otomatis dibersihkan, impor CSV (2026-11-19)

**MINOR (perbaikan + fitur).** Skema `VaultEntry`, kripto, kunci penyimpanan, dan format backup/`.vault` TIDAK berubah; tanpa
dependensi baru. Hasil audit penuh bagian kartu, pencarian, ekspor PDF, clipboard, dan PWA.

### Diperbaiki
- **Field yang hanya tampil di form Edit** — sejak v1.10.0 form menyimpan field berikut, tetapi kartu, pencarian, dan ekspor PDF
  tidak pernah membacanya: **field kustom** (Edit Kategori), **Verifikasi 2 Langkah email** (telepon/email pemulihan, kunci
  keamanan, perangkat Perintah Google, kode cadangan), **alamat per jaringan crypto** (`walletNetworks`), dan **No. Rekening**.
  Kini semuanya tampil di badan kartu (sebelum Catatan; yang rahasia disamarkan dan ikut tombol mata), dapat dicari (rahasia
  TIDAK pernah dicari), dan ikut ekspor PDF. Sumber tunggal: `lib/entryFields.ts`. Kategori kustom memakai label field dari
  definisinya; kategori bawaan tetap berlabel seperti sebelumnya.
- **Ekspor PDF gagal TOTAL** bila satu entri saja memuat baris baru, tab, emoji, atau aksara non-Latin (font standar pdf-lib hanya
  WinAnsi) — mis. catatan multibaris. Teks kini dibersihkan (baris baru → spasi, karakter di luar WinAnsi → `?`).
- **Catatan terpotong diam-diam di 200 karakter** pada PDF → kini tercetak utuh.
- Cap air PDF bertuliskan "VAULT NEXT" → "AURUM VAULT".
- Pencarian kini memakai `trim()` pada kueri.

### Ditambah
- **Clipboard dibersihkan otomatis** (`lib/clipboard.ts`): password, PIN, nomor kartu, CVV, seed phrase, kode cadangan setelah 30 detik
  (frasa pemulihan 60 detik). Nomor rekening, username, URL, dll. tidak. Best-effort sesuai batas browser (butuh dokumen fokus;
  diulang saat tab kembali terlihat); bila izin baca sudah ada dan isi clipboard berubah, tidak dihapus. Tanpa kunci penyimpanan
  baru dan tanpa teks tambahan di UI.
- **Tombol "Pasang aplikasi"** di Pengaturan → Tentang (`beforeinstallprompt` ditangkap di tingkat modul); Safari iOS mendapat
  petunjuk Bagikan → Tambah ke Layar Utama; disembunyikan bila sudah terpasang/tidak didukung.
- **Alias brand & saran logo**: pencarian logo mengenali nama lain (Twitter→X, Jamsostek→JMO, BSI→BYOND, Tokped→Tokopedia, dst.);
  mengetik nama entri memunculkan hingga 3 chip saran logo (tidak pernah dipilih otomatis).
- **Impor dari CSV** (Pengaturan → Data & cadangan): Chrome/Edge/Brave, Firefox, Bitwarden, 1Password, LastPass, dan CSV umum.
  Duplikat dilewati; kartu/identitas dilewati; kunci TOTP tidak diimpor dan dilaporkan; pilih kategori tujuan; rollback bila gagal.

### Pengujian
- 1249 test (60 berkas). 41 mutasi baru (kartu, pencarian, PDF, clipboard, alias/saran, pemasangan, impor CSV) semuanya terdeteksi.
- Tiga test lama disesuaikan karena alasan yang dijelaskan di komentarnya: mock `EntryForm` di `vaultListUnlock` (kini ekspor asli
  dipertahankan), nama entri di satu test crypto (chip saran logo bentrok dengan teks "Solana"), dan hash `package-lock.json`
  (hanya dua field `version` akar yang boleh berubah).

### Sengaja tidak dikerjakan
- **Riwayat password per entri**: perlu menambah field di `lib/types.ts` (skema beku) dan menyentuh jalur simpan inti — butuh
  keputusan terpisah.
- **Tangkapan layar di `manifest.json`** (D11): butuh gambar dari aplikasi yang sudah terdeploy.
- **TOTP** dan **cek kebocoran online**: tidak direkomendasikan (memecah pemisahan faktor kedua / bertentangan dengan prinsip offline).
- `DetailView` tetap tidak terjangkau (USULAN U9). Alur pembaruan service worker diaudit dan sudah aman (menunda reload saat
  mengetik, ada tombol eksplisit) — tidak diubah.

---

## v2.2.0 — No. Rekening tampil di kartu Bank, +24 logo brand (2026-11-16)

**MINOR (perbaikan + fitur).** Data, backup, kripto, dan format `.vault` tidak berubah: kartu hanya MEMBACA field
`bankAccountNo` yang sudah tersimpan sejak v1.10.2.

### Diperbaiki
- **Kartu Bank tidak pernah menampilkan "No. Rekening".** Form Bank menyimpan nomor rekening di field terpisah
  (`bankAccountNo`, v1.10.2), tetapi kartu hanya membaca `user` ("Username / No. Rekening"), sehingga entri yang hanya berisi
  nomor rekening tampak kosong selain Catatan. Kini **No. Rekening tampil PERTAMA** di badan kartu (monospasi, tidak disamarkan,
  tombol salin sendiri) lalu Username, Password, URL, Catatan. Bila ada nomor rekening terpisah, `user` berlabel "Username";
  entri lama tanpa `bankAccountNo` tetap berlabel "Username / No. Rekening" (nomor lama ada di `user`).
  Empat test baru direproduksi dulu sebagai GAGAL pada kode lama; dua mutasi (nomor rekening dihapus, label tidak bersyarat) terdeteksi.

### Ditambah
- **24 logo brand** (186 → 210): Kimi AI, Qwen AI, Dola AI, Adobe Express, Prime Video, Vision+, JMO (BPJS Ketenagakerjaan),
  Realme, Infinix, Huawei, Totolink, Tenda, Mercusys, Bale by BTN, TeraBox, BYOND by BSI, Krom Bank, Blu by BCA, OCTO by CIMB Niaga,
  Ajaib, Pluang, FLOQ, **Triv** dan **Unich Wallet** (keduanya sebelumnya belum punya logo resmi).
- **Mobile Legends dan Clash of Clans** diganti dari gambar garis Arcticons ke logo asli (dari tangkapan layar pemilik proyek).
- Sumber: Simple Icons (+3), idn-finlogos (+7), Dashboard Icons / Homarr Labs (Apache 2.0, +2, sumber baru), dan
  "Tangkapan layar dari pemilik proyek" (14, sumber baru, nonkomersial). Arcticons 9 → 7. Layar Atribusi & lisensi kini 13 kartu.
- Logo dari tangkapan layar dilacak menjadi vektor SVG datar (potrace) bila warnanya datar; yang bergradien/ilustrasi (Dola AI,
  Adobe Express, Mobile Legends, Clash of Clans) ditanam sebagai WebP 112 px.
- `lib/__tests__/brandIcons.test.ts` (baru, 9 test): 24 brand baru + invarian keamanan seluruh pustaka (tanpa `<script>`/`<style>`/
  kelas/atribut peristiwa/rujukan jaringan; id berawalan slug dan unik; setiap `url(#id)` menunjuk id yang ada). 9 mutasi terdeteksi.

### Catatan
- JMO memakai logo BPJS Ketenagakerjaan (logo ikon aplikasi JMO tidak tersedia). Totolink memakai ikon aplikasinya (Google Play).
- Triv, Unich, dan logo lain dari tangkapan layar berasal dari gambar beresolusi rendah; tepi Triv sedikit tidak sempurna.

### Temuan yang BELUM diubah (di luar permintaan)
- `bankAccountNo` belum ikut pencarian (kolom "Cari di brankas") dan belum ikut ekspor PDF (diperbaiki di v2.3.0); `DetailView` tidak
  punya kasus Bank (tidak terjangkau, USULAN U9).

---

## v2.1.0 — PIN tetap 6 digit, layar PIN tanpa scroll, +31 logo, Next.js 16.4.6 (2026-11-13)

**MINOR (multi-perbaikan + fitur).** Data, backup, kripto, dan format `.vault` tidak berubah.

### Diperbaiki
- **PIN tetap 6 digit.** Sebelumnya PIN lama (tanpa `vault_pin_len`) tampil sebagai papan 8 titik + tombol Buka dan menerima
  4–8 digit, sehingga memasukkan 6 digit di papan 8 titik tetap lolos. Kini papan selalu 6 titik, masuk otomatis di digit
  ke-6, tombol Buka dan petunjuk "Ketuk Buka…" dihapus, dan papan (juga keyboard fisik) tidak bisa melebihi 6 digit.
  Pilihan PIN 4 digit di Pengaturan dihapus; PIN baru wajib tepat 6 digit.
- **Layar login PIN tanpa scroll.** Sebelumnya meluap 26 px pada layar setinggi 775 px (diukur di browser). Footer
  "Terenkripsi AES-256 · tanpa server", label "Masukkan PIN", dan pemberitahuan kunci ganda dihapus; ukuran tombol angka
  kini menyesuaikan tinggi layar (`--key`, minimum 44 px). Diukur tanpa scroll pada tinggi 568–860 px.
- **Pesan "Format PIN lama…" tidak pernah tampil** (terhapus oleh `goPanel` tepat setelah diset); urutannya diperbaiki.

### Ditambah
- **31 logo brand** (155 → 186): Mycelium, Evedex, Nunchuk Wallet, Adiraku (Adira Finance), ikon Airdrop Crypto, Hyperliquid,
  TON (Telegram Wallet), OP (Optimism), LINK, NEAR, UNI, LTC, AVAX, SUI, XAUT, TAO, AAVE, ONDO, Aster, PUMP, Jupiter,
  RENDER, Lighter (LIT), VIRTUAL, FET, Bybit, Tokocrypto, Indodax, Pintu, Mobile Legends, Clash of Clans.
  Lima sumber baru didaftarkan di layar Atribusi & lisensi (Material Design Icons, Trust Wallet Assets, Cryptocurrency Icons,
  DefiLlama Icons, Nunchuk Android). Logo bergambar diperkecil ke WebP 112 px (kecil, tertanam sebagai data URI).
- **Belum ada logo resmi yang ditemukan untuk:** Triv dan Unich Wallet (tidak dipakai tile huruf pengganti).

### Dihapus (teks petunjuk umum)
- Subtitle di bawah judul layar login, footer enkripsi, label "Masukkan PIN", teks "Terenkripsi · Sepenuhnya offline" di layar
  pembuka, sub-judul hero Pengaturan, deskripsi baris Pengaturan, kalimat footer "semua data tersimpan di perangkat ini",
  petunjuk pilihan navigasi, info-box Backup/Pulihkan/Sinkron, kalimat penjelas Pengingat Backup, klaim keamanan di
  dialog biometrik, petunjuk form (seed/kode/jaringan), dan deskripsi empty state. Peringatan yang menyangkut keselamatan
  data (konfirmasi hapus/ganti, mode Ganti vs Gabungkan, recovery phrase) dipertahankan.

### Diperbarui
- **Next.js 16.3.2 → 16.4.6** dan `eslint-config-next` `^16.3.2` → `^16.4.6` (React 19.2.4 tetap, masih dalam rentang peer).
  Kontrak "tanpa dependensi baru" di `dataCompat.test.ts` dipertahankan: package.json harus identik dengan v1.11.0 setelah
  pembaruan ini dibatalkan; `package-lock.json` dikunci ulang ke baseline v2.1.0.

### Kompatibilitas data
- Kunci `vault_pin_len` (v2.0.0) tidak lagi dibaca atau ditulis; sisanya dibersihkan saat PIN dibuat/diganti/dihapus.
- **PIN lama buatan v1 yang bukan 6 digit** tidak bisa diketik di papan 6 titik: masuk lewat Master Password, lalu atur PIN
  baru di Pengaturan > PIN (verifikasi PIN lama di sana tetap menerima sampai 8 digit).

---

## v2.0.0 — Aurum Vault: redesain total (2026-11-09)

**MAJOR karena redesain total dan ganti merek, BUKAN karena format data.** Data, backup, kripto, dan kunci
penyimpanan v1.11.0 tetap berfungsi tanpa migrasi (lihat "Kompatibilitas data").

### Baru
- **Merek "Aurum Vault"** (nama lama: Vault Next): logo huruf A + lubang kunci, palet emas di atas obsidian,
  wordmark "Aurum" + "Vault". Ikon PWA baru (nama file ikon lama dipertahankan; tambahan ikon maskable,
  monochrome, dan apple-touch-icon).
- **Bahasa visual baru** ("premium": kartu tebal, radius besar, glow berlapis). Skala tipografi
  12 / 13,5 / 15 / 16,5 / 19 / 24 / 30 px; teks minimum 13 px, target sentuh minimum 44 px, saklar 56x44,
  kontras teks tema terang minimal 4,5:1. Font Inter + JetBrains Mono lewat `next/font`.
- **Navigasi satu gaya**: bar bawah (bawaan) atau sidebar, dipilih di Pengaturan, tidak pernah tampil dobel.
- **Menu utama seragam**: judul + jumlah, pemilih kategori (sheet vertikal, bukan deretan geser), urutan,
  chip cepat Favorit / Terkunci / Tanpa Pass.
- **Pengaturan**: hanya dua jenis baris (saklar atau navigasi ke sheet). PIN dan Kesehatan Password dibuka
  sebagai sheet. Satu menu "Cadangan & sinkronisasi" (Backup / Pulihkan / Sinkron).
- **PIN 6 digit bawaan** (4 digit opsional). Layar login mengikuti panjang PIN; PIN lama (4–8 digit) tetap
  bisa masuk lewat tombol Buka. Login satu layar tanpa scroll.
- **Recovery phrase 5 kata acak otomatis** (2048 kata, `crypto.getRandomValues`), wajib dicentang
  "sudah dicatat", tidak bisa diketik sendiri saat membuat vault baru. Vault lama yang frasanya dulu
  diketik manual tetap bisa dipulihkan.
- **Pustaka 155 logo brand asli** (tanpa tile huruf pengganti) dengan pemilih logo.
- **Layar "Atribusi & lisensi"** (Pengaturan > Tentang): sumber dan lisensi tiap logo, lisensi aplikasi, versi.
  Datanya statis (`lib/attribution.ts`) dan dikunci test terhadap pustaka logo.

### Brand dihapus / ditambah
- Dihapus: Proton Mail, Zoho (diganti Yahoo Mail), Mastodon, Bluesky, Viber, Signal, Vimeo, Behance,
  Dribbble, Medium, Substack, Patreon, Ko-fi, Bitbucket, Gitea, Kubernetes, Jira, Trello, Venmo, Postman,
  Insomnia, Canonical, Red Hat, Zelle, Chase, Wells Fargo, eBay, Alibaba, Etsy, Expedia, Lyft, DoorDash,
  Instacart; serta game Mobile Legends, Clash of Clans, Free Fire, Genshin.
- Sengaja BELUM ada (belum ada file logonya): Tokocrypto, Triv, Pintu, Indodax, Nunchuk, Hyperliquid, Aster,
  Lighter, tiket.com, Halodoc, Infinix. Ditambah bila file logonya tersedia.
- Entri lama dengan `brandIconSlug` yang sudah tidak ada tetap tampil (dengan ikon kategori), tidak crash.

### Kompatibilitas data (tidak berubah dari v1.11.0)
- File BEKU identik byte-per-byte dengan v1.11.0: `lib/types.ts`, `lib/crypto.ts`, `lib/storage.ts`.
  `package-lock.json`, `vercel.json`, `next.config.js` juga identik. Tidak ada dependensi baru.
- Kripto sama: PBKDF2 dua lapis (SHA-256 600k + SHA-512 100k), AES-256-GCM, format ciphertext, salt, hash recovery.
- Format backup `.vault` (envelope, ekstensi, nama file, ekspor PDF/ZIP) tidak berubah. Backup v1.11.0 dapat
  diimpor v2, dan backup v2 memakai envelope yang sama.
- PWA: `id`, `start_url`, `scope` manifest tetap `/` (identitas PWA terpasang tidak putus).
- Kunci penyimpanan yang ada tidak berubah nama/format. Hanya DUA kunci baru, opsional dan bernilai bawaan
  aman (tanpa migrasi): `vault_nav_mode` ("bottom" | "sidebar", bawaan "bottom") dan `vault_pin_len`
  ("4" | "6"; ABSEN = PIN lama 4–8 digit). Layar Atribusi tidak menambah kunci apa pun.
- Service worker: satu-satunya perubahan `public/sw.js` adalah `CACHE_VER` `v1.11.0` menjadi `v2.0.0`
  (lewat `npm run sw-version`).

### Perbaikan bug (ditemukan lewat test baru; direproduksi dulu dengan test yang gagal)
- `PasswordStrengthMeter`: level kekuatan 5 tidak tercapai/ditampilkan benar.
- `VaultListView`: chip cepat tetap berlaku saat mencari atau di Sampah; kini hanya berlaku saat tampil.
- `EntryCard`: salin cepat lewat keyboard tidak berfungsi benar.

### Pengujian
- v1.11.0: 222 test (19 file). v2.0.0: **1077 test (54 file)** lolos, termasuk test kontrak data
  (`dataCompat`), sistem desain (`designSystem`), standar layar (`screenStandards`), token z-index, versi
  service worker, dan test per layar. Test baru divalidasi dengan mutation check (sengaja merusak fitur).
- Pengukuran lab Chromium (build salinan) untuk layar Atribusi: tanpa teks < 13 px, tanpa target < 44 px.

### Dokumentasi
- Entropi recovery 55 bit dan batas yang diketahui: README bagian "Keamanan dan batas yang diketahui".
- Cara rilis dan rollback: `CHECKLIST-DEPLOY.md` (dikirim terpisah dari repo).

### Belum / terbuka
- `manifest.json` `screenshots` masih ikon 512 (tangkapan layar app terdeploy menyusul di rilis berikutnya).
- Tidak diverifikasi di sandbox: iOS Safari, font Google sungguhan, PWA terpasang, WebAuthn (hanya stub),
  jeda/izin clipboard di perangkat nyata, bar pembaruan service worker, PIN/lockout dengan PBKDF2 sungguhan.

---

## Riwayat v1.10.3 dan sebelumnya

Dipindahkan apa adanya dari `README.md` (v1.10.3). Catatan: v1.11.0 (redesain visual, 222 test) tidak
sempat dicatat di sini saat itu.

### v1.10.3 — Bug Fix Label Toggle, Restrukturisasi Pengaturan, Crypto Multi-Jaringan (2026-08-26)

**Konteks:** 3 permintaan sekaligus dari pengguna, didiskusikan dan
disepakati sebelum eksekusi — (1) bug label toggle kosong tanpa
keterangan di kategori Email (dilaporkan lewat screenshot); (2)
restrukturisasi menu Pengaturan yang dirasa terlalu banyak section
terpisah dan animasi expand/collapse-nya laggy; (3) fitur Crypto:
mendukung lebih dari satu jaringan per entri, dan lebih dari satu
alamat per jaringan (satu wallet self-custody bisa punya banyak
alamat dari seed yang sama). Pengguna secara eksplisit meminta audit
menyeluruh di luar area yang diminta, bukan hanya area yang disebut,
untuk mencegah bug baru seperti temuan #1 di bawah.

#### 1. Bug Fix: Label Toggle Verifikasi 2 Langkah Tidak Tampil

Akar masalah: `Toggle.tsx` (komponen primitif, dipakai di 7+ tempat
di seluruh proyek) hanya meneruskan prop `label` ke `aria-label` —
tidak pernah dirender sebagai teks visual di layar. 3 toggle baru
dari v1.10.2 (Video Selfie, Authenticator App, Perintah Google)
mengandalkan `label` untuk keterangan visualnya (asumsi yang salah),
sehingga tampil sebagai toggle polos tanpa teks sama sekali —
persis yang dilaporkan pengguna lewat 3 screenshot.

**Fix bukan di `Toggle.tsx` itu sendiri** — 7 pemakaian `Toggle`
lain di proyek (toggle 2FA utama, Tandai Favorit, Auto-save,
Biometrik) semuanya *sudah* punya label teks eksternal di
`<label>` terpisah di sebelahnya; mengubah `Toggle.tsx` untuk
merender `label` sebagai teks akan menduplikasi teks di
tempat-tempat yang sudah benar. Diperbaiki dengan membungkus
ketiga toggle bermasalah dalam `.form-label-row` + `<label
className="form-label">`, pola yang sama persis dengan toggle 2FA
utama di atasnya.

**Test:** 1 test baru memverifikasi label tampil sebagai teks
visual (`getByText`, bukan cuma `getByLabelText`/`aria-label` yang
tidak akan pernah menangkap bug jenis ini) — dibuktikan gagal saat
bug direproduksi ulang sebelum fix ditulis final.

#### 2. Restrukturisasi Pengaturan: 8 Section → 3 + Fix Animasi Laggy

**Pengelompokan** (murni tampilan, mekanisme collapsible/Framer
Motion yang sama dipertahankan — bukan diganti struktur menu/
submenu 2-level): 8 section flat lama (Tampilan, Biometrik,
Keamanan, Penyimpanan, Backup & Sync, Kategori, Kesehatan Password,
Info Vault) dikonsolidasi jadi **Keamanan** (Auto-lock, PIN,
Biometrik, Kesehatan Password), **Tampilan** (Tema, Kategori),
**Data** (Auto-save, Pengingat Backup, Export & Import, Sync).
**Info Vault** dikeluarkan dari collapsible sepenuhnya — jadi
section statis (header tanpa chevron, tanpa `onClick`, body selalu
terbuka) berdiri sendiri paling bawah. Footer teks kecil duplikat
(`.settings-signature`, `Vault Next v{APP_VERSION} · 100% Offline ·
AES-256-GCM`) yang sebelumnya berada di luar section manapun
**dihapus** — informasi yang sama sudah terwakili oleh section
statis Info Vault.

**Fix animasi laggy** — root cause: Framer Motion
`height: "auto"` bukan nilai yang bisa dianimasikan secara native
oleh browser; setiap frame animasi memaksa browser recalculate
layout (reflow) untuk mensimulasikannya, alih-alih compositing
murni di GPU — inilah yang terasa berat/tersendat, terutama di
WebView Android. Diganti dengan mengukur tinggi konten sungguhan
lewat `ref.scrollHeight` sekali saat section terbuka
(`useLayoutEffect`, mencegah flicker frame pertama), lalu Framer
Motion animate ke **nilai piksel pasti** alih-alih string `"auto"`.
Prop `dynamicHeight` (sebelumnya berarti "skip animasi tinggi sama
sekali, hanya animate opacity" — workaround untuk section berisi
panel yang tingginya bisa berubah sendiri, seperti PIN panel) diubah
maknanya jadi "pasang `ResizeObserver` untuk re-measure otomatis
saat konten di dalam berubah tinggi ketika section sudah terbuka" —
memperbaiki akar masalah alih-alih menghindarinya. Section Keamanan
baru **wajib** `dynamicHeight` karena sekarang berisi dua sumber
tinggi dinamis sekaligus (PIN panel + Health Check panel expand),
bukan cuma satu seperti section Keamanan lama.

**Bug ditemukan & diperbaiki di tengah sesi:** `ResizeObserver`
ternyata tidak tersedia di semua lingkungan — dikonfirmasi lewat
reproduksi langsung (`ReferenceError: ResizeObserver is not
defined`) saat menulis test untuk `SettingsView.tsx`, yang
sebelumnya **tidak punya file test sama sekali** di proyek ini.
Diperbaiki dengan guard `typeof ResizeObserver === 'undefined'` —
tanpa `ResizeObserver`, section `dynamicHeight` tetap dapat
pengukuran tinggi sekali di awal (bukan animasi terpotong seperti
mekanisme lama), hanya kehilangan auto-resize saat konten berubah
tinggi ketika section sedang terbuka. Mock `ResizeObserver` juga
ditambahkan ke `vitest.setup.ts` (proyek-wide, bukan cuma untuk fix
ini) agar test suite ke depan bisa menguji komponen yang memakai
`ResizeObserver` secara nyata, bukan cuma jalur fallback-nya.

**Test:** 12 test baru (file test pertama untuk `SettingsView.tsx`)
— struktur 3 section baru, isi masing-masing section benar,
Info Vault statis (bukan `<button>`, selalu terbuka tanpa
interaksi), footer duplikat sudah tidak ada, dan guard
`ResizeObserver` tidak crash baik saat tersedia maupun sengaja
dibuat tidak tersedia. Divalidasi lewat 3 skenario reproduksi-bug
manual (hapus guard, kembalikan header jadi `<button>`, kembalikan
footer) — ketiganya dibuktikan membuat test yang relevan gagal
sebelum fix/test final ditulis.

**Audit visual:** dikonfirmasi lewat Playwright terhadap dev server
Next.js sungguhan (bukan dump HTML statis) — state collapsed
default, expanded penuh dengan scroll, dan interaksi dropdown/
toggle di dalamnya, semuanya dirender dalam pembungkus `.app-shell`
yang sama seperti aplikasi asli (kondisi awal sempat salah meniru
tanpa pembungkus ini, menghasilkan artefak tumpang-tindih header
palsu — dikoreksi setelah ditelusuri, bukan bug kode sungguhan).

#### 3. Crypto: Multi-Jaringan, Multi-Alamat per Jaringan

Field lama (`network`, `walletAddr`, `walletPw`, `seedPhrase`)
**tidak diubah maknanya sama sekali** — dikonfirmasi masih aktif
dipakai untuk entri self-custody 12/24-seed pengguna, bukan field
kosong. Field baru `VaultEntry.walletNetworks?:
CryptoWalletNetwork[]` ditambahkan sebagai **murni tambahan**
(Schema BEKU dihormati): array jaringan, masing-masing punya `id`
(React key stabil, bukan index — mencegah salah kaitan input state
saat baris di tengah dihapus), `network` (nama jaringan), dan
`addresses: string[]` (bisa lebih dari satu alamat per jaringan —
permintaan eksplisit pengguna, karena satu wallet self-custody bisa
generate banyak alamat dari seed yang sama, terutama Solana/EVM).
Password wallet (`walletPw`) sengaja tetap satu per entri seperti
semula — bukan per-jaringan (keputusan eksplisit pengguna).

**Dropdown nama jaringan** — bukan `<select>` native (pelajaran
dari bug v1.10.1: `<select>` di dalam flex container tidak reliable
di WebView Android), tapi dropdown kustom dengan pola visual yang
sama seperti dropdown tipe-field di `CategoryManager.tsx`. 3
jaringan default selalu tersedia (BTC, EVM, Solana), digabung
dengan daftar jaringan custom yang pengguna tambahkan sendiri lewat
opsi "+ Tambah jaringan baru" (dedup case-insensitive terhadap
nama yang sudah ada). UI: tombol "+ Tambah Jaringan" untuk baris
kartu jaringan baru, "+ Tambah Alamat" per kartu untuk baris alamat
baru, tombol hapus di kedua level.

**Arsitektur data — pelajaran arsitektur di tengah sesi:** daftar
jaringan custom awalnya (keliru) direncanakan masuk `VaultMeta` by
analogi ke `CustomCategory`, tanpa verifikasi langsung ke kode.
Setelah ditelusuri `appStore.ts`/`vaultService.ts`, ternyata
`customCats` bukan bagian `VaultMeta` — melainkan top-level field
tersendiri di `VaultBackupPayload` dengan parameter wajib eksplisit
di `saveVault`/`exportBackup`, persis pola yang membuat proyek ini
sebelumnya pernah punya bug data-loss nyata (`lockedCatIds`,
`defaultCatFieldOverrides` — 11 titik panggilan sempat terlewat
sebelum ditemukan). Dikoreksi sebelum implementasi berlanjut:
`customNetworks` mengikuti pola `customCats` persis — field baru di
`VaultBackupPayload`, `UnlockPayload`, parameter baru (opsional,
default `[]`) di `saveVault`/`exportBackup`/`setupVault`/
`unlockVault`/`importBackup`. **Ditelusuri dan diperbaiki secara
eksplisit di seluruh 18 titik panggilan** `saveVault`/`exportBackup`
di 6 file (`VaultListView.tsx`, `BackupModal.tsx`,
`CategoryManager.tsx`, `EntryForm.tsx`, `EntryCard.tsx`,
`DetailView.tsx`) — dihitung manual dan diverifikasi satu per satu
(bukan cuma percaya hasil `sed`, yang sempat keliru mengenai satu
baris `getFieldsForCat` tidak terkait karena kebetulan berakhir
dengan pola teks yang sama; ditemukan lewat `tsc --noEmit` dan
diperbaiki). `handleUnlocked` (`app/page.tsx`) juga diperbaiki —
tanpa `store.setCustomNetworks(payload.customNetworks)` di sana,
jaringan custom yang sudah tersimpan di vault terenkripsi tidak
akan pernah tampil lagi di UI setelah reload/unlock ulang, persis
kelas bug yang sama seperti yang sudah pernah terjadi untuk
`lockedCatIds`.

**2 bug data-loss ditemukan lewat pengujian save SUNGGUHAN (bukan
review kode)** — percobaan pertama menjalankan alur simpan end-to-end
lewat UI selalu timeout, ditelusuri sampai akar: (1)
`hasFilledFields()` tidak memeriksa `walletNetworks` sama sekali —
mengisi alamat wallet tanpa field lain dianggap "form kosong",
memicu dialog "Simpan Entri Tanpa Data?" alih-alih save langsung;
(2) `doCatChange()` tidak mereset `walletNetworks` — pindah kategori
lalu balik lagi ke Crypto menyisakan data jaringan lama (beda
perilaku dari `seedWords`/`backupCodes` yang sudah benar direset).
Keduanya diperbaiki. Payload save: `walletNetworks` dibersihkan
sebelum disimpan (alamat kosong dibuang per jaringan, jaringan yang
jadi tidak punya alamat sama sekali ikut dibuang), dan hanya
disertakan di payload kalau benar-benar ada isinya setelah
dibersihkan — pola yang sama dengan `seedPhrase`.

**Test:** 19 test baru — rendering dasar, tambah/hapus jaringan &
alamat independen satu sama lain, dropdown 3 default + custom
persisten lintas-form, dedup case-insensitive, payload save (baris
kosong dibuang, jaringan tanpa alamat dibuang, multi-alamat pada
jaringan yang sama, koeksistensi dengan field lama), dan 2 test
verifikasi-negatif khusus untuk kedua bug data-loss di atas. Salah
satu test verifikasi-negatif sempat "lolos" pada percobaan pertama
karena alasan yang salah (dialog sisa render `AnimatePresence` dari
langkah sebelumnya, bukan karena fix bekerja) — ditelusuri tuntas
lewat debug logging manual sampai ditemukan akar masalah
sesungguhnya (timing test, bukan bug nyata), ditulis ulang dengan
`waitFor` yang benar, dan diverifikasi ulang bisa gagal saat bug
direproduksi sebelum difinalisasi. 186→205 test, semuanya lolos.

**Audit visual:** dikonfirmasi lewat Playwright terhadap dev server
sungguhan (`EntryForm` dalam pembungkus `.app-shell` yang sama
seperti aplikasi asli) — tampilan default, satu & dua kartu
jaringan, dropdown terbuka, dua alamat dalam satu jaringan, mode
tambah-jaringan-baru, dan mode edit dengan data existing pre-filled.
**1 bug visual ditemukan & diperbaiki**: tombol hapus jaringan/
alamat awalnya 40×32px (di bawah target sentuh minimal 44×44px)
karena reuse keliru class `.settings-row__action` (dirancang untuk
tombol berteks di Settings, bukan tombol ikon-saja). Diperbaiki
dengan class baru `.crypto-net-icon-btn` (40×40px persegi, sejajar
tinggi dengan dropdown di sampingnya) — diverifikasi ulang lewat
pengukuran `boundingBox()` piksel langsung, bukan cuma inspeksi
visual.

**Verifikasi:** `tsc --noEmit` 0 error, `eslint --max-warnings 0` 0
error/warning, `vitest run` 205/205 lolos (173→174 dari poin 1,
174→186 dari poin 2, 186→205 dari poin 3 — lihat urutan kerja di
atas). Dikonfirmasi dari fresh extract+install+full-test-run zip
final.



**Konteks:** permintaan fitur baru dari pengguna (bukan bug fix) —
(1) 5 opsi tambahan untuk Verifikasi 2 Langkah kategori Email: video
selfie, kunci sandi & kunci keamanan, authenticator app, perintah
Google + perangkat terhubung, dan nomor telepon verifikasi 2 langkah
terpisah dari nomor pemulihan yang sudah ada; (2) kategori Bank
default: pisahkan Username dari No. Rekening yang sebelumnya digabung
satu field; (3) upgrade Next.js 16.3.0 → 16.3.2 dan
`eslint-config-next` sepadan.

#### 1. Perluasan Verifikasi 2 Langkah (5 opsi baru)

7 field baru di `VaultEntry` (Schema BEKU dihormati — field baru
ditambahkan, field lama v1.10.0 tidak diubah): `twoFAVideoSelfie`,
`twoFASecurityKey`, `twoFAAuthenticatorApp`, `twoFAGoogleCommand`,
`twoFAGoogleCommandDevice`, `twoFAPrimaryPhone`. Field
`twoFAGoogleCommandDevice` (merk & tipe HP) hanya muncul di UI saat
toggle "Perintah Google" aktif, dan sengaja TIDAK disimpan kalau
togglenya mati — mencegah data usang menempel diam-diam kalau
pengguna sempat mengetik lalu mematikan toggle sebelum simpan.
`twoFAPrimaryPhone` sengaja dibuat sebagai field terpisah dari
`twoFAPhone` (nomor pemulihan v1.10.0) — permintaan eksplisit
pengguna: keduanya adalah nomor yang berbeda maknanya.

**Kesalahan yang sempat ditulis lalu dikoreksi dalam sesi yang sama:**
percobaan pertama untuk 3 toggle baru (video selfie, authenticator,
perintah Google) sempat memaksa nilai boolean lewat mekanisme
`setField` yang dirancang untuk field bertipe string, menggunakan
type assertion `as unknown as string` untuk melewati pemeriksaan
TypeScript — kode yang secara kebetulan "bekerja" di runtime (karena
JavaScript tidak benar-benar mengonversi nilainya) tapi salah secara
desain dan berpotensi menyembunyikan bug. Diperbaiki sebelum sesi
selesai dengan mengikuti pola yang sudah benar dan sudah ada di
proyek (`twoFAEnabled`/`setTwoFAEnabled`) — ketiga toggle baru
dibangun sebagai `useState` React terpisah, bukan lewat jalur string.

Selama sesi ini juga terjadi **reset sandbox tak terduga** (folder
kerja hilang total, bukan cuma `node_modules` seperti biasanya) —
seluruh pekerjaan sejak v1.10.1 (termasuk kesalahan type-coercion di
atas) hilang dan harus dibangun ulang dari ZIP v1.10.1 yang sudah
terverifikasi sebagai basis. Hasil akhir setelah rekonstruksi identik
dengan rencana semula, kali ini ditulis langsung dengan pola yang
benar tanpa perlu koreksi lagi.

#### 2. Kategori Bank: pisah Username & No. Rekening

`FIELDS_BY_CAT['bank']` di `EntryForm.tsx` sebelumnya satu field
`user` berlabel "Username / No. Rekening". Field `user` TETAP dipakai
untuk Username (data lama tidak berubah maknanya, backward-compat
penuh) — field baru `bankAccountNo` (properti `VaultEntry` baru)
khusus menampung No. Rekening sebagai isian terpisah.

#### 3. Upgrade Next.js 16.3.0 → 16.3.2

Diverifikasi lewat npm registry sebelum upgrade bahwa `16.3.2` memang
rilis stabil (bukan canary) dan merupakan versi terbaru saat ini
(`16.4.0` masih tahap canary). Release notes resmi dikonfirmasi lewat
pencarian web: `16.3.1` dan `16.3.2` murni backport bug fixes
(validasi export, catch-all routing, beberapa perbaikan Turbopack
terkait WASM/worker chunk loading) — tidak ada breaking change atau
fitur baru berisiko. `eslint-config-next` dinaikkan sepadan.

Upgrade ini menaikkan versi transitif `nanoid` (lewat
`next → postcss → nanoid`) dari `3.3.17` (rentan —
[GHSA-2v37-7h3g-55p8](https://github.com/advisories/GHSA-2v37-7h3g-55p8),
custom generator bisa infinite loop saat size=0) ke `3.3.18` yang
sudah menambal celah itu. Ditangani dengan hati-hati: `npm audit fix`
tanpa `--force` sempat dicoba lebih dulu tapi dry-run menunjukkan itu
akan menambah ~95 paket baru dan mengubah 43 paket lain (mencoba
menaikkan `vite`/`vitest` beserta seluruh rantai dependency
platform-nya) — di luar scope permintaan upgrade Next.js dan berisiko
mengganggu test suite yang sudah lolos, sama seperti risiko yang
sengaja dihindari saat audit dependency di v1.9.1. Sebagai gantinya,
`nanoid` diinstal terarah lalu segera dihapus lagi dari dependency
langsung (`npm uninstall`) — hasil akhirnya versi transitif tetap naik
ke `3.3.18` tanpa `nanoid` tercantum sebagai dependency proyek yang
tidak pernah dipakai langsung oleh kode. 6 kerentanan tersisa
(`@babel/core`, `brace-expansion`, `esbuild`, `js-yaml`, `undici`,
`vite`) semuanya di rantai dev-tooling (`vitest`) yang sama seperti
sebelumnya — sengaja tidak disentuh dengan alasan yang sama.

**Test baru:** 10 test — 8 untuk perluasan 2FA (`EntryForm.test.tsx`:
kelima opsi muncul saat toggle aktif, nomor telepon verifikasi
terpisah dari nomor pemulihan, toggle independen satu sama lain,
field perangkat Google muncul/hilang sesuai togglenya, field kunci
keamanan tidak memengaruhi field 2FA lain, reset saat ganti kategori)
dan 2 untuk pemisahan field Bank (dua field terpisah bukan gabungan,
mengisi satu tidak memengaruhi yang lain). Tidak ada test versi
dependency baru ditulis untuk upgrade Next.js — keputusan sadar,
karena nomor versi dependency memang seharusnya berubah seiring
waktu (beda dengan `CACHE_VER` yang harus selalu sinkron dengan
`APP_VERSION` sebagai invariant struktural proyek); mengunci versi di
dalam test akan membuatnya gagal di setiap upgrade masa depan. 163→173
test, semuanya lolos.

**Verifikasi:** `tsc --noEmit` 0 error, `eslint --max-warnings 0` 0
error/warning (termasuk setelah upgrade `eslint-config-next`),
`vitest run` 173/173 lolos. `next build` dikonfirmasi menampilkan
`▲ Next.js 16.3.2 (Turbopack)` dengan benar dan `prebuild` sukses
sebelum titik kegagalan jaringan sandbox yang sama seperti sesi-sesi
sebelumnya (fetch font Google, bukan terkait perubahan sesi ini).

### v1.10.1 — Bug Fix: Dropdown Tipe Field Rusak Visual + Fitur Field Multi-Isian (2026-08-11)

**Konteks:** pengguna melaporkan lewat 3 screenshot: dropdown pemilih
tipe field (di editor field kategori custom, fitur v1.10.0) tampil
rusak — kotak menciut kosong tak terbaca, badge "Bawaan" terlihat
menyatu ke input di sampingnya, sulit diklik. Sekaligus meminta field
kustom bisa dibuat benar-benar bebas namanya (bukan cuma memilih dari
tipe bawaan), dan kategori Email default bisa punya field 10-isian
mirip seed phrase crypto untuk 2FA — bukan cuma toggle sederhana.

**Diagnosis:** dropdown tipe field sebelumnya `<select>` HTML native
di dalam flex container. Meski sudah diberi `flex-shrink: 0`, elemen
form native ini tidak stabil ukuran dan rendering teksnya di WebView
Android — beberapa hipotesis diuji dan ditolak sebelum sampai ke akar
masalah (bukan cuma soal lebar minimum; kuirk User Agent Stylesheet
browser untuk elemen `<select>` di dalam flexbox tidak sepenuhnya bisa
diprediksi dari CSS statis semata). Diperbaiki dengan mengganti
`<select>` sepenuhnya dengan **dropdown kustom** (tombol trigger +
popup absolute + backdrop) — pola IDENTIK dengan `.vault-sort-menu`
yang sudah terbukti stabil di `VaultListView.tsx` sejak versi lama,
bukan pola baru yang belum teruji.

**Field kustom "benar-benar custom":** mekanisme mengetik nama field
bebas sebenarnya sudah ada sejak v1.10.0 (`<input>` untuk label, bukan
elemen statis) — placeholder-nya diperjelas dari "Nama field, mis.
Nomor Meja" menjadi "Nama field kamu sendiri, mis. Nomor Meja" supaya
lebih jelas menunjukkan field itu memang bebas dinamai, bukan terbatas
ke nama tipe seperti yang terlihat rusak di screenshot.

**Field multi-isian (permintaan baru dalam laporan yang sama):** tipe
field `'multi'` ditambahkan ke dropdown tipe — grid multi-kotak
bernomor ATAU mode teks satu blok, pola input IDENTIK dengan
`renderTwoFASection`'s backup codes (Bagian 1, sesi v1.10.0) tapi
GENERIK untuk field key apa pun (bukan hardcode ke satu field 2FA),
sehingga bisa dipakai berkali-kali untuk beberapa field multi berbeda
dalam satu kategori. Jumlah isian bisa diatur pengguna (2–30, default
10) lewat input baru yang muncul saat tipe "Multi-isian" dipilih.
Nilainya tetap disimpan sebagai satu string di
`VaultEntry.customFields[key]` (dipisah newline saat serialisasi,
dipecah lagi saat render) — TIDAK mengubah tipe `customFields` yang
sudah dipakai luas di banyak tempat sejak v1.10.0.

**Perubahan skema:** `CategoryFieldDef.type` (`lib/types.ts`) menambah
opsi `'multi'`, plus `CategoryFieldDef.multiCount?: number`. Field
baru, opsional — backward-compat penuh dengan `defaultCatFieldOverrides`/
`CustomCategory.fields` yang sudah tersimpan dari v1.10.0.

**Test:** 14 test baru — 8 untuk dropdown kustom (`CategoryManager.test.tsx`:
label trigger, buka/tutup menu, pilih tipe, klik backdrop, toggle
buka-tutup via trigger yang sama, input jumlah isian muncul/hilang/
dibatasi 2–30) dan 6 untuk rendering field multi di form entri
(`EntryForm.test.tsx`: label & jumlah isian benar, grid sesuai
`multiCount` bukan default 10, isolasi antar kotak, toggle mode
grid↔teks mempertahankan isi, parsing teks-ke-array, reset saat ganti
kategori). Satu gap cakupan ditemukan & ditutup di tengah proses:
test awal untuk dropdown tidak menguji kemampuan **toggle-tutup**
(klik trigger yang sedang terbuka untuk menutupnya lagi) — dibuktikan
dengan sengaja merusak logika toggle dan mendapati semua test tetap
lolos; ditambahkan test khusus untuk skenario itu, divalidasi ulang
dengan cara yang sama. Setiap fix lain juga divalidasi dengan sengaja
merusak logikanya lebih dulu dan mengonfirmasi test yang relevan gagal
tepat sasaran. 149→163 test, semuanya lolos.

**Verifikasi:** `tsc --noEmit` 0 error, `eslint --max-warnings 0` 0
error/warning, `vitest run` 163/163 lolos.

### v1.10.0 — Fitur Besar: Verifikasi 2 Langkah, Lock/Unlock Kategori, Field Kategori Dinamis (2026-08-10)

**Konteks:** permintaan fitur baru dari pengguna (bukan bug fix) —
(1) field Verifikasi 2 Langkah untuk kategori Email dengan pola input
kode cadangan identik seed phrase crypto; (2) kemampuan mengunci
kategori (default maupun custom) dari edit/hapus tidak sengaja,
dengan indikator lock/unlock; (3) field form per kategori bisa
dikustomisasi pengguna lewat Pengaturan, bukan hardcode di kode,
berlaku untuk kategori default maupun custom secara setara.

#### 1. Verifikasi 2 Langkah (kategori Email)

Field baru di `VaultEntry` (menghormati aturan Schema BEKU di
`lib/types.ts` — field baru ditambahkan, field lama tidak diubah):
`twoFAEnabled`, `twoFAPhone`, `twoFARecoveryEmail`,
`twoFABackupCodes`. Toggle Aktif/Nonaktif menyembunyikan/menampilkan
field pemulihan. Kode cadangan (selalu 10 kode, tanpa opsi
ganti-panjang seperti seed phrase 12/24) memakai pola input yang
IDENTIK dengan `renderSeedSection()` — mode grid per-kode bernomor
atau mode teks satu blok (pemisah baris atau spasi), dengan konversi
dua arah. Data 2FA di-reset otomatis saat kategori diganti (tidak
"menempel" dari kategori sebelumnya), konsisten dengan penanganan
`seedWords` yang sudah ada. 10 test baru di `EntryForm.test.tsx`.

#### 2. Lock/Unlock Kategori

State `lockedCatIds` ditambahkan paralel dengan `lockedIds` (yang
sudah ada untuk entri), mengalir lewat seluruh siklus hidup vault
(setup, unlock, save, export, import, sync antar perangkat) —
tersimpan di dalam payload vault terenkripsi, bukan localStorage
plain, konsisten dengan `customCats`.

**Temuan & perbaikan penting selama implementasi:** audit menyeluruh
menemukan **11 titik** pemanggilan `saveVault`/`exportBackup` di 6
file (`VaultListView`, `EntryForm`, `EntryCard`, `DetailView`,
`BackupModal`, `CategoryManager`) yang awalnya tidak menyertakan
`lockedCatIds` — setiap aksi sehari-hari terhadap entri (favorit,
hapus, pulihkan, kunci) akan diam-diam menimpa data kategori terkunci
jadi kosong. Diperbaiki di seluruh titik, diverifikasi dengan script
penghitung argumen struktural (menangani nested parentheses dan
multi-line call dengan benar) — bukan grep manual yang rawan
melewatkan satu titik.

UI: tombol Lock/Unlock (icon biru saat terkunci, komponen `IconButton`
dengan varian `colorHover="lock"` yang sudah disiapkan di kode sejak
sebelumnya tapi belum pernah dipakai) muncul di setiap kategori —
default maupun custom. Tombol Edit & Hapus kategori custom otomatis
nonaktif saat terkunci, dengan proteksi berlapis: atribut `disabled`
di UI, guard eksplisit di dalam fungsi handler itu sendiri (diekstrak
sebagai pure function `isCategoryLocked` di `lib/utils.ts`, bukan
inline), dan `pointer-events: none` di CSS.

**Pelajaran metodologi test yang ditemukan sesi ini:** dua test awal
yang mengklaim menguji "guard lapis kedua" di dalam handler ternyata
tidak menguji apa pun secara berarti — dibuktikan dengan sengaja
menghapus guard-nya dan test tetap lolos, dua kali dengan pendekatan
berbeda. Akar masalah: React mencegah `onClick` terpanggil sama
sekali pada elemen dengan prop `disabled=true`, berdasarkan prop
render internal, bukan atribut DOM — sehingga tidak ada cara
memicu lapisan guard lewat simulasi klik UI. Diperbaiki dengan
mengekstrak logika guard sebagai pure function yang diuji unit secara
langsung (`lib/__tests__/utils.test.ts`), tervalidasi dengan sengaja
merusak fungsi itu sendiri dan mengonfirmasi test gagal tepat
sasaran. 9 test UI + 5 test unit baru.

#### 3. Field Kategori Dinamis

Perubahan arsitektur paling signifikan sesi ini — field per kategori
sebelumnya hardcode statis (`FIELDS_BY_CAT` di `EntryForm.tsx`),
sekarang data yang bisa dikustomisasi pengguna:

- `CategoryFieldDef` (interface baru di `lib/types.ts`) — definisi satu
  field (key, label, type). Field bawaan tetap memetakan ke properti
  `VaultEntry` asli (backward-compat penuh dengan data lama); field
  kustom baru disimpan generik di `VaultEntry.customFields` (field
  baru, Schema BEKU dihormati).
- `defaultCatFieldOverrides` (state store baru, tersimpan di vault
  terenkripsi) menyimpan kustomisasi field kategori DEFAULT.
  `CustomCategory.fields` (field baru, opsional) menyimpan field
  kategori CUSTOM. **Keputusan desain yang dipertimbangkan lalu
  dibatalkan:** sempat mempertimbangkan menyimpan override kategori
  default sebagai "entri bayangan" di dalam `customCats` — dibatalkan
  setelah audit menunjukkan ini akan menyebabkan duplikasi ID dan
  render ganda di banyak tempat (Sidebar, VaultListView,
  CategoryManager yang semuanya mengasumsikan `customCats` murni
  berisi kategori custom asli).
- `getFieldsForCat()` digabung ulang total — menggabungkan field
  bawaan dengan override dari pengguna, fallback ke perilaku lama
  persis jika belum ada override (tidak ada perubahan untuk pengguna
  yang belum menyentuh fitur ini). 14 test unit di
  `dynamicFields.test.ts` mencakup setiap kombinasi.
- Field kustom (key bebas, di luar `keyof VaultEntry`) butuh mekanisme
  render terpisah — `FieldKey` diubah jadi "branded string"
  (`keyof VaultEntry | (string & {})`) untuk mempertahankan
  type-safety field bawaan sambil menerima key bebas. State React
  terpisah (`customFieldValues`) menampung nilai field kustom karena
  `values` (bertipe `Partial<VaultEntry>`) tidak bisa menerima key
  sembarang secara type-safe.
- UI editor field (`CategoryManager.tsx`, mode baru `'edit-fields'`):
  tombol "Kelola Field" di setiap kategori (dinonaktifkan saat
  terkunci, terintegrasi dengan fitur lock/unlock di atas). Field
  bawaan ditandai badge "Bawaan", tidak bisa dihapus tapi labelnya
  bisa diubah. Field kustom baru mendapat key otomatis dari slug
  labelnya (prefix `custom_`, disinkronkan real-time saat mengetik —
  berhenti disinkronkan begitu field pernah tersimpan, supaya key
  tidak berubah-ubah setelah data mulai terisi). Validasi mencegah
  field tanpa nama dan key duplikat. Tombol "Kembalikan ke bawaan"
  mengisi ulang draft tanpa langsung menghapus data tersimpan.
  10 test UI di `CategoryManager.test.tsx`.
- **Refactor signature `saveVault`/`exportBackup` yang dipertimbangkan
  lalu ditolak:** sempat mempertimbangkan mengubah kedua fungsi ini
  jadi menerima satu objek parameter (bukan terus menambah parameter
  posisional), untuk mencegah kelas bug "titik pemanggilan lupa
  diupdate" terulang lagi setelah insiden `lockedCatIds` di atas.
  Ditolak untuk sesi ini — risiko mengedit kembali 17 titik pemanggilan
  sekaligus dinilai lebih besar dari manfaatnya untuk menambah satu
  parameter lagi; dicatat sebagai kandidat kerja mendatang jika pola
  ini terus berulang.
- Sengaja TIDAK diimplementasikan: drag-and-drop reorder field. Sempat
  ditulis CSS yang menyiratkannya (`cursor: grab` pada handle icon)
  lalu diperbaiki jadi `cursor: default` murni dekoratif — UI tidak
  boleh menjanjikan interaksi yang logikanya belum ada.

**Test baru total sesi ini: 48** (10 EntryForm 2FA + 9 UI lock/unlock +
5 unit `isCategoryLocked` + 14 unit `getFieldsForCat` + 10 UI field
editor). 101→149 test, semuanya lolos.

**Verifikasi:** `tsc --noEmit` 0 error, `eslint --max-warnings 0` 0
error/warning, `vitest run` 149/149 lolos.

### v1.9.1 — Audit Penuh: Icon Kategori Hilang, Token Z-Index Tidak Terdefinisi, Integritas Dokumentasi README (2026-08-09)

**Konteks:** pengguna melaporkan lewat screenshot: (1) icon kategori
kosong/polos di semua entri vault, (2) membuka sidebar navigasi membuat
tampilan "Semua Entri" di baliknya tetap terlihat tumpang-tindih dan
sidebar sulit diklik, dan secara terpisah menegur README.md tidak
akurat soal versi proyek saat ini.

**Bug fix nyata (2 akar masalah independen, ditemukan sudah ada sejak
sebelum sesi-sesi audit sebelumnya — bukan regresi dari perubahan
Claude, tapi tanggung jawab tetap diperbaiki tuntas):**

- **Icon kategori 100% tidak terlihat di semua entri default** —
  `components/entries/CategoryIcon.tsx`: warna icon (`CAT_ICON_COLORS`)
  memakai string literal `var(--cat-sosmed)` dst untuk prop `color`
  Lucide (diteruskan ke atribut SVG `stroke`), tapi token `--cat-*`
  **tidak pernah didefinisikan** di `styles/tokens.css` maupun
  `lib/design-tokens.ts` di seluruh proyek — komentar kode lama
  menyebut sesi "F2-02" yang rupanya tidak pernah menuntaskan
  pembuatan tokennya. `stroke` yang gagal resolve membuat SVG
  ter-render tanpa warna sama sekali (kotak latar tetap tampil karena
  itu `rgba()` konkret terpisah, hanya icon-nya yang hilang).
  Diperbaiki dengan `CAT_HEX`, satu peta warna solid per kategori
  (nilai hex sama persis dengan RGB yang sudah dipakai warna latar —
  dikonfirmasi ulang, bukan warna baru) yang menjadi sumber tunggal
  untuk warna latar (alpha rendah) MAUPUN warna icon (solid),
  sehingga keduanya tidak mungkin drift lagi.
  Ditemukan bersamaan: kategori **"Catatan"** (`note` — kategori aktif
  dengan field form sendiri di `EntryForm.tsx`, bukan sisa kode mati)
  ternyata sama sekali tidak terdaftar di peta icon manapun,
  jatuh ke fallback ikon "lainnya" yang salah makna. Ditambahkan
  `StickyNote` sebagai ikonnya. Diverifikasi terprogram (bukan hitung
  manual) bahwa seluruh 9 kategori di `DEFAULT_CATEGORIES` sekarang
  tercakup penuh.
- **Sidebar tumpang-tindih dengan konten & sulit diklik** — ternyata
  gejala dari masalah yang jauh lebih luas: seluruh sistem token
  `z-index` proyek (`--z-sticky`, `--z-content`, `--z-dropdown`,
  `--z-sidebar`, `--z-modal`, `--z-toast`, `--z-top`) dipakai di **11
  file CSS berbeda** tapi **tidak satu pun pernah didefinisikan
  nilainya** — pola bug yang identik dengan kasus `--cat-*` di atas.
  `z-index` yang gagal resolve jatuh ke initial value `auto`, sehingga
  stacking order elemen-elemen ini ditentukan urutan DOM, bukan
  hierarki yang dimaksud — inilah sebabnya konten halaman utama bisa
  tampil di atas sidebar dan menerima klik lebih dulu. Ditambahkan
  `zIndex` ke `lib/design-tokens.ts` sebagai sumber kebenaran,
  di-generate ke `tokens.css` lewat `scripts/generate-tokens.ts` yang
  sudah ada. Nilai `--z-modal` (200) dan `--z-top` (9999) BUKAN angka
  baru — keduanya dikonfirmasi dari komentar sejarah eksplisit di
  `styles/components/modal.css` dan `styles/components/lock.css` yang
  menyebutkan literal lama sebelum standarisasi ke token; level
  lainnya disusun logis dari konteks pemakaian yang sudah tersirat di
  setiap selector. Sekalian ditemukan dan diperbaiki: `.sidebar` &
  `.sidebar-overlay` memakai token yang salah pilih secara semantik
  (`--z-toast`, bukan `--z-sidebar` yang namanya sudah persis cocok
  dan sudah dipakai versi mobile `.drawer-overlay` untuk komponen
  yang sama).

**Integritas dokumentasi README (teguran pengguna, dikonfirmasi
akurat):** badge "Versi saat ini" di baris 6 masih menyatakan `v1.7.0`
— tidak pernah diperbarui sejak sesi v1.8.0, dua rilis tertinggal.
Bagian "Versioning" masih menyebut nilai contoh `1.6.3` di ketiga
tempat DAN secara implisit menyuruh mengedit `public/sw.js` secara
manual — bertentangan dengan mekanisme auto-sync `prebuild` yang sudah
dibangun sejak v1.9.0; ini bukan cuma angka basi, tapi dokumentasi
yang salah secara konseptual. Bagian "Struktur Folder" tidak menyebut
`lib/design-tokens.ts` maupun folder `scripts/` sama sekali, padahal
keduanya adalah bagian inti dari sistem token proyek. Ketiganya
ditulis ulang: badge dinaikkan ke versi aktual, bagian Versioning
membedakan tempat yang harus diedit manual (`constants.ts`,
`package.json`) vs otomatis (`sw.js`, dengan catatan `package.json`
belum punya mekanisme otomatis serupa — dicatat sebagai kandidat kerja
mendatang, bukan diklaim selesai), dan Struktur Folder melengkapi
`design-tokens.ts` + `scripts/`.

**Test baru:**
- `components/entries/__tests__/CategoryIcon.test.tsx` — 12 test:
  satu per kategori default (`it.each` atas `DEFAULT_CATEGORIES`
  langsung, bukan daftar hardcode terpisah yang bisa basi lagi) yang
  memverifikasi `stroke` SVG selalu hex/rgb solid, source file bebas
  dari `var(--cat-` di kode aktif (komentar penjelas dikecualikan),
  ikon "note" spesifik memakai `StickyNote`, dan guard jumlah kategori.
- `lib/__tests__/zIndexTokens.test.ts` — 10 test: ketujuh token
  `--z-*` ada di `tokens.css` dengan nilai yang sama dengan
  `lib/design-tokens.ts`, urutan hierarki logis (sticky/content <
  dropdown < sidebar < modal < toast < top), dan `.sidebar`/
  `.sidebar-overlay` memakai token yang benar.

Total proyek naik dari 79 menjadi **101 test**, semuanya lolos. Setiap
fix divalidasi dengan sengaja mereproduksi kondisi gagalnya lebih
dulu (token lama, kategori hilang, token sidebar salah) untuk
memastikan test barunya benar-benar mendeteksi regresi, baru
dikembalikan ke keadaan benar.

**Verifikasi:** `tsc --noEmit` 0 error, `eslint --max-warnings 0` 0
error/warning, `vitest run` 101/101 lolos.

**Audit 13-kategori test (diminta eksplisit oleh pengguna) — dilaporkan
apa adanya, termasuk yang TIDAK applicable atau TIDAK ada test-nya,
bukan diklaim lolos semua:**

| # | Kategori | Hasil |
|---|---|---|
| 1 | Typecheck | ✅ 0 error |
| 2 | ESLint | ✅ 0 error/warning |
| 3 | Vitest Unit Test | ✅ 101/101 lolos, 15 file |
| 4 | Crypto/Encryption | ✅ 11/11 lolos (`lib/__tests__/crypto.test.ts`) |
| 5 | Secret-handling | ⚠️ 41 test terkait (vaultService, storage, crypto) lolos, tapi tidak ada test khusus yang memverifikasi tidak ada kebocoran plaintext secret ke log/storage |
| 6 | Integration | ❌ Tidak ada suite berlabel "integration" secara eksplisit (vaultService.test.ts bersifat integration-like tapi tidak diberi label demikian) |
| 7 | IndexedDB/Storage | ❌ Proyek tidak memakai IndexedDB sama sekali (murni `localStorage`, dikonfirmasi nihil di seluruh kode) — Storage test yang applicable (poin 5) lolos 22/22 |
| 8 | Data Integrity & Migration | ⚠️ `lib/crypto.ts` punya `decryptLegacy` untuk migrasi dari format lama (vault-private-offline), **tidak ada test sama sekali** untuk fungsi ini |
| 9 | PWA/Service Worker | ⚠️ Hanya sinkronisasi versi (`swVersion.test.ts`, 2 test) yang teruji; perilaku fetch handler/cache strategy/auto-update SW tidak punya test otomatis |
| 10 | Playwright E2E | ❌ Tidak ada `playwright.config.ts` atau file `.spec.ts` sama sekali di proyek — tidak ada E2E suite untuk dijalankan |
| 11 | Dependency + Secret Scan | ⚠️ `npm audit` menemukan 6 kerentanan nyata (4 high: undici, vite, js-yaml, brace-expansion; 2 low: @babel/core, esbuild) — semuanya di rantai dependency dev-only (vite/vitest tooling), TIDAK ada di `dependencies` produksi (next, react, zustand, framer-motion, lucide-react, pdf-lib, clsx). Tidak dijalankan `npm audit fix` tanpa persetujuan eksplisit karena berisiko mengubah versi vitest yang bisa memengaruhi 101 test yang sudah lolos. Secret scan kode sumber (regex untuk pola API key/token/password hardcode): bersih, tidak ditemukan. Tidak ada file `.env` di proyek |
| 12 | Production Build | ⚠️ `npm run build` gagal — bukan di kode, tapi di titik fetch font Google (`fonts.googleapis.com` tidak ada di allowlist jaringan sandbox). Hook `prebuild` (sinkronisasi token & versi) dikonfirmasi sukses berjalan lebih dulu sebelum kegagalan itu terjadi |
| 13 | Offline Smoke Test | ⚠️ Tidak bisa dijalankan end-to-end di browser sungguhan (bergantung pada Production Build yang gagal di poin 12). Audit statis dilakukan sebagai gantinya: (a) `sw.js` memakai pola network-first-dengan-fallback-cache untuk navigasi — pola offline-capable yang benar; (b) dikonfirmasi nihil pemanggilan `fetch`/network apa pun di `vaultService.ts`, `crypto.ts`, `storage.ts` — alur unlock-decrypt-baca vault 100% lokal; (c) `next/font/google` men-download font SEKALI saat build time lalu di-hosting sendiri sebagai asset statis (bukan fetch runtime) — kegagalan di poin 12 murni soal build-time di sandbox ini, BUKAN indikasi aplikasi akan rusak saat offline setelah build berhasil di lingkungan dengan akses internet; (d) `manifest.json` valid dan lengkap field wajib PWA |

**Kesimpulan audit:** kategori 1–4 dan sebagian besar 3 (unit test)
sungguh-sungguh solid dan terverifikasi. Kategori 5, 8, 9 punya
cakupan test parsial dengan gap yang dilaporkan jujur, bukan
disembunyikan. Kategori 6, 7, 10 tidak applicable atau tidak ada
infrastrukturnya sama sekali di proyek — bukan gagal dijalankan,
memang belum pernah dibangun. Kategori 11 dan 12 membuahkan temuan
nyata (kerentanan dependency dev-only, keterbatasan jaringan sandbox)
yang dilaporkan lengkap tanpa tindakan sepihak mengubah dependency.
Kategori 13 diganti audit statis dengan alasan eksplisit kenapa E2E
sungguhan tidak bisa dijalankan di lingkungan ini.

### v1.9.0 — Sinkronisasi Versi Satu Sumber Kebenaran + Fix Konflik Transform Toggle Password (2026-08-09)

**Konteks:** sesi terpisah dari v1.8.0 di atas — user menegaskan penomoran
versi proyek harus punya satu sumber kebenaran mutlak, dan melaporkan
rasa tidak nyaman (tanpa bisa menunjuk persis apanya) saat menekan ikon
mata show/hide password di form tambah/edit entri.

**Bug fix nyata (2 laporan independen, semua diverifikasi dengan test baru):**

- **`CACHE_VER` di `public/sw.js` tertinggal dari `APP_VERSION`:**
  ditemukan saat audit v1.8.0 (`CACHE_VER='v1.6.3'` padahal `APP_VERSION`
  sudah `'1.8.0'`), sempat sengaja tidak diubah dulu karena di luar scope
  laporan bug saat itu. Sekarang ditangani sebagai fix permanen:
  `scripts/generate-sw-version.ts` membaca `APP_VERSION` dari
  `lib/constants.ts` dan menulis ulang `CACHE_VER` secara otomatis,
  dipanggil lewat hook `"prebuild"` baru di `package.json` — setiap
  `npm run build` selalu menyinkronkan keduanya tanpa langkah manual.
  `lib/constants.ts` sekarang satu-satunya sumber kebenaran untuk versi
  di seluruh proyek — kenaikan `1.8.0 → 1.9.0` di sesi ini adalah
  pemakaian pertama mekanisme ini untuk tujuan aslinya (sebelumnya hanya
  diuji dengan drift simulasi).
- **Konflik `transform` pada tombol toggle show/hide password:** tombol
  mata (`className="form-pw-toggle btn-icon"`) punya DUA rule CSS yang
  sama-sama menulis `transform` pada elemen yang sama —
  `.form-pw-toggle { transform: translateY(-50%) }` untuk positioning
  vertikal, dan `.btn-icon:active { transform: scale(0.93) }` untuk
  press-feedback. CSS tidak menggabungkan dua `transform` dari sumber
  berbeda; nilai yang menang menimpa total. Setiap tombol ditekan,
  `translateY(-50%)` hilang sesaat, tombol meloncat posisi vertikalnya
  secara mikro (~150ms) lalu meloncat balik saat dilepas — inilah sumber
  laporan "rasanya tidak nyaman saat ditekan" yang sulit dijelaskan
  persis. Diperbaiki dengan mengganti positioning `.form-pw-toggle` dari
  `transform: translateY(-50%)` ke `margin-top: -16px` (matematis
  identik untuk elemen bertinggi tetap 32px, diverifikasi lewat
  `getComputedStyle` di `jsdom`), sehingga `transform` sepenuhnya milik
  state `:active` tanpa kemungkinan konflik properti apa pun. Sekalian
  ditambahkan `transition: transform 120ms var(--ease-spring)` eksplisit
  ke `.btn-icon:active` (sebelumnya tidak ada sama sekali, sehingga
  `scale(0.93)` muncul/hilang secara instan/patah) — perbaikan di level
  base class ini otomatis berlaku untuk semua tombol icon lain di
  proyek yang memakai `.btn-icon`, tidak cuma toggle password.

**Test baru:**
- `lib/__tests__/swVersion.test.ts` — contract test yang memverifikasi
  `CACHE_VER` di `sw.js` selalu sama dengan `APP_VERSION`, dan bahwa
  hook `prebuild` benar-benar merujuk `sw-version` (2 test).
- `lib/__tests__/pwToggleCss.test.ts` — regression test yang
  memverifikasi `.form-pw-toggle` tidak pernah mendeklarasikan
  `transform` lagi, dan `.btn-icon:active` selalu punya `transition`
  untuk `transform`-nya (3 test).

Total proyek naik dari 74 menjadi **79 test**, semuanya lolos. Kedua fix
di atas divalidasi dengan sengaja mereproduksi kondisi gagalnya lebih
dulu (drift versi, transform lama) untuk memastikan test barunya
benar-benar mendeteksi regresi, baru dikembalikan ke keadaan benar.

**Verifikasi:** `tsc --noEmit` 0 error, `eslint --max-warnings 0` 0
error/warning, `vitest run` 79/79 lolos. `npm run build` dikonfirmasi
memicu hook `prebuild` secara otomatis (diuji dengan sengaja merusak
`CACHE_VER` lalu menjalankan `npm run build` — `prebuild` memperbaikinya
sebelum `next build` sungguhan mulai). Build produksi penuh tidak bisa
diselesaikan sampai tuntas di sandbox sesi ini karena `next/font/google`
butuh akses jaringan ke `fonts.googleapis.com` yang tidak tersedia di
lingkungan tersebut — bukan berkaitan dengan perubahan di sesi ini
(`app/layout.tsx` tidak disentuh); perlu dicoba di mesin lokal atau saat
deploy ke Vercel.

### v1.8.0 — Audit UI: Konsistensi Ikon Filter, Urutan Settings, Bug Tombol "Lainnya" (2026-08-08)

**Bug fix nyata (3 laporan independen, semua diverifikasi dengan test baru):**

- **Filter chips `VaultListView`:** sebelumnya label `fav`/`locked` diberi
  emoji `★`/`🔒` hardcode di dalam string, sementara `all`/`no_pass` tidak
  punya penanda visual sama sekali — tidak konsisten. Diganti dengan
  `FILTER_META`, peta `{icon, label}` module-level (pola sama dengan
  `IMETA` di `HealthCheckPanel`) memakai ikon Lucide yang sama persis
  dengan badge favorit/terkunci di `EntryCard` (`Star`, `Lock`), ditambah
  `LayoutGrid` untuk "Semua" dan `ShieldOff` untuk "Tanpa Pass". Semua 4
  chip sekarang konsisten.
- **Urutan section `SettingsView`:** "Info Vault" sebelumnya dirender
  sebelum "Kesehatan Password". Ditukar — Info Vault sekarang section
  paling bawah, sesuai maksud halaman (ringkasan vault sebagai penutup).
  `openSections` initial state dirapikan urutannya agar sinkron dengan
  urutan render.
- **Tombol "+N masalah lainnya" `HealthCheckPanel`:** root cause — elemen
  ini sebelumnya `<p>` statis tanpa `onClick` atau state apa pun; klik
  tidak melakukan apa-apa sama sekali (fitur belum pernah
  diimplementasikan, bukan regresi). Ditambahkan state `expanded`,
  diganti jadi `<button aria-expanded>` yang toggle antara 6 item
  (`VISIBLE_ISSUES_LIMIT`) dan daftar lengkap, dengan label berubah jadi
  "Tampilkan lebih sedikit" + chevron rotate saat terbuka. `key` daftar
  masalah diganti dari index array (`key={i}`) menjadi
  `${issue.entryId}-${issue.type}-${i}` karena panjang list kini dinamis.

**Test baru:** `components/settings/__tests__/HealthCheckPanel.test.tsx`
— file test React pertama untuk komponen ini (5 test: batas 6 item
default, expand ke semua item, collapse kembali, tombol tidak muncul
saat masalah ≤6, `aria-expanded` mencerminkan state). Total proyek naik
dari 69 menjadi 74 test, semuanya lolos.

**Ditemukan saat audit, ditangani di v1.9.0 (lihat entri di atas):**
`public/sw.js` — `CACHE_VER` masih `'v1.6.3'`, tertinggal dari
`APP_VERSION`. Sengaja tidak diubah di sesi v1.8.0 karena di luar scope
laporan bug saat itu dan menaikkan `CACHE_VER` memaksa cache-busting
penuh untuk semua pengguna — dampaknya lebih besar dari sekadar
penomoran, jadi diperlakukan sebagai keputusan sadar terpisah.

**Verifikasi:** `tsc --noEmit` 0 error, `eslint --max-warnings 0` 0
error/warning, `vitest run` 74/74 lolos. `next build` tidak bisa
dijalankan sampai selesai di sandbox sesi ini karena `next/font/google`
butuh akses jaringan ke `fonts.googleapis.com` yang tidak tersedia di
lingkungan tersebut — bukan berkaitan dengan perubahan di sesi ini
(`app/layout.tsx` tidak disentuh).

### v1.7.0 — Audit Penuh: 6 Bug Terverifikasi + Integritas Dokumentasi + Next.js 16.3.0 (2026-08-07)

**Catatan penomoran versi:** sesi ini awalnya dirilis sebagai draft
`v1.6.4`, mengikuti kontinuitas rantai hotfix `v1.6.x` yang sudah ada.
Dikoreksi ke `v1.7.0` karena konvensi versioning proyek ini sendiri
(lihat `lib/constants.ts`) mendefinisikan MINOR sebagai "multi-bug fix"
— sesi ini mencakup 6 bug fix independen, bukan satu hotfix spesifik
(PATCH). Aturan diikuti secara ketat, bukan sekadar kontinuitas nomor.

**Latar belakang:** audit menyeluruh atas seluruh codebase (bukan hotfix reaktif atas satu laporan bug seperti versi-versi sebelumnya). Setiap temuan di bawah dibuktikan lewat eksekusi nyata (test terisolasi) sebelum diperbaiki — beberapa dugaan awal audit ternyata *bukan* bug setelah diverifikasi (lihat catatan di masing-masing bagian) dan tidak diubah.

**🔴 Kritis 1 — Rate-limiting PIN bisa di-bypass total lewat refresh halaman:**
- Root cause: `pinAttempts` dan `pinLockedUntil` hanya tersimpan di Zustand
  store (in-memory) — tidak pernah ditulis ke localStorage, tidak seperti
  `autoLockMinutes`/`customCats`/dll di store yang sama yang memang dibaca
  dari localStorage saat inisialisasi
- Dampak: reload halaman atau PWA tab di-kill OS lalu dibuka lagi
  menghapus counter percobaan dan waktu lockout tanpa jejak — lockout
  5-menit-setelah-5x-salah bisa dilewati semata-mata dengan refresh
- Fix: `LS_PIN_ATTEMPTS`/`LS_PIN_LOCKED_UNTIL` baru di `lib/storage.ts`,
  dibaca saat inisialisasi store (pola sama seperti field lain),
  ditulis di setiap perubahan (`incrementPinAttempts`, `setPinLocked`,
  `resetPinAttempts`, `unlock`), dibersihkan saat `clearAllVaultData`
- Diverifikasi via test: `lib/__tests__/appStore.test.ts` — termasuk
  simulasi reload sungguhan (re-evaluasi modul store dari localStorage,
  bukan sekadar assert nilai di memori)
- **Catatan:** proteksi hash PIN (`sha256` polos tanpa iterasi, dipakai
  sebagai quick-reject sebelum dekripsi PBKDF2 mahal) secara teoretis
  tetap melemahkan proteksi PBKDF2 di skenario *offline* (attacker punya
  salinan localStorage device). Ini keputusan desain yang ada sejak awal,
  bukan regresi, dan TIDAK diubah di sesi ini — didiskusikan tapi
  disepakati bukan prioritas mengingat auto-lock `never` dan PIN
  dipakai sekali saat login, master password sebagai lapisan keamanan
  utama.

**🔴 Kritis 2 — Auto-reload paksa 3 detik saat deploy versi baru:**
- Root cause: service worker `skipWaiting()` tanpa syarat saat instal,
  klien auto-reload 3 detik tanpa opsi tunda maupun pengecekan apakah
  user sedang mengisi form
- Dampak: deploy yang terjadi saat user mengisi form panjang (mis. seed
  phrase) berisiko membuat input yang belum tersimpan hilang
- Fix: `AppShell.tsx` sekarang mengecek `document.activeElement` (input/
  textarea/contenteditable) — auto-reload ditunda kalau user sedang
  mengetik; tombol "Perbarui sekarang" eksplisit selalu tersedia di
  notifikasi, menggantikan reload buta

**🟡 Sedang 3 — Focus-steal di BackupModal saat mengetik:**
- Root cause: `AutoLockManager` memasang listener `keydown` global yang
  update `lastActivityAt` di Zustand di setiap keystroke → `AppShell`/
  `SettingsView` re-render → prop `onClose` yang diteruskan ke
  `BackupModal` jadi closure baru tiap render → `useFocusTrap`'s
  `useEffect` (dependency lama: `[active, onEscape]`) re-run efeknya →
  `firstFocusable?.focus()` merebut fokus dari textarea sync manual
- Fix berlapis: (1) `onEscape` dipindah ke `useRef` di dalam
  `lib/hooks/useFocusTrap.ts` sendiri — efek utama kini hanya bergantung
  pada `active`, jadi hook ini kebal terhadap referensi tidak stabil
  dari pemanggil manapun (perbaikan struktural, bukan cuma di titik
  pemanggilan); (2) `useCallback` ditambahkan di 3 pemanggil
  (`AppShell.tsx`, `SettingsView.tsx`, `BackupReminderModal.tsx`)
  sebagai defense-in-depth
- Diverifikasi via test: `lib/hooks/__tests__/useFocusTrap.test.tsx` —
  membuktikan fokus tidak direbut saat `onEscape` berubah referensi
  tapi `active` tetap sama, sambil memverifikasi fokus-trap awal dan
  `onEscape` (versi terbaru) tetap berfungsi normal

**🟡 Sedang 4 — `handleEmptyBin` di VaultListView.tsx: catch kosong total:**
- Root cause: `catch {}` benar-benar kosong (tanpa rollback, tanpa
  toast error), dan toast sukses ("Sampah dikosongkan") selalu tampil
  di luar try/catch, terlepas dari hasil `saveVault` yang sebenarnya
- **Catatan integritas dokumentasi:** entri changelog v1.6.0 sebelumnya
  mengklaim alur ini "kini menampilkan toast error saat rollback
  terjadi" — klaim itu tidak sesuai kode yang ada di ZIP v1.6.3.
  Kemungkinan regresi di iterasi berikutnya atau disconnect ZIP vs
  commit GitHub (pola serupa catatan lama soal v1.4.6–v1.5.1 yang
  "exist in ZIP output only"). GitHub repo:
  13angganh/vault-next (dikonfirmasi oleh pemilik proyek — sempat
  salah dicatat sebagai karangsengon-03/vault-next di sesi audit ini,
  dikoreksi).
- Fix: `prevRecycleBin` disimpan sebelum diubah; `catch` sekarang
  rollback ke nilai itu dan menampilkan toast error; toast sukses
  hanya tampil kalau memang berhasil (atau autoSave memang nonaktif)
- Diverifikasi via test: **file test komponen React pertama di
  proyek ini**, `components/vault/__tests__/VaultListView.test.tsx` —
  membuktikan rollback+toast error saat `saveVault` gagal (localStorage
  penuh disimulasikan), dan toast sukses saat berhasil
- Efek samping: menemukan `@testing-library/jest-dom` sudah jadi
  dependency tapi `setupFiles: []` di `vitest.config.ts` kosong —
  matcher seperti `toBeInTheDocument()` tidak pernah aktif. Diperbaiki
  (`vitest.setup.ts` baru) — berlaku untuk seluruh test suite ke depan.

**🟡 Sedang 5 — `addCustomCat` melempar exception tak tertangkap:**
- Root cause: `addCustomCat(newCat)` dipanggil telanjang di
  `CategoryManager.tsx` `handleSave`, di luar try/catch manapun — kalau
  `lsSetJson` gagal (localStorage penuh), exception lolos sebagai
  uncaught error di `onClick` handler React
- **Catatan koreksi analisis:** dugaan awal audit bahwa "state memori
  jadi tidak sinkron dengan disk" TIDAK akurat — `set()` Zustand di
  ketiga action kategori (`addCustomCat`/`removeCustomCat`/
  `setCustomCats`) hanya tercapai *setelah* `lsSetJson` sukses, jadi
  urutan yang sudah ada sejak awal sudah mencegah state korup. Yang
  benar-benar diperbaiki murni exception yang tidak tertangkap.
- Fix: try/catch dengan logging ditambahkan di ketiga action di
  `lib/store/appStore.ts` (re-throw setelah logging — perilaku
  pemanggil yang sudah benar seperti `CategoryManager.tsx` tidak
  berubah, cuma jejak diagnostiknya); `handleSave` di
  `CategoryManager.tsx` sekarang membungkus panggilan `addCustomCat`
  dalam try/catch dan menampilkan toast error
- Diverifikasi via test: 3 test baru di `appStore.test.ts` (throw +
  state tidak berubah untuk ketiga action), 1 test komponen baru di
  `components/settings/__tests__/CategoryManager.test.tsx`

**🟡 Sedang 6 — Double-submit PIN via race Enter vs auto-submit:**
- Root cause: auto-submit (`setTimeout(onSubmit, 80)` setelah digit
  ke-`maxLen`) dan Enter key handler bisa sama-sama memicu `onSubmit`
  untuk PIN yang sama, kalau user menekan Enter dalam window 80ms itu
  — di `LockScreen.tsx`, satu kesalahan PIN akhirnya dihitung sebagai
  dua percobaan lewat `incrementPinAttempts`, mempercepat lockout
  secara tidak adil
- Fix: guard idempotency (`submittedForValue` ref + `submitOnce`) di
  `PINPad.tsx` — hanya panggilan pertama untuk setiap pengisian PIN
  yang lolos ke `onSubmit`; guard direset otomatis saat `value.length`
  turun dari `maxLen` (user mulai mengisi ulang), supaya PIN identik
  di percobaan berikutnya tetap bisa disubmit, bukan terblokir permanen
- Diverifikasi via test: `components/lock/__tests__/PINPad.test.tsx` —
  race Enter+auto-submit hanya sekali panggil, auto-submit normal tetap
  jalan, PIN identik di percobaan berikutnya tetap bisa submit, dan
  mengisi-ulang-sebelum-auto-submit-selesai membatalkan submit lama

**🟢 Integritas Dokumentasi — klaim test yang tidak pernah didukung file test nyata:**
- Audit menemukan **0 file `.test.tsx`** di seluruh proyek pada titik
  ini, meski changelog v1.6.2 dan v1.6.3 (lihat di bawah) mengklaim
  fix masking password "diverifikasi via test isolasi, elemen DOM node
  identik (`toBe`, bukan `toEqual`)" dan sejenisnya
- Reasoning teknis fix-fix itu sendiri tetap valid (dikonfirmasi ulang
  lewat MDN dan React docs) — yang tidak berdasar murni klaim
  verifikasinya
- Ditutup dengan bukti nyata, bukan sekadar koreksi teks:
  `components/entries/__tests__/EntryForm.test.tsx` (5 test) membuktikan
  persis klaim yang dulu tidak berdasar — identitas DOM node via `toBe`,
  `type` selalu `'text'`, className masking sesuai state, fokus & value
  bertahan lewat toggle (termasuk simulasi urutan `mousedown` sebelum
  `click` seperti browser sungguhan, memverifikasi fix `preventDefault`
  v1.6.3)
- Dua klaim serupa lain (soal `key` dinamis memicu remount, dan
  pendekatan custom-masking yang dibatalkan) diberi catatan integritas
  di tempatnya masing-masing — tidak ditutup test baru karena kodenya
  sendiri sudah tidak ada di codebase saat ini (dihapus di v1.6.3 atau
  memang tidak pernah di-commit)
- **Ditutup di sesi lanjutan (masih v1.7.0):** klaim serupa "diverifikasi
  dengan test yang men-spy `PDFPage.drawText`" untuk `lib/exportPdf.ts`
  — awalnya dicatat sebagai "belum ditutup, di luar cakupan sesi ini",
  lalu diperbaiki menyusul permintaan eksplisit. `lib/__tests__/exportPdf.test.ts`
  (4 test baru) membuktikan klaim itu: karakter `⚠`/`★` tidak pernah
  dikirim ke `drawText`, seed phrase 24 kata dan wallet address panjang
  tertulis utuh tanpa elipsis truncation. Setiap assertion divalidasi
  lewat mutation check manual sebelum dianggap final — termasuk
  menemukan dan memperbaiki data uji wallet address yang semula terlalu
  pendek (74 karakter) untuk benar-benar memicu ambang truncation lama
  (90 karakter), yang berarti test versi pertama lulus karena kebetulan,
  bukan karena benar-benar menguji fix-nya.

**⚙️ Upgrade Next.js 16.2.4 → 16.3.0:**
- Rilis resmi 2026-08-03. Peningkatan inti (memori dev, kecepatan build,
  throughput SSR) zero perubahan kode; fitur besar (Instant Navigations,
  Cache Components) opt-in via flag, tidak diaktifkan di sesi ini
- Dipertimbangkan juga: security patch terpisah di 16.2.6 (2026-05-07,
  7 CVE High severity — DoS Server Components, middleware/proxy bypass,
  dll). Dinilai exposure minimal untuk proyek ini karena arsitekturnya
  100% client-rendered (tidak ada `'use server'`, Route Handler, atau
  `middleware.ts` di kode aplikasi) — tapi upgrade ke 16.3.0 sekaligus
  membawa proyek ini melewati batas versi aman itu juga
- `react`/`react-dom` **tidak perlu diubah** — dikonfirmasi langsung dari
  `npm view next@16.3.0 peerDependencies`: range mencakup `^19.0.0`,
  `19.2.4` yang terpasang sudah kompatibel
- `eslint-config-next` dinaikkan bersamaan ke `^16.3.0`
- Diverifikasi: `npm install` tanpa peer-dependency warning, typecheck
  bersih, lint bersih, 65/65 test lulus, production build sehat
  struktural (`next build` menghasilkan output identik — kegagalan
  build di lingkungan audit murni network-restricted terhadap Google
  Fonts, tervalidasi dengan bypass sementara lalu dikembalikan)

**Ringkasan verifikasi akhir sesi:** typecheck 0 error, lint 0 warning,
69/69 test lulus di 10 file (naik dari 41 test di 3 file sebelum sesi
ini — 7 file test baru: 4 file test komponen React pertama di proyek
ini (`VaultListView`, `CategoryManager`, `PINPad`, `EntryForm`), 1 file
test hook (`useFocusTrap`), dan 2 file test unit/lib
(`appStore`, `exportPdf`).

---

### v1.6.3 — Hotfix: Efek Samping dari Fix v1.6.2 (Fokus Hilang & Animasi Tak Diinginkan) (2026-07-25)

**Hotfix: toggle mata kadang tidak merespons saat sedang mengetik + animasi "turun keluar kotak" tak diinginkan setiap toggle:**
- Root cause: `key` dinamis yang ditambahkan di v1.6.2 sebagai lapisan
  pengaman tambahan (dijaga-jaga, bukan berdasarkan bukti nyata bahwa
  itu diperlukan) memaksa React unmount+mount ulang elemen `<input>`
  sepenuhnya setiap toggle — bukan sekadar update `className` di
  elemen yang sama
- Efek samping 1 (fokus tidak konsisten): remount di tengah elemen
  sedang fokus (saat pengguna mengetik) membuat fokus hilang lalu
  browser harus memutuskan ulang siapa yang fokus — race dengan
  keyboard virtual Android menghasilkan gejala "kadang bisa kadang
  tidak" tepat seperti dilaporkan
- Efek samping 2 (animasi tak diinginkan): remount elemen memicu efek
  visual seolah elemen baru "muncul" — terlihat seperti kotak bergerak
  turun keluar container, kemungkinan terkait auto-scroll browser
  Android saat elemen fokus di-recreate ketika keyboard virtual aktif
- Fix: `key` dinamis DIHAPUS sepenuhnya. Ternyata tidak lagi diperlukan
  — root cause asli (konflik `type=password` dengan CSS masking, fix
  v1.6.2) sudah teratasi murni lewat `type` yang selalu `'text'`;
  perubahan `className` pada elemen yang sama sudah cukup untuk browser
  menerapkan ulang CSS tanpa perlu remount sama sekali
- Tambahan: tombol toggle mata (`form-pw-toggle`) diberi
  `onMouseDown={(e) => e.preventDefault()}` — mencegah button mengambil
  alih fokus dari input saat ditekan (mousedown pada button biasanya
  blur input dulu sebelum onClick jalan), memastikan fokus tetap di
  input sepanjang toggle terjadi, bukan cuma karena elemen tidak lagi
  di-remount
- Diverifikasi via test: elemen DOM node input terbukti identik
  (`toBe`, bukan `toEqual`) sebelum dan sesudah toggle — konfirmasi
  tidak ada remount; fokus dan value yang sedang diketik terbukti tidak
  terganggu oleh toggle. **[Catatan integritas dokumentasi, v1.7.0]**:
  klaim ini ditulis di sini sebelum ada test aktual yang membuktikannya —
  audit penuh (Agu 2026) menemukan proyek ini 0 file `.test.tsx` di titik
  itu. Sudah diperbaiki: lihat
  `components/entries/__tests__/EntryForm.test.tsx`, yang membuktikan
  persis klaim di atas (identitas DOM node, `type` selalu `'text'`,
  fokus & value bertahan lewat toggle).

### v1.6.2 — Hotfix Lanjutan: Root Cause Sesungguhnya dari Bug Masking Password (2026-07-25)

**Hotfix: fix v1.6.1 (CSS `-webkit-text-security`) masih gagal — field selalu tampak ter-mask apa pun state toggle-nya:**
- Dikonfirmasi dari laporan pengguna dengan 6 screenshot: baik saat ikon
  mata terbuka maupun tertutup, titik-titik password di form Edit Entri
  tetap tampil identik — CSS masking v1.6.1 tidak pernah "lepas"
- Root cause sesungguhnya (dikonfirmasi via dokumentasi resmi MDN):
  `-webkit-text-security` secara eksplisit **"only affects fields that
  are not of type=password"**. Kode v1.6.1 masih men-set
  `type="password"` saat state tersembunyi (`isPw && !isFieldVisible`),
  sehingga browser berhak mengabaikan CSS masking sepenuhnya dan
  mengandalkan masking native `type=password` — yang kemungkinan tidak
  konsisten ter-refresh saat `type` berganti ke `text` di state
  terlihat, persis pola bug yang sudah dua kali muncul di v1.6.0
- Fix: `type` sekarang **SELALU** `'text'` untuk field password, tidak
  pernah `'password'` lagi — menghilangkan total kondisi di mana browser
  boleh mengabaikan CSS masking. Masking 100% dikendalikan class
  `form-pw-input--masked`, tanpa ambiguitas dengan atribut `type`.
  `key` dinamis (dihapus di v1.6.1 karena dikira tidak perlu) dikembalikan
  untuk memaksa remount elemen saat toggle, sebagai lapisan tambahan
  terhadap kemungkinan sisa rendering font yang tidak ter-refresh
- Diverifikasi via test: `type` konsisten `'text'` sepanjang toggle,
  class masking toggle benar sesuai state, value input tidak pernah
  dimanipulasi (tidak ada risiko korupsi data). **[v1.7.0]**: sama
  seperti catatan di v1.6.3 di atas — klaim ini juga baru benar-benar
  ditutup test di `EntryForm.test.tsx` (test "type atribut SELALU text"
  dan "masking dikendalikan className") pada saat perbaikan v1.7.0,
  bukan saat entri changelog ini ditulis.
- **Catatan jujur:** verifikasi di atas mencakup struktur DOM dan logika
  React saja. Rendering visual CSS di Chrome Android sungguhan TIDAK
  bisa diverifikasi langsung dari environment pengembangan ini (tidak
  ada akses browser bergrafis). Fix ini didasarkan pada root cause yang
  terdokumentasi resmi di MDN, bukan hasil observasi visual langsung —
  mohon konfirmasi di device setelah update sebelum dianggap final

### v1.6.1 — Hotfix: Masking Password di EntryForm & Kejelasan Ikon Salin (2026-07-25)

**Hotfix: fix toggle password v1.6.0 ternyata tidak menyelesaikan akar masalah:**
- v1.6.0 menambah `key` dinamis pada `<input>` untuk memaksa React remount
  saat toggle visibility, dengan asumsi akar masalah ada di reconciliation
  React. Diverifikasi dengan test terisolasi: asumsi ini BENAR secara React
  internals (key dinamis pada elemen tunggal di luar `.map()` memang
  memicu remount di React 19) — tapi ternyata bukan itu akar masalahnya.
  **[Catatan integritas dokumentasi, v1.7.0]**: seperti entri v1.6.2/v1.6.3
  di atas, "test terisolasi" ini juga tidak pernah benar-benar ada sebagai
  file `.test.tsx` di proyek ini pada saat itu. Klaimnya sendiri (key
  dinamis memicu remount di React) adalah perilaku React yang terdokumentasi
  resmi, jadi kemungkinan tetap akurat — tapi tidak lagi relevan untuk
  ditutup test permanen sekarang karena kode `key` dinamis yang dimaksud
  sudah dihapus total di fix v1.6.3; tidak ada apa pun di codebase saat
  ini yang perlu diproteksi test untuk klaim ini.
- Root cause sesungguhnya: perbandingan "EntryCard selalu benar vs
  EntryForm selalu salah" keliru sejak awal — `EntryCard.tsx` (mode
  expand entri) sama sekali tidak memakai `<input type="password">`,
  hanya teks statis (`'••••••••'` vs `value`) yang diganti kondisional.
  Jadi `EntryCard` "selalu benar" bukan bukti masalahnya ada di React —
  itu murni karena tidak pernah menyentuh masking browser sama sekali.
  Masalah sesungguhnya: sebagian Chrome Android tidak konsisten
  me-refresh visual masking titik-titik saat atribut `type` sebuah
  `<input>` berubah, bahkan setelah remount elemen
- Sempat dicoba: custom masking dengan diff logic (memisahkan value asli
  dari presentation value ter-mask). DIBATALKAN setelah test membuktikan
  pendekatan ini bisa merusak data pengguna pada kasus select-and-replace
  (mis. select semua lalu ketik ulang) — risiko tidak sepadan untuk
  aplikasi password manager. **[Catatan integritas dokumentasi, v1.7.0]**:
  "test" di sini juga tidak pernah ada sebagai file nyata. Berbeda dari
  entri lain di atas, klaim ini TIDAK bisa dan tidak perlu ditutup test
  permanen sekarang — pendekatan yang diklaim gagal ini sengaja tidak
  pernah masuk ke codebase final (dibatalkan sebelum commit), jadi tidak
  ada kode yang bisa diuji. Dicatat di sini murni demi kejujuran riwayat,
  bukan sesuatu yang diperbaiki.
- Fix final: CSS `-webkit-text-security: disc` (`.form-pw-input--masked`
  di `entries.css`) — masking murni visual di level CSS, sepenuhnya
  independen dari bagaimana browser menangani perubahan atribut `type`.
  Value `<input>` tidak pernah dimanipulasi, dikontrol React 100% seperti
  biasa. `type` HTML tetap dipertahankan sebagai fallback semantik untuk
  browser yang tidak dukung properti ini (mis. Firefox Android); `key`
  dinamis dari v1.6.0 dihapus karena tidak lagi diperlukan
- Didukung Chrome Android sejak versi 18 (2012) — diverifikasi via data
  caniuse; CSS akhir dikonfirmasi sampai utuh ke output build (bukan
  dibuang oleh Turbopack)

**Fix: ikon Key pada quick-copy password (EntryCard collapsed) tidak jelas maknanya:**
- Bukan bug fungsional — `Key` memang representasi field password
  (berpasangan dengan `User` untuk username), menekannya memang
  menyalin password sesuai desain awal (lihat changelog v1.5.0)
- Masalahnya murni tidak ada indikasi visual "salin" yang terlihat mata
  biasa — sebelumnya hanya ada `aria-label` (screen reader only)
- Fix: tambah `title="Salin Password"` / `title="Salin Username"` pada
  kedua tombol quick-copy (`EntryCard.tsx`) — tooltip native browser
  yang terlihat saat tap-tahan/hover

### v1.6.0 — Fix Toggle Password, Crash Backup/PDF, & Health Check Tidak Lengkap (2026-07-25)

**Bug fix: toggle visibility password di EntryForm tidak sinkron dengan tampilan:**
- Root cause: `<input type>` diganti di elemen DOM yang sama saat toggle Eye/EyeOff,
  tapi beberapa browser mobile (Chromium Android) tidak selalu me-refresh
  masking titik-titik saat atribut `type` diganti tanpa remount elemen
- Fix: tambah `key` dinamis (`${id}-${isFieldVisible ? 'text' : 'password'}`)
  di `renderField()` `EntryForm.tsx` — paksa React remount `<input>` saat toggle

**Bug fix: potensi crash "Maximum call stack size exceeded" saat vault membesar:**
- Root cause: `bufToB64()` di `lib/crypto.ts` memakai
  `String.fromCharCode(...new Uint8Array(buf))` — spread argumen ke fungsi
  punya batas jumlah elemen di JS engine; ciphertext vault (seluruh entri
  dienkripsi jadi satu buffer) makin besar seiring bertambahnya entri/catatan
  panjang/seed phrase, dan bisa melewati batas itu
- Fix: `bufToB64` diubah ke loop chunked (32KB per chunk) — hasil base64
  akhir **identik byte-per-byte** dengan versi lama, jadi ini BUKAN
  perubahan format data dan tidak butuh migrasi (lihat `lib/crypto.ts`
  FROZEN di bawah — `b64ToBuf`/dekripsi tidak disentuh sama sekali)
- Pola sama juga diperbaiki di `LockScreen.tsx` dan `BiometricHintModal.tsx`
  (2 lokasi: `xorObfuscate` dan `bufToB64` lokal) untuk konsistensi

**Bug fix: kegagalan simpan (localStorage penuh) diam-diam ditelan, UI berbohong soal status tersimpan:**
- Root cause: `lsSet()` di `lib/storage.ts` hanya `console.warn` saat
  `localStorage.setItem` gagal (mis. `QuotaExceededError`), sementara
  caller (`EntryForm`, `CategoryManager`) sudah mengubah state in-memory
  SEBELUM tahu hasil penyimpanan — jika gagal, perubahan terlihat sukses
  di UI tapi hilang begitu app di-reload
- Fix: `lsSet` sekarang melempar error deskriptif saat gagal
- `EntryForm.tsx`: `doSave` menyimpan vault sebelumnya, rollback
  `store.setVault(prevVault)` + tampilkan pesan error (`saveError` state,
  pola `form-error` yang sudah ada) saat `saveVault` gagal — form tidak
  lagi tertutup seolah berhasil
- `CategoryManager.tsx`: tambah/edit/hapus kategori kini rollback
  `setCustomCats(prevCats)` + toast error (`useToast`, sebelumnya belum
  dipakai di komponen ini) saat gagal simpan; transisi ke list ditunda
  sampai hasil simpan diketahui
- `VaultListView.tsx`: `handleEmptyBin` dan unlock-entry flow kini
  menampilkan toast error saat rollback terjadi (sebelumnya rollback
  senyap tanpa pemberitahuan ke pengguna)

**Bug fix: fitur Export PDF (`lib/exportPdf.ts`) crash total:**
- Root cause: karakter `⚠` (cover page, selalu ditulis di setiap export)
  dan `★` (penanda entri favorit) tidak bisa di-encode oleh
  `StandardFonts` WinAnsi encoding milik `pdf-lib` — diverifikasi crash
  konsisten di Node.js murni dengan versi `pdf-lib` yang dipakai project
- Fix: `⚠` → `!`, `★` → `[FAV]` — teks ASCII aman, makna tetap sama
- Root cause kedua: nilai field >90 karakter (`slice(0,90)+'…'`) dipotong
  diam-diam sebelum ditulis — seed phrase 24 kata (`join(' ')` biasa
  >150 karakter), wallet address, dan password panjang bisa kehilangan
  sebagian data di backup PDF tanpa peringatan apa pun
- Fix: value panjang di-wrap ke beberapa baris berdasarkan lebar teks
  sesungguhnya (`font.widthOfTextAtSize`), bukan dipotong — field mono
  (password/kunci) di-wrap per-karakter, field lain per-kata
- Diverifikasi dengan test yang men-spy `PDFPage.drawText`: seed phrase
  24 kata dan wallet address panjang tertulis lengkap tanpa `…`.
  **[Catatan integritas dokumentasi, v1.7.0]**: seperti entri masking
  password di atas, klaim ini juga baru benar-benar ditutup test nyata
  pada v1.7.0 — lihat `lib/__tests__/exportPdf.test.ts` (4 test:
  karakter `⚠`/`★` tidak pernah dikirim ke `drawText`, seed phrase 24
  kata dan wallet address 98-karakter tertulis utuh tanpa elipsis).
  Setiap assertion divalidasi lewat mutation check manual (simulasi
  perilaku truncation lama di luar suite, bukan hanya percaya karena
  lulus di percobaan pertama) untuk memastikan test benar-benar gagal
  terhadap kode lama, bukan lulus karena kebetulan data uji terlalu
  pendek untuk memicu bug yang dimaksud.

**Bug fix: Health Check (Settings → Kesehatan Password) tidak mengecek semua field password:**
- Root cause: `lib/healthCheck.ts` pengecekan duplikat & lemah hanya
  membaca `e.pass` — password Wi-Fi (`wifiPass`) dan Password Wallet
  kripto (`walletPw`) tidak pernah dicek kekuatan atau duplikatnya
  meski keduanya field password sungguhan (`sensitive: true` di
  `EntryForm.tsx`)
- Fix: tambah helper `getEffectivePassword(e)` yang membaca `pass ||
  wifiPass || walletPw`, dipakai konsisten di pengecekan duplikat dan
  lemah; `walletPw` juga ditambahkan ke kondisi `no_password`
  (`cardNo` sengaja tidak disentuh — itu identitas kartu, bukan
  password, jadi tetap mengikuti perilaku lama)



**Tambah opsi sort Per Kategori:**
- Opsi baru `Per Kategori` di dropdown sort
- Entri dikelompokkan dengan sub-header nama kategori di antara grup
  (contoh: BANK → [entri bank], CRYPTO → [entri crypto], dst)
- Sub-header styling: uppercase, muted, letter-spacing — subtle dan bersih
- Sort sekunder dalam grup: alphabetical by name

**Fix icon sort:**
- `ArrowUpDown` (ikon swap/switch akun) → `SortAsc` (ikon sort yang benar)
- `SortAsc` dari Lucide secara universal dikenali sebagai ikon pengurutan

### v1.5.0 — 6 Fitur Baru + Fix Chevron + Fix Ripple (2026-06-29)

**Fix dari v1.4.6:**
- Chevron settings bergetar: `motion.span` → `<span>` dengan CSS `transition: transform`
  murni — tidak ada konflik antara Framer Motion dan React re-render saat klik
- Ripple kuning sidebar: `rgba(240,165,0,0.22)` → `rgba(255,255,255,0.10)` netral

**1. Quick copy di card collapsed:**
- 2 tombol kecil (User icon, Key icon) di kanan card header
- Copy username atau password langsung tanpa expand card
- Feedback visual 1.5 detik: ikon berganti ke Check + warna teal
- Hanya tampil saat card collapsed, tidak terkunci, tidak di recycle bin

**2. Password health check (Settings → Kesehatan Password):**
- `lib/healthCheck.ts`: scan duplikat password, password lemah (<8 karakter
  atau terlalu umum), entri tanpa password, entri tua (>1 tahun tidak diupdate)
- `HealthCheckPanel`: score ring 0–100 dengan warna teal/gold/red
- Summary pills per kategori masalah
- Issue list top 6 dengan detail masalah per entri

**3. Sort & filter vault:**
- Dropdown sort di header dengan 7 opsi: Default, Favorit dulu, Nama A–Z,
  Nama Z–A, Terbaru, Terlama, Per Kategori
- Filter chips 4 opsi: Semua, Favorit, Terkunci, Tanpa Password
- `SortType` disimpan di appStore (persistent selama sesi)

**4. Kosongkan sampah massal:**
- Tombol "Kosongkan" di header saat view Recycle Bin dan ada isi
- ConfirmDialog menampilkan jumlah entri yang akan dihapus permanen
- `saveVault` dipanggil setelah berhasil hapus

**5. Catatan khusus (kategori Note):**
- Kategori baru `note` di `DEFAULT_CATEGORIES`
- Fields: Isi Catatan (textarea panjang) + Referensi/URL
- Tersedia di category picker form tambah/edit entri

**6. Export PDF:**
- `lib/exportPdf.ts` via `pdf-lib` — sepenuhnya client-side, 100% offline
- Cover page gelap dengan info export dan warning SENSITIF
- Halaman entri: dikelompokkan per kategori, field sesuai tipe entri
- Watermark CONFIDENTIAL diagonal di setiap halaman
- Tombol "Export PDF" di BackupModal di bawah tombol Export .vault
- Catatan: `pdf-lib` tidak support password encryption di browser —
  perlindungan melalui: (1) hanya bisa di-generate saat vault terbuka
  (sudah terautentikasi), (2) watermark CONFIDENTIAL di setiap halaman

### v1.4.5 — Animasi Smooth + PINPad Refactor (2026-06-14)

**Fix bug flash panel master password saat app pertama dibuka:**
- Root cause: `skipSplash` default `true` → `LockScreen` dirender di frame
  pertama sebelum `useEffect` baca `sessionStorage` → `initialPanel()` pilih
  panel `master` dari localStorage → flash sekilas sebelum JS koreksi state
- Fix: tambah state `hydrated` (default `false`) yang blokir semua render.
  Saat `hydrated=false`: render `div` transparan (cegah layout shift).
  Setelah `useEffect` selesai baca sessionStorage → `hydrated=true` → render state benar
- `LockScreen` dibungkus `AnimatePresence + motion.div` dengan fade-in

**Animasi panel LockScreen:**
- Tambah `AnimatePresence mode="wait"` di dalam `ls-card`
- Setiap panel (pin/master/seed/recovery/setup) dibungkus `motion.div`
  dengan `initial y:8 → animate y:0` + opacity fade
- `mode="wait"`: panel lama exit dulu sebelum panel baru enter — smooth
- `useReducedMotion()` aware di semua animasi baru

**AppShell entrance animation:**
- `app-shell div → motion.div` dengan `opacity:0→1, y:6→0`
- Transisi dari LockScreen ke vault terasa halus

**Global transition polish:**
- Hapus wildcard `*, *::before, *::after { transition: ... }` yang
  berlaku ke SEMUA elemen DOM termasuk SVG/img → GPU overhead tidak perlu
- Ganti dengan selector targeted: `button, .btn, .ibtn, .entry-card`, dll
- `will-change: transform` di `.entry-card` → pindah ke `:hover` only
  (dari permanen di semua card → hanya aktif saat user hover)

**PINPad refactor (inline style → className CSS):**
- Hapus semua inline `style={{}}` dari PINPad, ganti dengan className
- Tambah CSS: `.pinpad`, `.pin-dot`, `.pin-dot--filled/success/error`,
  `.pin-key`, `.pin-key--del/empty`, `.pinpad__grid--disabled`
- `motion.button` + `whileTap` untuk key press feedback (scale 0.88)
- `aria-label` di semua tombol digit dan delete

**Bug fix: pinDotBounce keyframe dihapus di v1.4.0 tapi masih dipakai:**
- v1.4.0 salah hapus `pinDotBounce` karena dianggap dead code (grep
  mencari `animation: pinDotBounce` di CSS, tapi dipakai via
  `dot.style.animation = 'pinDotBounce ...'` di JavaScript)
- Fix: tambah kembali `pinDotBounce` + `pinDotSuccess` di `animations.css`

**CSS animation standardisasi:**
- Ganti semua `cubic-bezier(0.4, 0, 0.2, 1)` → `var(--ease-default)`
- Ganti `cubic-bezier(0.34, 1.x, 0.64, 1)` → `var(--ease-spring)`
- Ganti `ease` bare → `var(--ease-default)` di 7 file CSS

### v1.4.3 — Kontras Warna + Aria-label (2026-06-14)
- `--muted` dark mode: `#6b6d85` (3.77:1) → `#8486a2` (5.37:1) — lolos WCAG AA teks kecil
- `--gold` light mode: `#C8860A` (3.06:1) → `#9F6400` (4.89:1) — lolos WCAG AA
- EntryCard header: tambah `aria-label` dinamis ("Buka/Tutup + nama entri")
- CategoryManager icon picker: `aria-label` diperjelas

### v1.4.2 — Standardisasi Token CSS & Animasi (2026-06-14)
- 15 `font-size` hardcoded → `var(--text-*)` token
- 69 spacing hardcoded (`6px/10px/14px`) → `var(--space-*)` token
- Buat `lib/animation.ts`: `DUR.tap/fast/normal/expand/emph` + `EASE.out/inOut/spring/cubicOut`
- 14 nilai durasi/ease literal Framer Motion → `DUR.*`/`EASE.*` konstanta

### v1.4.1 — Konsolidasi Modal + Icon-Button (2026-06-14)
- `BiometricHintModal`: 35 inline `style={{}}` → className CSS di `lock.css`
- `z-index: 1200` literal → `var(--z-top)` (9999)
- Warna `rgba(245,158,11,...)` → `var(--gold-dim)`/`var(--gold-border)`
- `BackupModal`: `icon-btn` → `ibtn` (3 lokasi) — satu sistem
- `.ibtn:active` dan `.icon-btn:active`: tambah `scale(0.88)` — sebelumnya tidak ada

### v1.4.0 — Batch 1: Bug Fix + Dead Code Cleanup (2026-06-14)

**Bug fix nyata:**
- `EntryForm`: field password `type="text"` permanen → `type="password"` + Eye/EyeOff toggle
- `EntryForm`: konfirmasi sebelum ganti kategori menghapus field yang sudah diisi
- `EntryForm`: `ConfirmDialog` warning sebelum simpan entri kosong total
- `LoadingScreen`: timer artifisial 2200ms → 700ms + skip via sessionStorage (sekali per sesi)
- `layout.tsx`: anti-flash script tema sungguhan di `<head>` (sebelumnya hanya ada di komentar)
- `DetailView`: pola double-tap delete → `ConfirmDialog` (konsisten dengan EntryCard)

**Pola bug re-render diperbaiki:**
- `DetailView`: `FieldRow` & `SeedSection` → top-level component
- `EntryCard`: `Field` & `SeedField` → top-level component
  (sama seperti fix `SectionWrap` v1.3.6)

**Dead code dihapus:**
- 6 keyframe tidak terpakai: `slideInLeft`, `slideInRight`, `slideDown`, `scaleUp`, `pinDotBounce`, `pinDotSuccess`
- 5 utility class tidak terpakai: `animate-fade-in/up/scale/slide-in`, `label-caps`
- Sistem modal dash-style (`.modal-header`, `.modal-title`, dll) — dead code total
- 2 dari 3 definisi duplikat `.modal-overlay`
- Duplikat `@keyframes spin` di `ui.css`
- Duplikat `.badge` di `modal.css` (juga fix bug `font-family: mono` pada Badge primitive)
- Duplikat `--str-1..7` di `tokens.css` (selalu di-override `base.css`, mati)
- `.detail-action-btn--confirm` CSS (pola double-tap yang diganti ConfirmDialog)

**Metadata & konsistensi:**
- `manifest.json`: nama dan deskripsi diperbarui
- `sw.js`: `CACHE_VER` sinkron dengan `APP_VERSION`
- `tokens.css`: font fallback `'Outfit'` → `'Inter'` (font yang sebenarnya dimuat)
- `not-found.tsx` + `global-error.tsx`: warna fallback → sistem aktif (`#f0a500`, `#07080f`, Inter)

**Fitur baru kecil:**
- `VaultListView`: tombol "+ Tambah Entri" di empty state vault & kategori kosong
- `CategoryManager`: loading state saat `saveVault` (spinner + disabled)

### v1.3.9 — Fix Crash Render Generator Password (2026-06-14)
- Root cause: `.btn-icon` tidak pernah didefinisikan di CSS → kotak putih solid
- Ganti karakter unicode `↻` dengan Lucide `RotateCw`
- Fix 10 token CSS tidak valid di `ui.css` dan `entries.css`
- Tombol salin/regenerate: 34×34px dengan border dan background

### v1.3.8 — Fix Warna Kategori Persisten (2026-06-14)
- Root cause: `customCats` disimpan di dua tempat; `loadVault` overwrite `LS_CATS`
- Fix: `CategoryManager` panggil `saveVault()` setelah setiap tambah/edit/hapus

### v1.3.7 — Fix Preview Warna Kategori di List (2026-06-14)
- Root cause: list pakai `color="var(--muted)"` hardcoded, tidak baca `cat.color`
- Tombol Tambah Kategori: `min-height: 52px`, `font-size: text-md`

### v1.3.6 — Fix Berkedip Settings + Warna Kategori Custom (2026-06-14)
- Root cause berkedip: `SectionWrap` di dalam body komponen → re-creation tiap render
- Fix: refactor ke top-level `SectionItem` (pola yang sama diterapkan lagi di v1.4.0)
- Tambah `color?: string` ke `CustomCategory` interface (optional, backward-compat)
- Color picker 12 preset warna di form tambah/edit kategori
- `CategoryIcon` baca `customCat.color` untuk warna ikon dan background

### v1.3.5 — Audit Total Settings (2026-06-14)
- Fix bug Keamanan: `PINSettingsPanel` height dinamis di dalam `motion.div height:0→auto`
  → konten terpotong; fix: prop `dynamicHeight` untuk section dengan konten berubah
- Fix badge Backup & Sync: badge duplikat dari Penyimpanan → dihapus
- Fix inkonsistensi Tampilan: tombol "Ke Terang"/"Ke Gelap", desc informatif
- Fix badge Kategori: `+N custom` atau `8 bawaan`
- Fix badge muted: "Gelap" bukan status negatif → gold

### v1.3.4 — Badge Highlight Settings + Hapus Sesi (2026-06-14)
- Badge status di header tiap section saat collapsed (gold = aktif, abu = nonaktif)
- Hapus section Sesi (tombol kunci sudah ada di header)
- Info Vault: grid 4 kolom (Entri · Sampah · AES-256 · Versi)

### v1.3.3 — Settings Default Tertutup (2026-06-14)
- `openSections` default semua `false` — tertutup saat pertama buka

### v1.3.2 — Fix Bug Settings + Posisi Versi (2026-06-14)
- Root cause bug settings: `overflow: hidden` di container blokir Framer Motion `height: auto`
- Duplikat `.settings-page__body` konflik
- Versi LockScreen: dalam `.ls-logo` (rapat dengan judul)
- Versi Sidebar: di bawah nama "Vault Next" di header

### v1.3.1 — Versi Tampil + Settings Collapsible (2026-06-14)
- Versi tampil di 3 tempat: LockScreen, Sidebar, Settings Info Vault
- Settings: 8 section collapsible dengan Framer Motion + ChevronDown
- Konsistensi teks: hierarki label/desc/title di seluruh settings
- 8 token CSS tidak valid diperbaiki

### v1.3.0 — UI/UX Upgrade Menyeluruh (2026-06-14)
- 62 token CSS tidak valid di `entries.css` diganti
- Framer Motion di EntryCard: `motion.div`, `AnimatePresence` body, chevron rotate, `whileTap`
- Stagger entrance vault list (CSS `nth-child`, `prefers-reduced-motion` aware)
- Hover shadow lift + expanded left accent bar
- Button `btn-primary/gold`: hover glow `var(--shadow-gold)`
- Hapus bottom navigation CSS

### v1.2.0 — ConfirmDialog Universal + Fix Export Backup (2026-06-13)
- `ConfirmDialog` primitive: 3 variant (danger/warning/lock), `createPortal`, `z-top`
- Fix download anchor: `appendChild` → `click` → `removeChild` + `setTimeout revoke`
- Fix stale closure `masterPw` di `doImport`/`doSyncReceive`

### v1.1.1 — Patch PIN + Seed Textarea (2026-06-12)
- PIN hardcode 6 digit
- Seed phrase textarea: local raw state, spasi bisa diketik

### v1.1.0 — Bug Fix & UI/UX (2026-06-12)
- Keyboard tidak hide layout (`interactiveWidget: resizes-visual`, `--vh` via `visualViewport`)
- CSP: tambah `fonts.gstatic.com`
- PINPad throttle 60ms

### v1.0.0 — Rilis Awal
- Next.js 16, TypeScript strict, Zustand 5, AES-256-GCM
- Semua fitur inti: PIN, biometrik, backup, sync, kategori, recycle bin, tema
