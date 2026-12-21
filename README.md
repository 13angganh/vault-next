# 🔐 Aurum Vault

**PWA pengelola kata sandi offline** berbasis Next.js (App Router), TypeScript strict, Zustand, dan enkripsi AES-256-GCM.
Nama lama: Vault Next (repo GitHub tetap `vault-next`).

> **Versi saat ini:** v2.5.1 (kerapian tata letak Pengaturan & Kelola kategori; sebelumnya v2.5.0: perbaikan seluruh temuan audit v2.4.0 — frasa pemulihan 12 kata, verifikasi ulang untuk seed & ekspor, pembaruan atas persetujuan)  
> **Repo:** https://github.com/13angganh/vault-next  
> **Deploy:** Vercel (auto-deploy dari GitHub push)  
> **Riwayat perubahan:** [CHANGELOG.md](CHANGELOG.md)

---

## Apa yang baru di v2.3.0

- **Field yang dulu hanya tampil di form Edit kini tampil di kartu, bisa dicari, dan ikut ekspor PDF:** field kustom kategori,
  Verifikasi 2 Langkah email, alamat per jaringan crypto, dan No. Rekening. Data rahasia tidak pernah ikut pencarian.
- **Ekspor PDF tidak lagi gagal total** untuk catatan multibaris/emoji/aksara non-Latin, dan catatan panjang tercetak utuh.
- **Clipboard dibersihkan otomatis** setelah menyalin password, PIN, nomor kartu, CVV, seed phrase, dan kode cadangan (30 detik;
  frasa pemulihan 60 detik).
- **Pasang aplikasi** dari Pengaturan → Tentang (Android/Chrome/Edge langsung; iOS lewat petunjuk).
- **Alias & saran logo:** cari logo dengan nama lain (Twitter, Jamsostek, BSI, Tokped, …) dan dapatkan saran logo saat mengetik nama entri.
- **Impor dari CSV** (Chrome/Edge/Brave, Firefox, Bitwarden, 1Password, LastPass, CSV umum): duplikat dilewati, kunci TOTP tidak diimpor.

## Apa yang baru di v2.2.0

- **Kartu Bank menampilkan No. Rekening** di baris pertama (siap salin, tanpa membuka Edit). Sebelumnya field itu tersimpan tetapi
  tidak pernah ditampilkan kartu.
- **+24 logo brand** (total 210): Kimi AI, Qwen AI, Dola AI, Adobe Express, Prime Video, Vision+, JMO, Realme, Infinix, Huawei,
  Totolink, Tenda, Mercusys, Bale by BTN, TeraBox, BYOND by BSI, Krom Bank, Blu by BCA, OCTO by CIMB Niaga, Ajaib, Pluang, FLOQ,
  Triv, Unich Wallet. Mobile Legends dan Clash of Clans kini memakai logo asli.

## Apa yang baru di v2.1.0

- **PIN tetap 6 digit**, masuk otomatis di digit ke-6 (tanpa tombol Buka). Memperbaiki bug v2.0.0: papan 8 titik, tetapi PIN
  6 digit tetap lolos lewat tombol Buka. Pilihan PIN 4 digit dihapus.
- **Layar PIN muat satu layar tanpa scroll** (diukur 568–860 px), footer enkripsi dan label umum dihapus.
- **+31 logo brand** (total 186): kripto, exchange Indonesia, Nunchuk, Adiraku, Mobile Legends, Clash of Clans, ikon Airdrop.
- **Teks petunjuk umum dihapus** (mis. "semua data tersimpan di perangkat ini", subtitle login, kalimat penjelasan backup/sinkron).
- **Next.js 16.3.2 → 16.4.6** (`eslint-config-next` ikut naik).

Detail lengkap di [CHANGELOG.md](CHANGELOG.md).

## Apa yang baru di v2.0.0

Redesain total (merek, bahasa visual, navigasi, login, pemilih logo) **tanpa mengubah data pengguna**: backup,
kripto, dan kunci penyimpanan v1.11.0 tetap berfungsi tanpa migrasi. Ringkasan dan daftar lengkap ada di
[CHANGELOG.md](CHANGELOG.md).

