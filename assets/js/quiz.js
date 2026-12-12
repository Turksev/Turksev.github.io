/* ============================================================
   Quiz sayfası: soru seçimi, anlık geri bildirim, sonuç ekranı
   ============================================================ */

(function () {
  'use strict';

  function kullanimOlay(id) {
    try { if (window.YDS.Kullanim) window.YDS.Kullanim.olay(id); } catch (e) { /* Ölçüm çalışmayı engellemez. */ }
  }

  var Depo = window.YDS.Depo;
  var karistir = window.YDS.karistir;
  var kacar = window.YDS.kacar;
  var Il = window.YDS.Ilerleme;
  var Analiz = window.YDS.Analiz;
  var url = new URLSearchParams(location.search);
  var planli = url.get('plan') === '1', odak = null;

  var REKOR_ANAHTAR = 'yds-rekor';
  var HAVUZ = window.SORULAR || [];
  var PARCALAR = window.PARCALAR || {};
  var HARF = ['A', 'B', 'C', 'D', 'E'];

  /* Sorunun uzun metni: ya soruya gömülü (cloze) ya da parça tablosunda (okuma). */
  function soruMetni(s) {
    return s.metin || (s.pid ? PARCALAR[s.pid] : '') || '';
  }

  var $ = function (id) { return document.getElementById(id); };

  var test = [];        // bu turdaki sorular
  var sira = 0;         // kaçıncı soru
  var dogru = 0;
  var cevaplandi = false;
  var yanlislar = [];
  var kullanimTamamlandi = false;

  /* ---------- kurulum ---------- */

  function kategorileriDoldur() {
    var sel = $('kategori');
    var gorulen = [];
    HAVUZ.forEach(function (s) {
      if (gorulen.indexOf(s.kat) === -1) gorulen.push(s.kat);
    });
    gorulen.forEach(function (k) {
      var sayi = HAVUZ.filter(function (s) { return s.kat === k; }).length;
      var o = document.createElement('option');
      o.value = k;
      o.textContent = k + ' (' + sayi + ')';
      sel.appendChild(o);
    });

    var y = document.createElement('option');
    y.value = '__yanlis';
    y.id = 'secYanlis';
    sel.appendChild(y);
    yanlisSecenegiGuncelle();
  }

  function yanlisSecenegiGuncelle() {
    var o = $('secYanlis');
    if (!o) return;
    var n = havuzSecSayisi('__yanlis');
    o.textContent = 'Yanlış defterim (' + n + ')';
    o.disabled = n === 0;
  }

  function havuzSecSayisi(kat) {
    if (kat === '__yanlis') {
      var defterde = Il.yanlisAnahtarlari();
      return HAVUZ.filter(function (s) { return Analiz.defterde(s, defterde); }).length;
    }
    return kat ? HAVUZ.filter(function (s) { return s.kat === kat; }).length : HAVUZ.length;
  }

  function havuzBilgisiniGuncelle() {
    var kat = $('kategori').value;
    var n = havuzSec().length;
    $('basla').disabled = !n;
    $('havuzBilgi').textContent = kat === '__yanlis'
      ? (odak ? 'Seçtiğin grupta ' : 'Defterinde ') + n + ' soru var. İki farklı günde doğru çözünce defterden düşer.'
      : 'Bu seçimde ' + n + ' soru var. Sorular ve şıklar her turda karıştırılır.';
  }

  function rekoruGoster() {
    var r = Depo.oku(REKOR_ANAHTAR, null);
    var parcalar = [];
    if (r && r.yuzde != null) {
      parcalar.push('En iyi sonucun: %' + r.yuzde + ' (' + r.dogru + '/' + r.toplam + ')');
    }
    var zayif = Il.kategoriOzet().filter(function (k) { return k.toplam >= 3; })[0];
    if (zayif) {
      // Kategori adı yedekten içe aktarılmış olabilir: ham HTML olarak basılmaz.
      parcalar.push('En zayıf kategorin: ' + kacar(zayif.kat) + ' (%' + zayif.yuzde + ')');
    }
    $('rekor').innerHTML = parcalar.join(' &nbsp;·&nbsp; ');
  }

  /* ---------- test hazırlama ---------- */

  function havuzSec() {
    var kat = $('kategori').value;

    if (kat === '__yanlis') {
      var defterde = Il.yanlisAnahtarlari();
      var nedenler = odak && odak.neden ? Analiz.etiketler() : {};
      return HAVUZ.filter(function (s) {
        return Analiz.defterde(s, defterde) && (!odak ||
          ((!odak.tur || odak.tur === s.kat) && (!odak.konu || odak.konu === s.konu) &&
           (!odak.neden || odak.neden === nedenler[s.id])));
      });
    }
    return kat ? HAVUZ.filter(function (s) { return s.kat === kat; }) : HAVUZ.slice();
  }

  function testHazirla() {
    var adet = parseInt($('adet').value, 10);

    var secilen = karistir(havuzSec());
    if (adet > 0) secilen = secilen.slice(0, adet);

    // Şıkları karıştır, doğru cevabın yeni yerini takip et.
    test = secilen.map(function (s) {
      var esli = s.se.map(function (metin, i) { return { metin: metin, dogruMu: i === s.d }; });
      esli = karistir(esli);
      return {
        id: s.id,
        kat: s.kat,
        konu: s.konu,
        kaynak: s.kaynak,
        metin: soruMetni(s),
        soru: s.s,
        ac: s.ac,
        secenekler: esli.map(function (x) { return x.metin; }),
        dogruIndex: esli.findIndex(function (x) { return x.dogruMu; })
      };
    });

    sira = 0; dogru = 0; yanlislar = [];
    kullanimTamamlandi = false;
  }

  /* ---------- soru gösterimi ---------- */

  function bosluklu(metin) {
    return kacar(metin).replace(/----/g, '<span class="blank">----</span>');
  }

  function soruyuGoster() {
    var s = test[sira];
    Analiz.izle(s);
    cevaplandi = false;

    $('qKat').textContent = s.kat;
    $('qSayac').textContent = (sira + 1) + ' / ' + test.length;
    $('qBar').style.width = (sira / test.length * 100) + '%';
    var ilerleme = $('qBar').parentNode;
    ilerleme.setAttribute('aria-valuenow', String(sira));
    ilerleme.setAttribute('aria-valuemax', String(test.length));
    ilerleme.setAttribute('aria-valuetext', sira + ' / ' + test.length + ' soru tamamlandı');

    var elMetin = $('qMetin');
    if (s.metin) {
      elMetin.innerHTML = bosluklu(s.metin);
      elMetin.setAttribute('lang', 'en');
      elMetin.hidden = false;
    } else {
      elMetin.hidden = true;
    }

    $('qText').innerHTML = bosluklu(s.soru);
    $('qText').setAttribute('lang', 'en');

    $('qSecenekler').innerHTML = s.secenekler.map(function (se, i) {
      return '<button class="opt" type="button" data-i="' + i + '">' +
               '<span class="key">' + HARF[i] + '</span>' +
               '<span lang="en">' + kacar(se) + '</span>' +
             '</button>';
    }).join('');

    $('qAcik').hidden = true;
    $('qGeriBildirim').replaceChildren();
    $('ileri').disabled = true;
    $('ileri').textContent = (sira === test.length - 1) ? 'Sonucu gör' : 'Sonraki soru';
  }

  function cevapla(secim) {
    if (cevaplandi) return;
    Analiz.izle(null);
    cevaplandi = true;

    var s = test[sira];
    s.cevap = secim;
    var butonlar = $('qSecenekler').querySelectorAll('.opt');

    butonlar.forEach(function (b, i) {
      b.disabled = true;
      if (i === s.dogruIndex) b.classList.add('correct');
      else if (i === secim) b.classList.add('wrong');
    });

    var dogruMu = secim === s.dogruIndex;
    Il.kategoriKaydet(s.kat, dogruMu, s.id);
    Analiz.kaydet(s, dogruMu);

    if (dogruMu) {
      dogru++;
    } else {
      yanlislar.push(s);
    }

    var kutu = $('qAcik');
    kutu.innerHTML = (secim === s.dogruIndex ? '<b>Doğru.</b> ' : '<b>Doğru cevap: ' +
      kacar(s.secenekler[s.dogruIndex]) + '</b><br>') + s.ac;
    kutu.hidden = false;
    var ek = $('qGeriBildirim');
    ek.innerHTML = '<div class="analiz-satir"><span class="muted small">Çözüm süren ' +
      Analiz.zaman(s.sureMs) + '</span>' + Analiz.konuLink(s) + '</div>' + Analiz.geribildirim(s);
    Analiz.geribildirimBagla(ek, [s]);

    $('ileri').disabled = false;
    $('ileri').focus();
  }

  function ilerle() {
    if (sira < test.length - 1) {
      sira++;
      soruyuGoster();
      $('qText').focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: window.YDS.hareket() });
    } else {
      sonucuGoster();
    }
  }

  /* ---------- sonuç ---------- */

  function sonucuGoster() {
    var cozulen = dogru + yanlislar.length;
    if (!cozulen || kullanimTamamlandi) return;
    kullanimTamamlandi = true;
    kullanimOlay('quiz-bitir');
    var yuzde = cozulen ? Math.round(dogru / cozulen * 100) : 0;

    $('test').hidden = true;
    $('sonuc').hidden = false;
    $('sYuzde').textContent = '%' + yuzde;
    $('sOzet').textContent = cozulen + ' soruda ' + dogru + ' doğru, ' + yanlislar.length + ' yanlış.';

    Il.sonucEkle({ dogru: dogru, toplam: cozulen, yuzde: yuzde, mod: 'alistirma' });
    kategoriKarnesiCiz();
    yanlisSecenegiGuncelle();

    var inceleme = $('sInceleme');
    if (!yanlislar.length) {
      inceleme.innerHTML = '<p class="center muted" style="margin:0">Hiç yanlışın yok. 👏</p>';
    } else {
      inceleme.innerHTML = yanlislar.map(function (y) {
        return '<div class="review-item">' +
          '<span class="badge">' + kacar(y.kat) + '</span>' +
          '<p class="q" style="margin:8px 0 6px">' + bosluklu(y.soru) + '</p>' +
          (y.metin ? '<details><summary>Parçayı göster</summary><p lang="en">' + bosluklu(y.metin) + '</p></details>' : '') +
          '<p style="margin:0 0 4px"><span class="badge err">senin cevabın</span> ' + kacar(y.secenekler[y.cevap]) + '</p>' +
          '<p style="margin:0 0 8px"><span class="badge ok">doğru</span> ' + kacar(y.secenekler[y.dogruIndex]) + '</p>' +
          '<p class="muted" style="margin:0">' + y.ac + '</p>' +
          '<div class="analiz-satir">' + Analiz.konuLink(y) + '<span class="badge">' + Analiz.zaman(y.sureMs) +
          ' · ' + kacar(window.YDS.SoruKonu.kaynakEtiketi(y)) + '</span></div>' + Analiz.geribildirim(y) +
        '</div>';
      }).join('');
    }

    if (window.YDS.Analiz) {
      Analiz.izle(null);
      Analiz.sonuc(test.slice(0, cozulen), false);
      $('sonucPlan').hidden = !planli;
      if (planli && cozulen === test.length && cozulen) {
        window.YDS.Plan?.tamamla($('kategori').value === '__yanlis' ? 'yanlis' : 'soru');
      }
    }
    var rekor = Depo.oku(REKOR_ANAHTAR, null);
    if (!rekor || yuzde > rekor.yuzde) {
      Depo.yaz(REKOR_ANAHTAR, { yuzde: yuzde, dogru: dogru, toplam: cozulen });
    }
    rekoruGoster();
    window.scrollTo({ top: 0, behavior: window.YDS.hareket() });
  }

  /* Tüm zamanların kategori başarısı — sonuç ekranında gösterilir. */
  function kategoriKarnesiCiz() {
    var kutu = $('sKarne');
    if (!kutu) return;
    var ozet = Il.kategoriOzet().filter(function (k) { return k.toplam > 0; });
    if (!ozet.length) { kutu.innerHTML = ''; return; }

    kutu.innerHTML = '<h2 style="margin-top:34px">Kategori karnen</h2>' +
      '<p class="small muted" style="margin-top:-6px">Son çözdüğün farklı sorulara göre; en zayıf kategori üstte.</p>' +
      '<div class="card">' + ozet.map(function (k) {
        var renk = k.yuzde >= 75 ? 'var(--ok)' : (k.yuzde >= 50 ? 'var(--warn)' : 'var(--err)');
        return '<div class="karne-satir">' +
            '<span class="karne-ad">' + kacar(k.kat) + '</span>' +
            '<span class="karne-cubuk"><i style="width:' + k.yuzde + '%;background:' + renk + '"></i></span>' +
            '<span class="karne-sayi">%' + k.yuzde + ' <span class="muted">(' + k.dogru + '/' + k.toplam + ' · ' + k.kapsam + ')</span></span>' +
          '</div>';
      }).join('') + '</div>';
  }

  function basaDon() {
    Analiz.izle(null);
    planli = false;
    odak = null;
    $('sonuc').hidden = true;
    $('test').hidden = true;
    $('kurulum').hidden = false;
    rekoruGoster();
    yanlisSecenegiGuncelle();
    if ($('kategori').value === '__yanlis' && $('secYanlis').disabled) $('kategori').value = '';
    $('soruUyari').hidden = true;
    Analiz.defterCiz();
    havuzBilgisiniGuncelle();
    window.scrollTo({ top: 0, behavior: window.YDS.hareket() });
  }

  /* ---------- olaylar ---------- */

  function secimDegisti() {
    odak = null;
    planli = false;
    $('soruUyari').hidden = true;
    havuzBilgisiniGuncelle();
  }
  $('kategori').addEventListener('change', secimDegisti);
  $('adet').addEventListener('change', secimDegisti);

  $('basla').addEventListener('click', function () {
    testHazirla();
    if (!test.length) { alert('Bu kategoride soru bulunamadı.'); return; }
    kullanimOlay('quiz-baslat');
    $('kurulum').hidden = true;
    $('sonuc').hidden = true;
    $('test').hidden = false;
    soruyuGoster();
    $('qText').focus();
  });

  $('qSecenekler').addEventListener('click', function (e) {
    var btn = e.target.closest('.opt');
    if (!btn) return;
    cevapla(parseInt(btn.getAttribute('data-i'), 10));
  });

  $('ileri').addEventListener('click', ilerle);

  $('bitir').addEventListener('click', function () {
    if (!dogru && !yanlislar.length) { basaDon(); return; }
    if (confirm('Alıştırmayı burada bitirip sonucu görmek istiyor musun?')) sonucuGoster();
  });

  $('tekrar').addEventListener('click', basaDon);

  document.addEventListener('keydown', function (e) {
    if ($('test').hidden || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;   // Ctrl+A gibi kısayolları bozma
    if (document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;

    if (e.key === 'Enter') {
      if (e.target.closest('a,button,summary') && e.target !== $('ileri')) return;
      if (!$('ileri').disabled) { e.preventDefault(); ilerle(); }
      return;
    }

    var i = -1;
    if (/^[1-5]$/.test(e.key)) i = parseInt(e.key, 10) - 1;
    else {
      var h = HARF.indexOf(e.key.toUpperCase());
      if (h !== -1) i = h;
    }
    if (i >= 0 && i < test[sira].secenekler.length) {
      e.preventDefault();
      cevapla(i);
    }
  });

  /* ---------- başlat ---------- */
  function baglantidanBasla() {
    var kat = url.get('kategori') || '', adet = url.get('adet');
    if (planli) $('kurulumPlan').hidden = false;
    var gecerli = !kat || kat === '__yanlis' || HAVUZ.some(function (s) { return s.kat === kat; });
    if (!gecerli || (adet !== null && (!/^\d{1,3}$/.test(adet) || Number(adet) > HAVUZ.length))) {
      $('soruUyari').textContent = 'Bağlantıdaki seçimi bulamadık. Yeni bir çalışma seçebilirsin.';
      $('soruUyari').hidden = false;
      planli = false;
      return;
    }
    if (kat === '__yanlis' && (url.has('tur') || url.has('konu') || url.has('neden'))) {
      odak = { tur: url.get('tur'), konu: url.get('konu'), neden: url.get('neden') };
    }
    $('kategori').value = kat;
    if (adet !== null) {
      var deger = String(Number(adet));
      if (!Array.from($('adet').options).some(function (o) { return o.value === deger; })) {
        $('adet').add(new Option(deger + ' soru', deger));
      }
      $('adet').value = deger;
    }
    if (!havuzSec().length) {
      $('soruUyari').textContent = 'Bu grupta çözülecek soru kalmadı. Yeni bir kategori seçebilirsin.';
      $('soruUyari').hidden = false;
      $('kategori').value = '';
      odak = null;
      planli = false;
      return;
    }
    havuzBilgisiniGuncelle();
    if (url.get('basla') === '1') $('basla').click();
  }
  kategorileriDoldur();
  havuzBilgisiniGuncelle();
  rekoruGoster();
  Analiz.defterCiz();
  baglantidanBasla();
  function defteriTazele() {
    if ($('kurulum').hidden) return;
    yanlisSecenegiGuncelle();
    havuzBilgisiniGuncelle();
    rekoruGoster();
    Analiz.defterCiz();
  }
  window.addEventListener('yds-depo-degisti', function (e) {
    var alanlar = e.detail && e.detail.anahtarlar;
    if (!alanlar || alanlar.includes('yds-yanlis') || alanlar.includes('yds-kategori')) defteriTazele();
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) defteriTazele(); });
})();
