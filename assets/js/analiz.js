/* Deneme ve alıştırmada ortak soru analizi. Süre ölçümü tarayıcı sekmesiyle sınırlıdır. */
(function () {
  'use strict';

  var Y = window.YDS, Il = Y.Ilerleme, kacar = Y.kacar;
  var ANAHTAR = 'yds-analiz-v1';
  var nedenler = {
    anlam: ['Kelimeyi bilmiyordum', 'Önce boşluğun olumlu mu olumsuz mu bir anlam gerektirdiğine karar ver. Seçenekleri bu ölçüte göre ele.'],
    yapi: ['Yapıyı karıştırdım', 'Yüklemi ve özneyi bul. Boşluğun arkasında isim mi yoksa tam cümle mi olduğunu kontrol et.'],
    bag: ['Anlam ilişkisini kaçırdım', 'İki tarafı Türkçe birkaç sözcükle özetle. Aralarındaki zıtlık, neden veya sonucu belirle.'],
    dikkat: ['Ayrıntıyı gözden kaçırdım', 'Cevabı vermeden önce olumsuzluk, miktar ve kesinlik bildiren sözcükleri yeniden kontrol et.'],
    sure: ['Süreyi yetiştiremedim', 'İki seçenek arasında kaldığında soruyu işaretle. İlk turu bitirdikten sonra işaretlilere dön.']
  };
  var konuAdi = Object.create(null), tekrarlar = Object.create(null);
  (window.KONULAR || []).forEach(function (grup) {
    grup.u.forEach(function (unite) { konuAdi[unite.k] = unite.ad; });
  });
  (window.SORULAR || []).forEach(function (s) {
    var kok = Il.yanlisAnahtar(s);
    tekrarlar[kok] = (tekrarlar[kok] || 0) + 1;
  });
  function el(id) { return document.getElementById(id); }
  function zaman(ms) {
    var sn = Math.floor(Math.max(0, ms || 0) / 1000);
    return Math.floor(sn / 60) + ':' + String(sn % 60).padStart(2, '0');
  }

  // Aynı soruya geri dönülürse süre eklenir. Mutlak sınav süresi ise arka planda da işler.
  var izlenen = null, son = 0, bitis = Infinity;
  function guncelle() {
    var simdi = Math.min(Date.now(), bitis);
    if (izlenen && son) izlenen.sureMs = (izlenen.sureMs || 0) + Math.max(0, simdi - son);
    son = document.hidden ? 0 : simdi;
  }
  function izle(soru, sonAn) {
    guncelle();
    izlenen = soru;
    bitis = sonAn || Infinity;
    son = document.hidden ? 0 : Math.min(Date.now(), bitis);
  }
  document.addEventListener('visibilitychange', guncelle);

  // Aynı köke sahip farklı pasajları bundan sonraki yanıtlarda tek bir soruya indirgeme.
  // Eski, ayırt edilemeyen defter girdileri eskisi gibi aynı kökteki sorularla çalışılabilir.
  function kimlik(s) {
    var kok = s.soru || s.s;
    return { kat: s.kat, soru: tekrarlar[Il.yanlisAnahtar(s)] > 1 ? kok + ' [' + s.id + ']' : kok };
  }
  function defterde(s, kume) {
    return !!(kume[Il.yanlisAnahtar(kimlik(s))] || kume[Il.yanlisAnahtar(s)]);
  }
  function kaydet(s, dogru) {
    var k = kimlik(s);
    if (!dogru) return Il.yanlisEkle(k);
    Il.yanlisCoz(k);
    if (k.soru !== (s.soru || s.s)) Il.yanlisCoz(s);
  }
  function etiketler() {
    var veri = Y.Depo.oku(ANAHTAR, null), sonuc = Object.create(null);
    if (!veri || typeof veri !== 'object') return sonuc;
    (window.SORULAR || []).forEach(function (s) {
      var etiket = veri[s.id];
      if (typeof etiket === 'string' && Object.hasOwn(nedenler, etiket)) sonuc[s.id] = etiket;
    });
    return sonuc;
  }

  function konuLink(s) {
    if (!konuAdi[s.konu]) return '';
    return '<a class="analiz-konu" href="konu/' + encodeURIComponent(s.konu) + '.html">' +
      kacar(konuAdi[s.konu]) + '</a>';
  }
  function defterCiz() {
    var kutu = el('defterAnaliz');
    if (!kutu) return;
    var kume = Il.yanlisAnahtarlari(), kayitlar = etiketler();
    var liste = window.SORULAR.filter(function (s) { return defterde(s, kume); });
    if (!liste.length) { kutu.innerHTML = ''; return; }
    var gruplar = new Map(), sayilar = new Map(), belirsiz = false;
    liste.forEach(function (s) {
      var k = s.kat + '|' + s.konu;
      if (!gruplar.has(k)) gruplar.set(k, { soru: s, adet: 0 });
      gruplar.get(k).adet++;
      var neden = kayitlar[s.id];
      if (neden) sayilar.set(neden, (sayilar.get(neden) || 0) + 1);
      if (tekrarlar[Il.yanlisAnahtar(s)] > 1 && kume[Il.yanlisAnahtar(s)]) belirsiz = true;
    });
    var html = '<h2>Yanlış defterin</h2><div class="card analiz-defter">' +
      '<p>İki farklı günde doğru yanıtladığın soru defterden çıkar.</p>';
    if (belirsiz) html += '<p class="muted small">Bazı eski kayıtlar aynı soru köküne sahip. İlgili bütün parçalar çalışma listesine alındı.</p>';
    if (sayilar.size) {
      html += '<h3>İşaretlediğin nedenler</h3><div class="analiz-nedenler">' +
        Array.from(sayilar).sort(function (a, b) { return b[1] - a[1]; }).map(function (cift) {
          return '<a href="quiz.html?kategori=__yanlis&amp;neden=' + cift[0] + '&amp;adet=0&amp;basla=1">' +
            kacar(nedenler[cift[0]][0]) + ' · ' + cift[1] + '</a>';
        }).join('') + '</div>';
    }
    kutu.innerHTML = html + '<h3>Konuya göre çalış</h3>' +
      Array.from(gruplar.values()).sort(function (a,b) { return b.adet - a.adet; }).map(function (g) {
        var s = g.soru;
        return '<div class="analiz-satir"><div><b>' + kacar(s.kat) + '</b>' + konuLink(s) + '</div>' +
          '<a class="btn sm ghost" href="quiz.html?kategori=__yanlis&amp;konu=' + encodeURIComponent(s.konu) +
          '&amp;tur=' + encodeURIComponent(s.kat) + '&amp;adet=0&amp;basla=1">' + g.adet + ' soru çöz</a></div>';
      }).join('') + '</div>';
  }

  function geribildirim(s) {
    var yanlis = s.cevap != null && s.cevap !== s.dogruIndex;
    return '<div class="analiz-eylem" data-soru-id="' + kacar(s.id) + '">' +
      (yanlis ? '<label>Burada ne zorladı?<select data-neden><option value="">Neden seç (isteğe bağlı)</option>' +
        Object.keys(nedenler).map(function (key) {
          return '<option value="' + key + '">' + kacar(nedenler[key][0]) + '</option>';
        }).join('') + '</select></label>' : '') +
      '<button type="button" class="btn ghost sm" data-ogretmen>Öğretmene sor</button>' +
      (yanlis ? '<span class="small muted" data-ipucu role="status"></span>' : '') + '</div>';
  }
  function geribildirimBagla(kutu, test) {
    var kayitlar = etiketler();
    var sorular = new Map(test.map(function (s) { return [s.id, s]; }));
    kutu.querySelectorAll('[data-soru-id]').forEach(function (satir) {
      var s = sorular.get(satir.dataset.soruId);
      if (!s) return;
      var sec = satir.querySelector('[data-neden]'), ogretmen = satir.querySelector('[data-ogretmen]');
      ogretmen.onclick = function () {
        if (!window.YdsOgretmen || typeof window.YdsOgretmen.ac !== 'function') {
          ogretmen.textContent = 'Öğretmen şu anda kullanılamıyor';
          return;
        }
        window.YdsOgretmen.ac({ soru: s.soru, metin: s.metin || '', kat: s.kat, konu: s.konu,
          secenekler: s.secenekler.slice(), dogru: s.secenekler[s.dogruIndex], cevap: s.secenekler[s.cevap] || '',
          aciklama: String(s.ac || '').replace(/<[^>]*>/g, '') });
      };
      if (!sec) return;
      var ipucu = satir.querySelector('[data-ipucu]');
      function ipucuYaz() { ipucu.textContent = sec.value ? nedenler[sec.value][1] : ''; }
      sec.value = kayitlar[s.id] || '';
      ipucuYaz();
      sec.onchange = function () {
        var etiket = etiketler();
        if (sec.value) etiket[s.id] = sec.value;
        else delete etiket[s.id];
        ipucuYaz();
        if (!Y.Depo.yaz(ANAHTAR, etiket)) ipucu.textContent += ' Seçimin bu cihaza kaydedilemedi.';
        else ipucu.textContent += sec.value ? ' Bu cihazda kaydedildi.' : 'Neden kaldırıldı.';
      };
    });
  }

  function dagilim(sorular) {
    var gruplar = new Map();
    sorular.forEach(function (s) {
      if (!gruplar.has(s.kat)) gruplar.set(s.kat, { kat: s.kat, n: 0, bos: 0, yanlis: 0, sure: 0, gorulen: 0 });
      var g = gruplar.get(s.kat);
      g.n++;
      if (s.cevap == null) g.bos++;
      else if (s.cevap !== s.dogruIndex) g.yanlis++;
      g.sure += s.sureMs || 0;
      if (s.sureMs > 0) g.gorulen++;
    });
    return Array.from(gruplar.values()).sort(function (a,b) { return b.yanlis - a.yanlis || b.bos - a.bos; });
  }

  function sonuc(test, sinav) {
    var kutu = el('tempoSonuc'), gruplar = dagilim(test);
    if (!gruplar.length) { kutu.innerHTML = ''; return; }
    var sureler = test.filter(function(s) { return s.sureMs > 0; });
    var toplam = sureler.reduce(function (sum, s) { return sum + s.sureMs; }, 0);
    var yavas = sureler.slice().sort(function (a,b) { return b.sureMs - a.sureMs; })[0];
    var hatali = test.filter(function(s) { return s.cevap != null && s.cevap !== s.dogruIndex; });
    var odak = gruplar[0], yanlisVar = hatali.length > 0;
    var baslik = yanlisVar ? kacar(odak.kat) + ' sorularını tekrar et' : (odak.bos ? 'Boş sorularına dön' : 'Tüm yanıtların doğru');
    var html = '<h2>Bu turun analizi</h2><div class="card analiz-ozet"><div class="analiz-satir"><div><h3>' + baslik + '</h3>';
    if (yanlisVar) {
      var adet = Math.min(odak.yanlis, 10);
      html += '<span class="muted">Bu kategoride ' + odak.n + ' sorudan ' + odak.yanlis + ' tanesini yanlış yanıtladın.</span></div>' +
        '<a class="btn sm" href="quiz.html?kategori=__yanlis&amp;tur=' + encodeURIComponent(odak.kat) +
        '&amp;adet=' + adet + '&amp;basla=1">Defterden ' + adet + ' soru çöz</a>';
    } else {
      html += '</div>';
    }
    html += '</div><p class="muted small">Sorularda toplam ' + zaman(toplam) + ' geçirdin.' +
      (yavas ? ' En uzun süre ' + (test.indexOf(yavas)+1) + '. soruda (' + zaman(yavas.sureMs) + ').' : '') +
      (sinav ? ' Bu ölçümde yalnızca görünür sekmede geçen süre sayılır. Sınav sayacı arka planda da çalışır.' :
        ' Açıklamayı okurken ve sekme arka plandayken geçen süre dahil değil.') + '</p>';
    if (sinav) {
      var asim = sureler.reduce(function (sum, s) { return sum + Math.max(0, s.sureMs - 135000); }, 0);
      var bos = test.filter(function (s) { return s.cevap === null; }).length;
      if (asim >= 1000 && bos) {
        html += '<p class="analiz-tavsiye">' + bos + ' soru boş kaldı. Bazı sorularda 2 dakika 15 saniyelik ortalama süreyi toplam ' +
          zaman(asim) + ' aştın. Sonraki denemede takıldığın soruları işaretleyip ikinci tura bırakmayı dene.</p>';
      }
    }
    var maxOrt = Math.max(1, ...gruplar.map(function(g) { return g.sure / (g.gorulen || 1); }));
    html += '<h3>Görüntülenen soru başına süre</h3>';
    kutu.innerHTML = html + gruplar.map(function (g) {
      var ort = g.sure / (g.gorulen || 1);
      return '<div class="analiz-kategori"><div><b>' + kacar(g.kat) + '</b><small class="muted">' +
        (g.n - g.bos - g.yanlis) + ' doğru · ' + g.yanlis + ' yanlış · ' + g.bos + ' boş</small></div>' +
        '<div class="karne-cubuk"><i style="width:' + Math.round(100*ort/maxOrt) + '%;background:var(--accent)"></i></div>' +
        '<b>' + (g.gorulen ? zaman(ort) : '—') + '</b></div>';
    }).join('') + '</div>';
    geribildirimBagla(el('sInceleme'), test);
    if (sinav) filtreler(test);
  }

  function filtreler(test) {
    var alan = el('incelemeFiltre'), satirlar = el('sInceleme').querySelectorAll('.review-item');
    var kategori = el('incelemeKategori');
    kategori.innerHTML = '<option value="">Tüm türler</option>' + Array.from(new Set(test.map(function (s) { return s.kat; })))
      .map(function (kat) { return '<option value="' + kacar(kat) + '">' + kacar(kat) + '</option>'; }).join('');
    function dahil(s) { return !kategori.value || s.kat === kategori.value; }
    alan.innerHTML = '';
    var secimler = [
      ['Tümü', function () { return true; }],
      ['Yanlış', function (s) { return s.cevap !== null && s.cevap !== s.dogruIndex; }],
      ['Boş', function (s) { return s.cevap === null; }],
      ['İşaretli', function (s) { return s.isaret; }],
      ['2:15 üzeri', function (s) { return s.sureMs > 135000; }]
    ];
    var butonlar = secimler.map(function (cift) {
      var btn = document.createElement('button');
      btn.className = 'btn sm ghost';
      btn.type = 'button';
      btn.onclick = function () {
        butonlar.forEach(function (b) { b.setAttribute('aria-pressed', String(btn === b)); });
        satirlar.forEach(function (satir, j) { satir.hidden = !dahil(test[j]) || !cift[1](test[j]); });
      };
      alan.appendChild(btn);
      return btn;
    });
    kategori.onchange = function () {
      var grup = test.filter(dahil);
      butonlar.forEach(function (btn, i) {
        var n = grup.filter(secimler[i][1]).length;
        btn.disabled = !n;
        btn.textContent = secimler[i][0] + ' · ' + n;
      });
      butonlar[0].onclick();
    };
    kategori.onchange();
  }

  Y.Analiz = { izle: izle, guncelle: guncelle, zaman: zaman, kaydet: kaydet, defterde: defterde,
    etiketler: etiketler, defterCiz: defterCiz, geribildirim: geribildirim,
    geribildirimBagla: geribildirimBagla, sonuc: sonuc, dagilim: dagilim, konuLink: konuLink };
})();