---

## Stack

| Layer | Library / Teknologi |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict mode) |
| State | Zustand 5 |
| Enkripsi | AES-256-GCM + PBKDF2 dua lapis (Web Crypto API) |
| Animasi | Framer Motion 12 |
| Ikon | lucide-react |
| Font | Inter (body) + JetBrains Mono (mono) via `next/font/google` |
| Test | Vitest + Testing Library (jsdom) |
| Lint | ESLint 9 (flat config) + TypeScript-ESLint, `--max-warnings 0` |
| Deploy | Vercel |
| Storage | localStorage (terenkripsi) — 100% offline, tanpa server |

---

## Menjalankan Proyek

```bash
npm install        # atau npm ci (memakai package-lock.json apa adanya)
npm run dev        # development server → http://localhost:3000
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint (0 warning = lolos)
npm test           # vitest run (1077 test, 54 file)
npm run build      # production build (lihat peringatan di bawah)
```

> ⚠️ `npm run build` menjalankan hook `prebuild` yang **menulis ulang** `styles/tokens.css` (dari
> `lib/design-tokens.ts`) dan `public/sw.js` (versi cache dari `APP_VERSION`). Itu disengaja. Jangan menjalankan
> build di pohon kerja bila ingin `public/sw.js` dan `styles/tokens.css` tetap persis seperti yang di-commit.
>
> **Font Google:** `app/layout.tsx` memuat Inter dan JetBrains Mono lewat `next/font/google`, yang mengunduh font
> saat build. Di Vercel/jaringan normal ini berjalan. Di sandbox/jaringan yang memblokir `fonts.googleapis.com`
> build **gagal** di langkah font (bukan bug aplikasi): untuk menguji build di lingkungan seperti itu, bangun
> di SALINAN pohon yang `app/layout.tsx`-nya ditambal memakai font lokal, jangan menambal pohon asli.

---

## Struktur Folder

```
app/
  layout.tsx         → Root layout, font (kelas variable di <html>), anti-flash tema
  page.tsx           → Entry point — splash, LockScreen, atau AppShell
  loading.tsx / error.tsx / global-error.tsx / not-found.tsx

components/
  common/            → LoadingScreen (splash merek)
  entries/           → EntryCard, EntryForm, DetailView, EntryIcon, CategoryIcon,
                       BrandGlyph, BrandIconPicker
  lock/              → LockScreen, PINPad, RecoveryPanel, SetupFlow, BiometricHintModal
  providers/         → ThemeProvider (Light / Dark)
  settings/          → SettingsView, PINSettingsPanel, HealthCheckPanel, AttributionPanel,
                       BackupModal, BackupReminderModal, CategoryManager
  shell/             → AppShell, Header, Sidebar, BottomNav, AutoLockManager
  ui/                → OptionSheet, PanelSheet, PasswordGenerator, PasswordStrengthMeter, Toast
    primitives/      → Button, Input, Textarea, Modal, Toggle, Badge, Skeleton, EmptyState,
                       ErrorState, IconButton, ConfirmDialog
  vault/             → VaultListView

lib/
  constants.ts       → APP_NAME, APP_VERSION ← SUMBER VERSI (lihat Versioning)
  design-tokens.ts   → Sumber tunggal token non-tema; styles/tokens.css DI-GENERATE (`npm run tokens`)
  brand-icons.ts     → Pustaka 210 logo brand (data path SVG) + header sumber/lisensi
  attribution.ts     → Sumber/lisensi per logo untuk layar Atribusi (statis, dikunci test)
  navMode.ts         → Gaya navigasi (bottom/sidebar)    pinLength.ts → Panjang PIN (4/6)
  recoveryPhrase.ts  → Generator 12 kata acak            wordlist.ts  → 2048 kata Inggris
  crypto.ts          → AES-256-GCM, PBKDF2 (BEKU)       storage.ts   → localStorage (BEKU)
  types.ts           → Tipe data (BEKU)
  vaultService.ts    → CRUD vault (enkripsi/dekripsi/backup/export/import)
  healthCheck.ts, exportPdf.ts, utils.ts, animation.ts
  hooks/             → useRipple, useFocusTrap
  store/             → appStore.ts (Zustand)
  __tests__/fixtures → backup & snapshot penyimpanan v1.11.0 untuk test kompatibilitas

scripts/
  generate-tokens.ts     → styles/tokens.css dari lib/design-tokens.ts (`npm run tokens`)
  generate-sw-version.ts → CACHE_VER di public/sw.js dari APP_VERSION (`npm run sw-version`)

public/
  sw.js              → Service Worker (CACHE_VER disinkronkan otomatis, JANGAN edit manual)
  sw-register.js, manifest.json, ikon PWA (icons/), favicon

styles/
  globals.css        → @import semua modul CSS (urutan penting)
  tokens.css         → DI-GENERATE, jangan diedit
  base.css           → Reset, tema light/dark (SATU-SATUNYA sumber warna per tema)
  layout.css, redesign.css (lapisan desain v2), components/*.css
```

