# Audit keamanan v2.4.0 — fokus seed phrase & data penting

Audit baca-saja pada commit `5857e7a` (v2.4.0). Melanjutkan `AUDIT-v2.3.0.md` (temuan #1–#16), jadi penomoran di sini
mulai dari #17. Tidak ada kode yang diubah.

**Model ancaman.** Aplikasi offline-first (PWA, data hanya di `localStorage` perangkat). Ancaman yang dinilai:

1. **Penyalin penyimpanan**: backup perangkat, malware, forensik, ekstensi. Ia mendapat semua kunci `vault_*`, lalu menebak offline.
2. **Pemegang perangkat**: seseorang memegang HP/laptop yang vault-nya masih terbuka atau baru terkunci otomatis.
3. **Kode jahat di halaman**: XSS, ekstensi, atau versi aplikasi yang disusupi. Ia melihat semua yang dilihat pengguna.
4. **Kehilangan data**: seed phrase yang hilang sama buruknya dengan yang dicuri.

Berkas beku (Kontrak 1: `lib/crypto.ts`, `lib/storage.ts`, `lib/types.ts`, `vercel.json`, `next.config.js`, `public/sw.js`)
tetap berlaku. Rekomendasi yang menyentuhnya ditandai **[beku]** dan butuh keputusan pemilik.

## Status (v2.5.0, 2026-12-21)

Semua temuan dikerjakan di v2.5.0 atas permintaan pemilik ("perbaiki semuanya"); rincian di `CHANGELOG.md`.

| # | Status | Catatan |
|---|---|---|
| 17 | **Selesai** (bagian kode) | SW cache-first, tanpa `skipWaiting` otomatis, banner pembaruan + versi, ID build di Pengaturan. 2FA GitHub/Vercel, branch protection, dan batas siapa yang boleh deploy: **diatur pemilik**. Build offline murni/APK: belum (jangka panjang). |
| 18 | **Selesai** | Verifikasi ulang (60 dtk) untuk seed, kata seed di form, ekspor backup/PDF lengkap/sinkron; batas percobaan modal Buka Entri; auto-lock maks 1 jam. |
| 19 | **Selesai** | `storage.persist()`, peringatan iOS, status di Kesehatan password, pengingat backup bila belum pernah. |
| 20 | **Selesai** | Frasa 12 kata; Pengaturan → Frasa pemulihan (cukup master password). |
| 21 | **Selesai** (sebagian) | Kebijakan master password. Argon2id **ditunda** (dependensi WASM baru + migrasi format kripto). |
| 22 | **Selesai** | `autoComplete="off"` + atribut abaikan password manager. |
| 23 | **Selesai** | `translate="no"` + meta notranslate. |
| 24 | **Selesai** | Kata seed tersamar + verifikasi ulang untuk seed tersimpan + cek BIP-39 (peringatan). Perlu diuji di keyboard Android nyata. |
| 25 | **Selesai** | Kategori/jaringan hanya terenkripsi (+ migrasi); `hint` di berkas `.vault` opsional. `hint` di `vault_meta` tetap (ditampilkan di layar kunci). |
| 26 | **Selesai** | Umur sesi PIN/sidik jari 12 jam + Kunci penuh. |
| 27 | **Selesai** (catatan UI) | `residentKey` tetap `preferred` (perlu uji perangkat sebelum diubah). |
| 28 | **Selesai** | |
| 29 | **Selesai** | |
| 30 | **Selesai** | |
| 31 | **Selesai** | `'unsafe-inline'` tetap sisa risiko yang diterima (#9). |
| 32 | **Selesai** | Kaburkan halaman saat ke latar; FLAG_SECURE hanya mungkin bila dibungkus APK. |
| 33 | **Selesai** | `npm audit`: 0 kerentanan (produksi & pengembangan). |

## Yang sudah baik (pertahankan)

- AES-256-GCM, salt & IV acak per penyimpanan, PBKDF2 600k SHA-256 + 100k SHA-512.
- Master password tidak pernah ada di storage dalam bentuk polos. PIN hanya berlaku per sesi (v2.3.2). Blob sidik jari
  permanen memakai WebAuthn PRF + HKDF + AAD yang mengikat credential (v2.4.0). Hash frasa tanpa salt sudah dibuang.
- Clipboard rahasia dibersihkan otomatis. Seed disembunyikan setelah 30 dtk dan seketika saat tab ke latar.
- Pengamanan "Vault baru" dari penimpaan, konfirmasi ekspor PDF + opsi tanpa rahasia, ganti master password atomik,
  hapus semua data, dan pemeriksaan origin service worker sudah benar.
- Tidak ada panggilan jaringan keluar (`connect-src 'self'`). `dangerouslySetInnerHTML` hanya untuk SVG merek statis dan skrip tema.

## Ringkasan

| # | Tingkat | Temuan | Ancaman |
|---|---|---|---|
| 17 | **Tinggi** | Kode aplikasi diambil ulang dari server tiap dibuka online; build/deploy yang disusupi bisa membaca seed | 3 |
| 18 | **Tinggi** | Aksi paling sensitif (tampilkan/salin seed, ekspor PDF lengkap, ekspor backup) tanpa verifikasi ulang | 2 |
| 19 | **Tinggi** | Penyimpanan tidak diminta persisten; Safari/iOS bisa menghapus vault setelah 7 hari tak dipakai | 4 |
| 20 | Sedang | Frasa pemulihan hanya 5 kata (55 bit) dan blob-nya tersimpan polos di `vault_meta` | 1 |
| 21 | Sedang | Master password hanya dicek panjangnya; KDF ramah GPU | 1 |
| 22 | Sedang | Browser diundang menyimpan master password ke password manager (tersinkron ke cloud) | 1 |
| 23 | Sedang | Tidak ada `translate="no"`: terjemahan browser mengirim teks halaman (termasuk seed yang ditampilkan) ke layanan luar | 3 |
| 24 | Sedang | Input kata seed berupa teks terlihat (bisa dipelajari keyboard) dan tanpa validasi BIP-39/checksum | 1, 4 |
| 25 | Sedang | Metadata polos: jaringan/kategori kustom, `hint` (juga di berkas `.vault`) | 1 |
| 26 | Sedang | Sesi PIN/sidik jari di memori bertahan tanpa batas setelah auto-lock | 2 |
| 27 | Rendah | Passkey PRF bisa tersinkron ke akun Google/Apple; belum dijelaskan di UI | 1 |
| 28 | Rendah | Impor backup menimpa meta di dalam vault dengan meta milik backup | 4 |
| 29 | Rendah | Setup tidak menguji bahwa frasa pemulihan sudah dicatat; tombol salin mendorong ke riwayat clipboard | 1, 4 |
| 30 | Rendah | `vault_bkp_data`: salinan ciphertext usang yang tak pernah dibaca | 1 |
| 31 | Rendah | Header: CSP masih mengizinkan Google Fonts (tak dipakai), tanpa `Permissions-Policy`/COOP | 3 |
| 32 | Rendah | Tangkapan layar/thumbnail "aplikasi terbaru" bisa memuat seed yang tampil | 2 |
| 33 | Info | `npm audit --omit=dev`: 1 moderate (`semver` ReDoS), hanya saat build | — |

## Tinggi

**17. Rantai pasokan / pembaruan kode.** `public/sw.js` memakai network-first untuk navigasi, dan SW baru langsung
`skipWaiting` (`public/sw-register.js:163`). Setiap kali aplikasi dibuka saat online, perangkat menjalankan JavaScript
terbaru dari server tanpa persetujuan pengguna. Jika akun GitHub/Vercel, pipeline build, atau satu dependensi npm
disusupi, versi berikutnya bisa membaca seluruh vault yang sedang terbuka. "Offline" hanya berlaku untuk data, bukan untuk
kode. CSP tidak menolong karena header dikirim oleh server yang sama.
Rekomendasi:
- Wajibkan 2FA (kunci keamanan) di GitHub dan Vercel. Pasang branch protection pada branch produksi, batasi siapa
  yang bisa deploy, dan pakai `npm ci` dengan lockfile.
- Tampilkan commit/hash build di Pengaturan supaya perubahan tak terduga terlihat.
- Jadikan pembaruan opt-in: tampilkan "versi baru tersedia" dan biarkan pengguna memilih, bukan langsung `skipWaiting`
  ([beku] untuk `sw.js` bila perlu).
- Jangka panjang: sediakan build offline murni (`output: 'export'`) yang bisa dijalankan lokal, atau bungkus sebagai
  APK (Capacitor/TWA) dengan versi yang dipin. Pertahankan dependensi seminimal sekarang.

**18. Tidak ada verifikasi ulang untuk aksi paling sensitif.** Selama vault terbuka (auto-lock default 5 menit; opsi
"Nonaktif" tersedia di `lib/constants.ts:78`), siapa pun yang memegang perangkat bisa:
- menampilkan dan menyalin seed (`DetailView.tsx:90-94`, `EntryCard.tsx:113-125`);
- mengekspor PDF lengkap dalam teks polos. Ekspor ini memuat semua seed, termasuk entri yang "terkunci"
  (`BackupModal.tsx:99`, yang mengirim seluruh `store.vault`);
- mengekspor `.vault` atau teks sinkron.

Penguncian per-entri hanya di tingkat UI, dan modal "Buka Entri" (`VaultListView.tsx:163`) tidak membatasi jumlah
percobaan PIN.
Rekomendasi: minta verifikasi ulang (master password, sidik jari, atau PIN) dengan masa berlaku singkat (30–60 dtk)
sebelum menampilkan/menyalin seed, ekspor PDF lengkap, ekspor backup, mematikan auto-lock, dan membuka entri terkunci.
Pakai penghitung percobaan PIN yang sama dengan layar kunci. Pertimbangkan menghapus "Nonaktif" atau membatasi auto-lock
maksimal 60 menit. Entri terkunci sebaiknya ikut dikecualikan dari PDF, kecuali sudah diverifikasi ulang.

**19. Risiko kehilangan seluruh vault.** Tidak ada `navigator.storage.persist()`. Data hanya di `localStorage`.
Safari/iOS menghapus storage situs yang tidak dibuka 7 hari bila aplikasi tidak dipasang ke layar utama, dan
Chrome bisa mengosongkan storage saat ruang perangkat sempit. Bagi pengguna yang hanya menyimpan seed di sini, ini berarti
kehilangan aset.
Rekomendasi: panggil `navigator.storage.persist()` setelah setup/unlock dan tampilkan hasilnya di Pemeriksaan Kesehatan.
Di iOS, beri peringatan bila tidak berjalan sebagai PWA terpasang (`navigator.standalone`). Ketatkan pengingat backup
(misalnya wajib backup pertama setelah menambah entri crypto) dan tampilkan peringatan bila belum pernah ada backup `.vault`.

## Sedang

**20. Frasa pemulihan 5 kata = 55 bit.** `lib/recoveryPhrase.ts:4`. `encMasterBySeed` (master password yang dienkripsi
dengan frasa) tersimpan polos di `vault_meta`. Penyalin penyimpanan cukup menebak **yang paling lemah**: master
password atau frasa. Estimasi kasar: dengan PBKDF2 700k iterasi, satu GPU kelas atas menebak sekitar 10⁴ frasa/dtk,
sehingga rata-rata butuh puluhan ribu GPU-tahun. Itu aman terhadap penyerang biasa, tetapi jauh di bawah standar dompet
crypto (128 bit), dan batas ini tidak ikut naik walau master password-nya kuat.
Rekomendasi: vault baru memakai 12 kata (132 bit), atau minimal 8 kata (88 bit). `recoverMasterPw` tidak bergantung
pada jumlah kata, jadi frasa lama tetap berfungsi (Kontrak 4 aman). Tambahkan fitur "buat frasa pemulihan baru" untuk
vault lama: cukup enkripsi ulang `encMasterBySeed`, pola yang sama dengan `changeMasterPassword`.

**21. Kekuatan master password.** `SetupFlow.tsx:56` hanya memeriksa panjang ≥ 12. Meter kekuatan tidak memaksa apa pun,
jadi `password12345` lolos. PBKDF2 murah di GPU.
Rekomendasi: wajibkan skor minimum (misalnya level meter ≥ 3) dan tolak pola umum atau berulang. Jangka panjang [beku]:
format v3 dengan Argon2id (WASM), dimigrasikan otomatis saat unlock, dengan tetap membaca format lama.

**22. Password manager browser bisa menyimpan master password.** `LockScreen.tsx:295` (`autoComplete="current-password"`)
dan `ChangeMasterPasswordPanel.tsx:95-108` mengundang Chrome/Safari menawarkan "Simpan password". Bila diterima, master
password ikut tersinkron ke akun Google/iCloud. Pembobolan akun cloud ditambah salinan storage berarti seluruh vault terbuka.
Rekomendasi: pakai `autoComplete="off"` (atau `"new-password"` di form ubah password) dan tambahkan catatan singkat di
setup: "jangan simpan master password di browser". Ini keputusan produk; sebagian pengguna sengaja memakainya.

**23. Terjemahan otomatis browser.** Tidak ada `translate="no"` di mana pun. Bila pengguna memakai fitur "Terjemahkan
halaman" (Chrome/Edge/Safari), teks DOM, termasuk seed, password, dan catatan yang sedang ditampilkan, dikirim ke layanan
terjemahan.
Rekomendasi: `<html lang="id" translate="no">` dan `<meta name="google" content="notranslate">` di `app/layout.tsx`.
Perbaikannya kecil dan dampaknya langsung.

**24. Input seed di form entri.** Kolom kata (`EntryForm.tsx:894-920`) berupa teks terlihat. `autoCorrect="off"` tidak
menjamin keyboard (Gboard/SwiftKey) tidak mempelajari atau menyinkronkan kata. Mode incognito keyboard biasanya hanya
aktif untuk `type="password"`. Selain itu tidak ada validasi daftar kata BIP-39 atau checksum, sehingga salah ketik
tersimpan diam-diam dan seed bisa tak bisa dipakai saat dibutuhkan.
Rekomendasi:
- Tambahkan mode input tersamar (`type="password"` per kata, dengan tombol lihat) sebagai default.
- Validasi kata terhadap `lib/wordlist.ts` (sudah ada di bundle). Beri peringatan, bukan blokir, untuk 12/15/18/21/24
  kata dengan checksum salah, karena ada dompet non-BIP-39.
- Uji perilaku keyboard di perangkat Android nyata.

**25. Metadata tanpa enkripsi** (lanjutan #10 yang ditunda). `vault_networks` dan `vault_cats` menunjukkan "orang ini
punya wallet Solana/BTC", yang berguna untuk menentukan target. `hint` disimpan polos di `vault_meta` dan **juga** di amplop
berkas `.vault`/teks sinkron (`vaultService.ts:438`, bersama `count`).
Rekomendasi: kerjakan migrasi yang ditunda (salinan di storage cukup sebagai cache yang diisi saat unlock). Jadikan `hint`
di berkas backup opsional (default kosong), karena berkas backup jauh lebih mudah berpindah tangan daripada storage.

**26. Sesi PIN/sidik jari bertahan setelah auto-lock.** `pinSession` dan `bioSession` sengaja tidak dihapus oleh
`lock()`. Di laptop dengan tab terbuka berhari-hari, vault yang terkunci otomatis hanya dilindungi PIN 6 digit, dan
blob-nya (`encrypt(masterPw, pin)`) ada di memori. Siapa pun yang bisa membaca memori atau membuka devtools bisa menebak
10⁶ PIN offline.
Rekomendasi: beri umur maksimum sesi PIN/bio (misalnya 8–12 jam sejak login dengan master password) dan tombol "Kunci
penuh" yang membuang keduanya. Di desktop, pertimbangkan membuang sesi PIN setelah auto-lock yang lebih lama dari X menit.

## Rendah

**27. Passkey yang tersinkron.** `BiometricHintModal.tsx` memakai `residentKey: 'preferred'`. Di banyak platform passkey
ikut tersinkron ke Google Password Manager/iCloud Keychain, sehingga rahasia PRF tersedia di perangkat lain pada akun yang
sama. Hal ini sudah dicatat di komentar `lib/bioPrf.ts`, tetapi belum di UI.
Rekomendasi: sampaikan saat aktivasi ("sidik jari permanen bergantung pada keamanan akun Google/Apple Anda").
Pertimbangkan `residentKey: 'discouraged'`; perilakunya berbeda per platform, jadi perlu diuji di perangkat.

**28. Impor backup menimpa meta di dalam vault.** `BackupModal.tsx:177,185` (dan alur sinkron, baris 260) menyimpan `payload.meta` milik backup
(hint dan `encMasterBySeed` dari password backup) ke payload terenkripsi, sementara `vault_meta` tetap milik vault ini.
Akibatnya panel Ganti Password menampilkan petunjuk yang salah, dan backup berikutnya membawa blob frasa lama yang membuka
password lama.
Rekomendasi: saat impor (ganti maupun gabung), pertahankan meta vault yang sedang terbuka.

**29. Pencatatan frasa pemulihan.** Setup cukup dengan centang "sudah disimpan" dan menyediakan tombol salin
(`SetupFlow.tsx:46`). Pembersihan clipboard tidak menghapus **riwayat** clipboard (Gboard, Samsung, Windows Win+V,
sinkron clipboard antar-perangkat). Hal yang sama berlaku untuk tombol "Salin seed phrase".
Rekomendasi: tambahkan kuis 2–3 kata acak sebelum selesai setup, beri peringatan riwayat clipboard pada tombol salin
seed/frasa, atau sembunyikan tombol itu di balik konfirmasi.

**30. `vault_bkp_data`.** `exportBackup` (`vaultService.ts:445`) menulis salinan backup ke localStorage setiap ekspor,
tetapi salinan itu tidak pernah dibaca. Hasilnya ciphertext usang yang masih berisi entri yang sudah dihapus, dan kuota
storage terpakai dua kali lipat.
Rekomendasi: hentikan penulisan itu dan hapus kunci lama saat aplikasi dimuat (tanpa mengubah `storage.ts`).

**31. Header keamanan** [beku]. CSP mengizinkan `fonts.googleapis.com`/`fonts.gstatic.com`, padahal `next/font`
menyajikan font sendiri, jadi keduanya bisa dihapus. Tambahkan `Permissions-Policy: camera=(), microphone=(),
geolocation=(), payment=()` dan `Cross-Origin-Opener-Policy: same-origin`. `X-XSS-Protection` sudah usang (tidak
berbahaya). `script-src 'unsafe-inline'` tetap sebagai sisa risiko yang sudah diterima (#9).

**32. Tangkapan layar/thumbnail.** Web tidak bisa memasang `FLAG_SECURE`. Seed disembunyikan saat `visibilitychange`,
tetapi OS bisa sudah mengambil thumbnail "aplikasi terbaru" lebih dulu.
Rekomendasi: tutup halaman dengan overlay blur saat `blur`/`pagehide` bila ada data rahasia yang tampil. Bila kelak
dibungkus APK, pasang `FLAG_SECURE`.

**33. Dependensi.** `npm audit --omit=dev` menemukan 1 moderate (`semver` ReDoS, GHSA-rfgr-cjwv-66j6), hanya saat build,
dengan dampak runtime nihil. Jalankan `npm audit fix` pada pemeliharaan berikutnya (perubahan lockfile = keputusan Kontrak 1).

## Urutan pengerjaan yang disarankan

1. **Cepat & berdampak besar:** #23 (`translate="no"`), #19 (`storage.persist()` + peringatan iOS), #30, #28.
2. **Perlindungan pemegang perangkat:** #18 (verifikasi ulang + batas percobaan), #26.
3. **Kekuatan kriptografis:** #20 (frasa 12 kata + regenerasi), #21 (skor minimum), #24 (input tersamar + validasi BIP-39).
4. **Keputusan pemilik:** #17 (alur pembaruan & build offline), #22, #25 (migrasi metadata), #31 [beku], Argon2id [beku].
5. Sisanya (#27, #29, #32, #33) bersama rilis berikutnya.

Catatan: angka kecepatan tebakan GPU di #20 adalah estimasi kasar, bukan hasil pengukuran.
