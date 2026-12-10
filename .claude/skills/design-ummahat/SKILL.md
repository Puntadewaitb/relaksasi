---
name: design-ummahat
description: Bikin poster/flyer story 1080x1920 untuk Kajian Ummahat POSKU Al-Fatih Beji (Kuttab Al-Fatih Beji) dengan gaya visual yang sama dengan poster "Kajian Dua Pekanan" — watercolor pastel + floral, bismillah kaligrafi, logo POSKU Al-Fatih Beji Ummahat, foto pemateri dalam bingkai arch, kotak info JUM'AT/tanggal/tempat, footer narahubung WhatsApp. Gunakan skill ini setiap kali user minta "poster kajian ummahat", "flyer kajian dua pekanan", "pertemuan ke-N", "design ummahat", "info kajian libur", ganti tema warna poster kajian, atau poster/pengumuman lain untuk Ummahat Kuttab Al-Fatih Beji.
---

# Design Ummahat — Poster Kajian POSKU Al-Fatih Beji

Sumber gaya: 17 poster "Kajian Dua Pekanan" (pertemuan 30–54, Jul 2025 – Des 2026). Foto orang di poster asli **tidak disimpan**; yang disimpan hanya logo, kaligrafi bismillah, ikon, font, dan spesifikasi desain.

## Isi skill

| Path | Isi |
|---|---|
| `assets/logo-posku-alfatih-ummahat.png` | Logo POSKU Al-Fatih Beji Ummahat (transparan, emas+hitam). Hanya untuk background terang; di bg gelap taruh di badge lingkaran putih. |
| `assets/bismillah-mask.png` | Kaligrafi Bismillah sebagai **mask** (alpha) — warnanya diikutkan tema (`--bism`) lewat CSS `mask`. |
| `assets/logo-rumah-rihlah-ilmu-ummahat.png` | Logo RUMAH – Rihlah Ilmu Ummahat (ungu/pink, transparan; diekstrak dari flyer, ada sedikit halo → template memberi glow putih lembut di belakangnya). |
| `assets/whatsapp.svg` | Ikon WA line (currentColor) untuk footer narahubung. |
| `assets/fonts/` | Open Sans 400/700/800, Abhaya Libre 800, Quicksand 500/600/700, Caveat 600/700, Lora Italic 500/600, League Spartan 600/800 (OFL). |
| `templates/flyer-pesan.html` | Flyer "satu pesan" (mode `pesan`). |
| `templates/poster.html` | Template 1080×1920 (dibangun JS dari config). |
| `references/themes.json` | 10 tema warna hasil sampling poster asli. |
| `references/example-config.json`, `example-info.json` | Contoh config poster kajian & poster pengumuman. |
| `scripts/render.py` | Build + screenshot → PNG/JPG (Playwright Python, fallback Node `scripts/shot.js`). |

## Workflow

1. Kumpulkan data (tanya hanya yang belum ada; default di bawah dipakai kalau user diam):
   - `pertemuan` (wajib), `tanggal` {nama_hari, hari, bulan, tahun} (wajib), `waktu` (default `07.30 - 09.30`; beberapa edisi `08.00 - 09.30`)
   - `tempat` default `["Masjid Al-Fatih", "KAF Beji, Lantai 3"]`
   - `pemateri` default `USTADZ ABDUL KHOIR RAHMAT, LC.`
   - `kitab` default `MUKHTASAR MINHAJUL QASHIDIN`, `penulis` default `Karya Al-Imam Ibnu Qudamah Al-Maqdisi`
   - `narahubung` default `{nama: "Mbak Shofa", telp: "0896-7788-7565"}` (edisi lama: Mbak Ambi 0821-4805-9540)
   - `photo`: foto pemateri dari user (jangan pernah pakai/ambil wajah dari poster lama). `photo_mode: "cutout"` untuk PNG transparan (gaya asli: badan keluar dari arch), `"clip"` untuk foto biasa (dipotong bentuk arch).
   - `theme`: pilih tema yang **beda dari edisi sebelumnya** — poster asli selalu ganti warna tiap pertemuan.
2. Tulis config JSON di scratchpad, lalu render:
   ```bash
   python3 <skill>/scripts/render.py config.json poster-pertemuan-55.png
   ```
   Opsi: `--scale 2` untuk 2160×3840, `--html out.html` untuk simpan HTML (bisa diedit manual).
3. Lihat hasil PNG (Read), cek teks tidak overflow (judul kitab panjang → kecilkan via `theme_override` tidak cukup, edit CSS `.k2` font-size di HTML hasil `--html`), lalu kirim ke user.

## Spesifikasi desain (biar konsisten kalau bikin manual / di Canva)

**Kanvas**: 1080×1920 (IG/WA story). Kartu rounded radius ~48px, inset ~30px dari tepi putih.