Setiap folder fitur punya `__tests__/` di sebelahnya.

---

## Format Data & Kompatibilitas

> ⚠️ Bagian ini **tidak boleh berubah** tanpa migrasi eksplisit. Dijaga test `lib/__tests__/dataCompat.test.ts`.

- **File BEKU** (identik byte-per-byte dengan v1.11.0): `lib/types.ts`, `lib/crypto.ts`, `lib/storage.ts`.
- **Format backup:** `vault2` — identifier tetap; ekstensi `.vault`; `.json` juga diterima saat impor.
- **Crypto engine:** PBKDF2 dua lapis — 600k SHA-256 + 100k SHA-512, `VER_ENHANCED = 0xAB`, AES-256-GCM.
- **Field entri (frozen):** `id`, `cat`, `name`, `user`, `pass`, `url`, `note`, `network`, `walletAddr`,
  `walletPw`, `seedPhrase`, `fav`, `ts`; tambahan `cardNo`, `cardHolder`, `cardExpiry`, `cardCVV`, `wifiSSID`,
  `wifiPass`, `emailAddr`, serta `brandIconSlug?` (hanya referensi slug; slug tak dikenal → ikon kategori).
- **CustomCategory:** `id`, `label`, `emoji`, `iconKey`, `color?`.
- **Manifest PWA:** `id`, `start_url`, `scope` = `/` (mengubahnya memutus identitas PWA yang terpasang).

### Kunci penyimpanan (localStorage kecuali dicatat)

| Kunci | Isi |
|---|---|
| `vault_data`, `vault_meta` | Data terenkripsi; metadata (hint, `encMasterBySeed`; `recoveryHash` kini selalu kosong sejak v2.3.1) |
| `vault_pin`, `vault_pin_skip`, `vault_pin_attempts`, `vault_pin_locked_until` | `vault_pin` hanya **penanda preferensi** `{"session":true}` sejak v2.3.2 (tanpa hash, tanpa master password terenkripsi); PIN sebenarnya hanya di memori halaman. Plus status lewati-PIN dan lockout |
| `vault_bio_enabled`, `vault_bio_cred` | Biometrik (WebAuthn): flag aktif dan credentialId |
| `vault_bio_sess` | **v2.4.0: bukan lagi DEPRECATED.** Kunci lama yang dipakai ulang (tanpa kunci baru) untuk **blob "sidik jari permanen" v2**: JSON `{"v":2,"salt","iv","ct","cred"}` — master password yang dienkripsi AES-256-GCM dengan kunci turunan rahasia WebAuthn PRF (rahasia itu tidak pernah disimpan). Hanya ada bila perangkat mendukung PRF dan pengguna mengaktifkannya. **Beda dengan format lama (≤ v2.3.0):** dulu isinya master password yang hanya di-XOR dengan `vault_bio_cred` di sebelahnya (dapat dipulihkan siapa pun yang menyalin penyimpanan). Format lama itu TIDAK pernah dibaca lagi dan dibuang otomatis saat aplikasi dimuat dan saat vault dikunci; hanya blob v2 yang sah yang dipertahankan |
| ~~`vault_ss_mpw`~~ (**sessionStorage**) | **DEPRECATED sejak v2.3.1, tidak pernah ditulis lagi** — dulu menyimpan master password polos. Sisa data lama selalu dihapus saat aplikasi dimuat dan saat vault dikunci |
| `vault_theme`, `vault_autolock`, `vault_autosave` | Preferensi |
| `vault_cats`, `vault_networks` | **Tidak dipakai lagi sejak v2.5.0** (dulu kategori/jaringan kustom tanpa enkripsi). Kini hanya di payload terenkripsi; salinan lama dipindah ke vault lalu dihapus saat unlock |
| `vault_bkp_ts`, `vault_bkp_data`, `vault_bkp_ivl`, `vault_bkp_dism` | Pengingat backup. `vault_bkp_data` tidak ditulis lagi sejak v2.5.0 (sisa lama dibuang saat aplikasi dimuat) |
| **`vault_nav_mode`** (baru v2) | `"bottom"` \| `"sidebar"`; bawaan `"bottom"` |
| ~~`vault_pin_len`~~ (v2.0.0, **tidak dipakai lagi sejak v2.1.0**) | PIN kini selalu 6 digit; sisa kunci diabaikan dan dibersihkan saat PIN dibuat/diganti/dihapus |

