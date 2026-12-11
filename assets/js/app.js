(function () {
  'use strict';

  var CFG = window.APP_CONFIG || {};
  var FB = window.FALLBACK_DATA;
  var P = window.Pricing;
  var TZ = 'Asia/Jakarta';

  var state = {
    harga: FB.harga,
    promo: FB.promo,
    pengaturan: FB.pengaturan,
    testimoni: FB.testimoni || [],
    online: false,
    today: jakartaToday(),
    voucherPromo: null,
    busyCache: {},
    busy: [],
    slotsLoading: false,
  };

  // ---------------------------------------------------------------- helpers
  function $(id) { return document.getElementById(id); }

  /** Pembuat elemen DOM aman (tanpa innerHTML) — data dari Sheet selalu dirender sebagai teks. */
  function h(tag, props) {
    var el = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), v);
      else if (k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { append(el, x); });
    else el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  function jakartaParts() {
    var parts = {};
    new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
    return parts;
  }
  function jakartaToday() { var p = jakartaParts(); return p.year + '-' + p.month + '-' + p.day; }
  function jakartaNowMin() { var p = jakartaParts(); return Number(p.hour) * 60 + Number(p.minute); }
  function toMin(hhmm) { var a = String(hhmm).split(':'); return Number(a[0]) * 60 + Number(a[1]); }
  function fromMin(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function addDays(s, n) { var d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function fmtDate(s, opts) {
    if (!s) return '';
    return new Intl.DateTimeFormat('id-ID', Object.assign({ timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, opts || {}))
      .format(new Date(s + 'T00:00:00Z'));
  }
  function fmtShort(s) { return fmtDate(s, { weekday: undefined, year: undefined, month: 'short' }); }
  function rp(n) { return P.rupiah(n); }
  function normWa(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.indexOf('0') === 0) d = '62' + d.slice(1);
    else if (d.indexOf('8') === 0) d = '62' + d;
    return /^628\d{7,12}$/.test(d) ? d : '';
  }
  function waLink(text, number) {
    return 'https://wa.me/' + (normWa(number) || CFG.WA_NUMBER) + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  // ---------------------------------------------------------------- API
  function apiGet(params) {
    var url = CFG.API_URL + '?' + new URLSearchParams(params).toString();
    return withTimeout(fetch(url, { method: 'GET', redirect: 'follow', credentials: 'omit' })).then(parseJson);
  }
  function apiPost(body) {
    // text/plain → "simple request", tidak memicu preflight CORS yang tidak didukung Apps Script.
    return withTimeout(fetch(CFG.API_URL, {
      method: 'POST', redirect: 'follow', credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    })).then(parseJson);
  }
  function withTimeout(promise) {
    return Promise.race([promise, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, CFG.API_TIMEOUT_MS || 8000); })]);
  }
  function parseJson(res) {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  // ---------------------------------------------------------------- data derivations
  function hargaBy(kode) { return state.harga.filter(function (x) { return x.kode === kode; })[0]; }
  function items() { return state.harga.filter(function (x) { return x.jenis === 'item'; }); }
  function byDurasi(a, b) { return a.durasi_menit - b.durasi_menit; }
  function pakets() { return state.harga.filter(function (x) { return x.jenis === 'paket'; }).sort(byDurasi); }
  function couples() { return state.harga.filter(function (x) { return x.jenis === 'couple'; }).sort(byDurasi); }
  function isCouple(kode) { var p = hargaBy(kode); return !!p && p.jenis === 'couple'; }
  function autoPromos() {
    return state.promo.filter(function (p) { return !p.voucher && P.promoActiveOn(p, state.today); });
  }
  function usablePromos() {
    return autoPromos().concat(state.voucherPromo ? [state.voucherPromo] : []);
  }
  function calc(paket, itemCodes, promos, jam) {
    return P.hitungHarga(paket, itemCodes || [], state.harga, promos || usablePromos(), state.today, jam || '');
  }
  function isTimed(pr) { return !!(pr.jam_mulai || pr.jam_selesai); }
  function timedPromos() { return autoPromos().filter(isTimed); }
  function jamLabel(pr) { return (pr.jam_mulai || '').replace(':', '.') + '–' + (pr.jam_selesai || '').replace(':', '.'); }
  /** Harga terbaik sebuah paket di dalam jendela promo jam (null bila tidak lebih murah dari harga biasa). */
  function timedDeal(kode) {
    var base = calc(kode, [], autoPromos());
    var best = null;
    timedPromos().forEach(function (pr) {
      if (!P.promoApplies(pr, kode)) return;
      var c = calc(kode, [], autoPromos(), pr.jam_mulai || '00:00');
      if (c.promo && c.promo.id === pr.id && c.total < base.total && (!best || c.total < best.c.total)) best = { pr: pr, c: c };
    });
    return best;
  }

  // ---------------------------------------------------------------- render: static content
  function renderBrand() {
    document.querySelectorAll('.js-brand').forEach(function (el) { el.textContent = CFG.BRAND; });
    document.querySelectorAll('.js-wa-link').forEach(function (el) { el.href = waLink('Halo, saya mau tanya soal pijat relaksasi 🙏'); });
    document.querySelectorAll('.js-wa-display').forEach(function (el) { el.textContent = CFG.WA_DISPLAY; });
    $('year').textContent = state.today.slice(0, 4);
  }

  function renderHero() {
    var promos = autoPromos();
    var pill = $('heroPromo');
    var timed = timedPromos();
    if (timed.length) {
      $('heroPromoText').textContent = 'Promo Spesial Jam ' + jamLabel(timed[0]) + ' WIB';
      pill.hidden = false;
    } else if (promos.length) {
      var names = promos.map(function (p) { return p.nama; }).filter(function (n, i, a) { return a.indexOf(n) === i; });
      var ends = promos.map(function (p) { return p.selesai; }).filter(Boolean).sort();
      $('heroPromoText').textContent = names.length === 1 ? names[0]
        : 'Promo spesial' + (ends.length ? ' s.d. ' + fmtShort(ends[ends.length - 1]) : '');
      pill.hidden = false;
    } else pill.hidden = true;

    var min = Infinity;
    pakets().forEach(function (p) { var c = calc(p.kode, [], promos); if (c.total < min) min = c.total; });
    if (!isFinite(min)) min = Infinity;
    if (isFinite(min)) $('heroMulai').textContent = rp(min);
    renderCountdown();
  }

  function renderCountdown() {
    var el = $('heroCountdown');
    var all = autoPromos().filter(function (p) { return !isTimed(p); });
    // Hanya hitung mundur promo yang setelah berakhir benar-benar membuat harga naik (tidak ada promo lanjutan).
    var ending = all.filter(function (p) {
      return p.selesai && !all.some(function (q) {
        return q !== p && (!q.selesai || q.selesai > p.selesai) && q.berlaku_untuk.some(function (k) { return p.berlaku_untuk.indexOf(k) !== -1; });
      });
    }).sort(function (a, b) { return a.selesai < b.selesai ? -1 : 1; });
    if (!ending.length) { el.hidden = true; return; }
    var ends = [ending[0].selesai];
    var end = new Date(ends[0] + 'T23:59:59+07:00').getTime();
    var diff = end - Date.now();
    if (diff <= 0) { el.hidden = true; return; }
    var d = Math.floor(diff / 864e5), hr = Math.floor(diff / 36e5) % 24, mn = Math.floor(diff / 6e4) % 60;
    el.textContent = '⏰ ' + ending[0].nama.replace(/\s*\d+\s*[–-]\s*\d+\s*\w+$/, '') + ' berakhir ' + (d > 0 ? 'dalam ' + d + ' hari ' + hr + ' jam' : 'hari ini — ' + hr + ' jam ' + mn + ' menit lagi') +
      ' (s.d. ' + fmtShort(ends[0]) + ')';
    el.hidden = false;
  }

  var clockIcon = function () {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('fill', 'currentColor');
    p.setAttribute('d', 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 3v5.4l3.5 2.1-1 1.7L11 13.6V7h2Z');
    s.appendChild(p); return s;
  };

  function paketCard(p, opts) {
    var c = calc(p.kode, [], autoPromos());
    var deal = timedDeal(p.kode);
    var featured = opts.featured;
    return h('article', { class: 'paket-card' + (featured ? ' featured' : '') + (opts.couple ? ' couple' : '') },
      h('h3', null, clockIcon(), p.nama),
      opts.badge ? h('span', { class: 'paket-badge', text: opts.badge }) : null,
      c.potongan ? h('p', { class: 'paket-normal' }, 'Harga normal ', h('s', { text: rp(c.normal) })) : h('p', { class: 'paket-normal', text: p.durasi_menit + ' menit' }),
      h('div', { class: 'paket-price' + (c.potongan ? '' : ' plain'), text: rp(c.total) }),
      opts.couple ? h('span', { class: 'paket-per', text: '/ pasangan' }) : null,
      c.promo ? h('p', { class: 'paket-promo-name', text: c.promo.nama + (c.promo.selesai ? ' · s.d. ' + fmtShort(c.promo.selesai) : '') }) : null,
      deal ? h('p', { class: 'paket-timed' }, '⏰ Jam ' + jamLabel(deal.pr) + ': ', h('b', { text: rp(deal.c.total) })) : null,
      p.keterangan ? h('p', { class: 'paket-desc' + (featured && !opts.couple ? ' hl' : ''), text: p.keterangan }) : null,
      h('button', { type: 'button', class: 'btn btn-primary', text: 'Pilih ' + p.nama, onclick: function () { choosePaket(p.kode); } })
    );
  }

  function renderPromoJam() {
    var box = clear($('promoJam'));
    var deals = [];
    pakets().concat(couples()).forEach(function (p) { var d = timedDeal(p.kode); if (d) deals.push({ p: p, d: d }); });
    box.hidden = !deals.length;
    if (!deals.length) return;
    var pr = deals[0].d.pr;
    box.appendChild(h('div', { class: 'promo-jam-head' },
      h('span', { class: 'promo-jam-tag', text: 'Promo Spesial' }),
      h('strong', { text: 'Jam ' + jamLabel(pr) + ' WIB' })));
    deals.forEach(function (x) {
      box.appendChild(h('div', { class: 'promo-jam-row' },
        h('span', { text: x.p.nama }),
        h('s', { class: 'muted', text: rp(x.d.c.normal) }),
        h('b', { text: rp(x.d.c.total) }),
        h('button', { type: 'button', class: 'btn btn-primary btn-sm', text: 'Ambil', onclick: function () { choosePaket(x.p.kode + '@' + x.d.pr.id); } })));
    });
    box.appendChild(h('p', { class: 'promo-jam-note', text: (pr.keterangan ? pr.keterangan.replace(/\.?\s*Jam mulai sesi.*$/i, '') + '. ' : '') + 'Jam mulai sesi ' + slotRange(pr) + '.' }));
  }

  function renderPaketCards() {
    renderPromoJam();
    var grid = clear($('paketGrid'));
    var promos = autoPromos();
    var ps = pakets();
    ps.forEach(function (p, idx) {
      var last = idx === ps.length - 1;
      grid.appendChild(paketCard(p, { featured: last, badge: last ? 'LEBIH HEMAT' : '' }));
    });

    var cs = couples();
    var cgrid = clear($('coupleGrid'));
    $('coupleBlock').hidden = !cs.length;
    cs.forEach(function (p) { cgrid.appendChild(paketCard(p, { couple: true })); });

    var its = items();
    if (its.length) {
      var minItem = Math.min.apply(null, its.map(function (i) { return i.harga_normal; }));
      var customPromo = promos.filter(function (pr) { return P.promoApplies(pr, 'CUSTOM'); })[0];
      grid.appendChild(h('article', { class: 'paket-card' },
        h('h3', null, clockIcon(), 'Custom'),
        h('p', { class: 'paket-normal', text: 'Pilih bagian sendiri' }),
        h('div', { class: 'paket-price plain sm', text: 'Mulai ' + rp(minItem) }),
        customPromo ? h('p', { class: 'paket-promo-name', text: customPromo.nama }) : null,
        h('p', { class: 'paket-desc', text: 'Fokus ke bagian yang paling pegal' }),
        h('button', { type: 'button', class: 'btn btn-ghost', text: 'Racik Sendiri', onclick: function () { choosePaket('CUSTOM'); } })
      ));
    }
  }

  function renderDaftarHarga() {
    var body = clear($('hargaBody'));
    var cs = couples();
    function fmtMenit(m) { return m % 60 ? (m / 60).toString().replace('.', ',') + ' jam' : (m / 60) + ' jam'; }
    function pair(a, b) { return [a, b].filter(function (x) { return x !== null; }).join(' / '); }
    pakets().forEach(function (p, i) {
      var cp = cs.filter(function (c) { return c.durasi_menit === p.durasi_menit; })[0];
      var s1 = calc(p.kode, [], autoPromos()), c1 = cp ? calc(cp.kode, [], autoPromos()) : null;
      body.appendChild(h('tr', null,
        h('td', { text: (i + 1) + '. ' + p.nama }),
        h('td', { text: fmtMenit(p.durasi_menit) }),
        h('td', { text: pair(rp(s1.normal), c1 ? rp(c1.normal) : null) }),
        h('td', { class: (s1.potongan || (c1 && c1.potongan)) ? 'promo' : '', text: pair(rp(s1.total), c1 ? rp(c1.total) : null) })
      ));
    });
  }

  function renderRincian() {
    var body = clear($('rincianBody'));
    var t1 = 0, t2 = 0, th = 0;
    items().forEach(function (it, i) {
      t1 += it.menit_paket1 || 0; t2 += it.menit_paket2 || 0; th += it.harga_normal;
      body.appendChild(h('tr', null,
        h('td', { text: (i + 1) + '. ' + it.nama }),
        h('td', { text: it.menit_paket1 ? it.menit_paket1 + ' menit' : '–' }),
        h('td', { text: it.menit_paket2 ? it.menit_paket2 + ' menit' : '–' }),
        h('td', { text: rp(it.harga_normal) })
      ));
    });
    var table = body.parentNode;
    var old = table.querySelector('tfoot'); if (old) table.removeChild(old);
    table.appendChild(h('tfoot', null, h('tr', null,
      h('td', { text: 'Total' }), h('td', { text: t1 + ' menit' }), h('td', { text: t2 + ' menit' }), h('td', { text: rp(th) }))));
  }

  // ---------------------------------------------------------------- render: maps & ulasan
  function renderMaps() {
    document.querySelectorAll('.js-maps-link').forEach(function (el) { el.href = CFG.MAPS_URL; });
    document.querySelectorAll('.js-maps-name').forEach(function (el) { el.textContent = CFG.MAPS_NAME || ''; });
    document.querySelectorAll('.js-maps-address').forEach(function (el) { el.textContent = CFG.MAPS_ADDRESS || ''; });
    var frame = $('mapFrame');
    if (CFG.MAPS_EMBED && frame.getAttribute('src') !== CFG.MAPS_EMBED) frame.src = CFG.MAPS_EMBED;
  }

  function renderRating() {
    var r = Number(state.pengaturan.google_rating) || 0, n = Number(state.pengaturan.google_jumlah_ulasan) || 0;
    var show = r > 0 && n > 0;
    document.querySelectorAll('.js-rating').forEach(function (el) { el.textContent = r.toFixed(1).replace('.', ','); });
    document.querySelectorAll('.js-rating-count').forEach(function (el) { el.textContent = n; });
    document.querySelectorAll('.js-stars').forEach(function (el) { el.textContent = stars(r); });
    document.querySelectorAll('.js-rating-li, .rating-badge').forEach(function (el) { el.hidden = !show; });
  }

  function stars(r) {
    var full = Math.round(r);
    return '★★★★★'.slice(0, full) + '☆☆☆☆☆'.slice(0, 5 - full);
  }

  function renderTestimoni() {
    var grid = clear($('testiGrid'));
    if (!state.testimoni.length) {
      grid.appendChild(h('p', { class: 'testi-empty', text: 'Lihat pengalaman pelanggan kami langsung di Google Maps.' }));
      return;
    }
    state.testimoni.forEach(function (t) {
      var quote = h('blockquote', { class: 'clamp', text: '“' + t.isi + '”' });
      var more = h('button', { type: 'button', class: 'testi-more', text: 'Selengkapnya', hidden: true, onclick: function () {
        var open = quote.classList.toggle('clamp');
        more.textContent = open ? 'Selengkapnya' : 'Tutup';
      } });
      grid.appendChild(h('figure', { class: 'testi-card' },
        h('span', { class: 'stars', 'aria-label': t.rating + ' dari 5 bintang', text: stars(t.rating) }),
        quote,
        more,
        h('figcaption', { class: 'testi-head' },
          h('span', { class: 'testi-avatar', 'aria-hidden': 'true', text: (t.nama || 'P').trim().charAt(0).toUpperCase() }),
          h('span', null, h('b', { text: t.nama }), h('small', { text: [t.sumber, t.tanggal ? fmtDate(t.tanggal, { weekday: undefined, day: undefined, month: 'long' }) : ''].filter(Boolean).join(' · ') })))
      ));
    });
    requestAnimationFrame(markOverflow);
  }

  /** Tampilkan tombol "Selengkapnya" hanya untuk ulasan yang benar-benar terpotong. */
  function markOverflow() {
    document.querySelectorAll('.testi-card').forEach(function (card) {
      var q = card.querySelector('blockquote'), btn = card.querySelector('.testi-more');
      if (q.classList.contains('clamp')) btn.hidden = q.scrollHeight <= q.clientHeight + 2;
    });
  }

  // ---------------------------------------------------------------- render: form
  function renderPaketRadios() {
    var wrap = clear($('paketRadios'));
    var current = selectedRadio() || (pakets()[0] && pakets()[0].kode) || '';
    function opt(p) { return { kode: p.kode, nama: p.nama, sub: p.durasi_menit + ' menit', c: calc(p.kode) }; }
    var groups = [];
    var deals = [];
    pakets().concat(couples()).forEach(function (p) { var d = timedDeal(p.kode); if (d) deals.push({ p: p, d: d }); });
    if (deals.length) groups.push({ label: '⭐ Promo Spesial (khusus jam promo)', promo: true, opts: deals.map(function (x) {
      return { kode: x.p.kode + '@' + x.d.pr.id, nama: x.p.nama + ' · Promo', sub: 'Jam mulai ' + slotRange(x.d.pr), c: x.d.c };
    }) });
    groups.push({ label: 'Single (1 orang)', opts: pakets().map(opt) });
    if (couples().length) groups.push({ label: 'Couple (2 orang · harga per pasangan)', opts: couples().map(opt) });
    if (items().length) groups.push({ label: 'Custom (pilih bagian sendiri)', opts: [{ kode: 'CUSTOM', nama: 'Custom', sub: 'Pilih bagian', c: null }] });
    groups.forEach(function (g) {
      wrap.appendChild(h('span', { class: 'radio-group-label', text: g.label }));
      var grid = h('div', { class: 'radio-cards' + (g.promo ? ' promo' : '') });
      wrap.appendChild(grid);
      g.opts.forEach(function (o) { grid.appendChild(radioCard(o, current)); });
    });

    function radioCard(o, cur) {
      return h('label', { class: 'radio-card' },
        h('input', { type: 'radio', name: 'paket', value: o.kode, checked: o.kode === cur, onchange: onPaketChange }),
        h('span', null,
          h('b', { text: o.nama }),
          h('small', { text: o.sub }),
          o.c ? h('small', { class: 'rc-price' }, o.c.potongan ? h('s', { class: 'muted', text: rp(o.c.normal) }) : null, o.c.potongan ? ' ' : null, rp(o.c.total)) : h('small', { class: 'rc-price', text: 'Harga satuan' })
        ));
    }

    var list = clear($('customItemList'));
    items().forEach(function (it) {
      list.appendChild(h('label', null,
        h('input', { type: 'checkbox', name: 'items', value: it.kode, onchange: onPaketChange }),
        h('span', { text: it.nama + ' · ' + it.durasi_menit + ' mnt' }),
        h('span', { class: 'ci-price', text: rp(it.harga_normal) })));
    });
    $('customItems').hidden = current !== 'CUSTOM';
    syncTerapis();
  }

  /** Opsi "sesuai gender masing-masing" hanya untuk paket couple. */
  function syncTerapis() {
    var t = $('terapis'), couple = isCouple(selectedPaket());
    t.querySelector('option[value="Sesuai gender masing-masing"]').disabled = !couple;
    if (couple && t.value === 'Bebas') t.value = 'Sesuai gender masing-masing';
    if (!couple && t.value === 'Sesuai gender masing-masing') t.value = 'Bebas';
  }

  function renderWilayah() {
    var sel = $('wilayah'); var cur = sel.value;
    clear(sel).appendChild(h('option', { value: '', text: 'Pilih wilayah' }));
    state.pengaturan.wilayah.forEach(function (w) { sel.appendChild(h('option', { value: w, text: w, selected: w === cur })); });
    $('areaList').textContent = 'Wilayah: ' + state.pengaturan.wilayah.join(', ');
  }

  function setupDateInput() {
    var inp = $('tanggal');
    inp.min = state.today;
    inp.max = addDays(state.today, state.pengaturan.maks_hari_ke_depan);
  }

  function selectedRadio() { var r = document.querySelector('input[name=paket]:checked'); return r ? r.value : ''; }
  /** Kode paket asli (tanpa akhiran @PROMO dari kotak promo). */
  function selectedPaket() { return selectedRadio().split('@')[0]; }
  /** Promo berbatas jam yang dipilih lewat kotak promo (null bila pilih paket biasa). */
  function selectedTimedPromo() {
    var id = selectedRadio().split('@')[1];
    return id ? timedPromos().filter(function (p) { return p.id === id; })[0] || null : null;
  }
  /** Rentang jam mulai yang valid untuk promo, mis. "08:00–09:30". */
  function slotRange(pr) {
    var step = state.pengaturan.interval_slot_menit || 30;
    var a = pr.jam_mulai || state.pengaturan.jam_buka;
    var b = pr.jam_selesai ? fromMin(toMin(pr.jam_selesai) - step) : state.pengaturan.jam_tutup;
    return a + '–' + b;
  }
  function selectedItems() { return Array.prototype.map.call(document.querySelectorAll('input[name=items]:checked'), function (x) { return x.value; }); }
  function currentCalc() { return calc(selectedPaket(), selectedItems(), null, $('jam').value); }

  function choosePaket(kode) {
    var r = document.querySelector('input[name=paket][value="' + kode + '"]');
    if (r) { r.checked = true; onPaketChange(); }
    $('booking').scrollIntoView({ behavior: 'smooth' });
  }

  function onPaketChange() {
    $('customItems').hidden = selectedPaket() !== 'CUSTOM';
    syncTerapis();
    renderSlots();
    updateSummary();
  }

  // ---------------------------------------------------------------- slots
  function onDateChange() {
    var t = $('tanggal').value;
    state.busy = [];
    if (!t) { renderSlots(); return; }
    if (!state.online) { renderSlots(); return; }
    if (state.busyCache[t]) { state.busy = state.busyCache[t]; renderSlots(); return; }
    state.slotsLoading = true; renderSlots();
    apiGet({ action: 'slots', tanggal: t }).then(function (res) {
      if (!res.ok) throw new Error(res.error);
      state.busyCache[t] = res.busy || [];
      if ($('tanggal').value === t) state.busy = state.busyCache[t];
    }).catch(function () {
      $('slotHint').textContent = 'Gagal cek jadwal terisi. Admin akan konfirmasi ketersediaan via WhatsApp.';
    }).then(function () { state.slotsLoading = false; renderSlots(); });
  }

  function renderSlots() {
    var sel = $('jam'); var prev = sel.value; var hint = $('slotHint');
    var t = $('tanggal').value;
    clear(sel);
    if (!t) { sel.appendChild(h('option', { value: '', text: 'Pilih tanggal dulu' })); hint.textContent = ''; return; }
    if (t < $('tanggal').min || t > $('tanggal').max) {
      sel.appendChild(h('option', { value: '', text: 'Tanggal di luar rentang' })); return;
    }
    if (state.slotsLoading) { sel.appendChild(h('option', { value: '', text: 'Memuat jadwal…' })); return; }

    var s = state.pengaturan;
    var dur = currentCalc().durasi || 60;
    var open = toMin(s.jam_buka), close = toMin(s.jam_tutup), step = s.interval_slot_menit;
    var earliest = t === jakartaToday() ? jakartaNowMin() + s.minimal_pesan_sebelum_menit : -1;
    var avail = 0, taken = 0, promoSlots = 0;
    var onlyPromo = selectedTimedPromo();
    var base = calc(selectedPaket(), selectedItems());
    sel.appendChild(h('option', { value: '', text: 'Pilih jam' }));
    for (var m = open; m + dur <= close; m += step) {
      if (m < earliest) continue;
      if (onlyPromo && !P.promoActiveAt(onlyPromo, fromMin(m))) continue;
      var clash = state.busy.some(function (iv) { return m < iv[1] && m + dur > iv[0]; });
      var cj = base.normal ? calc(selectedPaket(), selectedItems(), null, fromMin(m)) : null;
      var promoHere = !clash && cj && cj.total < base.total;
      if (promoHere) promoSlots++;
      var label = fromMin(m) + ' – ' + fromMin(m + dur) + (clash ? ' (terisi)' : promoHere ? ' ⭐ promo ' + rp(cj.total) : '');
      sel.appendChild(h('option', { value: fromMin(m), text: label, disabled: clash, selected: !clash && fromMin(m) === prev }));
      if (clash) taken++; else avail++;
    }
    if (!avail) {
      clear(sel).appendChild(h('option', { value: '', text: onlyPromo ? 'Tidak ada jam promo tersedia' : 'Tidak ada slot tersedia' }));
      hint.textContent = onlyPromo
        ? 'Jam promo (' + slotRange(onlyPromo) + ') di tanggal ini sudah lewat / penuh. Pilih tanggal lain atau paket biasa.'
        : 'Slot di tanggal ini penuh / sudah lewat. Coba tanggal lain atau tanya via WhatsApp.';
    } else {
      hint.textContent = 'Durasi ' + dur + ' menit · jam layanan ' + s.jam_buka + '–' + s.jam_tutup + (state.online && taken ? ' · ' + taken + ' slot terisi' : '') +
        (onlyPromo ? ' · hanya jam promo ' + slotRange(onlyPromo) : promoSlots ? ' · ⭐ = jam promo' : '');
    }
    updateSummary();
  }

  // ---------------------------------------------------------------- voucher
  function onVoucherApply() {
    var code = $('voucher').value.trim().toUpperCase();
    var msg = $('voucherMsg');
    msg.className = 'hint';
    state.voucherPromo = null;
    if (!code) { msg.textContent = ''; updateSummary(); return; }
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) { msg.className = 'hint err'; msg.textContent = 'Format kode tidak valid.'; updateSummary(); return; }
    if (!state.online) {
      msg.textContent = 'Kode akan dicek admin saat konfirmasi WhatsApp.';
      updateSummary(); return;
    }
    var btn = $('voucherBtn'); btn.disabled = true; msg.textContent = 'Mengecek…';
    apiGet({ action: 'voucher', kode: code }).then(function (res) {
      if (!res.ok) throw new Error(res.error || 'Gagal cek voucher');
      if (!res.valid) { msg.className = 'hint err'; msg.textContent = 'Kode voucher tidak valid atau sudah habis.'; return; }
      state.voucherPromo = Object.assign({}, res.promo, { voucher: true });
      msg.className = 'hint ok';
      msg.textContent = 'Voucher "' + res.promo.nama + '" terpasang.';
    }).catch(function (e) {
      msg.className = 'hint err'; msg.textContent = e.message === 'timeout' ? 'Server lambat, coba lagi.' : e.message;
    }).then(function () { btn.disabled = false; updateSummary(); });
  }

  // ---------------------------------------------------------------- summary
  function updateSummary() {
    var dl = clear($('summary'));
    var c = currentCalc();
    function row(k, v, cls) { dl.appendChild(h('dt', { text: k, class: cls })); dl.appendChild(h('dd', { text: v, class: cls })); }
    row('Paket', c.paketNama || '-');
    if (c.itemNama.length) row('Bagian', c.itemNama.join(', '));
    row('Durasi', c.durasi ? c.durasi + ' menit' : '-');
    row('Terapis', $('terapis').options[$('terapis').selectedIndex].text);
    var t = $('tanggal').value, j = $('jam').value;
    row('Jadwal', t ? fmtDate(t, { weekday: 'short', month: 'short' }) + (j ? ', ' + j : '') : '-');
    row('Harga', c.normal ? rp(c.normal) : '-');
    if (c.promo) {
      dl.appendChild(h('dt', { text: c.promo.nama }));
      dl.appendChild(h('dd', { class: 'cut', text: '−' + rp(c.potongan) }));
    }
    row('Total', c.normal ? rp(c.total) : '-', 'total-row');

    var vMsg = $('voucherMsg');
    if (state.voucherPromo && c.normal && (!c.promo || c.promo.id !== state.voucherPromo.id)) {
      vMsg.className = 'hint err';
      vMsg.textContent = P.promoApplies(state.voucherPromo, selectedPaket())
        ? 'Promo lain lebih besar sudah dipakai (diskon tidak bisa digabung).'
        : 'Voucher ini tidak berlaku untuk paket yang dipilih.';
    } else if (state.voucherPromo && c.promo && c.promo.id === state.voucherPromo.id) {
      vMsg.className = 'hint ok'; vMsg.textContent = 'Voucher "' + state.voucherPromo.nama + '" terpasang.';
    }
  }

  // ---------------------------------------------------------------- submit
  function fieldError(id, msg) { var el = $(id); if (el) el.classList.add('invalid'); return msg; }

  function validate() {
    document.querySelectorAll('.invalid').forEach(function (el) { el.classList.remove('invalid'); });
    var errs = [];
    var c = currentCalc();
    if (c.error) errs.push(c.error);
    if (!$('tanggal').value) errs.push(fieldError('tanggal', 'Pilih tanggal.'));
    if (!$('jam').value) errs.push(fieldError('jam', 'Pilih jam.'));
    if ($('nama').value.trim().length < 2) errs.push(fieldError('nama', 'Isi nama.'));
    if (!normWa($('whatsapp').value)) errs.push(fieldError('whatsapp', 'Nomor WhatsApp tidak valid (contoh 0812xxxxxxx).'));
    if (!$('wilayah').value) errs.push(fieldError('wilayah', 'Pilih wilayah.'));
    if ($('alamat').value.trim().length < 5) errs.push(fieldError('alamat', 'Isi alamat lengkap.'));
    if (!$('agree').checked) errs.push(fieldError('agree', 'Centang persetujuan layanan.'));
    return errs;
  }

  function payload() {
    return {
      action: 'booking',
      paket: selectedPaket(),
      items: selectedItems(),
      tanggal: $('tanggal').value,
      jam: $('jam').value,
      nama: $('nama').value.trim(),
      whatsapp: $('whatsapp').value.trim(),
      wilayah: $('wilayah').value,
      terapis: $('terapis').value,
      alamat: $('alamat').value.trim(),
      catatan: $('catatan').value.trim(),
      voucher: $('voucher').value.trim().toUpperCase(),
      website: $('website').value,
    };
  }

  function waMessage(b, r, id) {
    var lines = ['Halo ' + CFG.BRAND + ', saya mau booking pijat 🙏', ''];
    if (id) lines.push('ID Booking: ' + id);
    lines.push('Nama: ' + b.nama);
    lines.push('Paket: ' + r.paket + ' (' + r.durasi + ' menit)');
    if (r.item && r.item.length) lines.push('Bagian: ' + r.item.join(', '));
    lines.push('Jadwal: ' + fmtDate(b.tanggal) + ', jam ' + b.jam);
    lines.push('Terapis: ' + b.terapis);
    lines.push('Wilayah: ' + b.wilayah);
    lines.push('Alamat: ' + b.alamat);
    lines.push('Harga: ' + rp(r.normal));
    if (r.potongan) lines.push('Promo: ' + r.promo + ' (−' + rp(r.potongan) + ')');
    else if (b.voucher && !id) lines.push('Kode voucher: ' + b.voucher);
    lines.push('Total: ' + rp(r.total));
    if (b.catatan) lines.push('Catatan: ' + b.catatan);
    return lines.join('\n');
  }

  function showModal(title, text, waHref) {
    $('successTitle').textContent = title;
    $('successText').textContent = text;
    $('successWa').href = waHref;
    $('successModal').hidden = false;
    $('successWa').focus();
  }

  function showError(msg, waHref) {
    var e = clear($('formError'));
    if (msg) e.appendChild(document.createTextNode(msg));
    if (waHref) { e.appendChild(document.createTextNode(' ')); e.appendChild(h('a', { href: waHref, target: '_blank', rel: 'noopener', text: 'Kirim via WhatsApp saja →' })); }
    e.hidden = !msg;
  }

  function onSubmit(ev) {
    ev.preventDefault();
    showError('');
    var errs = validate();
    if (errs.length) { showError(errs[0]); return; }

    var b = payload();
    var c = currentCalc();
    var localSummary = { paket: c.paketNama, item: c.itemNama, durasi: c.durasi, normal: c.normal, promo: c.promo ? c.promo.nama : '', potongan: c.potongan, total: c.total };

    if (!state.online) {
      showModal('Satu langkah lagi', 'Klik tombol di bawah untuk mengirim detail booking ke WhatsApp admin.', waLink(waMessage(b, localSummary), c.wa));
      return;
    }

    var btn = $('submitBtn'); btn.disabled = true; btn.textContent = 'Mengirim…';
    apiPost(b).then(function (res) {
      if (!res.ok) {
        showError(res.error || 'Booking gagal.', waLink(waMessage(b, localSummary), c.wa));
        if (/terisi/i.test(res.error || '')) { delete state.busyCache[b.tanggal]; onDateChange(); }
        return;
      }
      delete state.busyCache[b.tanggal];
      showModal('Booking tercatat ✅',
        'ID booking kamu ' + res.id + '. Total ' + rp(res.ringkasan.total) + '. Kirim konfirmasi ke WhatsApp supaya jadwal langsung kami kunci.',
        waLink(waMessage(b, res.ringkasan, res.id), res.wa || c.wa));
      $('bookingForm').reset();
      state.voucherPromo = null; $('voucherMsg').textContent = '';
      renderPaketRadios(); renderSlots(); updateSummary();
    }).catch(function () {
      showModal('Sistem sedang gangguan', 'Booking belum tercatat otomatis. Kirim detailnya via WhatsApp, admin akan proses manual.', waLink(waMessage(b, localSummary), c.wa));
    }).then(function () { btn.disabled = false; btn.textContent = 'Kirim Booking'; });
  }

  // ---------------------------------------------------------------- init
  function renderAll() {
    renderBrand();
    renderHero();
    renderPaketCards();
    renderDaftarHarga();
    renderRincian();
    renderMaps();
    renderRating();
    renderTestimoni();
    renderPaketRadios();
    renderWilayah();
    setupDateInput();
    renderSlots();
    updateSummary();
  }

  function loadRemote() {
    if (!CFG.API_URL) {
      $('bookingLead').textContent = 'Isi form di bawah, lalu kirim detailnya ke WhatsApp admin. Pembayaran dilakukan di tempat setelah sesi.';
      return;
    }
    apiGet({ action: 'config' }).then(function (res) {
      if (!res || !res.ok || !Array.isArray(res.harga) || !res.harga.length) throw new Error('config invalid');
      state.harga = res.harga;
      state.promo = res.promo || [];
      state.testimoni = Array.isArray(res.testimoni) ? res.testimoni : [];
      state.pengaturan = Object.assign({}, FB.pengaturan, res.pengaturan || {});
      state.today = res.today || state.today;
      state.online = true;
      renderAll();
      if ($('tanggal').value) onDateChange();
    }).catch(function (e) {
      console.warn('Memakai data cadangan:', e && e.message);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderAll();
    $('tanggal').addEventListener('change', onDateChange);
    $('jam').addEventListener('change', updateSummary);
    $('terapis').addEventListener('change', updateSummary);
    $('voucherBtn').addEventListener('click', onVoucherApply);
    $('voucher').addEventListener('input', function () {
      if (state.voucherPromo) { state.voucherPromo = null; $('voucherMsg').textContent = ''; updateSummary(); }
    });
    $('voucher').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); onVoucherApply(); } });
    $('bookingForm').addEventListener('submit', onSubmit);
    $('bookingForm').addEventListener('input', function (e) { if (e.target.classList) e.target.classList.remove('invalid'); });
    $('successClose').addEventListener('click', function () { $('successModal').hidden = true; });
    $('successModal').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('successModal').hidden = true; });
    setInterval(renderCountdown, 60000);
    window.addEventListener('resize', function () { clearTimeout(window.__rz); window.__rz = setTimeout(markOverflow, 150); });
    loadRemote();
  });
})();
