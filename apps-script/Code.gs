/**
 * @OnlyCurrentDoc  Batasi akses script HANYA ke Sheet ini (bukan semua spreadsheet di Drive pemilik).
 */

/**
 * Relaksasi Homecare — backend Google Apps Script
 * -------------------------------------------------
 * Pasang sebagai script yang TERIKAT ke Google Sheet (Extensions → Apps Script),
 * jalankan fungsi `setup` sekali, lalu Deploy → Web app:
 *   - Execute as : Me (pemilik Sheet)
 *   - Who has access : Anyone
 * URL /exec hasil deploy ditaruh di assets/config.js (API_URL).
 *
 * Endpoint:
 *   GET  ?action=config                 → harga, promo aktif (tanpa kode voucher), pengaturan publik
 *   GET  ?action=slots&tanggal=YYYY-MM-DD → interval jam terisi (tanpa data pribadi)
 *   GET  ?action=voucher&kode=XXXX      → info promo voucher bila valid
 *   POST (body JSON, Content-Type text/plain) {action:"booking", ...} → simpan pesanan
 */

const TZ = 'Asia/Jakarta';

const TERAPIS = ['Bebas', 'Pria', 'Wanita', 'Sesuai gender masing-masing'];

const SHEETS = {
  PESANAN: 'Pesanan',
  PROMO: 'Promo',
  HARGA: 'Harga',
  LIBUR: 'Libur',
  PENGATURAN: 'Pengaturan',
  TESTIMONI: 'Testimoni',
};

const HEADERS = {
  Pesanan: ['waktu_pesan', 'id_pesanan', 'status', 'nama', 'whatsapp', 'wilayah', 'alamat', 'tanggal', 'jam',
    'durasi_menit', 'paket', 'item_custom', 'harga_normal', 'promo_id', 'promo_nama', 'potongan', 'total',
    'kode_voucher', 'catatan', 'terapis'],
  Promo: ['id', 'nama', 'mulai', 'selesai', 'berlaku_untuk', 'tipe', 'nilai', 'kode_voucher', 'kuota', 'aktif', 'keterangan', 'jam_mulai', 'jam_selesai'],
  Harga: ['kode', 'nama', 'jenis', 'harga_normal', 'durasi_menit', 'menit_paket1', 'menit_paket2', 'keterangan', 'urutan', 'aktif', 'wa'],
  Libur: ['tanggal', 'jam_mulai', 'jam_selesai', 'keterangan'],
  Pengaturan: ['kunci', 'nilai', 'keterangan'],
  Testimoni: ['tanggal', 'nama', 'rating', 'isi', 'sumber', 'tampil', 'urutan'],
};

