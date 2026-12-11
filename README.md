# Relaksasi Homecare — Web Booking Pijat

Web statis (GitHub Pages) untuk booking pijat relaksasi homecare, dengan Google Sheet sebagai "database" lewat Google Apps Script.

```
Browser ──GET config/slots/voucher──▶ Apps Script (Web App) ──▶ Google Sheet (privat)
        ──POST booking (text/plain)──▶   ├─ hitung ulang harga & promo
        ◀── ID booking + ringkasan ────   └─ tulis baris ke tab "Pesanan"
        ──▶ wa.me/62812... (pesan otomatis terisi)
```

Kalau `API_URL` kosong atau Apps Script tidak bisa dihubungi, web tetap jalan dalam **mode WhatsApp saja** (data harga/promo dari `assets/js/fallback-data.js`).

## Struktur

| Path | Isi |
|---|---|
| `index.html` | Halaman utama |
| `assets/css/style.css` | Tampilan |
| `assets/js/config.js` | **Satu-satunya yang perlu diedit**: `API_URL`, nomor WA, brand |
| `assets/js/fallback-data.js` | Harga & promo cadangan |
| `assets/js/pricing.js` | Logika harga/promo di browser (hanya untuk tampilan) |
| `assets/js/app.js` | Render halaman, form, slot jadwal, voucher, kirim booking |
| `apps-script/Code.gs` | Backend: tempel ke Apps Script milik Google Sheet |

---

## Setup (sekali saja, ±10 menit)

### 1. Google Sheet + Apps Script
1. Buka Google Sheet yang dipakai untuk booking (atau buat Sheet baru).
   Pastikan share Sheet **Restricted** (jangan "Anyone with the link"), karena berisi data pelanggan.
2. Menu **Extensions → Apps Script**. Hapus isi `Code.gs` bawaan, lalu tempel isi `apps-script/Code.gs` dari repo ini. Simpan.
3. Pilih fungsi **`setup`** → **Run** → izinkan akses (Review permissions). Tab berikut akan dibuat lengkap dengan data awal:
   `Pesanan`, `Promo`, `Harga`, `Libur`, `Pengaturan`.
4. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik Deploy, lalu salin URL yang berakhiran `/exec`.
5. Tempel URL tadi ke `assets/js/config.js` → `API_URL: 'https://script.google.com/macros/s/XXXX/exec'`.

> Kalau `Code.gs` diubah, lakukan **Deploy → Manage deployments → Edit → Version: New version** supaya URL tetap sama.

### 2. GitHub Pages
1. Merge branch ini ke `main`.
2. Repo **Settings → Pages** → Source: *Deploy from a branch* → `main` / `(root)` → Save.
3. Situs akan live di `https://pijat-bugar.my.id/` (custom domain, file `CNAME`). Cadangan: `https://puntadewaitb.github.io/relaksasi/` otomatis redirect ke domain.
   GitHub Pages gratis mensyaratkan repo **public**. Repo ini tidak menyimpan data rahasia apa pun.
4. (Opsional) Domain sendiri: Settings → Pages → Custom domain, lalu centang *Enforce HTTPS*.

---

### Update dari versi lama (layanan Couple & 1,5 Jam)
Kalau Sheet sudah di-setup sebelum ada layanan Couple:
1. Ganti isi `Code.gs` dengan versi terbaru → Save.
2. Jalankan fungsi **`migrasiLayananCouple`** sekali (atau menu **Relaksasi → Tambah layanan Couple & 1,5 Jam**).
   Ini menambah kolom `Harga.wa` & `Pesanan.terapis`, paket `PAKET15`, `COUPLE1/15/2`, dan promo `DES-P15`, `DES-C1/C15/C2`. Baris yang sudah ada tidak diubah; aman dijalankan ulang.
3. **Deploy → Manage deployments → Edit → Version: New version → Deploy.**

