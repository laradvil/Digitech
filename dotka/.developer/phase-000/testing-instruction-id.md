# Phase 00 — Auth: Panduan Pengujian Manual (Bahasa Indonesia)

> Versi Bahasa Indonesia dari [`testing-instruction.md`](./testing-instruction.md).
> ID kasus (`TC-...`) sama persis di kedua versi, jadi hasil dari satu versi bisa dipakai di versi lain.
> Dokumen ini **bukan** sign-off: persetujuan akhir Phase 00 tetap milik developer setelah
> menjalankan matriks otomatis dan kasus manual di bawah.
> **Jaga sinkron:** versi Inggris [`testing-instruction.md`](./testing-instruction.md) -
> perbarui kedua file setiap ada perubahan (ID kasus sama).

## Daftar Isi

1. [Cara memakai panduan ini](#1-cara-memakai-panduan-ini)
2. [Persiapan lingkungan](#2-persiapan-lingkungan)
3. [Data uji: akun, kode, token](#3-data-uji-akun-kode-token)
4. [Suite otomatis (jalankan dulu)](#4-suite-otomatis-jalankan-dulu)
5. [Sign-in](#5-sign-in)
6. [TOTP ADMIN (challenge + enrollment)](#6-totp-admin-challenge--enrollment)
7. [Aktivasi](#7-aktivasi)
8. [Bootstrap ADMIN pertama](#8-bootstrap-admin-pertama)
9. [Reset / ganti / reset oleh admin](#9-reset--ganti--reset-oleh-admin)
10. [Overlay lock / unlock](#10-overlay-lock--unlock)
11. [Sesi kedaluwarsa](#11-sesi-kedaluwarsa)
12. [Ditangguhkan / dicabut / penolakan otorisasi](#12-ditangguhkan--dicabut--penolakan-otorisasi)
13. [Offline (`SERVICE_UNAVAILABLE`)](#13-offline-service_unavailable)
14. [Rate-limited](#14-rate-limited)
15. [Layanan tidak tersedia pada operasi terproteksi](#15-layanan-tidak-tersedia-pada-operasi-terproteksi)
16. [Pemeriksaan lintas-area](#16-pemeriksaan-lintas-area)
17. [Tidak bisa diuji manual (tercakup otomatisasi)](#17-tidak-bisa-diuji-manual-tercakup-otomatisasi)
18. [Catatan sign-off](#18-catatan-sign-off)

---

## 1. Cara memakai panduan ini

- Tiap kasus punya id (`TC-<area>-NN`), checkbox, dan polanya:
  **Lakukan** (aksi), **Harapkan** (hasil yang terlihat), **Tepi** (keadaan di sekitarnya yang layak dicoba).
- Centang kasus hanya kalau kamu sendiri sudah melihat hasilnya. Catat branch/round dan penyimpangan di tabel sign-off.
- Prioritas: **[P0]** wajib sebelum Phase 00 ditutup; **[P1]** kasus tepi/ketahanan, tetap usahakan.
- Yang tidak bisa dihasilkan aplikasi dev ada di [§17](#17-tidak-bisa-diuji-manual-tercakup-otomatisasi);
  jangan ditandai lulus manual.

## 2. Persiapan lingkungan

- **Jalankan console (backend mock):**
  ```bash
  pnpm install
  pnpm exec nx run @app/console:serve
  ```
  Buka URL yang tercetak. Di mode development aplikasi memakai adapter mock in-memory
  (`provideConsoleDataAccessMock`, latensi tiruan ~250 ms), jadi tidak perlu Firebase/emulator untuk uji UI manual.
- **Reset antar kasus:** sign-out dari topbar, atau hapus site data (Application → Storage → Clear site data) di devtools.
  Reload mengakhiri sesi mock Phase 00 (state-nya di memori; id yang tersimpan saja tidak memberi akses),
  tapi mock legacy bisa memulihkan user-nya sendiri - jadi reload saja *bukan* reset penuh.
- **Uji dua konteks** (pencabutan sesi, ganti akun): pakai jendela normal + jendela privat, atau dua browser.
- **Viewport/density:** uji 360 px, 768 px, 1280 px; ganti density loose/compact dan bahasa en/id di Settings.
- **Reduced motion:** aktifkan di pengaturan OS/browser.
- **Screen reader:** NVDA (Windows) atau VoiceOver (macOS/iOS) untuk kasus pengumuman.
- **Panel dev testing:** di build dev ada panel mengambang di kanan bawah di semua layar (default tertutup).
  Buka untuk mengganti **ONLINE/OFFLINE** pada mock auth Phase 00 dan **quick-login** akun seed
  (mengisi form sign-in, plus hint TOTP untuk admin). Hanya untuk mock, dan tidak masuk build production.
- **Batasan lain:** memajukan jam mock (kedaluwarsa 12 jam, idle lock) dan pencabutan sesi dari boundary
  belum punya kontrol UI (lihat §17); pakai suite otomatis.

### Kasus panel dev testing

- [ ] **TC-DP-01 [P0] · Panel ada dan gating-nya benar**
  - **Lakukan:** buka route mana pun di aplikasi dev, buka panel; lalu periksa output build production (`nx build @app/console --configuration=production`).
  - **Harapkan:** panel muncul di dev pada route auth dan console; bundle production tidak berisi kode panel atau kredensial seed.
  - **Tepi:** buka/tutup berfungsi dan panel tidak menghalangi konten halaman.

- [ ] **TC-DP-02 [P0] · Toggle offline**
  - **Lakukan:** hilangkan centang ONLINE (→ OFFLINE), coba sign-in atau unlock baru, lalu centang lagi.
  - **Harapkan:** saat OFFLINE, operasi kredensial baru gagal dengan outcome unavailable (tanpa verifikasi lokal); sesi `ACTIVE` yang ada tetap dipertahankan dan tidak di-lock; ONLINE memulihkan operasi normal.
  - **Tepi:** hanya mock auth Phase 00 yang terpengaruh (data console legacy tidak); indikator dan pengumuman polite ikut berubah.

- [ ] **TC-DP-03 [P0] · Prefill quick-login**
  - **Lakukan:** pilih OWNER dari dropdown, lalu ADMIN.
  - **Harapkan:** pindah ke `/auth/sign-in` dengan email + password terisi; pilihan ADMIN juga menampilkan hint TOTP `123456`. Tombol submit tetap kamu yang tekan (alur MFA tetap dijalankan).
  - **Tepi:** handoff sekali pakai (reload sign-in tidak mengisi ulang); password tidak disimpan melebihi form.

- [ ] **TC-DP-04 [P1] · Aksesibilitas**
  - **Lakukan:** operasikan panel dengan keyboard dan screen reader.
  - **Harapkan:** tombol buka/tutup punya `aria-expanded`, kontrol berlabel, perubahan online/offline diumumkan sekali, tidak bergantung animasi.

## 3. Data uji: akun, kode, token

Fixture seed mock Phase 00 (`libs/console/data-access-mock/src/lib/seeds/phase00-auth.ts`). Semua data palsu dan hanya untuk mock.

| Peran | Email | Password | Catatan |
| --- | --- | --- | --- |
| Platform `ADMIN` (TOTP terdaftar) | `admin@phase00.example.test` | `admin-password` | TOTP **123456** |
| Platform `ADMIN` (belum enroll) | `admin-unenrolled@phase00.example.test` | `admin-unenrolled-password` | enroll saat sign-in pertama |
| Workspace `OWNER` (ws default) | `owner@phase00.example.test` | `owner-password` | satu-satunya OWNER ws default |
| Workspace `CASHIER` (ws default) | `cashier@phase00.example.test` | `cashier-password` | |
| Harbor `OWNER` A / B | `harbor-owner-a@phase00.example.test` / `harbor-owner-b@…` | `harbor-owner-password` | dua owner, workspace sama |
| Harbor `CASHIER` | `harbor-cashier@phase00.example.test` | `cashier-password` | target lintas-workspace |
| Pending-workspace `OWNER` | `pending-owner@phase00.example.test` | `pending-owner-password` | onboarding workspace `PENDING` |
| Pending-workspace `CASHIER` | `pending-cashier@phase00.example.test` | `pending-cashier-password` | |
| Probe akun nonaktif | `pending-activation@…`, `suspended@…`, `revoked@…`, `disabled@…` | `inactive-password` | semua harus gagal dengan cara yang sama |

- **Kode TOTP (fixture seed):** `123456`.
- **Undangan member tertunda:** token `phase00-seed-invitation-token`, email terikat
  `invitee@phase00.example.test` → `/auth/activation?token=phase00-seed-invitation-token&email=invitee@phase00.example.test`
- **Undangan kedaluwarsa:** token `phase00-expired-invitation-token` (email `expired-invitee@phase00.example.test`).
- **Workspace:** default (`ACTIVE`, transfer diizinkan), harbor (`ACTIVE`, transfer mati), pending (`PENDING`).

## 4. Suite otomatis (jalankan dulu)

| Perintah | Mencakup | Catatan |
| --- | --- | --- |
| `pnpm verify` | typecheck, lint, build, Vitest | Matriks yang sama dengan Reviewer; semua harus hijau. |
| `pnpm test` | seluruh suite Vitest | Spec frontend, conformance mock, schema domain. |
| `pnpm test:rules` | Firestore rules (emulator) | Butuh Firebase emulator. |
| `pnpm test:functions` | trusted operations (emulator auth+firestore+functions) | Butuh Java + build functions. |
| `pnpm verify:totp-e2e` | TOTP live ke `posisu-dev` | Opt-in, butuh setup di `FIREBASE-TOTP-E2E.md`. |

Suite otomatis adalah acuan untuk timing, offline, expiry dan revocation; kasus manual fokus pada apa yang bisa dilihat di UI.

---

## 5. Sign-in

Route: `/auth/sign-in`.

- [ ] **TC-SI-01 [P0] · OWNER workspace sign-in**
  - **Lakukan:** isi `owner@phase00.example.test` / `owner-password`, submit.
  - **Harapkan:** masuk console (surface orders), identitas tampil di topbar, nav sesuai izin OWNER: Dashboard, Orders, Products, Categories, Reports, Image Gallery, Users, Settings - **tanpa Workspaces** (khusus admin).
  - **Tepi:** submit dinonaktifkan saat in-flight (~250 ms); reload mem-sign-out-kan sesi mock (state di memori), restore reload tercakup spec bootstrap otomatis.

- [ ] **TC-SI-02 [P0] · ADMIN platform sign-in dengan TOTP**
  - **Lakukan:** sign-in `admin@phase00.example.test` / `admin-password`.
  - **Harapkan:** pindah ke `/auth/admin-mfa`, minta kode 6 digit.
  - **Tepi:** `123456` menyelesaikan sign-in dan masuk console. ADMIN global melihat **menu lengkap 9 item** - itu benar. Kontrol negatif: CASHIER hanya melihat Dashboard, Orders, Reports, Settings.

- [ ] **TC-SI-03 [P0] · ADMIN belum enroll TOTP**
  - **Lakukan:** sign-in `admin-unenrolled@phase00.example.test` / `admin-unenrolled-password`, lalu pakai aksi **Setup authenticator** di bawah field kode.
  - **Harapkan:** layar MFA terbuka di form **challenge** dengan aksi "Setup authenticator"; submit `123456` sebelum enroll ditolak sebagai **kode tidak valid** (memang begitu, `AUTH-06`: ADMIN belum enroll tidak boleh `ACTIVE`). Setelah klik Setup authenticator, masuk langkah enrollment; `123456` di sana mendaftarkan faktor sekaligus menyelesaikan challenge dan masuk console.
  - **Tepi:** tidak ada jalur ke console sebelum enrollment selesai.

- [ ] **TC-SI-04 [P0] · Password salah**
  - **Lakukan:** `owner@phase00.example.test` + password salah.
  - **Harapkan:** tetap di layar dengan pesan generik; tidak memberi hint field mana yang salah.
  - **Tepi:** form bisa dicoba lagi; tidak ada sesi yang dibuat.

- [ ] **TC-SI-05 [P0] · Email tidak dikenal sama dengan password salah**
  - **Lakukan:** `nobody@phase00.example.test` + password apa pun.
  - **Harapkan:** pesan generik yang persis sama dengan TC-SI-04 (tanpa "akun tidak ditemukan").
  - **Tepi:** bandingkan teksnya berdampingan dengan TC-SI-04.

- [ ] **TC-SI-06 [P0] · Akun nonaktif tidak bisa dibedakan**
  - **Lakukan:** coba `pending-activation@…`, `suspended@…`, `revoked@…`, `disabled@…` (semua `inactive-password`).
  - **Harapkan:** keempatnya menghasilkan outcome kredensial tidak valid yang sama.
  - **Tepi:** tidak ada bocoran status akun; route tidak berubah.

- [ ] **TC-SI-07 [P1] · Kebijakan password sisi klien**
  - **Lakukan:** isi password 5 karakter.
  - **Harapkan:** validasi inline, tidak ada request (minimum provider 6, tanpa aturan kelas karakter tambahan).
  - **Tepi:** 6 huruf kecil semua diterima validasi.

- [ ] **TC-SI-08 [P1] · Toggle lihat password**
  - **Lakukan:** klik ikon mata di field password.
  - **Harapkan:** menampilkan/menyembunyikan nilai, `aria-pressed` mengikuti, fokus tetap di field.
  - **Tepi:** nilai tidak pernah muncul di URL atau tersimpan.

- [ ] **TC-SI-09 [P1] · Sudah sign-in**
  - **Lakukan:** saat masih sign-in, buka `/auth/sign-in` (paste URL = reload penuh).
  - **Harapkan:** navigasi in-app langsung di-redirect ke console. **Reload penuh** mem-sign-out-kan kamu di mock dev (mock in-memory kehilangan sesi, revalidasi → `UNAUTHENTICATED`), jadi halaman sign-in itu benar (id tersimpan saja tidak boleh memberi akses - aturan F1). Restore setelah reload tercakup spec bootstrap.
  - **Tepi:** sama untuk `/auth/activation` dan `/auth/bootstrap`. Tombol Back browser = histori/bfcache, bukan keputusan otorisasi.

- [ ] **TC-SI-10 [P0] · Keyboard dan fokus**
  - **Lakukan:** hanya Tab/Shift+Tab dan Enter.
  - **Harapkan:** fokus mulai di field email, urutan email → password → aksi, fokus selalu terlihat, Enter men-submit.
  - **Tepi:** toggle mata dan aksi reset bisa dijangkau dan dioperasikan.

- [ ] **TC-SI-11 [P1] · Aksi reset password**
  - **Lakukan:** ikuti aksi "lupa password".
  - **Harapkan:** pindah ke `/auth/password-reset`.

- [ ] **TC-SI-12 [P0] · Sign-out dan navigasi Back**
  - **Lakukan:** sign-in, sign-out dari topbar, tekan Back.
  - **Harapkan:** kembali ke sign-in; Back tidak memulihkan console; identitas hilang.
  - **Tepi:** reload setelah sign-out tetap sign-out; `sessionStorage` tidak lagi berisi session id.

## 6. TOTP ADMIN (challenge + enrollment)

Route: `/auth/admin-mfa`.

- [ ] **TC-MFA-01 [P0] · Kode benar**
  - **Lakukan:** setelah sign-in password ADMIN, isi `123456`.
  - **Harapkan:** sesi jadi ACTIVE, masuk console, nav menampilkan entri admin.
  - **Tepi:** kode dikosongkan setelah submit; tidak pernah disimpan.

- [ ] **TC-MFA-02 [P0] · Kode salah**
  - **Lakukan:** isi kode 6 digit yang salah.
  - **Harapkan:** tetap di layar dengan pesan generik dan penghitung percobaan; field dikosongkan.
  - **Tepi:** penghitung diumumkan; sesi tetap `MFA_PENDING`.

- [ ] **TC-MFA-03 [P0] · Lima kegagalan**
  - **Lakukan:** gagal 5 kali.
  - **Harapkan:** pindah ke sign-in dengan cooldown; challenge berakhir.
  - **Tepi:** challenge yang sama tidak bisa dicoba lagi; sign-in ulang untuk challenge baru.

- [ ] **TC-MFA-04 [P1] · Batal**
  - **Lakukan:** pakai aksi batal.
  - **Harapkan:** kembali ke sign-in dan challenge berakhir.
  - **Tepi:** Back dari sign-in tidak kembali ke challenge.

- [ ] **TC-MFA-05 [P1] · Batasan input**
  - **Lakukan:** ketik huruf, spasi, atau lebih dari 6 digit.
  - **Harapkan:** hanya kode numerik 6 digit yang bisa disubmit.
  - **Tepi:** paste kode 6 digit berfungsi.

- [ ] **TC-MFA-06 [P1] · Keyboard dan pengumuman**
  - **Lakukan:** operasikan dengan keyboard dan screen reader.
  - **Harapkan:** fokus mulai di input kode, satu pengumuman per perubahan state, update penghitung percobaan diumumkan, tanpa noise per ketukan.

## 7. Aktivasi

Route: `/auth/activation?token=…&email=…` (link undangan).

- [ ] **TC-AC-01 [P0] · Undangan member valid**
  - **Lakukan:** buka link seed (token `phase00-seed-invitation-token`, email `invitee@phase00.example.test`), isi password 6+ dua kali, submit.
  - **Harapkan:** email terikat tampil read-only; sukses menyimpan sesi ACTIVE dan masuk console. Undangan terpakai (sekali pakai).
  - **Tepi:** membuka link yang sama lagi menghasilkan outcome invalid/expired terminal.

- [ ] **TC-AC-02 [P0] · Link terpakai ulang**
  - **Lakukan:** buka lagi link yang sama setelah TC-AC-01 (sign-out dulu).
  - **Harapkan:** `EmptyState` invalid/expired generik, tanpa form, tanpa retry.
  - **Catatan mock dev:** membuka ulang = reload, dan mock in-memory di-seed ulang (undangan yang terpakai terlupakan), jadi form muncul lagi - memang begitu di dev, bukan kegagalan. State terminal link terpakai tercakup spec otomatis; hanya bisa diamati tanpa reload, dan tidak ada jalur in-app ke sana.

- [ ] **TC-AC-03 [P0] · Link kedaluwarsa**
  - **Lakukan:** buka `/auth/activation?token=phase00-expired-invitation-token&email=expired-invitee@phase00.example.test`.
  - **Harapkan:** state terminal invalid/expired generik yang sama (alasan tidak dibocorkan).

- [ ] **TC-AC-04 [P0] · Email tidak cocok**
  - **Lakukan:** pakai token valid dengan nilai `email` query yang berbeda.
  - **Harapkan:** state terminal generik yang sama; tidak ada yang diaktifkan.

- [ ] **TC-AC-05 [P1] · Konfirmasi beda / terlalu pendek**
  - **Lakukan:** isi konfirmasi berbeda, lalu password 5 karakter.
  - **Harapkan:** validasi inline; tidak ada operasi terkirim.

- [ ] **TC-AC-06 [P1] · Submit ganda**
  - **Lakukan:** klik submit dua kali dalam jendela latensi.
  - **Harapkan:** hanya satu operasi berjalan (in-flight guard); tidak ada aktivasi ganda.

- [ ] **TC-AC-07 [P1] · Form basi**
  - **Lakukan:** isi form, lalu buka link undangan lain di tab yang sama.
  - **Harapkan:** nilai/state sebelumnya dibuang, link baru mulai bersih.

- [ ] **TC-AC-08 [P1] · Field password**
  - **Lakukan:** tampilkan/sembunyikan kedua field password.
  - **Harapkan:** default tersembunyi, `aria-pressed` berganti, nilai dikosongkan setelah percobaan, tidak pernah disimpan.

## 8. Bootstrap ADMIN pertama

Route: `/auth/bootstrap` (jalur operator terbatas; diuji di mock).

- [ ] **TC-BS-01 [P0] · Bootstrap ADMIN pertama**
  - **Lakukan:** buka `/auth/bootstrap` dalam keadaan sign-out; isi email **baru** (mis. `bootstrap@phase00.example.test`) dan password 6+ yang cocok.
  - **Harapkan:** muncul langkah enrollment TOTP; `123456` menyelesaikan enrollment + challenge, sesi jadi ACTIVE admin, console terbuka.
  - **Tepi:** bootstrap hanya sekali; password bersifat sementara.

- [ ] **TC-BS-02 [P0] · Tertutup setelah sukses pertama**
  - **Lakukan:** sign-out, kembali ke `/auth/bootstrap`, coba lagi.
  - **Harapkan:** submit menghasilkan `EmptyState` permanen ("Bootstrap unavailable"), tanpa retry dan tanpa form.
  - **Tepi:** hasil terminal yang sama untuk input apa pun.

- [ ] **TC-BS-03 [P0] · Email akun yang sudah ada**
  - **Lakukan:** isi `owner@phase00.example.test` dengan password valid.
  - **Harapkan:** outcome terminal unavailable yang sama (tidak mengambil alih akun yang ada).

- [ ] **TC-BS-04 [P1] · Lanjutkan enrollment setelah reload**
  - **Lakukan:** setelah submit kredensial (langkah TOTP tampil), reload halaman.
  - **Harapkan:** langkah TOTP dipulihkan, bukan form kredensial (sesi MFA_PENDING direvalidasi), tanpa `CONFLICT`/state tertutup.
  - **Catatan:** di mock dev reload kehilangan sesi (lihat TC-SI-01); kasus ini terutama untuk boundary persisten.

- [ ] **TC-BS-05 [P1] · Konfirmasi beda / password pendek**
  - **Lakukan:** konfirmasi tidak cocok, lalu password 5 karakter.
  - **Harapkan:** hanya validasi inline, tanpa operasi.

- [ ] **TC-BS-06 [P1] · Submit ganda**
  - **Lakukan:** klik "Bootstrap Admin" dua kali saat latensi.
  - **Harapkan:** satu operasi; tombol in-flight guard.

- [ ] **TC-BS-07 [P1] · Sudah sign-in**
  - **Lakukan:** buka `/auth/bootstrap` dengan sesi aktif.
  - **Harapkan:** guard me-redirect; form bootstrap tidak tampil.

## 9. Reset / ganti / reset oleh admin

Route: `/auth/password-reset`, `/auth/change-password`, `/auth/admin-password-reset`.

- [ ] **TC-PR-01 [P0] · Permintaan reset tidak membocorkan keberadaan akun**
  - **Lakukan:** minta reset untuk email yang ada dan yang tidak ada.
  - **Harapkan:** acknowledgment yang sama di kedua kasus; tanpa hint keberadaan email.
  - **Tepi:** acknowledgment berasal dari hasil operasi, bukan state lokal.

- [ ] **TC-PR-02 [P1] · Rate limit permintaan reset**
  - **Lakukan:** minta reset berulang untuk akun yang sama (ambang mock: 3 per 15 menit).
  - **Harapkan:** pesan cooldown mengikuti `retryAfterSeconds`; submit nonaktif sampai habis.

- [ ] **TC-PR-03 [P0] · Ganti password (sudah login)**
  - **Lakukan:** sign-in `owner@…`, buka `/auth/change-password`, isi password saat ini + password baru dua kali.
  - **Harapkan:** sukses; password baru bisa dipakai di sign-in berikutnya.
  - **Tepi:** tab/jendela privat lain dengan akun yang sama akan ke sign-in saat cek berikutnya (sesi lain dicabut).

- [ ] **TC-PR-04 [P0] · Password saat ini salah**
  - **Lakukan:** isi password saat ini yang salah.
  - **Harapkan:** kegagalan generik, tetap di form, tidak ada yang berubah.

- [ ] **TC-PR-05 [P1] · Validasi password baru**
  - **Lakukan:** konfirmasi beda, atau 5 karakter.
  - **Harapkan:** validasi inline, tanpa operasi.

- [ ] **TC-PR-06 [P0] · Reset oleh admin (hanya ADMIN)**
  - **Lakukan:** sign-in sebagai ADMIN terdaftar (TC-SI-02), buka `/auth/admin-password-reset`, isi email target.
  - **Harapkan:** acknowledgment generik; admin tidak pernah melihat password atau link reset.
  - **Tepi:** non-admin (mis. OWNER) tidak bisa membuka route (guard me-redirect).

- [ ] **TC-PR-07 [P1] · Field sementara**
  - **Lakukan:** tampilkan/sembunyikan field password dan selesaikan satu percobaan.
  - **Harapkan:** nilai dikosongkan setelah percobaan dan tidak pernah disimpan.

## 10. Overlay lock / unlock

Lock lewat aksi topbar (atau timer idle 15 menit). Overlay bukan route: ia menutupi route console saat ini; URL menjadi `/signin:lock` untuk entri lock yang dijaga guard.

- [ ] **TC-LK-01 [P0] · Lock mempertahankan konteks**
  - **Lakukan:** sign-in, buka satu surface console, lock.
  - **Harapkan:** konten terproteksi disembunyikan; identitas/email dipertahankan dan diumumkan; prompt hanya password (tanpa email, tanpa PIN).
  - **Tepi:** refresh order/stat di background berhenti selama locked.

- [ ] **TC-LK-02 [P0] · Unlock dengan password**
  - **Lakukan:** isi password benar.
  - **Harapkan:** overlay tertutup dan konten console yang sama dipulihkan setelah revalidasi.

- [ ] **TC-LK-03 [P0] · Password salah**
  - **Lakukan:** isi password salah.
  - **Harapkan:** tetap locked dengan pesan generik dan penghitung kegagalan; konten tetap tersembunyi.

- [ ] **TC-LK-04 [P0] · Lima kegagalan**
  - **Lakukan:** gagal 5 kali.
  - **Harapkan:** dieskalasi ke sign-in dengan cooldown; lock tidak bisa dibuka lagi.

- [ ] **TC-LK-05 [P1] · Sign-out saat locked**
  - **Lakukan:** pakai jalan keluar sign-out eksplisit.
  - **Harapkan:** ke sign-in dan identitas/email dibersihkan; Back tidak memulihkan konten.
  - **Tepi:** klik cepat kedua tidak menggandakan aksi (single-flight).

- [ ] **TC-LK-06 [P1] · Navigasi Back saat locked**
  - **Lakukan:** tekan Back.
  - **Harapkan:** guard mengunci/redirect; konten terproteksi tidak muncul lagi.

- [ ] **TC-LK-07 [P1] · Idle auto-lock (15 menit)**
  - **Lakukan:** sign-in lalu diamkan melewati timeout inactivity.
  - **Harapkan:** otomatis lock; aktivitas mereset timer.
  - **Tepi:** menunggu 15 menit tidak praktis - timing tercakup spec idle-lock; lakukan hanya jika bisa memperpendek preferensi.

## 11. Sesi kedaluwarsa

Panel muncul saat boundary melaporkan `SESSION_EXPIRED` (kedaluwarsa absolut 12 jam, saat unlocked atau locked).

- [ ] **TC-SX-01 [P0] · Kedaluwarsa saat aktif**
  - **Lakukan:** majukan jam melewati umur sesi 12 jam (lihat batasan di §17), lalu lakukan operasi terproteksi apa pun.
  - **Harapkan:** panel sesi kedaluwarsa dengan satu aksi sign-in; unlock tidak ditawarkan; store dibersihkan.
  - **Tepi:** Back tidak memulihkan konten terproteksi.

- [ ] **TC-SX-02 [P0] · Kedaluwarsa saat locked**
  - **Lakukan:** lock, lalu biarkan sesi kedaluwarsa.
  - **Harapkan:** panel kedaluwarsa menggantikan overlay lock (hanya sign-in, tanpa unlock).

- [ ] **TC-SX-03 [P1] · Kedaluwarsa saat offline**
  - **Lakukan:** dengan panel dev OFFLINE (§2), biarkan timer presentasi 12 jam lewat (atau lihat §17); panel tetap tampil walau boundary tak terjangkau.
  - **Harapkan:** panel tampil; boundary tetap otoritatif; sesi tidak dipaksa logout sebelum expiry.

- [ ] **TC-SX-04 [P1] · Aksesibilitas**
  - **Lakukan:** periksa panel dengan keyboard + screen reader.
  - **Harapkan:** fokus pindah ke heading, satu pengumuman polite, satu tombol, tidak bergantung animasi.

## 12. Ditangguhkan / dicabut / penolakan otorisasi

- [ ] **TC-RV-01 [P0] · Akun suspended/revoked tidak bisa sign-in**
  - **Lakukan:** sign-in sebagai `suspended@…` atau `revoked@…`.
  - **Harapkan:** outcome kredensial tidak valid generik (sama seperti TC-SI-06), bukan hint status.

- [ ] **TC-RV-02 [P0] · Penolakan tingkat workspace**
  - **Lakukan:** sign-in sebagai `pending-owner@phase00.example.test` (workspace `PENDING`) lalu coba operasi workspace.
  - **Harapkan:** panel penolakan generik di surface saat ini, hanya dari kode bertipe (`FORBIDDEN`/`CONFLICT`); sesi dipertahankan, tanpa redirect otomatis, satu jalan keluar ke `/console`, tanpa submit/retry yang menyiratkan keputusan baru.
  - **Tepi:** teks tidak menyebut penyebab (lintas-workspace, privilege, workspace pending, last owner).

- [ ] **TC-RV-03 [P1] · Pencabutan tingkat identitas**
  - **Lakukan:** saat sign-in, buat sesi dicabut (lihat §17: tidak ada kontrol UI).
  - **Harapkan:** store dibersihkan dan sign-in tampil; tidak pernah menawarkan unlock.

- [ ] **TC-RV-04 [P1] · Bedakan dengan kedaluwarsa**
  - **Lakukan:** bandingkan panel penolakan dan panel sesi kedaluwarsa.
  - **Harapkan:** teks dan aksi berbeda; tidak saling tertukar; kasus invalid-proof juga berbeda.

- [ ] **TC-RV-05 [P1] · Aksesibilitas**
  - **Lakukan:** keyboard + screen reader pada panel penolakan.
  - **Harapkan:** fokus di heading, satu pengumuman, tanpa menyimpulkan penyebab, reduced motion dihormati.

## 13. Offline (`SERVICE_UNAVAILABLE`)

Simulasikan lewat toggle OFFLINE di panel dev (§2, TC-DP-02). Hanya memengaruhi mock auth Phase 00. Harapkan:

- [ ] **TC-OF-01 [P0] · Sesi aktif dipertahankan**
  - **Lakukan:** dengan sesi ACTIVE, ubah ke OFFLINE di panel dev.
  - **Harapkan:** tidak logout dan tidak lock; sesi bertahan sampai expiry normal.

- [ ] **TC-OF-02 [P0] · Sign-in baru diblokir**
  - **Lakukan:** sign-out lalu OFFLINE, coba sign-in.
  - **Harapkan:** outcome unavailable; tanpa verifikasi password lokal atau fallback; tanpa sesi.

- [ ] **TC-OF-03 [P0] · Unlock diblokir**
  - **Lakukan:** locked dan OFFLINE, coba unlock.
  - **Harapkan:** tetap locked dengan teks unavailable.

- [ ] **TC-OF-04 [P1] · Outcome per operasi**
  - **Lakukan:** jalankan operasi terproteksi yang butuh cek langsung saat OFFLINE.
  - **Harapkan:** outcome unavailable inline terikat ke kontrol pemicu, diumumkan sekali tanpa menyiratkan sukses; sesi tidak berubah.

- [ ] **TC-OF-05 [P1] · Retry idempoten**
  - **Lakukan:** kembali ONLINE lalu retry operasi yang sama.
  - **Harapkan:** operasi/idempotency key yang sama dikirim ulang; tidak pernah unlock atau sign-in dari state cache.

## 14. Rate-limited

Bisa dicapai manual lewat kegagalan berulang (kebijakan mock: 5 sign-in gagal, 5 unlock gagal, 5 kode TOTP gagal, 3 permintaan reset per jendela).

- [ ] **TC-RL-01 [P0] · Cooldown sign-in**
  - **Lakukan:** gagal sign-in 5 kali.
  - **Harapkan:** teks cooldown generik mengikuti `retryAfterSeconds`; submit nonaktif sampai hitungan habis; hitungan tidak diumumkan tiap detik.

- [ ] **TC-RL-02 [P1] · Tanpa `retryAfterSeconds`**
  - **Lakukan:** amati outcome rate-limited tanpa field itu (fallback 60 detik).
  - **Harapkan:** hitungan fallback 60 detik, tanpa error.

- [ ] **TC-RL-03 [P0] · Eskalasi unlock**
  - **Lakukan:** kena rate limit saat unlock.
  - **Harapkan:** ke sign-in (eskalasi), tidak pernah unlock.

- [ ] **TC-RL-04 [P1] · Rate limit TOTP**
  - **Lakukan:** habiskan percobaan TOTP di layar MFA.
  - **Harapkan:** eskalasi sesuai dokumen (sign-in dengan cooldown), tanpa retry tanpa akhir.

- [ ] **TC-RL-05 [P1] · Aksesibilitas**
  - **Lakukan:** screen reader pada surface cooldown.
  - **Harapkan:** diumumkan sekali; detik berjalan tidak diumumkan.

## 15. Layanan tidak tersedia pada operasi terproteksi

- [ ] **TC-US-01 [P0] · Outcome operasi terproteksi yang bisa di-retry**
  - **Lakukan:** buat operasi terproteksi gagal `SERVICE_UNAVAILABLE` (OFFLINE di panel dev, §2).
  - **Harapkan:** overlay/outcome unavailable dengan retry; sesi tidak dibersihkan, dikunci, atau dipromosikan; tanpa cached success.
  - **Tepi:** retry mengirim ulang operasi yang sama dengan idempotency key yang sama.

- [ ] **TC-US-02 [P1] · Retry ganda**
  - **Lakukan:** klik retry dua kali cepat.
  - **Harapkan:** hanya satu retry in-flight.

- [ ] **TC-US-03 [P1] · Outcome terminal didelegasikan**
  - **Lakukan:** picu `SESSION_EXPIRED`, `SESSION_REVOKED`, atau `UNAUTHENTICATED` di jalur yang sama.
  - **Harapkan:** tampil outcome §3.7 / §3.8; panel unavailable tidak menelannya.

## 16. Pemeriksaan lintas-area

- [ ] **TC-X-01 [P0] · Lintasan keyboard-only**
  - **Lakukan:** jalani semua layar Phase 00 hanya dengan Tab/Shift+Tab/Enter/Escape.
  - **Harapkan:** semua kontrol terjangkau, fokus terlihat, tanpa keyboard trap (kecuali trap modal yang disengaja; Tab tetap di dalam dan fokus dipulihkan saat ditutup).

- [ ] **TC-X-02 [P0] · Lintasan screen reader**
  - **Lakukan:** jalani sign-in, MFA, aktivasi, bootstrap, reset, lock, panel expired/denied/unavailable.
  - **Harapkan:** perubahan state diumumkan sekali (tidak dobel dari label dialog), error terasosiasi dengan field-nya, tidak ada pengumuman tiap detik hitungan.

- [ ] **TC-X-03 [P1] · Reduced motion**
  - **Lakukan:** aktifkan reduced motion.
  - **Harapkan:** tanpa animasi non-esensial; layar tetap bisa dipakai.

- [ ] **TC-X-04 [P1] · Layout responsif**
  - **Lakukan:** 360 px, 768 px, 1280 px.
  - **Harapkan:** tumpukan mobile-first, tanpa scroll horizontal, kontrol tetap bisa dipakai.

- [ ] **TC-X-05 [P1] · Density**
  - **Lakukan:** ganti loose/compact di Settings.
  - **Harapkan:** keduanya tampil benar di semua surface Phase 00.

- [ ] **TC-X-06 [P1] · Lokalisasi**
  - **Lakukan:** ganti en/id.
  - **Harapkan:** semua teks Phase 00 diterjemahkan (tanpa hard-coded English, tanpa key kosong); angka/format mengikuti locale.

- [ ] **TC-X-07 [P0] · Tanpa inferensi lokal**
  - **Lakukan:** setelah sign-out, periksa `sessionStorage`/`localStorage`; coba reload dengan session id lama yang disalin.
  - **Harapkan:** tidak ada yang memberi akses: id tersimpan hanya kunci lookup, dan id kedaluwarsa/tak dikenal berakhir di sign-in. Grant/route cache tidak pernah mengotorisasi.

- [ ] **TC-X-08 [P1] · Ganti akun/workspace**
  - **Lakukan:** sign-out lalu sign-in akun lain (mis. OWNER → harbor OWNER).
  - **Harapkan:** data atau overlay user sebelumnya tidak tampil di konteks baru; pekerjaan belum tersimpan di surface fitur meminta konfirmasi sebelum dibuang.

- [ ] **TC-X-09 [P1] · Prioritas overlay**
  - **Lakukan:** picu state yang tumpang tindih (locked + expired, unavailable + denied).
  - **Harapkan:** outcome terminal menang (expired/denied di atas lock/unavailable); dua dialog tidak berebut fokus.

## 17. Tidak bisa diuji manual (tercakup otomatisasi)

Aplikasi dev tidak menyediakan kontrol untuk ini; jangan ditandai lulus manual. Tercakup suite Vitest (lihat ringkasan branch di task board).

| State | Kenapa manual tidak praktis | Tercakup |
| --- | --- | --- |
| Kedaluwarsa absolut 12 jam | perlu menunggu atau mengubah jam OS (mock membaca jam sistem); mengubah jam invasif | spec panel kedaluwarsa, tes expiry lock/bootstrap |
| Idle lock 15 menit | terlalu lama diamati manual | spec idle-lock |
| Pencabutan / suspensi identitas saat sesi berjalan | tidak ada operasi UI yang mencabut sesi | spec panel denied; tes revocation bootstrap/lock/password |
| Penolakan lintas-workspace / privilege / last-owner | UI Phase 00 belum punya switcher workspace in-place atau layar kelola owner | tabel penolakan halaman di spec seri F |
| Rate limit reissue undangan | belum ada surface reissue undangan Phase 00 | conformance boundary |
| Kedaluwarsa challenge TOTP | TTL challenge mock 10 menit | spec admin-MFA |

Teknik lanjutan opsional untuk memaksa state waktu: sign-in, majukan jam OS melewati 12 jam, lakukan operasi. Kembalikan jam dan reset mock (hapus site data) sebelum uji berikutnya.

## 18. Catatan sign-off

| Field | Nilai |
| --- | --- |
| Tester | |
| Tanggal | |
| Branch / commit yang diuji | |
| Hasil `pnpm verify` | |
| Panel dev diperiksa (TC-DP-01–04) | |
| Kasus P0 lulus | / |
| Kasus P1 lulus / dicoba | / |
| Penyimpangan terbuka (dengan id kasus) | |
| Keputusan (`APPROVED` / `CHANGES_REQUESTED`) | |

> Pengingat: exit criteria Phase 00 juga membutuhkan persetujuan end-to-end alur Auth dari project owner.
> `CHANGES_REQUESTED` di sini kembali ke tim sebagai tugas perbaikan, bukan langsung merge.