const DEFAULTS = {
  Promo: [
    ['DES-P1', 'Promo 8–12 Des', '2026-12-08', '2026-12-12', 'PAKET1', 'harga_tetap', 90000, '', '', true, 'Harga promo Paket 1 Jam', '', ''],
    ['DES-P2', 'Promo 8–12 Des', '2026-12-08', '2026-12-12', 'PAKET2', 'harga_tetap', 150000, '', '', true, 'Harga promo Paket 2 Jam', '', ''],
    ['DES-P15', 'Promo 4–12 Des', '2026-12-04', '2026-12-12', 'PAKET15', 'harga_tetap', 130000, '', '', true, 'Harga promo Paket 1,5 Jam', '', ''],
    ['DES-C1', 'Promo Couple 4–12 Des', '2026-12-04', '2026-12-12', 'COUPLE1', 'harga_tetap', 170000, '', '', true, 'Couple 1 Jam per pasangan', '', ''],
    ['DES-C15', 'Promo Couple 4–12 Des', '2026-12-04', '2026-12-12', 'COUPLE15', 'harga_tetap', 250000, '', '', true, 'Couple 1,5 Jam per pasangan', '', ''],
    ['DES-C2', 'Promo Couple 4–12 Des', '2026-12-04', '2026-12-12', 'COUPLE2', 'harga_tetap', 280000, '', '', true, 'Couple 2 Jam per pasangan', '', ''],
    ['SPESIAL-P1', 'Harga Spesial', '2026-12-11', '', 'PAKET1', 'harga_tetap', 90000, '', '', true, 'Harga di luar jam promo pagi', '', ''],
    ['SPESIAL-P15', 'Harga Spesial', '2026-12-11', '', 'PAKET15', 'harga_tetap', 130000, '', '', true, 'Harga di luar jam promo pagi', '', ''],
    ['SPESIAL-P2', 'Harga Spesial', '2026-12-11', '', 'PAKET2', 'harga_tetap', 150000, '', '', true, 'Harga di luar jam promo pagi', '', ''],
    ['PAGI-P2', 'Promo Pagi 08.00–10.00 (Rp50rb/jam)', '2026-12-11', '', 'PAKET2', 'harga_tetap', 100000, '', '', true, 'Rp50.000/jam, minimal 2 jam. Jam mulai sesi 08:00–09:30', '08:00', '10:00'],
    ['CONTOH-VCR', 'Voucher Pelanggan', '2026-12-01', '2027-01-31', 'SEMUA', 'nominal', 20000, 'PEGAL20', 20, false, 'Contoh voucher (aktifkan bila perlu)', '', ''],
  ],
  Harga: [
    ['LULUR', 'Lulur Only', 'paket', 50000, 30, '', '', 'Lulur badan 30 menit', 0, true, ''],
    ['PAKET1', 'Paket 1 Jam', 'paket', 120000, 60, '', '', 'Cocok buat relaksasi cepat', 1, true, ''],
    ['PAKET15', 'Paket 1,5 Jam', 'paket', 150000, 90, '', '', 'Durasi pas, badan lebih puas', 2, true, ''],
    ['PAKET2', 'Paket 2 Jam', 'paket', 200000, 120, '', '', 'Sudah termasuk Totok Wajah + Kepala', 3, true, ''],
    ['COUPLE1', 'Couple 1 Jam', 'couple', 240000, 60, '', '', 'Untuk 2 orang / pasangan', 4, true, ''],
    ['COUPLE15', 'Couple 1,5 Jam', 'couple', 300000, 90, '', '', 'Untuk 2 orang / pasangan', 5, true, ''],
    ['COUPLE2', 'Couple 2 Jam', 'couple', 400000, 120, '', '', 'Untuk 2 orang / pasangan', 6, true, ''],
    ['KEPALA', 'Kepala + Totok Wajah', 'item', 30000, 15, 10, 15, '', 1, true, ''],
    ['PUNDAK', 'Pijat Pundak', 'item', 30000, 15, 10, 15, '', 2, true, ''],
    ['PUNGGUNG', 'Punggung + Pinggang', 'item', 50000, 30, 15, 30, '', 3, true, ''],
    ['REFLEKSI', 'Refleksi Kaki dan Tangan', 'item', 50000, 30, 10, 30, '', 4, true, ''],
    ['KAKI_TANGAN', 'Pijat Kaki + Tangan', 'item', 50000, 30, 15, 30, '', 5, true, ''],
  ],
  Libur: [],
  Testimoni: [], // isi dengan ulasan ASLI (salin dari Google Maps / chat pelanggan)
  Pengaturan: [
    ['jam_buka', '08:00', 'Jam layanan mulai (HH:MM)'],
    ['jam_tutup', '21:00', 'Sesi harus selesai sebelum/tepat jam ini'],
    ['interval_slot_menit', 30, 'Jarak antar pilihan jam'],
    ['jeda_perjalanan_menit', 30, 'Buffer perjalanan sebelum & sesudah tiap pesanan'],
    ['minimal_pesan_sebelum_menit', 120, 'Pesanan hari ini minimal sekian menit dari sekarang'],
    ['maks_hari_ke_depan', 30, 'Batas tanggal booking ke depan'],
    ['wilayah', 'Depok,Citayam,Bojonggede,Sawangan,Cilodong,Cinere,Lainnya (sekitar)', 'Pisahkan dengan koma'],
    ['batas_booking_per_wa_per_hari', 3, 'Anti-spam per nomor WA'],
    ['batas_booking_online_per_hari', 15, 'Maks booking online baru per hari (semua nomor). Lewat batas → diarahkan ke WhatsApp'],
    ['email_notifikasi', '', 'Isi email untuk notifikasi pesanan baru (kosongkan bila tidak perlu)'],
    ['nama_brand', 'Relaksasi Homecare', ''],
    ['google_rating', 5, 'Rating di Google Maps (update manual)'],
    ['google_jumlah_ulasan', 25, 'Jumlah ulasan di Google Maps (update manual)'],
  ],
};

// ============================================================
// SETUP & MENU
// ============================================================

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Relaksasi')
    .addItem('Setup / perbaiki tab', 'setup')
    .addItem('Tambah layanan Couple & 1,5 Jam', 'migrasiLayananCouple')
    .addItem('Update program: Promo Pagi, Lulur, buka 08:00', 'migrasiProgramPagi')
    .addToUi();
}