`vault_nav_mode` bersifat opsional (tanpa migrasi); nilai selain yang tercantum diperlakukan sebagai bawaan.
Menambah kunci penyimpanan baru memerlukan keputusan eksplisit.

---

## Fitur

| Fitur | Keterangan |
|---|---|
| PIN 6 digit (hanya sesi, sejak v2.3.2) | Login cepat selama aplikasi terbuka (kunci otomatis/manual tetap bisa dibuka dengan PIN), masuk otomatis di digit ke-6; lockout setelah salah berulang. **Tidak disimpan di disk**: setelah aplikasi ditutup/dimuat ulang masuk dengan Master Password, lalu aplikasi menawarkan membuat PIN lagi. PIN lama dari versi sebelumnya dibuang saat aplikasi dimuat |
| Master Password | Fallback login jika PIN tidak tersedia. Vault baru: minimal 12 karakter (sejak v2.3.3) |
| Recovery Phrase | 12 kata acak otomatis saat membuat vault (v2.5.0; dulu 5) + kuis 3 kata. Vault lama: Pengaturan → **Frasa pemulihan** membuat frasa 12 kata baru dengan master password saja (tanpa vault baru, tanpa frasa lama). Frasa 5 kata lama tetap memulihkan sampai diganti |
| Biometrik (WebAuthn) | Fingerprint / Face ID via platform authenticator. **Sejak v2.4.0 "sidik jari permanen"** di perangkat yang mendukung WebAuthn PRF: setelah aplikasi ditutup lalu dibuka lagi cukup satu sentuhan sidik jari (tanpa mengetik master password/frasa); pengguna lama ditawari mengaktifkannya sekali per halaman setelah login. Tanpa dukungan PRF perilaku v2.3.1–v2.3.5 tetap: aktif selama aplikasi terbuka, lalu masuk dulu dengan master password. Master password dan frasa pemulihan tetap cadangan login. Status di Pengaturan: "Aktif permanen" / "Aktif selama sesi". PIN tidak berubah (hanya sesi) |
| Auto-lock | Timer kunci otomatis 1 menit – 1 jam (sejak v2.5.0 tidak bisa dimatikan). "Kunci penuh sekarang" juga membuang sesi PIN/sidik jari |
| Lock per-entri | Entri dikunci individual dengan PIN |
| Kategori | Pemilih kategori lewat sheet vertikal; kategori kustom (ikon + warna) |
| Logo brand | 210 logo asli dengan pencarian; atribusi di Pengaturan > Tentang |
| Navigasi | Bar bawah atau sidebar (satu saja), dipilih di Pengaturan |
| Recycle Bin | Hapus → pulihkan sebelum benar-benar dihapus |
| Backup / Restore | Export `.vault` (juga PDF/ZIP), import `.vault` atau `.json` |
| Sync antar perangkat | Via teks terenkripsi (salin-tempel manual) |
| Kesehatan password | Panel Kesehatan Password; generator password + strength meter |
| Verifikasi 2 Langkah, kategori dinamis | Lihat CHANGELOG (v1.10.x) |
| Tema | Light / Dark (anti-flash) |
| PWA offline | 100% offline setelah install pertama |