### Update program Des 2026 (Promo Pagi, Lulur, buka 08:00)
1. Ganti isi `Code.gs` dengan versi terbaru → Save.
2. Jalankan fungsi **`migrasiProgramPagi`** sekali (atau menu **Relaksasi → Update program: Promo Pagi, Lulur, buka 08:00**).
   Ini menambah kolom `Promo.jam_mulai` / `jam_selesai`, promo `PAGI-P2` (Paket 2 Jam Rp100.000, jam mulai 08:00–09:30),
   `SPESIAL-P1/P15/P2` (90/130/150rb tanpa batas tanggal), layanan `LULUR` (30 menit Rp50.000), dan mengubah `jam_buka` 09:00 → 08:00.
3. **Deploy → Manage deployments → Edit → Version: New version → Deploy.**

## Kelola dari Google Sheet (tanpa edit kode)

### Tab `Promo`: tambah, perpanjang, atau ganti diskon
| Kolom | Isi |
|---|---|
| `id` | Kode unik promo, mis. `DES-P1`, `NATAL26` |
| `nama` | Nama yang tampil di web, mis. `Promo Natal` |
| `mulai` / `selesai` | Format `YYYY-MM-DD`, keduanya termasuk. Kosong = tanpa batas |
| `berlaku_untuk` | `PAKET1`, `PAKET2`, `CUSTOM`, `SEMUA`, atau gabungan dipisah koma (`PAKET1,PAKET2`) |
| `tipe` | `harga_tetap` (harga jadi = nilai), `persen` (diskon %), `nominal` (potongan Rp) |
| `nilai` | Angka, mis. `90000`, `15`, `20000` |
| `kode_voucher` | Kosong = promo otomatis. Diisi = hanya berlaku jika pelanggan memasukkan kode ini |
| `kuota` | Kosong = tak terbatas. Angka = maksimal jumlah pemakaian (pesanan berstatus Batal tidak dihitung) |
| `aktif` | `TRUE` / `FALSE` |
| `jam_mulai` / `jam_selesai` | Opsional, format `HH:MM`. Promo hanya berlaku bila **jam mulai sesi** ≥ `jam_mulai` dan < `jam_selesai`. Kosong = berlaku sepanjang hari |

Contoh kebutuhan sehari-hari:
- **Perpanjang promo 8–12 Des sampai 20 Des**: ganti `selesai` di baris `DES-P1` & `DES-P2` jadi `2026-12-20`.
- **Ganti promo**: set `aktif` promo lama ke `FALSE`, lalu tambah baris baru.
- **Diskon 15% semua paket akhir pekan Natal**: `NATAL | Promo Natal | 2026-12-24 | 2026-12-27 | SEMUA | persen | 15 | | | TRUE`
- **Promo pagi 08.00–10.00 ikut berlaku untuk sesi yang mulai jam 10:00**: ubah `jam_selesai` `PAGI-P2` jadi `10:30`.
- **Promo pagi juga untuk Couple 2 Jam**: tambah baris `PAGI-C2 | … | COUPLE2 | harga_tetap | <harga> | … | 08:00 | 10:00`.
- **Voucher pelanggan lama Rp20rb, 20 kuota**: isi `kode_voucher` = `PEGAL20`, `kuota` = `20`.

Aturan: **diskon tidak bisa digabung**. Kalau ada beberapa promo yang cocok, sistem memakai yang potongannya paling besar.
Perubahan langsung terlihat di web (cukup refresh). Tidak perlu deploy ulang.

### Tab `Harga`
Harga normal paket (`jenis = paket`) dan harga satuan per bagian (`jenis = item`, dipakai paket Custom).
`durasi_menit` untuk item = durasi bila dipesan satuan. `menit_paket1/2` hanya untuk tabel rincian.

Kolom `jenis`: `paket` (single), `couple` (2 orang, harga per pasangan), `item` (bagian untuk Custom).
Kolom `wa` (opsional): nomor WhatsApp tujuan booking paket itu (format 62…). Kosong = nomor utama di `config.js`.
Default: semua kosong → semua booking ke nomor utama (0831-6636-6158).

### Tab `Pesanan`
Setiap booking masuk sebagai baris baru dengan status `Baru`. Ubah status ke `Dikonfirmasi` / `Selesai` / `Batal`.
Pesanan **Batal** otomatis membebaskan slot jadwal dan kuota voucher.

