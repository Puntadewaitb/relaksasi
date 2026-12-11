/**
 * Data cadangan: dipakai bila API_URL kosong atau Apps Script tidak bisa dihubungi.
 * Sumber utama tetap Google Sheet (tab Harga, Promo, Pengaturan).
 * Kalau harga/promo di Sheet berubah permanen, samakan juga di sini.
 */
window.FALLBACK_DATA = {
  harga: [
    { kode: 'LULUR', nama: 'Lulur Only', jenis: 'paket', harga_normal: 50000, durasi_menit: 30, keterangan: 'Lulur badan 30 menit' },
    { kode: 'PAKET1', nama: 'Paket 1 Jam', jenis: 'paket', harga_normal: 120000, durasi_menit: 60, keterangan: 'Cocok buat relaksasi cepat' },
    { kode: 'PAKET15', nama: 'Paket 1,5 Jam', jenis: 'paket', harga_normal: 150000, durasi_menit: 90, keterangan: 'Durasi pas, badan lebih puas' },
    { kode: 'PAKET2', nama: 'Paket 2 Jam', jenis: 'paket', harga_normal: 200000, durasi_menit: 120, keterangan: 'Sudah termasuk Totok Wajah + Kepala' },
    { kode: 'COUPLE1', nama: 'Couple 1 Jam', jenis: 'couple', harga_normal: 240000, durasi_menit: 60, keterangan: 'Untuk 2 orang / pasangan' },
    { kode: 'COUPLE15', nama: 'Couple 1,5 Jam', jenis: 'couple', harga_normal: 300000, durasi_menit: 90, keterangan: 'Untuk 2 orang / pasangan' },
    { kode: 'COUPLE2', nama: 'Couple 2 Jam', jenis: 'couple', harga_normal: 400000, durasi_menit: 120, keterangan: 'Untuk 2 orang / pasangan' },
    { kode: 'KEPALA', nama: 'Kepala + Totok Wajah', jenis: 'item', harga_normal: 30000, durasi_menit: 15, menit_paket1: 10, menit_paket2: 15 },
    { kode: 'PUNDAK', nama: 'Pijat Pundak', jenis: 'item', harga_normal: 30000, durasi_menit: 15, menit_paket1: 10, menit_paket2: 15 },
    { kode: 'PUNGGUNG', nama: 'Punggung + Pinggang', jenis: 'item', harga_normal: 50000, durasi_menit: 30, menit_paket1: 15, menit_paket2: 30 },
    { kode: 'REFLEKSI', nama: 'Refleksi Kaki dan Tangan', jenis: 'item', harga_normal: 50000, durasi_menit: 30, menit_paket1: 10, menit_paket2: 30 },
    { kode: 'KAKI_TANGAN', nama: 'Pijat Kaki + Tangan', jenis: 'item', harga_normal: 50000, durasi_menit: 30, menit_paket1: 15, menit_paket2: 30 },
  ],
  promo: [
    { id: 'DES-P1', nama: 'Promo 8–12 Des', mulai: '2026-12-08', selesai: '2026-12-12', berlaku_untuk: ['PAKET1'], tipe: 'harga_tetap', nilai: 90000 },
    { id: 'DES-P2', nama: 'Promo 8–12 Des', mulai: '2026-12-08', selesai: '2026-12-12', berlaku_untuk: ['PAKET2'], tipe: 'harga_tetap', nilai: 150000 },
    { id: 'DES-P15', nama: 'Promo 4–12 Des', mulai: '2026-12-04', selesai: '2026-12-12', berlaku_untuk: ['PAKET15'], tipe: 'harga_tetap', nilai: 130000 },
    { id: 'DES-C1', nama: 'Promo Couple 4–12 Des', mulai: '2026-12-04', selesai: '2026-12-12', berlaku_untuk: ['COUPLE1'], tipe: 'harga_tetap', nilai: 170000 },
    { id: 'DES-C15', nama: 'Promo Couple 4–12 Des', mulai: '2026-12-04', selesai: '2026-12-12', berlaku_untuk: ['COUPLE15'], tipe: 'harga_tetap', nilai: 250000 },
    { id: 'DES-C2', nama: 'Promo Couple 4–12 Des', mulai: '2026-12-04', selesai: '2026-12-12', berlaku_untuk: ['COUPLE2'], tipe: 'harga_tetap', nilai: 280000 },
    { id: 'SPESIAL-P1', nama: 'Harga Spesial', mulai: '2026-12-11', selesai: '', berlaku_untuk: ['PAKET1'], tipe: 'harga_tetap', nilai: 90000 },
    { id: 'SPESIAL-P15', nama: 'Harga Spesial', mulai: '2026-12-11', selesai: '', berlaku_untuk: ['PAKET15'], tipe: 'harga_tetap', nilai: 130000 },
    { id: 'SPESIAL-P2', nama: 'Harga Spesial', mulai: '2026-12-11', selesai: '', berlaku_untuk: ['PAKET2'], tipe: 'harga_tetap', nilai: 150000 },
    { id: 'PAGI-P2', nama: 'Promo Pagi 08.00–10.00 (Rp50rb/jam)', mulai: '2026-12-11', selesai: '', berlaku_untuk: ['PAKET2'], tipe: 'harga_tetap', nilai: 100000,
      jam_mulai: '08:00', jam_selesai: '10:00', keterangan: 'Rp50.000/jam, minimal 2 jam. Jam mulai sesi 08:00–09:30' },
  ],
  testimoni: [],
  pengaturan: {
    jam_buka: '08:00',
    jam_tutup: '21:00',
    interval_slot_menit: 30,
    jeda_perjalanan_menit: 30,
    minimal_pesan_sebelum_menit: 120,
    maks_hari_ke_depan: 30,
    google_rating: 5,
    google_jumlah_ulasan: 25,
    wilayah: ['Depok', 'Citayam', 'Bojonggede', 'Sawangan', 'Cilodong', 'Cinere', 'Lainnya (sekitar)'],
  },
};