---

## Keamanan dan batas yang diketahui

- **Enkripsi data:** AES-256-GCM; kunci diturunkan dari master password dengan PBKDF2 dua lapis (SHA-256 600k
  + SHA-512 100k), salt acak per enkripsi. Semua di perangkat; tidak ada server.
- **Recovery phrase = 12 kata dari 2048 = 132 bit entropi (v2.5.0).** Dulu 5 kata (55 bit, keputusan D4). Blob `encMasterBySeed`
  (master password dienkripsi dengan frasa) tersimpan polos di `vault_meta`, jadi penyalin penyimpanan cukup menebak **yang paling
  lemah** di antara master password dan frasa; 55 bit tidak ikut naik walau master password kuat. 12 kata menyamai dompet BIP-39.
  Frasa 5 kata lama tetap memulihkan sampai diganti lewat Pengaturan → Frasa pemulihan (cukup master password). **Sejak v2.3.1 tidak
  ada lagi hash frasa** (`recoveryHash` kosong): setiap tebakan wajib melewati PBKDF2 (~700 ribu iterasi).
- **Master password tidak pernah ditulis ke penyimpanan (v2.3.1).** Versi ≤ 2.3.0 menyimpannya di sessionStorage
  (polos, tidak dihapus saat kunci) dan, bila sidik jari didaftarkan, di localStorage `vault_bio_sess` hanya di-XOR dengan
  `vault_bio_cred` yang tersimpan persis di sebelahnya — siapa pun yang membaca penyimpanan browser mendapat kunci
  vault. Kini sesi sidik jari hanya di memori halaman (`lib/bioSession.ts`). Verifikasi WebAuthn tetap hanya
  penghalang tampilan (hasil assertion tidak dipakai untuk menurunkan kunci).
- **Sidik jari permanen (v2.4.0, WebAuthn PRF).** Chip keamanan perangkat menghasilkan rahasia 32 byte dari sidik jari + credential
  (`prf.eval`); rahasia itu tidak pernah keluar dari perangkat dan **tidak pernah disimpan** (hanya variabel lokal selama satu
  enkripsi/dekripsi). Kuncinya = HKDF-SHA-256(rahasia, info `aurum-vault/bio-prf/v2`); master password dienkripsi AES-256-GCM
  (IV acak 12 byte, additionalData terikat pada credential) dan hanya blob terenkripsinya yang disimpan di `vault_bio_sess`.
  Penyalin penyimpanan tanpa perangkat + sidik jari tidak dapat mendekripsinya. Master password tidak pernah ditulis polos/base64/XOR.
  Blob dibuang saat ganti master password, "Hapus sidik jari", "Hapus semua data", atau bila terbukti usang (pengguna diminta
  mengaktifkan ulang). **Batas yang jujur:** (1) dukungan PRF bergantung perangkat, OS, dan browser — tanpa itu aplikasi kembali ke
  sesi-memori v2.3.5; pendaftaran lama (≤ v2.3.5, tanpa ekstensi PRF) mungkin harus dihapus dan didaftarkan ulang; (2) **passkey yang
  disinkronkan ke akun cloud (mis. iCloud Keychain, Google Password Manager) berarti rahasia PRF juga tersedia di perangkat lain pada
  akun itu** — keamanan blob lalu setara dengan keamanan akun cloud + sidik jari/PIN perangkat tersebut; (3) malware yang berjalan di
  halaman yang sedang terbuka (master password ada di memori saat vault terbuka) atau yang dapat memicu sentuhan sidik jari atas nama
  pengguna tidak tercakup; (4) di perangkat nyata fitur ini belum diuji oleh pengembang — hanya authenticator virtual dan tes unit.