/** Membuat tab yang belum ada + header + data contoh. Tidak menimpa tab yang sudah berisi data. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(HEADERS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]])
        .setFontWeight('bold').setBackground('#0b2d6b').setFontColor('#ffffff');
      sh.setFrozenRows(1);
      // Kolom tanggal/jam disimpan sebagai teks agar tidak dikonversi otomatis oleh Sheets.
      const textCols = { Pesanan: ['tanggal', 'jam', 'whatsapp'], Promo: ['mulai', 'selesai', 'kode_voucher', 'jam_mulai', 'jam_selesai'], Libur: ['tanggal', 'jam_mulai', 'jam_selesai'], Pengaturan: ['nilai'], Testimoni: ['tanggal'] }[name] || [];
      textCols.forEach(function (col) {
        const idx = HEADERS[name].indexOf(col) + 1;
        sh.getRange(1, idx, sh.getMaxRows(), 1).setNumberFormat('@');
      });
      const rows = DEFAULTS[name];
      if (rows && rows.length) sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
      sh.autoResizeColumns(1, HEADERS[name].length);
    }
  });
  const statusCol = HEADERS.Pesanan.indexOf('status') + 1;
  const pesanan = ss.getSheetByName(SHEETS.PESANAN);
  pesanan.getRange(2, statusCol, pesanan.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Baru', 'Dikonfirmasi', 'Selesai', 'Batal'], true).build()
  );
  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
}

/**
 * Sekali jalan untuk Sheet yang sudah di-setup sebelumnya:
 * menambah kolom baru (Harga.wa, Pesanan.terapis) dan baris paket/promo baru yang belum ada.
 * Aman dijalankan berulang: baris dengan kode/id yang sudah ada tidak disentuh.
 */
function migrasiLayananCouple() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureColumns(ss.getSheetByName(SHEETS.PESANAN), HEADERS.Pesanan);
  const harga = ss.getSheetByName(SHEETS.HARGA);
  ensureColumns(harga, HEADERS.Harga);
  const promo = ss.getSheetByName(SHEETS.PROMO);
  ensureColumns(promo, HEADERS.Promo);
  const added = []
    .concat(appendMissing(harga, 'kode', HEADERS.Harga, DEFAULTS.Harga))
    .concat(appendMissing(promo, 'id', HEADERS.Promo, DEFAULTS.Promo.filter(function (r) { return r[0] !== 'CONTOH-VCR'; })));
  console.log(added.length ? 'Ditambahkan: ' + added.join(', ') : 'Tidak ada yang perlu ditambahkan.');
}

/**
 * Sekali jalan (Des 2026): program flyer baru.
 * - Kolom Promo.jam_mulai / jam_selesai (promo berbatas jam)
 * - Promo Pagi PAKET2 Rp100.000 (08:00–10:00) + Harga Spesial 90/130/150rb tanpa batas tanggal
 * - Layanan Lulur Only 30 menit Rp50.000
 * - jam_buka 09:00 → 08:00
 * Aman dijalankan berulang.
 */
function migrasiProgramPagi() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureColumns(ss.getSheetByName(SHEETS.PESANAN), HEADERS.Pesanan);
  ensureColumns(ss.getSheetByName(SHEETS.HARGA), HEADERS.Harga);
  const promo = ss.getSheetByName(SHEETS.PROMO);
  ensureColumns(promo, HEADERS.Promo); // WAJIB sebelum menambah PAGI-P2, agar batas jamnya ikut tersimpan
  const head = promo.getRange(1, 1, 1, promo.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
  ['jam_mulai', 'jam_selesai'].forEach(function (c) {
    promo.getRange(1, head.indexOf(c) + 1, promo.getMaxRows(), 1).setNumberFormat('@'); // cegah konversi jadi Date
  });
  const added = []
    .concat(appendMissing(ss.getSheetByName(SHEETS.HARGA), 'kode', HEADERS.Harga, DEFAULTS.Harga))
    .concat(appendMissing(promo, 'id', HEADERS.Promo, DEFAULTS.Promo.filter(function (r) { return r[0] !== 'CONTOH-VCR'; })));

  const set = ss.getSheetByName(SHEETS.PENGATURAN);
  const rows = set.getRange(1, 1, set.getLastRow(), 2).getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === 'jam_buka' && toTimeStr(rows[i][1]) === '09:00') {
      set.getRange(i + 1, 2).setNumberFormat('@').setValue('08:00');
      added.push('jam_buka=08:00');
    }
  }
  clearConfigCache();
  console.log(added.length ? 'Diperbarui: ' + added.join(', ') : 'Tidak ada yang perlu diperbarui.');
}

/** Tambah kolom header yang belum ada di ujung kanan. */
function ensureColumns(sh, headers) {
  if (!sh) return;
  const lastCol = Math.max(1, sh.getLastColumn());
  const head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
  const missing = headers.filter(function (h) { return head.indexOf(h) === -1; });
  if (!missing.length) return;
  sh.getRange(1, head.filter(String).length + 1, 1, missing.length).setValues([missing])
    .setFontWeight('bold').setBackground('#0b2d6b').setFontColor('#ffffff');
}

/** Tambah baris default yang kuncinya belum ada; nilai ditempatkan sesuai nama header di sheet. */
function appendMissing(sh, keyCol, headers, rows) {
  const existing = sheetObjects(sh.getName()).map(function (r) { return String(r[keyCol]).trim(); });
  const added = [];
  rows.forEach(function (row) {
    if (existing.indexOf(String(row[0])) !== -1) return;
    const obj = {};
    headers.forEach(function (h, i) { obj[h] = row[i]; });
    appendObject(sh, obj);
    added.push(row[0]);
  });
  return added;
}