**Grid (koordinat di dalam kartu 1020×1864):**
| Elemen | Posisi | Font |
|---|---|---|
| Bismillah | kiri atas x42 y78, lebar ~400 | kaligrafi, warna `--bism` |
| Logo | kanan atas, lebar ~222, opsional badge lingkaran putih 45% Ø280 (gaya 2026) | — |
| `KAJIAN` | x38 y228 | Open Sans ExtraBold 98px |
| `DUA PEKANAN` | di bawahnya | Open Sans Bold 52px |
| `UMMAHAT KUTTAB AL-FATIH BEJI` | di bawahnya | Open Sans Regular 22px caps |
| `Pertemuan ke – N` | center y520 | Abhaya Libre ExtraBold 47px |
| `KAJIAN KITAB` | center | Open Sans ExtraBold 56px |
| `“JUDUL KITAB”` | center, pill putih 55% radius 14 | Open Sans Bold 38px |
| `(Karya …)` | center, pill | Quicksand Medium 26px |
| Arch foto | center, top 810, 500×470, radius atas 250, fill warna tema transparan | — |
| `Pemateri : …` | center y1296 | Quicksand Medium 29px |
| Kotak info | x135 y1416, 750×278, putih 62% | Abhaya Libre ExtraBold |
| ↳ kiri | `JUM'AT` 66px; tanggal angka 108px + BULAN/tahun bertumpuk 37px; garis horizontal; jam 42px | |
| ↳ kanan | `Tempat :` + 2 baris lokasi 38px; dipisah garis vertikal 4px warna `--line` | |
| Footer | kiri bawah | ikon WA 46px + Quicksand Medium 31px: `Narahubung :  Nama | 08xx` |

**Gaya visual**
- Background watercolor pastel satu keluarga warna + ilustrasi bunga/daun watercolor (sakura, daisy, bunga matahari, hydrangea, lily, daun). Bunga ditaruh di tepi/pojok dan boleh menimpa sebagian kotak info, **tidak** menutupi teks utama.
- Teks utama satu warna gelap senada tema (bukan hitam murni); bismillah boleh warna lebih saturasi.
- Elemen teks di atas background ramai diberi pill/kotak putih semi-transparan.
- Tidak ada drop shadow keras; nuansa lembut, feminin, islami.

**Tema** (`references/themes.json`): `kuning`, `sage`, `mint`, `peach`, `lavender`, `rose`, `biru`, `mocca`, `blush`, `abu` (pengumuman). Override warna apa pun via `"theme_override": {"primary": "#..."}`; ganti warna wash via `"wash": [..]`; variasi pola via `"seed"`.

**Background yang lebih kaya**: wash prosedural bawaan hanya pengganti. Kalau user punya gambar watercolor/floral (PNG/JPG), pakai `"bg_image": "path"` (+ `"bg_overlay": "rgba(255,255,255,.25)"` kalau terlalu ramai), dan bunga lepasan PNG transparan via `"decor": [{"src": "...", "x": 700, "y": 1450, "w": 380, "rotate": -10, "front": true}]`.

## Varian

- **Kajian rutin** (`mode: "kajian"`, default) — lihat `example-config.json`.
- **Info / pengumuman** (`mode: "info"`) — judul `INFO` + `KAJIAN`, headline besar, sub, tag kotak (mis. "Informasi Penting !"), body teks. Tema `abu`. Lihat `example-info.json`.
- **Flyer pesan / renungan** (`mode: "pesan"`) — prinsip: **satu flyer satu pesan**, sedikit teks, yang sampai "rasanya". Struktur: bismillah + eyebrow kecil → ilustrasi jendela arch dengan siluet ummahat & anak dari belakang (cahaya lembut, taman blur) → hook tulisan tangan (Caveat 132px) → 1 pesan inti (Lora Italic, 2+2 baris) → kartu info singkat (tag SAVE THE DATE, nama acara, waktu, tempat) + logo RUMAH. Background kertas lecek + wash ungu/pink (diambil dari flyer Rihlah). Tema: `rihlah` (default), `sage`, `biru`. Ilustrasi (`ilustrasi`): `jendela` (ibu & anak di jendela), `quran` (mushaf di rehal + cahaya), `jalan` (ibu & anak berjalan menuju pintu cahaya), `tiga` (3 tulip berlabel pribadi/istri/ibu) — file di `templates/ilustrasi/*.svg`, viewBox 560×690, boleh tambah baru. Atur `hook_size` (default 132; ±104 untuk hook 2 baris) dan `text_top` (default 940). Field lain: `hook, pesan, pesan2, eyebrow, eyebrow_sub, tag, acara, waktu, tempat, penyelenggara, logo, seed`. Pakai `\n` untuk pindah baris. Contoh: `references/example-pesan*.json` (seri Rihlah 1–4). Maks ±25 kata untuk pesan; sisanya taruh di caption WA/IG, bukan di flyer.
- **Gaya lama 2025 (pertemuan 30)**: info dalam 3 kotak kuning terpisah (Lokasi / Hari-Tanggal / Waktu) dan nama pemateri di pita kuning brush — kalau diminta, edit HTML hasil `--html`.

## Aturan

- Jangan simpan/menggunakan ulang foto orang dari poster lama; foto pemateri selalu dari user per poster.
- Tulisan hari pakai apostrof tipografis: `JUM’AT`. Bulan kapital di kotak info (`NOVEMBER`), tahun angka.
- Cek ejaan judul kitab & gelar pemateri (`LC.`) sebelum render final.