- **PIN hanya berlaku selama sesi (v2.3.2).** PIN 6 digit hanya ~20 bit: apa pun yang disimpan di disk dan diturunkan darinya
  (hash sebelum v2.3.1, atau master password yang dienkripsi PIN sebelum v2.3.2) dapat ditebak offline oleh siapa pun yang menyalin
  penyimpanan (10⁶ kemungkinan × ~700 ribu iterasi PBKDF2; estimasi kasar orde menit pada GPU, TIDAK diukur). Karena itu PIN kini
  hanya di memori halaman, sama seperti sidik jari (`pinSession` di `lib/vaultService.ts`); di disk tersisa penanda tanpa rahasia
  `vault_pin = {"session":true}`. Setelah aplikasi ditutup/dimuat ulang masuk dengan master password; `SessionPinPrompt`
  menawarkan membuat PIN lagi (atau "Nonaktifkan PIN" di Pengaturan). Blob PIN lama (`{hash, encMaster}`) diganti penanda saat
  aplikasi dimuat. Lockout 5× hanya di UI (localStorage) dan tidak menghalangi serangan offline; karena tidak ada lagi rahasia PIN
  di disk, itu bukan lagi jalan masuk. Catatan: PIN di memori diturunkan lewat PBKDF2 dari PIN yang diketik; malware yang membaca
  memori proses halaman yang sedang terbuka di luar jangkauan.
- **Mitigasi bagi pengguna:** jaga perangkat (enkripsi disk, kunci layar, tanpa malware), pakai master password
  panjang dan unik, simpan frasa 12 kata di kertas, di tempat aman terpisah dari perangkat, jangan difoto atau dibagikan.