/** appendRow berdasarkan nama header aktual di baris 1 (urutan kolom bebas). */
function appendObject(sh, obj) {
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
  sh.appendRow(head.map(function (h) { return safeCell(obj[h] === undefined ? '' : obj[h]); }));
}

// ============================================================
// HTTP HANDLERS
// ============================================================

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    switch (p.action) {
      case 'config': return json(apiConfig());
      case 'slots': return json(apiSlots(p.tanggal));
      case 'voucher': return json(apiVoucher(p.kode));
      default: return json({ ok: true, service: 'relaksasi' });
    }
  } catch (err) {
    return jsonError(err);
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents || e.postData.contents.length > 5000) throw userError('Permintaan tidak valid.');
    let body;
    try { body = JSON.parse(e.postData.contents); } catch (_) { throw userError('Format data tidak valid.'); }
    if (body.action === 'booking') return json(apiBooking(body));
    throw userError('Aksi tidak dikenal.');
  } catch (err) {
    return jsonError(err);
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function userError(msg) {
  const err = new Error(msg);
  err.isUser = true;
  return err;
}

function jsonError(err) {
  if (err && err.isUser) return json({ ok: false, error: err.message });
  console.error(err && err.stack ? err.stack : err);
  return json({ ok: false, error: 'Terjadi kesalahan di server. Silakan pesan lewat WhatsApp.' });
}

// ============================================================
// API
// ============================================================

const CONFIG_CACHE_KEY = 'cfg:v1';
const CONFIG_CACHE_SEC = 60; // perubahan di Sheet terlihat di web maks ±1 menit

/** Respons config di-cache 60 detik: mengurangi beban & risiko habisnya kuota Apps Script akibat request beruntun. */
function apiConfig() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(CONFIG_CACHE_KEY);
  if (hit) return JSON.parse(hit);
  const out = buildConfig();
  try { cache.put(CONFIG_CACHE_KEY, JSON.stringify(out), CONFIG_CACHE_SEC); } catch (_) { /* >100KB: lewati cache */ }
  return out;
}

function clearConfigCache() {
  CacheService.getScriptCache().remove(CONFIG_CACHE_KEY);
}

function buildConfig() {
  const set = readPengaturan();
  const today = todayStr();
  const usage = promoUsage(readPesanan());
  const promos = readPromo()
    .filter(function (pr) { return !pr.kode_voucher && promoActiveOn(pr, today) && quotaLeft(pr, usage); })
    .map(publicPromo);
  return {
    ok: true,
    today: today,
    harga: readHarga(),
    promo: promos,
    testimoni: readTestimoni(),
    pengaturan: publicPengaturan(set),
  };
}

function apiSlots(tanggal) {
  if (!isDateStr(tanggal)) throw userError('Tanggal tidak valid.');
  const set = readPengaturan();
  return { ok: true, tanggal: tanggal, busy: busyIntervals(tanggal, readPesanan(), readLibur(), set) };
}

function apiVoucher(kode) {
  kode = normVoucher(kode);
  if (!kode) throw userError('Kode voucher kosong / tidak valid.');
  rateLimit('voucher', 30, 60); // maks 30 cek per menit (global) → menghambat brute force
  const today = todayStr();
  const usage = promoUsage(readPesanan());
  const pr = readPromo().filter(function (x) {
    return x.kode_voucher && x.kode_voucher === kode && promoActiveOn(x, today) && quotaLeft(x, usage);
  })[0];
  if (!pr) return { ok: true, valid: false };
  return { ok: true, valid: true, promo: publicPromo(pr) };
}

