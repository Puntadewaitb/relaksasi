/**
 * Logika harga & promo di sisi browser — HANYA untuk tampilan.
 * Harga final selalu dihitung ulang oleh Apps Script (apps-script/Code.gs → hitungHarga).
 * Jaga agar logika di sini identik dengan versi server.
 */
(function (global) {
  'use strict';

  function potonganPromo(pr, normal) {
    var v = Number(pr.nilai) || 0;
    if (v <= 0) return 0;
    switch (pr.tipe) {
      case 'harga_tetap': return v < normal ? normal - v : 0;
      case 'persen': return Math.round(normal * Math.min(v, 100) / 100);
      case 'nominal': return Math.min(v, normal);
      default: return 0;
    }
  }

  function promoApplies(pr, paket) {
    var b = pr.berlaku_untuk || [];
    return b.indexOf('SEMUA') !== -1 || b.indexOf(paket) !== -1;
  }

  function toMin(hhmm) { var a = String(hhmm).split(':'); return Number(a[0]) * 60 + Number(a[1]); }

  /** Promo berbatas jam (mis. promo pagi): jam mulai sesi harus di [jam_mulai, jam_selesai). Tanpa jam → tidak berlaku. */
  function promoActiveAt(pr, jam) {
    if (!pr.jam_mulai && !pr.jam_selesai) return true;
    if (!/^\d{2}:\d{2}$/.test(jam || '')) return false;
    var m = toMin(jam);
    if (pr.jam_mulai && m < toMin(pr.jam_mulai)) return false;
    if (pr.jam_selesai && m >= toMin(pr.jam_selesai)) return false;
    return true;
  }

  function promoActiveOn(pr, today) {
    if (pr.aktif === false) return false;
    if (pr.mulai && today < pr.mulai) return false;
    if (pr.selesai && today > pr.selesai) return false;
    return true;
  }

  /**
   * @param {string} paket kode paket / couple, atau CUSTOM
   * @param {string[]} items kode item untuk CUSTOM
   * @param {Object[]} harga
   * @param {Object[]} promos promo yang boleh dipakai (otomatis + voucher yang sudah divalidasi server)
   * @param {string} today YYYY-MM-DD (Asia/Jakarta)
   * @param {string} [jam] HH:MM jam mulai sesi (untuk promo berbatas jam)
   */
  function hitungHarga(paket, items, harga, promos, today, jam) {
    var byKode = {};
    harga.forEach(function (h) { byKode[h.kode] = h; });
    var normal = 0, durasi = 0, paketNama = '', itemNama = [], wa = '';

    if (paket === 'CUSTOM') {
      var valid = (items || []).filter(function (k, i, a) { return a.indexOf(k) === i && byKode[k] && byKode[k].jenis === 'item'; });
      if (!valid.length) return { error: 'Pilih minimal satu bagian pijat.', durasi: 0, normal: 0, potongan: 0, total: 0, promo: null, paketNama: 'Custom', itemNama: [] };
      valid.forEach(function (k) { normal += byKode[k].harga_normal; durasi += byKode[k].durasi_menit; itemNama.push(byKode[k].nama); });
      paketNama = 'Custom';
    } else {
      var p = byKode[paket];
      if (!p || (p.jenis !== 'paket' && p.jenis !== 'couple')) return { error: 'Paket tidak dikenal.', durasi: 0, normal: 0, potongan: 0, total: 0, promo: null, paketNama: '', itemNama: [] };
      normal = p.harga_normal; durasi = p.durasi_menit; paketNama = p.nama; wa = p.wa || '';
    }

    var best = null, bestCut = 0;
    (promos || []).forEach(function (pr) {
      if (!promoActiveOn(pr, today) || !promoActiveAt(pr, jam) || !promoApplies(pr, paket)) return;
      var cut = potonganPromo(pr, normal);
      if (cut > bestCut) { best = pr; bestCut = cut; }
    });
    return { durasi: durasi, normal: normal, potongan: bestCut, total: normal - bestCut, promo: best, paketNama: paketNama, itemNama: itemNama, wa: wa };
  }

  function rupiah(n) {
    return 'Rp' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  global.Pricing = { hitungHarga: hitungHarga, potonganPromo: potonganPromo, promoActiveOn: promoActiveOn, promoActiveAt: promoActiveAt, promoApplies: promoApplies, rupiah: rupiah };
})(typeof window !== 'undefined' ? window : globalThis);
