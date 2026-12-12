/* Opt-in word scheduling. The shared ledger remains the only source of
   answers, dates and grades. A standard deck never needs the history reader. */
(function () {
  'use strict';
  var Y = window.YDS, Il = Y.Ilerleme;
  var KEY = 'yds-uyarlama-v1';
  function etkin() { return Y.Depo.oku(KEY, false) === true; }
  function ayarla(acik) { return Y.Depo.yaz(KEY, !!acik) !== false; }

  function sinir(value) {
    return /^[1-9]\d{0,2}$/.test(value) && Number(value) <= 200 ? Number(value) : 0;
  }

  // One read per shard used in a deck. Nothing is retained between sessions,
  // so resetting progress or receiving remote answers invalidates past data.
  function gecmisOkuyucu() {
    var motor = Y.EsitlemeMotoru, shards = new Map();
    return function (en) {
      if (!motor || !motor.kartGecmisiAlani) return [];
      var id = 'kelime:' + Il.ilerlemeKimligi(en, 'kelime');
      var key = motor.kartGecmisiAlani(id);
      if (!shards.has(key)) shards.set(key, Y.Depo.oku(key, {}) || {});
      var record = shards.get(key)[id];
      if (!record || record.k !== 0 || !motor.kartGecmisiKaydiGecerli(record)) return [];
      return record.e.map(motor.kartGecmisiOlayCoz).sort(function (a, b) { return a.at - b.at; });
    };
  }

  // Bounded heuristic, not a calibrated probability. A same-day retry cannot
  // erase a failed recall. Hinted answers do not count as independent recall.
  function gecmisEtkisi(events, gun) {
    var days = new Map();
    for (var i = events.length - 1; i >= 0; --i) {
      var e = events[i];
      if (e.result === 'sifirla' || e.result === 'zaten') break;
      if (e.day > gun) continue;
      if (!days.has(e.day) && days.size >= 8) break;
      var puan = e.result === 'bilemedim' ? -1 :
        e.to === e.from ? -0.5 : e.from === 0 || e.dueDay > e.day ? 0 : 1;
      days.set(e.day, Math.min(puan, days.has(e.day) ? days.get(e.day) : 1));
    }
    var toplam = 0, agirlik = 1, payda = 0;
    days.forEach(function (puan) {
      toplam += puan * agirlik;
      payda += agirlik;
      agirlik *= 0.72;
    });
    return payda ? toplam / payda : 0;
  }

  function gecenOran(r, gun) {
    if (!Number.isInteger(r.c) || !Number.isInteger(r.g) || gun < r.c || r.g <= r.c) return 1;
    return (gun - r.c) / (r.g - r.c);
  }

  // Successful recall after a longer interval supports a modest increase.
  // Early practice and recent failures shorten it. First exposure, failures,
  // hints and graduation retain their original Leitner rules.
  function aralik(en, temel, kayit, gun) {
    if (!etkin() || !kayit || temel <= 1 || kayit.k < 1 || kayit.k > 3) return temel;
    var etki = gecmisEtkisi(gecmisOkuyucu()(en), gun);
    var sure = Math.min(2, gecenOran(kayit, gun));
    var oran = 1 + (etki < 0 ? 0.45 : 0.2) * etki + 0.2 * (sure - 1);
    return Math.max(1, Math.round(temel * Math.max(0.5, Math.min(1.4, oran))));
  }

  function hazirla(havuz, deste, limit) {
    var aktif = etkin();
    if ((!aktif && !limit) || !deste.length) return deste;
    var gun = Il.bugun(), oku = gecmisOkuyucu();
    var yeniler = deste.filter(function (d) { return Il.yeniMi(d.e, 'kelime'); });
    var sayi = Math.min(limit || deste.length, deste.length);
    // Only an explicit short session changes the standard new/review split.
    var yer = limit ? sayi : sayi - yeniler.length;
    if (!yer) return deste;
    var tekrarlar = [];
    havuz.forEach(function (d) {
      if (!Il.vadesiGeldiMi(d.e, 'kelime')) return;
      var r = Il.kayit(d.e, 'kelime');
      var gecikme = gun - r.g;
      // Compare elapsed time to each card's own interval. Overdue days
      // prevent long intervals from being perpetually starved.
      var oncelik = aktif ? gecenOran(r, gun) * (1 - 0.5 * gecmisEtkisi(oku(d.e), gun)) + gecikme / 7 : gecikme;
      tekrarlar.push({d: d, sona: !!r.s, oncelik: oncelik});
    });
    tekrarlar.sort(function (a, b) { return Number(a.sona) - Number(b.sona) || b.oncelik - a.oncelik; });
    var secim = tekrarlar.slice(0, yer).map(function (r) { return r.d; });
    return limit ? secim.concat(yeniler.slice(0, sayi - secim.length)) : yeniler.concat(secim);
  }

  Y.Uyarlama = {anahtar: KEY, etkin: etkin, ayarla: ayarla, sinir: sinir, aralik: aralik, hazirla: hazirla};
})();