function apiBooking(b) {
  // Honeypot: bot mengisi field tersembunyi → pura-pura sukses tanpa menyimpan.
  if (b.website) return { ok: true, id: 'RLX-' + Utilities.getUuid().slice(0, 6).toUpperCase() };

  rateLimit('booking', 30, 600); // maks 30 booking / 10 menit (global)

  const set = readPengaturan();
  const harga = readHarga();
  const today = todayStr();

  // ---------- Validasi input ----------
  const nama = cleanText(b.nama, 60);
  if (nama.length < 2) throw userError('Nama wajib diisi.');
  const wa = normWa(b.whatsapp);
  if (!wa) throw userError('Nomor WhatsApp tidak valid.');
  const wilayah = cleanText(b.wilayah, 60);
  if (set.wilayah.indexOf(wilayah) === -1) throw userError('Wilayah tidak dikenal.');
  const alamat = cleanText(b.alamat, 250);
  if (alamat.length < 5) throw userError('Alamat wajib diisi.');
  const catatan = cleanText(b.catatan, 300);
  const terapis = TERAPIS.indexOf(String(b.terapis || 'Bebas')) !== -1 ? String(b.terapis || 'Bebas') : '';
  if (!terapis) throw userError('Pilihan terapis tidak valid.');
  const voucher = normVoucher(b.voucher);
  if (b.voucher && !voucher) throw userError('Format kode voucher tidak valid.');

  const tanggal = String(b.tanggal || '');
  if (!isDateStr(tanggal)) throw userError('Tanggal tidak valid.');
  const maxDate = addDays(today, set.maks_hari_ke_depan);
  if (tanggal < today || tanggal > maxDate) throw userError('Tanggal di luar rentang pemesanan.');

  const jam = String(b.jam || '');
  if (!/^\d{2}:\d{2}$/.test(jam)) throw userError('Jam tidak valid.');

  const paket = String(b.paket || '');
  const items = Array.isArray(b.items) ? b.items.map(String).slice(0, 20) : [];
  const calc = hitungHarga(paket, items, harga, [], today, '', {}, jam); // validasi paket & durasi dulu
  if (calc.error) throw userError(calc.error);

  const start = toMin(jam);
  const end = start + calc.durasi;
  if (start < toMin(set.jam_buka) || end > toMin(set.jam_tutup)) throw userError('Jam di luar jam layanan.');
  if ((start - toMin(set.jam_buka)) % set.interval_slot_menit !== 0) throw userError('Jam tidak sesuai slot.');
  if (tanggal === today && start < nowMin() + set.minimal_pesan_sebelum_menit) {
    throw userError('Untuk hari ini, pilih jam minimal ' + set.minimal_pesan_sebelum_menit + ' menit dari sekarang.');
  }

  // ---------- Bagian kritis (lock) ----------
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw userError('Server sibuk, coba lagi sebentar.');
  try {
    const pesanan = readPesanan();

    const todayCount = pesanan.filter(function (r) {
      return r.whatsapp === wa && r.waktu_pesan_tgl === today && r.status !== 'Batal';
    }).length;
    if (todayCount >= set.batas_booking_per_wa_per_hari) throw userError('Batas pemesanan harian untuk nomor ini tercapai. Hubungi kami via WhatsApp.');

    // Batas global per hari: membatasi dampak spam/slot-exhaustion dengan nomor WA acak.
    const todayAll = pesanan.filter(function (r) { return r.waktu_pesan_tgl === today; }).length;
    if (todayAll >= set.batas_booking_online_per_hari) throw userError('Kuota booking online hari ini sudah penuh. Silakan booking langsung via WhatsApp.');

    const busy = busyIntervals(tanggal, pesanan, readLibur(), set);
    if (busy.some(function (iv) { return start < iv[1] && end > iv[0]; })) {
      throw userError('Maaf, jam tersebut baru saja terisi. Silakan pilih jam lain.');
    }

    // Harga final SELALU dihitung ulang di server dari Sheet (abaikan total dari browser).
    const final = hitungHarga(paket, items, harga, readPromo(), today, voucher, promoUsage(pesanan), jam);
    if (final.error) throw userError(final.error);
    if (voucher && (!final.promo || final.promo.kode_voucher !== voucher)) {
      // Voucher dimasukkan tapi tidak dipakai: bisa jadi tidak valid atau promo otomatis lebih besar.
      if (!readPromo().some(function (p) { return p.kode_voucher === voucher; })) throw userError('Kode voucher tidak valid.');
    }

    const id = 'RLX-' + Utilities.formatDate(new Date(), TZ, 'yyMMdd') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 4).toUpperCase();
    const row = {
      waktu_pesan: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'),
      id_pesanan: id,
      status: 'Baru',
      nama: nama,
      whatsapp: wa,
      wilayah: wilayah,
      alamat: alamat,
      tanggal: tanggal,
      jam: jam,
      durasi_menit: final.durasi,
      paket: final.paketNama,
      item_custom: final.itemNama.join(', '),
      harga_normal: final.normal,
      promo_id: final.promo ? final.promo.id : '',
      promo_nama: final.promo ? final.promo.nama : '',
      potongan: final.potongan,
      total: final.total,
      kode_voucher: final.promo && final.promo.kode_voucher ? final.promo.kode_voucher : '',
      catatan: catatan,
      terapis: terapis,
    };
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.PESANAN);
    ensureColumns(sh, HEADERS.Pesanan);
    appendObject(sh, row);
    SpreadsheetApp.flush();

    clearConfigCache(); // kuota promo bisa berubah
    notifyOwner(set, row);

    return {
      ok: true,
      id: id,
      wa: final.wa,
      ringkasan: {
        paket: final.paketNama,
        item: final.itemNama,
        durasi: final.durasi,
        normal: final.normal,
        promo: final.promo ? final.promo.nama : '',
        potongan: final.potongan,
        total: final.total,
      },
    };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================
// HARGA & PROMO (logika identik dengan assets/js/pricing.js)
// ============================================================