### Tab `Libur`
Blokir jadwal: isi `tanggal`. Kosongkan `jam_mulai`/`jam_selesai` untuk libur seharian, atau isi (mis. `12:00`–`15:00`) untuk blok sebagian.

### Tab `Testimoni`
Ulasan yang tampil di bagian **Kata Pelanggan**. Isi dengan ulasan **asli** (salin dari Google Maps atau izin dari pelanggan):
`tanggal` (YYYY-MM-DD) · `nama` (nama tampilan, mis. "Andi P.") · `rating` (1–5) · `isi` · `sumber` (mis. Google Maps) · `tampil` (TRUE/FALSE) · `urutan`.
Jangan taruh nomor HP/alamat pelanggan di tab ini, karena isinya dikirim ke web publik. Maksimal 12 testimoni tampil.
Rating & jumlah ulasan Google di badge diatur lewat `google_rating` dan `google_jumlah_ulasan` di tab Pengaturan (update manual).

### Tab `Pengaturan`
Jam buka/tutup, interval slot, jeda perjalanan antar pesanan, batas booking ke depan, daftar wilayah, batas booking per nomor WA per hari, dan `email_notifikasi` (isi email untuk dapat notifikasi setiap ada pesanan baru).

> Asumsi: **satu terapis**, jadi satu slot hanya untuk satu pesanan. Kalau nanti ada lebih dari satu terapis, logika slot perlu ditambah kapasitas.

---

## Catatan keamanan

| Risiko | Mitigasi |
|---|---|
| Manipulasi harga / diskon dari browser (CWE-602, WSTG-BUSL) | Total **selalu dihitung ulang di server** dari Sheet. Field harga dari klien diabaikan |
| Formula / CSV injection ke Sheet (CWE-1236) | `safeCell()` menambah `'` pada nilai yang diawali `= + - @ \t \r \|` |
| Kebocoran data pelanggan | Sheet privat; endpoint `slots` hanya mengembalikan rentang jam, tanpa nama/alamat; `config` tidak pernah mengirim kode voucher |
| Brute force kode voucher | Rate limit global 30 cek/menit (`CacheService`) |
| Spam booking / slot exhaustion (CWE-799, WSTG-BUSL-05) | Honeypot, validasi server, batas per nomor WA per hari, **batas booking online global per hari** (`batas_booking_online_per_hari`, default 15 → selebihnya diarahkan ke WA), rate limit global 30 booking/10 menit |
| Rate limit dilewati lewat request paralel (race) | Counter rate limit di-update di bawah `LockService` |
| Kuota Apps Script habis karena request beruntun | Respons `config` di-cache 60 detik (`CacheService`); cache dibersihkan setiap ada booking baru |
| Akses script berlebih ke Drive pemilik | Anotasi `@OnlyCurrentDoc`: script hanya bisa membuka Sheet ini |
| Double booking (race condition) | `LockService` + cek ulang bentrok jadwal di dalam lock |
| XSS dari isi Sheet | Front-end membangun DOM dengan `textContent` (tanpa `innerHTML`) + CSP ketat di `index.html` |
| Bocor detail error | Error tak terduga hanya dicatat di log Apps Script; ke klien dikirim pesan generik |

Risiko yang diterima (tidak bisa/tidak sepadan dimitigasi di GitHub Pages): halaman bisa di-iframe (GitHub Pages tidak bisa set `X-Frame-Options`/`frame-ancestors`; tidak ada aksi sensitif), endpoint `slots` menunjukkan jam sibuk (tanpa data pribadi), Google Fonts memuat dari server Google.

Endpoint Apps Script memang publik (anonim). Rate limit-nya global karena Apps Script tidak bisa melihat IP pengunjung. Kalau suatu saat kena spam berat, opsi lanjutan: Cloudflare Turnstile (gratis) di depan form.

## Tes lokal
```bash
python3 -m http.server 8000
```
Buka `http://localhost:8000`. Tanpa `API_URL`, web berjalan dalam mode WhatsApp saja.