- **Audit v2.4.0 (v2.5.0, `AUDIT-v2.4.0.md` #17–#33):** pembaruan aplikasi atas persetujuan (service worker cache-first, tanpa
  `skipWaiting` otomatis; banner "Versi baru tersedia" + ID build di Pengaturan); verifikasi ulang (master password/PIN/sidik jari,
  berlaku 60 dtk) untuk menampilkan/menyalin seed, membuka kata seed di form, ekspor backup/PDF lengkap/teks sinkron, dan membuka entri
  terkunci — dengan batas 5 percobaan bersama layar kunci; auto-lock tidak bisa dimatikan (maks 1 jam); `navigator.storage.persist()`
  + peringatan tab Safari iOS + pengingat backup bila belum pernah; frasa pemulihan 12 kata + kuis; kebijakan master password (tolak
  kata umum/urutan/kurang beragam); master password tidak ditawarkan ke password manager browser; `translate="no"`; input kata seed
  tersamar + cek BIP-39 (peringatan); kategori/jaringan kustom hanya di vault terenkripsi (salinan polos lama dipindah lalu dihapus
  saat unlock); petunjuk password tidak lagi ikut amplop berkas `.vault` kecuali dipilih; sesi PIN/sidik jari maks 12 jam + "Kunci
  penuh"; meta vault dipertahankan saat impor; `vault_bkp_data` tidak ditulis lagi; halaman dikaburkan saat ke latar belakang;
  CSP tanpa Google Fonts + `Permissions-Policy` + `Cross-Origin-Opener-Policy`. **Sisa risiko yang diketahui:** `script-src
  'unsafe-inline'` (#9); KDF tetap PBKDF2 (Argon2id butuh dependensi WASM baru — ditunda); 2FA GitHub/Vercel dan proteksi deploy
  diatur pemilik proyek; passkey yang tersinkron ke akun cloud (residentKey tetap `preferred`).
- **Temuan tinggi #4–#7 (v2.3.3):** "Vault baru" pada perangkat yang sudah berisi vault wajib konfirmasi ketik HAPUS; salin dari
  `DetailView` dan generator password kini dibersihkan otomatis; ekspor PDF lengkap wajib konfirmasi dan tersedia opsi tanpa field
  rahasia (PDF tetap TIDAK terenkripsi: `pdf-lib` tak mendukungnya — hapus berkas setelah dipakai); vault BARU wajib master
  password ≥ 12 karakter (vault lama tidak dipaksa).
- **Temuan sedang #8–#12 (v2.3.4):** frasa pemulihan toleran spasi/tab/newline (tetap kompatibel dengan vault lama); header keamanan juga
  dikirim Next sendiri (`'unsafe-inline'` pada script-src masih ada); petunjuk password diberi peringatan tak-terenkripsi dan tak boleh memuat
  password (kategori/jaringan kustom masih plaintext); seed auto-hide 30 dtk, `autoCorrect` mati, auto-lock andal setelah tab dibekukan;
  service worker: cek origin eksak + precache lebih andal.
- **Temuan rendah #13–#16 (v2.3.5):** `npm audit` bersih (dua dependensi transitif dinaikkan); **Ubah master password** di Pengaturan → Keamanan
  (re-enkripsi atomik; PIN sesi dan sesi sidik jari direset; frasa pemulihan wajib dimasukkan agar tetap berlaku; salinan backup di perangkat
  yang masih memakai password lama dibuang — berkas `.vault` yang sudah diunduh tidak terjangkau, buat yang baru dan hapus yang lama);
  **Hapus semua data** di Pengaturan → Data & cadangan (ketik HAPUS; kini juga menghapus jaringan kustom); aktivitas auto-lock di-throttle 1 dtk
  dan halaman utama tidak lagi di-render ulang pada setiap pembaruan store. Semua temuan audit kini selesai atau diputuskan (#9 sisa risiko, #10 ditunda).

---

## Atribusi dan lisensi

- **Aplikasi:** "Seluruh hak dilindungi." (tidak ada file LICENSE open source di repo).
- **Logo brand (210):** milik pemegang merek masing-masing. Pustaka logo bersumber dari:

| Sumber | Lisensi | Logo |
|---|---|---|
| Simple Icons | CC0 1.0 | 114 |
| SVG Logos (MetaMask) | CC0 1.0 | 1 |
| Web3 Icons | MIT | 23 |
| Remix Icon (Grok) | Apache 2.0 | 1 |
| Arcticons | CC BY-SA 4.0 | 7 |
| idn-finlogos 2.5.0 | **CC BY-NC 4.0 (hanya nonkomersial)** | 35 |
| Material Design Icons (ikon Airdrop) | Apache 2.0 | 1 |
| Trust Wallet Assets | MIT (repo); logo milik tiap proyek | 6 |
| Cryptocurrency Icons (Erik Thiart) | MIT (repo); logo milik tiap proyek | 2 |
| DefiLlama Icons | **tanpa lisensi tertulis** (logo milik tiap proyek) | 3 |
| Nunchuk Android | GPL 3.0 (logo milik Nunchuk) | 1 |
| Dashboard Icons (Homarr Labs; Tenda, Mercusys) | Apache 2.0 (repo); logo milik tiap merek | 2 |
| Tangkapan layar dari pemilik proyek | **tanpa lisensi tertulis** (logo milik tiap merek) | 14 |

  Peta per-slug dan tautan ada di layar **Pengaturan > Tentang > Atribusi & lisensi** (`lib/attribution.ts`),
  dikunci `lib/__tests__/attribution.test.ts`: menambah logo `mono`/`line`/`color` tanpa mendaftarkan sumbernya
  menggagalkan test. Teks lengkap lisensi tidak disalin; layar menampilkan nama lisensi + tautan.
- ⚠️ **28 logo CC BY-NC** dan **3 logo DefiLlama (tanpa lisensi tertulis)** tidak boleh dipakai komersial tanpa izin
  pemegang merek; logo Nunchuk berasal dari repo GPL 3.0. Tinjau ulang sebelum memonetisasi aplikasi.

---

## Versioning

**Yang diedit MANUAL saat rilis versi baru (2 tempat):**

```
lib/constants.ts  → export const APP_VERSION = '2.3.0';   ← edit ini DULUAN
package.json      → "version": "2.3.0",                    ← lalu samakan manual
```

**Disinkronkan OTOMATIS, JANGAN edit manual:** `public/sw.js` → `const CACHE_VER = 'v2.3.0';`
(ditulis ulang dari `APP_VERSION` oleh `npm run sw-version`, juga otomatis lewat `prebuild`).
`lib/__tests__/swVersion.test.ts` menjaga keduanya tetap sama.

```
MAJOR (x.0.0)  → Perubahan besar (mis. redesain total v2.0.0) atau perubahan format data/kripto
MINOR (1.x.0)  → Fitur baru, refactor signifikan, ATAU multi-bug-fix
PATCH (1.1.x)  → Hotfix bug spesifik tunggal
```

v2.0.0 adalah MAJOR karena redesain total, **bukan** karena format data (format data tidak berubah).
Zip rilis: `aurum-vault-v{APP_VERSION}.zip` dengan folder akar `vault-next-main/`.

---

## Pengujian

- `npm test` → 1077 test di 54 file. Test penjaga: `dataCompat` (kontrak data v1.11.0 → v2),
  `designSystem` (token/tema/font), `screenStandards` (teks ≥ 13 px, target ≥ 44 px, kontras terang ≥ 4,5:1,
  tanpa literal warna), `zIndexTokens`, `swVersion`, `attribution`.
- Konvensi test: cari elemen lewat role/label/teks (bukan class CSS); data acak diuji pada banyak
  pembangkitan; jsdom tidak punya `matchMedia` dan tidak merender CSS (pemeriksaan CSS memakai parser postcss);
  tanpa `user-event`; WebAuthn hanya di-stub (bukan bukti sensor bekerja).
- Test baru divalidasi dengan **mutation check**: fitur sengaja dirusak untuk memastikan test benar-benar
  gagal. Alat mutasi bukan bagian repo.

---

## Arsitektur CSS

Semua nilai visual via CSS custom properties. Warna hanya lewat `var(--token)` atau
`color-mix(in srgb, var(--token) N%, transparent)`; **tanpa literal hex/rgb/hsl** di CSS selain blok tema
`styles/base.css` (dijaga `screenStandards.test.ts`). Pengecualian terdokumentasi: warna aset logo brand,
definisi token di blok tema, dan palet warna kategori buatan pengguna.

| Sumber | Isi |
|---|---|
| `lib/design-tokens.ts` | Token non-tema (spacing, radius, font, z-index 13 level, layout). `styles/tokens.css` digenerate: edit sumbernya lalu `npm run tokens`, jangan edit `tokens.css` |
| `styles/base.css` | Warna per tema (dark dan light harus mendefinisikan himpunan nama yang SAMA), glow latar |
| `styles/redesign.css` | Lapisan desain v2; **tidak boleh** mendefinisikan/menimpa token global |

- Skala teks 12 / 13,5 / 15 / 16,5 / 19 / 24 / 30 px (token `--text-xs` 12 px sengaja tidak dipakai: standar teks ≥ 13 px).
- Z-index selalu `var(--z-*)` (`calc(var(--z-x) + n)` untuk selisih kecil). Sheet (300) di atas modal (200).
- Font: kelas `variable` `next/font` dipasang pada `<html>`; kontrol form mewarisi font; jangan menulis
  `font-family` literal (pakai `var(--font-sans)` / `var(--font-mono)`).
- Aksesibilitas: cincin fokus `outline: 2px solid var(--gold)`; `prefers-reduced-motion` meredam animasi.
- Teks di atas emas solid memakai `--on-gold`. Inline style dilarang kecuali nilai dinamis (warna dari data).
- Framer Motion: pakai `DUR.*`/`EASE.*` dari `lib/animation.ts`. Zustand: named action + selector spesifik.

---

## Deploy

Langkah rilis GitHub → Vercel, pengecekan pasca-deploy, dan rencana rollback ada di `CHECKLIST-DEPLOY.md`.

---

## Catatan Penting

**Custom CSS bukan Tailwind** — design system via CSS variables + modul di `styles/`.

**Tanpa Firebase / Cloud** — 100% offline, semua di localStorage (terenkripsi AES-256-GCM). Format backup `vault2` beku
untuk kompatibilitas.

**`lib/crypto.ts`, `lib/types.ts`, `lib/storage.ts` BEKU** — jangan ubah tanpa migrasi data eksplisit. Perubahan di
sini bisa membuat backup dan data lama tidak bisa dibuka.