/**
 * @return {{error?:string, durasi:number, normal:number, potongan:number, total:number,
 *           promo:Object|null, paketNama:string, itemNama:string[]}}
 */
function hitungHarga(paket, items, harga, promos, today, voucher, usage, jam) {
  const byKode = {};
  harga.forEach(function (h) { byKode[h.kode] = h; });
  let normal = 0, durasi = 0, paketNama = '', itemNama = [], wa = '';

  if (paket === 'CUSTOM') {
    const uniq = items.filter(function (k, i) { return items.indexOf(k) === i; });
    const valid = uniq.filter(function (k) { return byKode[k] && byKode[k].jenis === 'item'; });
    if (!valid.length || valid.length !== uniq.length) return { error: 'Pilih minimal satu bagian pijat untuk paket Custom.' };
    valid.forEach(function (k) { normal += byKode[k].harga_normal; durasi += byKode[k].durasi_menit; itemNama.push(byKode[k].nama); });
    paketNama = 'Custom';
  } else {
    const p = byKode[paket];
    if (!p || (p.jenis !== 'paket' && p.jenis !== 'couple')) return { error: 'Paket tidak dikenal.' };
    normal = p.harga_normal; durasi = p.durasi_menit; paketNama = p.nama; wa = p.wa || '';
  }
  if (!(durasi > 0)) return { error: 'Durasi paket belum diatur.' };

  let best = null, bestCut = 0;
  promos.forEach(function (pr) {
    if (!promoActiveOn(pr, today) || !promoActiveAt(pr, jam) || !quotaLeft(pr, usage)) return;
    if (pr.kode_voucher && pr.kode_voucher !== voucher) return;
    if (!promoApplies(pr, paket)) return;
    const cut = potonganPromo(pr, normal);
    if (cut > bestCut) { best = pr; bestCut = cut; }
  });
  return { durasi: durasi, normal: normal, potongan: bestCut, total: normal - bestCut, promo: best, paketNama: paketNama, itemNama: itemNama, wa: wa };
}

function potonganPromo(pr, normal) {
  const v = Number(pr.nilai) || 0;
  if (v <= 0) return 0;
  switch (pr.tipe) {
    case 'harga_tetap': return v < normal ? normal - v : 0;
    case 'persen': return Math.round(normal * Math.min(v, 100) / 100);
    case 'nominal': return Math.min(v, normal);
    default: return 0;
  }
}

function promoApplies(pr, paket) {
  return pr.berlaku_untuk.indexOf('SEMUA') !== -1 || pr.berlaku_untuk.indexOf(paket) !== -1;
}

/** Promo berbatas jam: jam mulai sesi harus di [jam_mulai, jam_selesai). */
function promoActiveAt(pr, jam) {
  if (!pr.jam_mulai && !pr.jam_selesai) return true;
  if (!/^\d{2}:\d{2}$/.test(jam || '')) return false;
  const m = toMin(jam);
  if (pr.jam_mulai && m < toMin(pr.jam_mulai)) return false;
  if (pr.jam_selesai && m >= toMin(pr.jam_selesai)) return false;
  return true;
}

function promoActiveOn(pr, today) {
  if (!pr.aktif) return false;
  if (pr.mulai && today < pr.mulai) return false;
  if (pr.selesai && today > pr.selesai) return false;
  return true;
}

function quotaLeft(pr, usage) {
  return !(pr.kuota > 0) || (usage[pr.id] || 0) < pr.kuota;
}

function promoUsage(pesanan) {
  const u = {};
  pesanan.forEach(function (r) { if (r.promo_id && r.status !== 'Batal') u[r.promo_id] = (u[r.promo_id] || 0) + 1; });
  return u;
}

function publicPromo(pr) {
  return { id: pr.id, nama: pr.nama, mulai: pr.mulai, selesai: pr.selesai, berlaku_untuk: pr.berlaku_untuk, tipe: pr.tipe, nilai: pr.nilai, keterangan: pr.keterangan, jam_mulai: pr.jam_mulai, jam_selesai: pr.jam_selesai, voucher: !!pr.kode_voucher };
}

// ============================================================
// JADWAL
// ============================================================

/** Interval menit [mulai, selesai) yang tidak bisa dibooking pada tanggal tsb (sudah termasuk jeda perjalanan). */
function busyIntervals(tanggal, pesanan, libur, set) {
  const out = [];
  const jeda = set.jeda_perjalanan_menit;
  pesanan.forEach(function (r) {
    if (r.tanggal !== tanggal || r.status === 'Batal' || !/^\d{2}:\d{2}$/.test(r.jam)) return;
    const s = toMin(r.jam);
    out.push([s - jeda, s + (Number(r.durasi_menit) || 60) + jeda]);
  });
  libur.forEach(function (l) {
    if (l.tanggal !== tanggal) return;
    const s = l.jam_mulai ? toMin(l.jam_mulai) : 0;
    const e = l.jam_selesai ? toMin(l.jam_selesai) : 24 * 60;
    out.push([s, e]);
  });
  return out;
}

// ============================================================
// BACA SHEET
// ============================================================

function sheetObjects(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  const head = values[0].map(function (h) { return String(h).trim(); });
  return values.slice(1).map(function (row) {
    const o = {};
    head.forEach(function (h, i) { if (h) o[h] = row[i]; });
    return o;
  });
}

function readHarga() {
  return sheetObjects(SHEETS.HARGA)
    .filter(function (r) { return r.kode && toBool(r.aktif === '' ? true : r.aktif); })
    .map(function (r) {
      return {
        kode: String(r.kode).trim().toUpperCase(),
        nama: String(r.nama).trim(),
        jenis: String(r.jenis).trim().toLowerCase(),
        harga_normal: toNum(r.harga_normal),
        durasi_menit: toNum(r.durasi_menit),
        menit_paket1: toNum(r.menit_paket1),
        menit_paket2: toNum(r.menit_paket2),
        keterangan: String(r.keterangan || '').trim(),
        urutan: toNum(r.urutan),
        wa: normWa(r.wa),
      };
    })
    .sort(function (a, b) { return a.urutan - b.urutan; });
}

function readPromo() {
  return sheetObjects(SHEETS.PROMO)
    .filter(function (r) { return r.id; })
    .map(function (r) {
      return {
        id: String(r.id).trim(),
        nama: String(r.nama).trim(),
        mulai: toDateStr(r.mulai),
        selesai: toDateStr(r.selesai),
        berlaku_untuk: String(r.berlaku_untuk || 'SEMUA').toUpperCase().split(',').map(function (s) { return s.trim(); }).filter(String),
        tipe: String(r.tipe).trim().toLowerCase(),
        nilai: toNum(r.nilai),
        kode_voucher: normVoucher(r.kode_voucher),
        kuota: toNum(r.kuota),
        aktif: toBool(r.aktif),
        keterangan: String(r.keterangan || '').trim(),
        jam_mulai: toTimeStr(r.jam_mulai),
        jam_selesai: toTimeStr(r.jam_selesai),
      };
    });
}

function readPesanan() {
  return sheetObjects(SHEETS.PESANAN).map(function (r) {
    return {
      waktu_pesan_tgl: r.waktu_pesan instanceof Date ? Utilities.formatDate(r.waktu_pesan, TZ, 'yyyy-MM-dd') : String(r.waktu_pesan).slice(0, 10),
      status: String(r.status || '').trim(),
      whatsapp: normWa(r.whatsapp) || String(r.whatsapp),
      tanggal: toDateStr(r.tanggal),
      jam: toTimeStr(r.jam),
      durasi_menit: toNum(r.durasi_menit),
      promo_id: String(r.promo_id || '').trim(),
    };
  });
}

function readLibur() {
  return sheetObjects(SHEETS.LIBUR)
    .map(function (r) { return { tanggal: toDateStr(r.tanggal), jam_mulai: toTimeStr(r.jam_mulai), jam_selesai: toTimeStr(r.jam_selesai) }; })
    .filter(function (r) { return r.tanggal; });
}

/** Testimoni yang ditandai tampil=TRUE (maks 12). Hanya nama tampilan + isi; jangan simpan no. HP / alamat di tab ini. */
function readTestimoni() {
  return sheetObjects(SHEETS.TESTIMONI)
    .filter(function (r) { return r.isi && toBool(r.tampil === '' ? true : r.tampil); })
    .map(function (r) {
      return {
        tanggal: toDateStr(r.tanggal),
        nama: cleanText(r.nama, 40) || 'Pelanggan',
        rating: Math.min(5, Math.max(1, Math.round(toNum(r.rating) || 5))),
        isi: cleanText(r.isi, 500),
        sumber: cleanText(r.sumber, 30),
        urutan: toNum(r.urutan) || 999,
      };
    })
    .sort(function (a, b) { return a.urutan - b.urutan || (a.tanggal < b.tanggal ? 1 : -1); })
    .slice(0, 12);
}

function readPengaturan() {
  const raw = {};
  DEFAULTS.Pengaturan.forEach(function (r) { raw[r[0]] = r[1]; });
  sheetObjects(SHEETS.PENGATURAN).forEach(function (r) { if (r.kunci) raw[String(r.kunci).trim()] = r.nilai; });
  return {
    jam_buka: toTimeStr(raw.jam_buka) || '08:00',
    jam_tutup: toTimeStr(raw.jam_tutup) || '21:00',
    interval_slot_menit: Math.max(15, toNum(raw.interval_slot_menit) || 30),
    jeda_perjalanan_menit: Math.max(0, toNum(raw.jeda_perjalanan_menit)),
    minimal_pesan_sebelum_menit: Math.max(0, toNum(raw.minimal_pesan_sebelum_menit)),
    maks_hari_ke_depan: Math.max(1, toNum(raw.maks_hari_ke_depan) || 30),
    wilayah: String(raw.wilayah || '').split(',').map(function (s) { return s.trim(); }).filter(String),
    batas_booking_per_wa_per_hari: Math.max(1, toNum(raw.batas_booking_per_wa_per_hari) || 3),
    batas_booking_online_per_hari: Math.max(1, toNum(raw.batas_booking_online_per_hari) || 15),
    email_notifikasi: String(raw.email_notifikasi || '').trim(),
    nama_brand: String(raw.nama_brand || 'Relaksasi Homecare').trim(),
    google_rating: Math.min(5, Math.max(0, toNum(raw.google_rating))),
    google_jumlah_ulasan: Math.max(0, toNum(raw.google_jumlah_ulasan)),
  };
}

function publicPengaturan(set) {
  return {
    jam_buka: set.jam_buka,
    jam_tutup: set.jam_tutup,
    interval_slot_menit: set.interval_slot_menit,
    jeda_perjalanan_menit: set.jeda_perjalanan_menit,
    minimal_pesan_sebelum_menit: set.minimal_pesan_sebelum_menit,
    maks_hari_ke_depan: set.maks_hari_ke_depan,
    wilayah: set.wilayah,
    google_rating: set.google_rating,
    google_jumlah_ulasan: set.google_jumlah_ulasan,
  };
}

// ============================================================
// UTIL
// ============================================================

function todayStr() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function nowMin() { return toMin(Utilities.formatDate(new Date(), TZ, 'HH:mm')); }

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function isDateStr(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
  const d = new Date(s + 'T12:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function toDateStr(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/); // dd/mm/yyyy
  if (m) return m[3] + '-' + pad2(m[2]) + '-' + pad2(m[1]);
  return '';
}

function toTimeStr(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'HH:mm');
  const m = String(v || '').trim().match(/^(\d{1,2})[:.](\d{2})/);
  return m ? pad2(m[1]) + ':' + m[2] : '';
}

function toMin(hhmm) { const p = String(hhmm).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function pad2(n) { return ('0' + n).slice(-2); }
function toNum(v) { const n = Number(String(v === undefined || v === null ? '' : v).replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; }
function toBool(v) { return v === true || /^(true|ya|y|1|aktif)$/i.test(String(v).trim()); }

function cleanText(v, max) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Normalisasi ke format 62xxxxxxxxx (10–15 digit). Return '' bila tidak valid. */
function normWa(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.indexOf('0') === 0) d = '62' + d.slice(1);
  else if (d.indexOf('8') === 0) d = '62' + d;
  return /^628\d{7,12}$/.test(d) ? d : '';
}

function normVoucher(v) {
  const s = String(v || '').trim().toUpperCase();
  return /^[A-Z0-9_-]{3,30}$/.test(s) ? s : '';
}

/** Cegah formula / CSV injection (CWE-1236) saat menulis ke Sheet. */
function safeCell(v) {
  if (typeof v !== 'string') return v === undefined || v === null ? '' : v;
  return /^[=+\-@\t\r|]/.test(v) ? "'" + v : v;
}

function rateLimit(bucket, max, windowSec) {
  // Read-modify-write di bawah lock agar burst paralel tidak bisa melewati batas.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw userError('Server sibuk, coba lagi sebentar.');
  let n;
  try {
    const cache = CacheService.getScriptCache();
    const key = 'rl:' + bucket + ':' + Math.floor(Date.now() / 1000 / windowSec);
    n = Number(cache.get(key) || 0) + 1;
    cache.put(key, String(n), windowSec + 5);
  } finally {
    lock.releaseLock();
  }
  if (n > max) throw userError('Terlalu banyak permintaan. Coba lagi beberapa menit lagi atau pesan via WhatsApp.');
}

function notifyOwner(set, row) {
  if (!set.email_notifikasi) return;
  try {
    const body = [
      'Pesanan baru ' + row.id_pesanan,
      '',
      'Nama     : ' + row.nama,
      'WhatsApp : https://wa.me/' + row.whatsapp,
      'Jadwal   : ' + row.tanggal + ' ' + row.jam + ' (' + row.durasi_menit + ' menit)',
      'Paket    : ' + row.paket + (row.item_custom ? ' — ' + row.item_custom : ''),
      'Terapis  : ' + row.terapis,
      'Wilayah  : ' + row.wilayah,
      'Alamat   : ' + row.alamat,
      'Total    : Rp' + row.total + (row.potongan ? ' (promo ' + row.promo_nama + ', -Rp' + row.potongan + ')' : ''),
      'Catatan  : ' + (row.catatan || '-'),
    ].join('\n');
    MailApp.sendEmail({ to: set.email_notifikasi, subject: '[' + set.nama_brand + '] Pesanan baru ' + row.id_pesanan, body: body });
  } catch (err) {
    console.error('Gagal kirim email: ' + err);
  }
}
