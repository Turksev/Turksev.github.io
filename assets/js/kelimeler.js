/* ============================================================
   Kelime sayfası — katman seçimi, aralıklı tekrar (Leitner),
   arama/filtre, kart modu, ipucu ve sesli okuma

   Dizin her zaman bellektedir; örnek cümleler yalnız
   seçili katmanlar için indirilir. Bu yüzden liste ve deste hep
   "seçili katmanlar" üzerinde çalışır.
   ============================================================ */

(function () {
  'use strict';

  function kullanimOlay(id) {
    try { if (window.YDS.Kullanim) window.YDS.Kullanim.olay(id); } catch (e) { /* Ölçüm çalışmayı engellemez. */ }
  }

  var Depo = window.YDS.Depo;
  var sadelestir = window.YDS.sadelestir;
  var kacar = window.YDS.kacar;
  var yildiz = window.YDS.yildiz;
  var karistir = window.YDS.karistir;
  var Il = window.YDS.Ilerleme;
  var Veri = window.YDS.Veri;
  var Favoriler = window.YDS.Favoriler;
  var ILERLEME_TURU = 'kelime';

  var KATMAN_ANAHTAR = 'yds-katmanlar';
  var SAYFA_BOYU = 20;                 // telefonda aşırı uzun sayfa oluşturmadan parça parça göster

  var DIZIN = Veri.dizin;
  var seciliKutu = null;          // kutu süzgeci: null | 0..5
  var secili = Veri.seciliKatmanlar();
  // Aile üyeleri 6'dan 7'ye taşındı (Geniş+ araya girdi); eski seçimi bir kez taşı.
  if (!Depo.oku('yds-katman7', false)) {
    Depo.yaz(KATMAN_ANAHTAR, secili);
    Depo.yaz('yds-katman7', true);
  }

  var havuz = [];          // seçili katmanlardaki kelimeler (dizin kaydı)
  var suzulmus = [];
  var gosterilen = SAYFA_BOYU;
  var kartIndex = 0;
  var kartAcik = false;
  var kartModu = false;
  var desteModu = false;
  var planOturumu = null;
  var yuklemeNo = 0;
  var katmanHazir = false;
  var kartHareketi = null;
  var ipucuAcik = false;
  var kartOrnekKelime = null;
  var kartOrnekleri = [];
  var kartDigerKelime = null, kartDigerHtml = '';
  // Çevrilmeden önce anlamı sözlük panelinde görülen ve henüz yanıtlanmamış
  // kartlar. "Bildim" bu kartlarda ipucuyla sayılır (sozluk.js): anlamı görmek cevabı
  // görmektir. Cümle ipucusu (💡) sayılmaz: kelimeyi boşluk bırakır, yalnız bağlam verir;
  // anlamı yine kullanıcı hatırlar. Her kart ayrı tutulur, yeni bakış öncekini silmez.
  var sozlukBakilan = Object.create(null);

  var $ = function (id) { return document.getElementById(id); };
  var elAra = $('ara'), elTip = $('tip'), elDurum = $('durum');
  var elListe = $('liste'), elSayac = $('sayac'), elBos = $('bos');
  var elKartAlan = $('kartAlan'), elKart = $('kart');
  // Deste çalışırken liste filtresi gizlenir: filtreye yazmak desteyi dağıtırdı.
  // Kelimeye bakmak için bağımsız sözlük paneli kullanılır.
  var filtreEtiketleri = [elAra, elTip, elDurum].map(function (el) { return el.closest('label'); })
    .filter(Boolean);

  var KUTU_ADI = ['hiç çalışılmadı', '1. kutu', '2. kutu', '3. kutu', '4. kutu', '5. kutu (öğrenildi)'];

  /* Olumsuz karşılık: sufficient → insufficient. Veri data/olumsuzlar.js'de. */
  function olumsuzSatiri(en) {
    var liste = (window.OLUMSUZLAR || {})[en];
    if (!liste || !liste.length) return '';
    return '<div class="olumsuz">⊘ Olumsuzu: ' + liste.map(function (o) {
      return '<b lang="en">' + kacar(o.f) + '</b> — ' + kacar(o.tr);
    }).join(' · ') + '</div>';
  }

  /* ---------- katman seçici ---------- */

  function katmanlariCiz() {
    var sayilar = Veri.katmanSayilari();
    // Henüz içeriği olmayan katmanı seçim arayüzünde göstermeyelim. Kayıtlı
    // seçime dokunulmaz; katman ileride dolduğunda yeniden görünür olur.
    $('katmanlar').innerHTML = Veri.KATMANLAR.filter(function (k) {
      return sayilar[k] > 0;
    }).map(function (k) {
      var acik = secili.indexOf(k) !== -1;
      // Puan aralığı hem baloncukta (data-puan, fare/klavye) hem de title'da
      // durur; dokunmatik cihazda uzun basış aynı metni gösterir.
      var puan = Veri.katmanPuanMetni(k);
      return '<button type="button" class="katman' + (acik ? ' acik' : '') + '" data-k="' + k + '"' +
        ' data-puan="' + kacar(puan) + '"' +
        ' title="' + kacar(puan + ' — ' + Veri.KATMAN_ACIKLAMA[k]) + '" aria-pressed="' + (acik ? 'true' : 'false') + '">' +
          '<b>' + Veri.KATMAN_ADI[k] + '</b>' +
          '<i>' + sayilar[k] + ' kelime</i>' +
          '<span class="onay">' + (acik ? '✓' : '+') + '</span>' +
        '</button>';
    }).join('');

    var toplam = secili.reduce(function (t, k) { return t + sayilar[k]; }, 0);
    $('katmanBilgi').textContent = secili.length
      ? toplam + ' kelime seçili'
      : 'Hiç katman seçili değil';
  }

  function katmanlariUygula() {
    var istek = ++yuklemeNo;
    katmanHazir = false;
    $('desteBasla').disabled = true;
    $('devamEt').hidden = $('testBasla').hidden = $('katmanTekrar').hidden = true;
    $('desteBilgi').textContent = 'Kartlar hazırlanıyor…';
    Depo.yaz(KATMAN_ANAHTAR, secili);
    katmanlariCiz();
    elSayac.textContent = 'Katmanlar yükleniyor…';

    return Veri.katmanlariYukle(secili).then(function () {
      if (istek !== yuklemeNo) return false;
      katmanHazir = true;
      havuz = DIZIN.filter(function (d) { return secili.indexOf(d.k) !== -1; });
      // Açık deste eski havuzdan kurulmuştu: liste yeniden süzülünce deste sayılmaz.
      desteModu = false;
      desteyiCiz();
      filtrele();
      return true;
    }).catch(function (e) {
      if (istek !== yuklemeNo) return false;
      katmanHazir = false;
      $('desteBasla').disabled = true;
      $('katmanTekrar').hidden = false;
      $('desteBilgi').textContent = 'Kartlar yüklenemedi. Bağlantını kontrol edip yeniden dene.';
      elSayac.textContent = 'Katman yüklenemedi: ' + e.message;
      return false;
    });
  }
  $('katmanTekrar').addEventListener('click', function () { katmanlariUygula().then(dogrudanBaslat); });

  /* ---------- bugünün destesi ---------- */

  function desteyiCiz() {
    if (!katmanHazir) return;
    var o = Il.leitnerOzet(havuz.map(function (d) { return { en: d.e }; }), ILERLEME_TURU);

    $('desteBilgi').textContent = havuz.length
      ? 'Seçili katmanlar: ' + o.calisilan + '/' + havuz.length + ' kelimeye başlandı · ' + o.ogrenilen + ' öğrenildi'
      : 'Önce bir katman seç';

    // Çubuk genel ilerlemeyi gösterir: öğrenilen / seçili havuz
    $('desteBar').style.width = (havuz.length ? o.ogrenilen / havuz.length * 100 : 0) + '%';
    var ilerleme = $('desteIlerleme');
    ilerleme.setAttribute('aria-valuemax', String(Math.max(1, havuz.length)));
    ilerleme.setAttribute('aria-valuenow', String(o.ogrenilen));
    ilerleme.setAttribute('aria-valuetext', havuz.length
      ? o.ogrenilen + ' / ' + havuz.length + ' kelime öğrenildi'
      : 'Henüz bir katman seçilmedi');

    // Kutular tıklanabilir: bir kutuya basınca liste yalnız o kutuyu gösterir.
    $('kutular').innerHTML = [0, 1, 2, 3, 4, 5].map(function (k) {
      var ad = k === 0 ? 'yeni' : (k === 5 ? 'öğrenildi' : k + '. kutu');
      return '<button type="button" class="kutu' + (seciliKutu === k ? ' acik' : '') +
        '" data-k="' + k + '" title="' + (k === 0 ? 'Hiç çalışılmamış kelimeler'
          : (k === 5 ? 'Öğrenilmiş: çalışma destesine yeniden gelmez' : k + '. kutudaki kelimeler')) +
        ' — göstermek için tıkla" aria-pressed="' + (seciliKutu === k ? 'true' : 'false') +
        '" aria-label="' + ad + ', ' + o['k' + k] + ' kelime">' +
        '<b>' + o['k' + k] + '</b><i>' + ad + '</i></button>';
    }).join('');

    $('bekleyenNot').hidden = !o.bekleyen;
    if (o.bekleyen) {
      $('bekleyenNot').innerHTML = '<b>' + o.bekleyen + '</b> tekrar bugünkü sınıra sığmadı, ' +
        'sıradaki günlere kaldı. Daha hızlı eritmek istersen üstteki <b>toplam kart</b> sayısını artır.' +
        (o.bekleyen >= 40 && o.tavan > 0 && Number.isFinite(o.tavan) ? ' <button class="btn ghost sm" type="button" id="yigiiniDagit">Birikmiş tekrarları günlere dağıt</button>' : '');
    }
    $('desteBasla').disabled = o.bugun === 0;
    testDugmesiGuncelle();
    $('desteBasla').textContent = o.bugun === 0
      ? (havuz.length ? (o.tavan === 0 ? 'Deste duraklatıldı' : 'Bugünlük bitti 🎉') : 'Katman seç')
      : 'Bugünü çalış (' + o.bugun + ' kart)';

    // Kota dolduysa ama havuzda yeni kelime kaldıysa devam edebilsin.
    var devam = $('devamEt');
    devam.hidden = !(o.bugun === 0 && o.yeni > 0 && o.hedef > 0 && o.tavan > 0);
    devam.textContent = 'Devam et (' + Math.min(o.yeni, o.hedef) + ' kelime daha aç)';

    // Destenin neyden oluştuğunu açıkça yaz: tekrar ≠ yeni
    var parcalar = [];
    if (o.gosterilecekTekrar) parcalar.push('<b>' + o.gosterilecekTekrar + '</b> tekrar');
    if (o.acilacakYeni) parcalar.push('<b>' + o.acilacakYeni + '</b> yeni kelime');

    var metin;
    if (!havuz.length) {
      metin = '';
    } else if (o.tavan === 0) {
      metin = 'Toplam kart 0: günlük deste duraklatıldı.';
    } else if (o.hedef === 0) {
      metin = 'Yeni kart hedefi 0: yeni kelime açılmaz.' + (o.bugun ? ' Deste: ' + parcalar.join(' + ') + '.' : ' Bugün tekrarı gelen kart yok.');
    } else if (!o.bugun) {
      metin = o.yeni
        ? 'Bugünkü kota doldu (' + o.hedef + ' yeni kelime). Havuzda <b>' + o.yeni +
          '</b> kelime bekliyor — yarın açılır ya da <b>Devam et</b> ile bugün devam edersin.'
        : 'Seçili katmandaki bütün kelimelere başladın. Tekrarlar geldikçe burada görünecek.';
    } else {
      metin = 'Deste: ' + parcalar.join(' + ') + '.';
      if (o.yeni > o.acilacakYeni) {
        metin += ' Havuzda <b>' + o.yeni + '</b> yeni kelime var; günde ' + o.hedef +
          ' yeni kart hedefliyorsun. Toplam kart sınırı ve diğer kart türlerinde açtıkların bugünkü sayıyı azaltabilir.';
      }
    }
    if (o.sonaAtilan) metin += ' Sona attığın <b>' + o.sonaAtilan + '</b> kelime başka kelime kalmayınca gelir.';
    $('desteAciklama').innerHTML = metin;
  }

  /* ---------- günün testi ---------- */

  var Test = window.YDS.KelimeTesti;

  function testDugmesiGuncelle() {
    var b = $('testBasla');
    if (!Test) { b.hidden = true; return; }
    var n = Test.bugunSayisi(havuz);
    b.hidden = n < Test.EN_AZ;
    b.textContent = 'Günün testi (' + Math.min(n, Test.EN_COK) + ' soru)';
  }

  function testiBaslat() {
    if (!Test) return;
    var b = $('testBasla');
    b.disabled = true;
    Test.baslat(havuz, secili, function () { listeyeDon(); }).then(function (r) {
      b.disabled = false;
      if (r.acildi) {
        kartModu = false; desteModu = false;
        elListe.hidden = true; elKartAlan.hidden = true; elBos.hidden = true;
        $('dahaFazla').hidden = true;
        $('testDavet').hidden = true;
        if (window.YDS.Sozluk) window.YDS.Sozluk.denetle();
      } else {
        $('desteAciklama').innerHTML = r.calisilan
          ? 'Bugün çalıştığın ' + r.calisilan + ' kelimeden yalnız ' + r.soru + ' tanesinin test cümlesi hazır; test için en az ' + Test.EN_AZ + ' gerekiyor.'
          : 'Bugün henüz kelime çalışmadın; önce desteyi bitir.';
      }
    }).catch(function () { b.disabled = false; });
  }

  function listeyeDon() {
    $('testDavet').hidden = true;
    filtrele();
    desteyiCiz();
    $('deste').scrollIntoView({ behavior: window.YDS.hareket(), block: 'start' });
  }

  /* ---------- filtreleme ---------- */

  function esles(d, q) {
    return sadelestir(d.e + ' ' + d.t + ' ' + d.y).indexOf(q) !== -1;
  }

  function filtrele(sirala) {
    var q = sadelestir(elAra.value.trim());
    var tp = elTip.value, dr = elDurum.value;

    suzulmus = havuz.filter(function (d) {
      if (tp && d.y.indexOf(tp) === -1) return false;
      var kutu = Il.kutu(d.e, ILERLEME_TURU);
      if (seciliKutu !== null && kutu !== seciliKutu) return false;
      if (dr === 'vadesi' && !Il.vadesiGeldiMi(d.e, ILERLEME_TURU)) return false;
      if (dr === 'yeni' && kutu !== 0) return false;
      if (dr === 'ogrenilen' && kutu < 5) return false;    // mezun olanlar
      if (dr === 'zayif' && !(kutu === 1 || kutu === 2)) return false;
      if (dr === 'sona' && !Il.sonaAtildiMi(d.e, ILERLEME_TURU)) return false;
      if (q && !esles(d, q)) return false;
      return true;
    });

    if (sirala) suzulmus = karistir(suzulmus);
    if (kartIndex >= suzulmus.length) kartIndex = 0;
    gosterilen = SAYFA_BOYU;
    disKatmanUyarisi(q);
    ciz();
  }

  /* Aranan kelime seçili olmayan bir katmandaysa kullanıcıya söyle. */
  function disKatmanUyarisi(q) {
    var kutu = $('disKatman');
    if (!q) { kutu.hidden = true; return; }

    var disarida = DIZIN.filter(function (d) {
      return secili.indexOf(d.k) === -1 && esles(d, q);
    });
    if (!disarida.length) { kutu.hidden = true; return; }

    var katmanlar = [];
    disarida.forEach(function (d) { if (katmanlar.indexOf(d.k) === -1) katmanlar.push(d.k); });
    katmanlar.sort();

    kutu.innerHTML = 'Seçili olmayan katmanlarda <b>' + disarida.length + '</b> eşleşme daha var (' +
      katmanlar.map(function (k) { return Veri.KATMAN_ADI[k]; }).join(', ') + '). ' +
      '<button class="btn ghost sm" type="button" id="disKatmanEkle" style="margin-left:6px">' +
      'O katmanları da aç</button>';
    kutu.hidden = false;

    $('disKatmanEkle').addEventListener('click', function () {
      katmanlar.forEach(function (k) { if (secili.indexOf(k) === -1) secili.push(k); });
      secili.sort();
      katmanlariUygula();
    });
  }

  /* ---------- liste ---------- */

  function kutuRozeti(en) {
    var k = Il.kutu(en, ILERLEME_TURU);
    var sona = Il.sonaAtildiMi(en, ILERLEME_TURU)
      ? '<span class="badge" title="Sona atıldı: başka kelime kalmayınca desteye girer">⏭ sona atıldı</span>' : '';
    if (k === 0) return '<span class="badge">yeni</span>' + sona;
    if (Il.mezunMu(en, ILERLEME_TURU)) return '<span class="badge ok" title="Öğrenildi — çalışma destesine yeniden gelmez">öğrenildi ✓</span>';
    var gun = Il.kalanGun(en, ILERLEME_TURU);
    var sinif = k >= 4 ? 'badge ok' : (k <= 2 ? 'badge warn' : 'badge');
    return '<span class="' + sinif + '">' + k + '. kutu · ' + (gun === 0 ? 'bugün' : gun + ' gün') + '</span>' + sona;
  }

  /* Kullanım kalıpları: kelimenin anlamı değil, nasıl kullanıldığı.
     "comply" için: comply with the rules — kurallara uymak.
     Örnek cümlelerin ÜSTÜNDE, ortalanmış bir şerit olarak durur ("üst"
     sınıfı); arama kartındaki başlıklı bölümde ise sola yaslı kalır. */
  function kaliplar(tam, word, part) {
    if (!tam || !tam.kl || !tam.kl.length) return '';
    if (window.YDS.KalipSunum) return window.YDS.KalipSunum.html(word, tam.kl, { centered: true, part: part });
    if (part === 'secondary') return '';
    return '<div class="kalip ust">' + tam.kl.map(function (k) {
      return '<span><b lang="en">' + kacar(k.en) + '</b><i>' + kacar(k.tr) + '</i></span>';
    }).join('') + '</div>';
  }

  function testRozeti(en) {
    var n = Il.testYanlisSayisi(en, ILERLEME_TURU);
    return n ? '<span class="badge err" title="Günün testinde bilinemedi">testte ✗' + (n > 1 ? ' ×' + n : '') + '</span>' : '';
  }

  function satir(d) {
    var tam = Veri.kayit(d.e);
    var kutu = Il.kutu(d.e, ILERLEME_TURU);
    var anlamlar = tam
      ? tam.a.map(function (a) {
          return '<div class="ex"><b>' + kacar(a.tr) + '</b>' + yildiz(a) +
                 '<i lang="en">' + kacar(a.ex) + '</i>' +
                 '<i class="tr-ex">' + kacar(a.exTr) + '</i></div>';
        }).join('')
      : '<div class="ex"><i>' + kacar(d.t) + '</i></div>';

    // Tam kayıt yüklüyse anlamlar aşağıda kalın olarak zaten yazılıyor;
    // dizindeki kısa anlamı tekrar göstermeyelim.
    var kisaAnlam = tam ? '' : '<div class="tr">' + kacar(d.t) + '</div>';

    return '' +
      '<article class="word' + (kutu >= 5 ? ' known' : '') + '" data-en="' + kacar(d.e) + '">' +
        '<div>' +
          '<div class="en" lang="en">' + kacar(d.e) + '</div>' +
          kisaAnlam +
          '<div class="meta">' +
            '<span class="badge">' + kacar(d.y) + '</span>' +
            '<span class="badge accent">' + Veri.KATMAN_ADI[d.k] + '</span>' +
            (d.p !== undefined ? '<span class="badge" title="YDS öncelik puanı">' + d.p + ' p</span>' : '') +
            kutuRozeti(d.e) +
            testRozeti(d.e) +
            (tam && tam.es ? '<span class="badge" lang="en">≈ ' + kacar(tam.es) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="act">' +
          (Favoriler ? Favoriler.dugmeHtml(d.e) : '') +
          '<button class="star bilgi" type="button" data-ne="bilgi" title="Sınavdaki kullanımı" aria-label="' +
            kacar(d.e) + ' kelimesinin sınavdaki kullanımını göster">ℹ</button>' +
          '<button class="btn ghost sm" type="button" data-ne="calis" aria-label="' + kacar(d.e) +
            ' kelimesini kartta çalış">Kartta çalış</button>' +
          '<button class="star" type="button" data-ne="ses" title="Telaffuzu dinle" aria-label="' +
            kacar(d.e) + ' kelimesinin telaffuzunu dinle">🔊</button>' +
        '</div>' +
        kaliplar(tam, d.e) +
        anlamlar +
        olumsuzSatiri(d.e) +
      '</article>';
  }

  function listeCiz() {
    elListe.innerHTML = suzulmus.slice(0, gosterilen).map(satir).join('');
    var kalan = suzulmus.length - gosterilen;
    var btn = $('dahaFazla');
    btn.hidden = kalan <= 0;
    btn.textContent = 'Daha fazla göster (' + Math.min(kalan, SAYFA_BOYU) + ' / ' + kalan + ' kaldı)';
  }

  /* ---------- sesli okuma ---------- */

  var sesDestegi = 'speechSynthesis' in window;

  function seslendir(metin) {
    if (!sesDestegi) return;
    try {
      window.speechSynthesis.cancel();
      var s = new SpeechSynthesisUtterance(metin);
      s.lang = 'en-GB';
      s.rate = 0.9;
      window.speechSynthesis.speak(s);
    } catch (e) { /* tarayıcı izin vermiyorsa sessizce geç */ }
  }

  /* ---------- ipucu: kelimeyi kendi örnek cümlesinde gizle ---------- */

  function bosluklaCumle(kelime, cumle) {
    var kacir = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    var kok = String(kelime).toLowerCase().replace(/(e|y)$/, '');
    if (kok.length < 3) kok = String(kelime).toLowerCase();

    /* Kök eşleşmesi düzenli türevleri yakalar (govern → governing). Düzensiz
       biçimler (woman → women, undertake → undertook) köke benzemediği için
       ipucu hiç boşluk açamıyordu; onları çekim motorundan alıp ekliyoruz. */
    var desenler = [kacir(kok) + '[a-z]*'];
    if (window.YDS.Cekim) {
      ['s', 'past', 'pp', 'ing', 'pl'].forEach(function (f) {
        var b = window.YDS.Cekim.cek(kelime, f);
        if (b && b.indexOf(kok) !== 0) desenler.push(kacir(b));
      });
    }

    var kalip = new RegExp('\\b(?:' + desenler.join('|') + ')\\b', 'gi');
    if (!kalip.test(cumle)) return null;
    kalip.lastIndex = 0;
    return cumle.replace(kalip, '----');
  }

  /* ---------- kart ---------- */

  var bicimKelime = '';
  function bicimiCiz(d) {
    var panel=$('kartBicim');
    if(!panel)return;
    var rows=window.YDS.KelimeBicimleri?window.YDS.KelimeBicimleri.entries(d.e):[];
    panel.hidden=!kartAcik||!rows.length;
    if(bicimKelime===d.e)return;
    bicimKelime=d.e;
    function rowMarkup(r){
      var family=r.kind==='family';
      return '<div class="card-base-row">'+(family?'<p class="small muted">Kelime ailesindeki bağlantı</p>':'')+'<div class="card-base-heading"><strong lang="en">'+kacar(r.base)+'</strong>'+
        (sesDestegi?'<button class="btn ghost sm" type="button" data-base-sound="'+kacar(r.base)+'" aria-label="'+kacar(r.base)+(family?' sözcüğünün':' temel biçiminin')+' telaffuzunu dinle">🔊 '+(family?'İlişkili sözcüğü':'Temel biçimi')+' dinle</button>':'')+'</div>'+
        '<p>'+kacar(r.meaning)+'</p><p class="card-base-pattern" lang="en">'+kacar(r.pattern)+'</p><p class="small">'+kacar(r.description)+'</p>'+
        (r.note?'<p class="small muted">'+kacar(r.note)+'</p>':'')+'</div>';
    }
    $('kartBicimIcerik').innerHTML=rows.map(function(r){return rowMarkup(r)+
      (r.chain&&r.chain.length?'<div class="card-base-chain"><p class="small muted">Temel biçimin devamı</p>'+r.chain.map(rowMarkup).join('')+'</div>':'');}).join('');
  }

  /* Deste açıkken başka sayfada (Oyunlar) ya da başka sekmede yanıtlanan kart desteden
     düşer: tekrar günü gelmemiş kelime burada yeniden sorulup aynı gün ikinci kez
     yükselmesin. Bu sayfanın kendi cevabı kartı zaten desteden çıkarır. Deste boşaldıysa
     true döner. */
  function desteyiAyikla() {
    if (!desteModu) return false;
    // Bellekteki kopya bayat olabilir (geri/ileri önbelleğinden dönüşte depolama olayı
    // gelmeyebilir): karar depodaki güncel kayıtlara göre verilir.
    Il.tazele();
    var kalan = [], yeniIndex = 0;
    suzulmus.forEach(function (d, i) {
      // Ekrandaki kart düşerse yerine ondan sonraki kalan kart gelir.
      if (i === kartIndex) yeniIndex = kalan.length;
      if (Il.yeniMi(d.e, ILERLEME_TURU) || Il.vadesiGeldiMi(d.e, ILERLEME_TURU)) kalan.push(d);
    });
    if (kalan.length === suzulmus.length) return false;
    suzulmus = kalan;
    kartIndex = yeniIndex < kalan.length ? yeniIndex : 0;
    return !kalan.length;
  }

  function kartCiz() {
    var onceki = suzulmus.length;
    if (desteyiAyikla()) { desteBitti(); return; }
    // Kart düştüyse deste özeti ve sayaç da yeni sayıyı göstersin.
    if (suzulmus.length !== onceki) { guncelleSayac(); desteyiCiz(); }
    var d = suzulmus[kartIndex];
    if (!d) return;
    var tam = Veri.kayit(d.e) || { a: [{ tr: d.t, ex: '', exTr: '' }] };
    // Bir gösterimde ipucu, cevap ve yeniden çizimler aynı örneği kullanır.
    // Sadece yeni karta geçişte (tek kartlı destede de) yeni örnek seçilir.
    if (kartOrnekKelime !== d.e || kartOrnekleri.length !== tam.a.length) {
      if (elKart.animate && window.YDS.hareket() === 'smooth') {
        if (kartHareketi) kartHareketi.cancel();
        kartHareketi = elKart.animate([
          {opacity: 0.5, transform: 'translateY(7px) scale(.992)'},
          {opacity: 1, transform: 'none'}
        ], {duration: 190, easing: 'ease-out'});
      }
      kartOrnekKelime = d.e;
      kartAcik = false;
      ipucuAcik = false;
      kartOrnekleri = Veri.ornekleriSec ? Veri.ornekleriSec(d.e, tam.a) : tam.a;
    }

    $('kartOn').textContent = d.e;
    $('kartIliskiler').href = 'okuma.html?kelime=' + encodeURIComponent(d.e) + '#iliskiler';
    $('kartIliskiler').hidden = !kartAcik;
    $('planOzet').hidden = !desteModu || !planOturumu;
    if (desteModu && planOturumu) {
      $('planSayac').textContent = planOturumu.yanit + ' / ' + planOturumu.hedef + ' kart yanıtlandı';
      $('planIlerleme').max = planOturumu.hedef;
      $('planIlerleme').value = planOturumu.yanit;
    }
    takvimiCiz(d.e);
    if (Favoriler) Favoriler.dugmeCiz($('kartFavori'), d.e);
    var sonaAtildi = Il.sonaAtildiMi(d.e, ILERLEME_TURU);
    $('kartKutu').innerHTML = KUTU_ADI[Il.kutu(d.e, ILERLEME_TURU)] +
      (Il.mezunMu(d.e, ILERLEME_TURU) ? ' · öğrenildi, yeniden sorulmaz'
                       : (Il.vadesiGeldiMi(d.e, ILERLEME_TURU) ? ' · tekrar zamanı' : '')) +
      (sonaAtildi ? ' · sona atıldı' : '');
    // "Sona at" düğmesi aynı zamanda geri alır; öğrenilmiş kelimede anlamı yok.
    $('sonaAt').hidden = Il.mezunMu(d.e, ILERLEME_TURU);
    $('sonaAt').textContent = sonaAtildi ? '↩ Sona atıldı · geri al' : '⏭ Sona at';
    $('sonaAt').setAttribute('aria-pressed', sonaAtildi ? 'true' : 'false');
    $('sonaAt').title = sonaAtildi
      ? 'İşareti kaldır: kelime olağan sırasına döner'
      : 'Bu kelimeyi şimdi öğrenmek istemiyorum: başka kelime kalmayınca gelsin';

    $('kartTr').innerHTML = tam.a.map(function (a) {
      return kacar(a.tr) + yildiz(a);
    }).join('<br>') +
      '<div class="muted small" style="font-weight:400;margin-top:4px">' + kacar(d.y) + '</div>';
    $('kartOrnek').innerHTML = kaliplar(tam, d.e, 'primary') +
      kartOrnekleri.filter(function (a) { return a.ex; }).map(function (a) {
        return (a.toplam > 1 ? '<span class="muted small">Çalışma örneği ' + a.sira + ' / ' + a.toplam + '</span><br>' : '') +
          '<span lang="en">' + kacar(a.ex) + '</span><br><span>' +
          kacar(a.exTr) + '</span>';
      }).join('<br><br>') + olumsuzSatiri(d.e);

    // Açılır bölüm, cevabı açan role=button öğesinin dışında durur.
    // Aynı kart yeniden çizilirse açık/kapalı hali ve klavye odağı korunur.
    var diger = kaliplar(tam, d.e, 'secondary');
    if (kartDigerKelime !== d.e || kartDigerHtml !== diger) {
      $('kartDiger').innerHTML = diger;
      kartDigerKelime = d.e; kartDigerHtml = diger;
    }
    $('kartDiger').hidden = !kartAcik || !diger;
    $('kartArka').hidden = !kartAcik;
    bicimiCiz(d);
    $('kartSayac').textContent = (kartIndex + 1) + ' / ' + suzulmus.length;
    $('seslendir').hidden = !sesDestegi;

    var ilkOrnek = kartOrnekleri[0] || {};
    var bosluklu = ilkOrnek.ex ? bosluklaCumle(d.e, ilkOrnek.ex) : null;
    var sunulabilir = !kartAcik && bosluklu !== null;
    $('ipucuBtn').hidden = !sunulabilir || ipucuAcik;
    $('ipucuAlan').hidden = !(sunulabilir && ipucuAcik);
    if (sunulabilir && ipucuAcik) {
      $('ipucuAlan').innerHTML = kacar(bosluklu).replace(/----/g, '<span class="blank">----</span>');
    }

    $('kartIpucu').textContent = sozlukBakilan[d.e]
      ? 'Anlamını sözlükte gördün — "Bildim" dersen kelime aynı kutuda kalır.'
      : kartAcik
        ? 'Bildin mi? Aşağıdan işaretle.'
        : 'Cevabı açmak için karta tıkla · istersen cevabı görmeden işaretle';

    // Kullanıcı cevabı zihninden verdiyse kartı çevirmek zorunda değildir.
    // Üç değerlendirme de kartın önü/arkası ve ipucu durumundan bağımsızdır.
    $('bildim').disabled = false;
    $('bilmedim').disabled = false;
    $('zatenBiliyorum').disabled = false;
    elKart.setAttribute('aria-expanded', kartAcik ? 'true' : 'false');
    elKart.setAttribute('aria-label', d.e + (kartAcik ? ' kelimesinin cevabı açık' : ' kelimesinin cevabını göster'));

    // Kart BAŞKA bir kelimeye geçtiyse önceki notu temizle. Aynı kelime için
    // kartCiz yeniden çalışabilir (çevirme, ipucu, eşitleme kaynaklı yeniden
    // çizim); o durumda notu silmemeliyiz — veri 3,7 MB, yükleme sürüyor ve
    // silinirse kullanıcı hiçbir şey görmüyor.
    var kb = $('kartBilgi');
    if (kb.getAttribute('data-en') !== d.e) {
      kb.innerHTML = '';
      kb.removeAttribute('data-en');
    }
    // Yeni kartın anlamı sözlük panelinde zaten görünüyor olabilir.
    if (window.YDS.Sozluk) window.YDS.Sozluk.denetle();
  }

  function takvimiCiz(en) {
    var alan = $('kartTakvim'), u = window.YDS.Uyarlama;
    alan.hidden = true;
    if (!kartAcik || !u || !u.etkin() || sozlukBakilan[en]) return;
    var r = Il.kayit(en, ILERLEME_TURU);
    var kutu = (r ? r.k : 0) + 1;
    if (kutu > 4) return;
    var gun = u.aralik(en, Il.ARALIK[kutu], r, Il.bugun());
    alan.textContent = 'Bildim dersen ' + (gun === 1 ? 'yarın' : gun + ' gün sonra') + ' tekrar edeceksin.';
    alan.hidden = false;
  }

  function kartGit(adim) {
    if (!suzulmus.length) return;
    kartIndex = (kartIndex + adim + suzulmus.length) % suzulmus.length;
    kartOrnekKelime = null;
    kartAcik = false;
    ipucuAcik = false;
    kartCiz();
  }

  /* ne: 'dogru' | 'yanlis' | 'zaten' */
  function kartCevap(ne) {
    var d = suzulmus[kartIndex];
    if (!d) return;

    // Deste açıkken kart, çizildikten sonra başka sayfada ya da sekmede yanıtlanmış olabilir
    // (olay bu sayfaya ulaşmadıysa ekranda kalır): ikinci kez yazılmaz, sıradaki kart gelir.
    if (desteModu) {
      Il.tazele();
      if (!Il.yeniMi(d.e, ILERLEME_TURU) && !Il.vadesiGeldiMi(d.e, ILERLEME_TURU)) {
        kartCiz();
        return;
      }
    }

    var sonuc;
    if (ne === 'zaten') sonuc = Il.zatenBiliyorum(d.e, ILERLEME_TURU);
    else if (ne === 'yanlis') sonuc = Il.yanlis(d.e, ILERLEME_TURU);
    else if (sozlukBakilan[d.e]) sonuc = Il.ipucuyla(d.e, ILERLEME_TURU);
    else sonuc = Il.dogru(d.e, ILERLEME_TURU, 'kart', window.YDS.Uyarlama && window.YDS.Uyarlama.aralik);
    if (sonuc === false) { window.YDS.depolamaUyarisi(); return; }
    // Yalnız bu kartın işareti kalkar; sözlükte bakılmış başka kartlar işaretini korur.
    delete sozlukBakilan[d.e];
    kullanimOlay('kart-cevap');

    desteyiCiz();

    if (desteModu) {
      if (planOturumu) planOturumu.yanit++;
      suzulmus.splice(kartIndex, 1);
      if (!suzulmus.length) { desteBitti(); return; }
      if (kartIndex >= suzulmus.length) kartIndex = 0;
      kartAcik = false;
      ipucuAcik = false;
      kartCiz();
      // kartCiz desteyi bitirmiş olabilir (kalan kartlar başka yerde yanıtlanmış): bitiş iletisi kalsın.
      if (desteModu) guncelleSayac();
    } else {
      kartGit(1);
    }
  }

  /* "Sona at": kelimeyi şimdilik öğrenmek istemiyorum (Il.sonaAt, kalıcı işaret). Açık destede
     kart o günün destesinden düşer; kelime başka yeni/tekrar kelime kalmayınca yeniden gelir.
     Aynı düğme işareti geri alır. */
  function sonaAtDegistir() {
    var d = suzulmus[kartIndex];
    if (!d) return;
    var atildi = Il.sonaAtildiMi(d.e, ILERLEME_TURU);
    var sonuc = atildi ? Il.sonaAtmayiGeriAl(d.e, ILERLEME_TURU) : Il.sonaAt(d.e, ILERLEME_TURU);
    if (sonuc === false) { window.YDS.depolamaUyarisi(); return; }
    desteyiCiz();
    if (desteModu && !atildi) {
      suzulmus.splice(kartIndex, 1);
      if (!suzulmus.length) { desteBitti(); return; }
      if (kartIndex >= suzulmus.length) kartIndex = 0;
      kartOrnekKelime = null;
      kartAcik = false;
      ipucuAcik = false;
      kartCiz();
      if (desteModu) guncelleSayac();
      return;
    }
    kartCiz();
  }

  function desteBitti() {
    var plan = planOturumu;
    desteModu = false;
    kartModu = false;
    $('mod').textContent = 'Kart moduna geç';
    elDurum.value = '';
    filtrele();
    if (plan) {
      var bitti = plan.yanit === plan.hedef;
      $('planDonus').hidden = false;
      $('planSonuc').textContent = bitti
        ? 'Kelime çalışması tamamlandı. ' + plan.yanit + ' kart yanıtladın.'
        : plan.hedef + ' karttan ' + plan.yanit + ' tanesini yanıtladın. Atlanan kartlar tamamlanmış sayılmadı.';
      $('planDonus').scrollIntoView({ behavior: window.YDS.hareket(), block: 'center' });
      if (bitti && window.YDS.Plan) window.YDS.Plan.tamamla('kelime');
      return;
    }
    elSayac.textContent = DESTE_BITTI;

    // Deste bitince test daveti: bugün çalışılanlar yeterliyse göster.
    var davet = $('testDavet');
    var n = Test ? Test.bugunSayisi(havuz) : 0;
    davet.hidden = n < (Test ? Test.EN_AZ : 99);
    if (!davet.hidden) {
      $('testDavetMetin').textContent = 'Bugünkü desteni bitirdin 🎉 Şimdi bu kelimeleri cümle içinde gör: ' +
        Math.min(n, Test.EN_COK) + ' soruluk boşluk doldurma testi.';
      davet.scrollIntoView({ behavior: window.YDS.hareket(), block: 'center' });
    }
  }

  /* ---------- ortak ---------- */

  var DESTE_BITTI = 'Bugünün destesi bitti. Yarın yeni tekrarlar açılacak.';

  // Sayaç role=status taşır: metin değişmediyse dokunulmaz (yeniden okunmasın).
  var sayacMetni = null;   // liste sayacının son yazılan hâli
  function sayacYaz(metin) {
    sayacMetni = metin;
    if (elSayac.textContent !== metin) elSayac.textContent = metin;
  }

  function guncelleSayac() {
    var o = Il.leitnerOzet(havuz.map(function (x) { return { en: x.e }; }), ILERLEME_TURU);
    if (seciliKutu !== null) {
      sayacYaz(suzulmus.length + ' kelime · ' +
        (seciliKutu === 0 ? 'hiç çalışılmamışlar'
          : (seciliKutu === 5 ? 'öğrenilenler (5. kutu)' : seciliKutu + '. kutu')) +
        ' · süzgeci kaldırmak için kutuya yeniden tıkla');
      return;
    }
    sayacYaz(suzulmus.length + ' kelime · seçili katmanlarda ' + havuz.length +
      ' · öğrenilen ' + o.ogrenilen + ' · bugün ' + o.gosterilecekTekrar +
      ' tekrar + ' + o.acilacakYeni + ' yeni');
  }

  function ciz() {
    if (!desteModu) planOturumu = null;
    $('planDonus').hidden = true;
    guncelleSayac();
    filtreEtiketleri.forEach(function (etiket) { etiket.hidden = desteModu; });
    var bosMu = suzulmus.length === 0;
    elBos.hidden = !bosMu;
    elListe.hidden = bosMu || kartModu;
    elKartAlan.hidden = bosMu || !kartModu;
    $('dahaFazla').hidden = bosMu || kartModu || suzulmus.length <= gosterilen;
    if (!bosMu) { if (kartModu) kartCiz(); else listeCiz(); }
    // Kart modundan çıkınca panelin uyarısı eski karta takılı kalmasın.
    if (window.YDS.Sozluk) window.YDS.Sozluk.denetle();
  }

  /* ---------- olaylar ---------- */

  $('katmanlar').addEventListener('click', function (e) {
    var b = e.target.closest('.katman');
    if (!b) return;
    var k = parseInt(b.getAttribute('data-k'), 10);
    var i = secili.indexOf(k);
    if (i === -1) secili.push(k); else secili.splice(i, 1);
    secili.sort();
    katmanlariUygula();
  });

  [elAra, elTip, elDurum].forEach(function (el) {
    el.addEventListener('input', function () {
      desteModu = false;
      seciliKutu = null;
      desteyiCiz();
      filtrele();
    });
  });

  $('dahaFazla').addEventListener('click', function () {
    gosterilen += SAYFA_BOYU;
    listeCiz();
  });

  elListe.addEventListener('click', function (e) {
    // Listedeki hem "Kartta çalış" hem de ses düğmesi data-ne taşır.
    // Yalnız .star seçilirse kart çalışma düğmesi hiçbir zaman yakalanmaz.
    var btn = e.target.closest('[data-ne]');
    if (!btn) return;
    var kutu = btn.closest('.word');
    var en = kutu.getAttribute('data-en');
    var ne = btn.getAttribute('data-ne');

    if (ne === 'ses') { seslendir(en); return; }
    if (ne === 'bilgi') {
      if (window.KelimeBilgi) window.KelimeBilgi.ac(en, kutu);
      return;
    }
    if (ne !== 'calis') return;
    kartIndex = suzulmus.findIndex(function (d) { return d.e === en; });
    if (kartIndex < 0) return;
    kartModu = true;
    desteModu = false;
    kartOrnekKelime = null;
    kartAcik = false;
    ipucuAcik = false;
    $('mod').textContent = 'Liste moduna dön';
    ciz();
    elKartAlan.scrollIntoView({ behavior: window.YDS.hareket(), block: 'center' });
  });

  $('mod').addEventListener('click', function () {
    kartModu = !kartModu;
    kartOrnekKelime = null;
    kartAcik = false;
    ipucuAcik = false;
    desteModu = false;
    this.textContent = kartModu ? 'Liste moduna dön' : 'Kart moduna geç';
    ciz();
  });

  function desteyiBaslat(kaydir, limit) {
    // Deste filtreden değil, doğrudan Ilerleme'den kurulur: günlük hedef kadar yeni kelime +
    // kalan yere tekrarı gelenler (Il.destelik). Bellekteki kopya bayat olabilir
    // (bkz. desteyiAyikla): önce depodan tazelenir, deste özeti de aynı kayıtlarla çizilir.
    Il.tazele();
    desteyiCiz();
    var destelik = Il.destelik(havuz.map(function (d) { return { en: d.e }; }), ILERLEME_TURU);
    var kume = Object.create(null);
    destelik.forEach(function (x) { kume[x.en] = true; });

    elAra.value = ''; elTip.value = ''; elDurum.value = '';
    // Sıra: önce yeni kelimeler, sonra tekrarlar (17 Ekim 2026 kararı); her blok kendi içinde
    // karışık, sona atılanlar bloğun sonunda.
    var secilen = havuz.filter(function (d) { return kume[d.e]; });
    var blok = function (d) {
      return (Il.yeniMi(d.e, ILERLEME_TURU) ? 0 : 2) + (Il.sonaAtildiMi(d.e, ILERLEME_TURU) ? 1 : 0);
    };
    suzulmus = [0, 1, 2, 3].reduce(function (toplam, b) {
      return toplam.concat(karistir(secilen.filter(function (d) { return blok(d) === b; })));
    }, []);
    if (window.YDS.Uyarlama) suzulmus = window.YDS.Uyarlama.hazirla(havuz, suzulmus, limit);
    if (!suzulmus.length) return;
    planOturumu = limit ? {hedef: suzulmus.length, yanit: 0} : null;
    seciliKutu = null;
    $('testDavet').hidden = true;
    if (suzulmus.length) kullanimOlay('deste-baslat');

    desteModu = true;
    kartModu = true;
    kartIndex = 0;
    kartOrnekKelime = null;
    kartAcik = false;
    ipucuAcik = false;
    gosterilen = SAYFA_BOYU;
    $('mod').textContent = 'Liste moduna dön';
    $('disKatman').hidden = true;
    ciz();
    if (kaydir !== false) elKartAlan.scrollIntoView({ behavior: window.YDS.hareket(), block: 'start' });
  }
  $('desteBasla').addEventListener('click', function () { desteyiBaslat(true); });

  /* İlerleme başka yerde değişti (başka sekme, bulut ya da Oyunlar sayfasından geri dönüş).
     Deste açıksa yanıtlanmış kartlar düşer, sayaç güncellenir. Deste kapalıysa deste özeti
     (kutular, "Bugünü çalış (N kart)") ile liste sayacının ilerlemeden gelen kısmı
     ("öğrenilen … · bugün … tekrar + … yeni") yenilenir; liste kullanıcının süzgecine göre
     durur, ona dokunulmaz. Geri/ileri önbelleğinden dönüşte olay gelmeyebilir: bellekteki
     kopya önce depodan tazelenir. */
  function desteyiTazele() {
    Il.tazele();
    var yeniSecim = Veri.seciliKatmanlar();
    if (JSON.stringify(yeniSecim) !== JSON.stringify(secili.slice().sort(function (a, b) { return a - b; }))) {
      secili = yeniSecim;
      katmanlariUygula();
      return;
    }
    if (desteModu && kartModu) { kartCiz(); return; }
    desteyiCiz();
    // Sayaç başka bir ileti gösteriyorsa (deste bitti, katman yükleniyor ya da yüklenemedi)
    // onun yerine geçmez.
    if (elSayac.textContent === sayacMetni) {
      if (kartModu || (seciliKutu === null && !elDurum.value)) guncelleSayac();
      else {
        var oncekiGosterilen = gosterilen;
        filtrele();
        if (oncekiGosterilen > gosterilen) { gosterilen = oncekiGosterilen; ciz(); }
      }
    }
  }
  window.addEventListener('yds-depo-degisti', function (e) {
    var d = e && e.detail;
    if (!d || (d.kaynak !== 'bulut' && d.kaynak !== 'sekme')) return;
    if (!d.anahtarlar || d.anahtarlar.some(function (k) {
      return ['yds-leitner', KATMAN_ANAHTAR, 'yds-katman7'].indexOf(k) !== -1;
    })) desteyiTazele();
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) desteyiTazele();
  });

  /* Kutuya tıkla: yalnız o kutudaki kelimeler. Aynı kutuya yeniden basmak süzgeci kaldırır. */
  $('kutular').addEventListener('click', function (e) {
    var b = e.target.closest('.kutu');
    if (!b) return;
    var k = Number(b.dataset.k);
    seciliKutu = (seciliKutu === k) ? null : k;
    desteModu = false;
    if (seciliKutu !== null) { elAra.value = ''; elDurum.value = ''; }
    filtrele();
    desteyiCiz();
    elSayac.scrollIntoView({ behavior: window.YDS.hareket(), block: 'nearest' });
  });

  /* Birikmiş tekrarları takvime yay (tek seferlik düzeltme). */
  $('deste').addEventListener('click', function (e) {
    if (!e.target.closest('#yigiiniDagit')) return;
    var o = Il.leitnerOzet(havuz.map(function (d) { return { en: d.e }; }), ILERLEME_TURU);
    var soru = 'Vadesi geçmiş ' + (o.tekrar) + ' tekrar, günde ' + Il.gunlukTavan() +
               ' karta göre önümüzdeki günlere dağıtılsın mı? Hiçbir kayıt silinmez, ' +
               'yalnız tekrar tarihleri ileri alınır.';
    if (!window.confirm(soru)) return;
    var s = Il.birikmisiYay(havuz.map(function (d) { return d.e; }), Il.gunlukTavan(), ILERLEME_TURU);
    if (s.basarili === false) { window.YDS.depolamaUyarisi(); return; }
    desteyiCiz();
    // Açık deste bugünün yeni vadesine göre yeniden kurulur: tarihi ileri alınan kartlar
    // destede kalsaydı ekrandaki cevap yazılmadan düşerdi.
    if (desteModu) $('desteBasla').click();
    $('bekleyenNot').innerHTML = s.tasinan
      ? '<b>' + s.tasinan + '</b> tekrar ileriki günlere yayıldı; yığın ' + s.gun + ' günde erir.'
      : 'Dağıtılacak birikmiş tekrar yoktu.';
    $('bekleyenNot').hidden = false;
  });

  /* Kotayı bugünlük genişletip desteyi yeniden aç. Günlük hedef değişmez. */
  $('testBasla').addEventListener('click', testiBaslat);
  $('testDavetBasla').addEventListener('click', testiBaslat);
  $('testDavetKapat').addEventListener('click', function () { $('testDavet').hidden = true; });

  $('devamEt').addEventListener('click', function () {
    Il.kotaArtir();
    desteyiCiz();
    $('desteBasla').click();
  });

  function kartAc(e) {
    if (e && e.target && e.target !== elKart &&
        e.target.closest('button, a, input, select, textarea, [contenteditable="true"]')) return;
    if (kartAcik || window.YDS.metinSecildi(elKart)) return;
    kartAcik = true;
    kartCiz();
  }
  elKart.addEventListener('click', kartAc);
  elKart.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.repeat || e.isComposing) return;
    if (e.target === elKart && e.key === 'Enter') { e.preventDefault(); kartAc(); }
  });

  function ipucuAc() {
    if (ipucuAcik || $('ipucuBtn').hidden || !suzulmus[kartIndex]) return;
    ipucuAcik = true;
    kullanimOlay('ipucu');
    kartCiz();
  }
  $('ipucuBtn').addEventListener('click', function (e) {
    e.stopPropagation();
    ipucuAc();
  });

  // Kart modunda "Sınavdaki kullanımı": notu kartın altındaki kutuya açar.
  // Liste modundaki ℹ ile aynı veriyi kullanır; veri ilk açılışta indirilir.
  $('bilgiBtn').addEventListener('click', function (e) {
    e.stopPropagation();
    var d = suzulmus[kartIndex];
    if (!d) return;
    var kb = $('kartBilgi');
    if (!window.KelimeBilgi) {
      kb.innerHTML = '<div class="kb-panel"><div class="kb-bos">Bilgi notu modülü yüklenemedi.</div></div>';
      return;
    }
    // Hangi kelimenin notu açık: kartCiz gereksiz yere silmesin diye işaretle.
    kb.setAttribute('data-en', d.e);
    window.KelimeBilgi.ac(d.e, kb);
    kb.scrollIntoView({ behavior: window.YDS.hareket(), block: 'nearest' });
  });
  $('ipucuAlan').addEventListener('click', function (e) { e.stopPropagation(); });

  $('onceki').addEventListener('click', function () { kartGit(-1); });
  $('sonraki').addEventListener('click', function () { kartGit(1); });
  $('bildim').addEventListener('click', function () { kartCevap('dogru'); });
  $('bilmedim').addEventListener('click', function () { kartCevap('yanlis'); });
  $('zatenBiliyorum').addEventListener('click', function () { kartCevap('zaten'); });
  $('sonaAt').addEventListener('click', function (e) { e.stopPropagation(); sonaAtDegistir(); });
  $('seslendir').addEventListener('click', function (e) {
    e.stopPropagation();
    var d = suzulmus[kartIndex];
    if (d) seslendir(d.e);
  });
  if($('kartBicim'))$('kartBicim').addEventListener('click',function(e){
    var button=e.target.closest('[data-base-sound]'),d=suzulmus[kartIndex];
    if(!button||!d||!kartAcik||!window.YDS.KelimeBicimleri)return;
    var base=button.getAttribute('data-base-sound');
    if(window.YDS.KelimeBicimleri.entries(d.e).some(function(r){return r.base===base||(r.chain||[]).some(function(parent){return parent.base===base;});}))seslendir(base);
  });

  $('temizle').addEventListener('click', function () {
    elAra.value = ''; elTip.value = ''; elDurum.value = '';
    desteModu = false;
    filtrele();
  });

  document.addEventListener('keydown', function (e) {
    if (!kartModu || elKartAlan.hidden) return;
    if (e.defaultPrevented || e.repeat || e.isComposing) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.activeElement && document.activeElement.isContentEditable) return;
    if (document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (document.activeElement && document.activeElement.closest('.kalip-diger')) return;

    if (e.key === 'ArrowRight') { e.preventDefault(); kartGit(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); kartGit(-1); }
    else if (e.key === ' ') {
      if (document.activeElement && /^(BUTTON|A)$/.test(document.activeElement.tagName)) return;
      e.preventDefault(); kartAc();
    }
    else if (e.key.toLowerCase() === 'h') {
      e.preventDefault();
      ipucuAc();
    }
    else if (e.key === '1') { e.preventDefault(); kartCevap('yanlis'); }
    else if (e.key === '2') { e.preventDefault(); kartCevap('dogru'); }
    else if (e.key === '3') { e.preventDefault(); kartCevap('zaten'); }
    else if (e.key === '4') { e.preventDefault(); sonaAtDegistir(); }
    else if (e.key.toLowerCase() === 's') {
      e.preventDefault();
      var d = suzulmus[kartIndex];
      if (d) seslendir(d.e);
    }
  });

  /* ---------- başlat ---------- */
  var uyarlama = window.YDS.Uyarlama;
  if (uyarlama) {
    $('uyarlamaSecimi').hidden = false;
    $('uyarlama').checked = uyarlama.etkin();
    $('uyarlama').addEventListener('change', function () {
      if (!uyarlama.ayarla(this.checked)) {
        this.checked = uyarlama.etkin();
        window.YDS.depolamaUyarisi();
      }
      if (kartModu) kartCiz();
    });
    window.addEventListener('storage', function (e) {
      if (e.key && e.key !== uyarlama.anahtar) return;
      $('uyarlama').checked = uyarlama.etkin();
      if (kartModu) kartCiz();
    });
  }
  $('toplamKelime').textContent = DIZIN.length.toLocaleString('tr-TR');
  window.YDS.desteAyarlariBagla(function () {
    desteyiCiz();
    if (desteModu) {
      if ($('desteBasla').disabled) {
        desteModu = false; kartModu = false;
        $('mod').textContent = 'Kart moduna geç';
        filtrele();
        elSayac.textContent = 'Deste yeni ayarlara göre durduruldu.';
      } else desteyiBaslat(false, planOturumu && planOturumu.hedef - planOturumu.yanit);
    }
  });
  // Arama sayfasından "Kelime sayfasında aç" ile gelen ?q=... sorgusu
  var gelenQ = new URLSearchParams(location.search).get('q');
  if (gelenQ) elAra.value = gelenQ;
  var dogrudanDeste = new URLSearchParams(location.search).get('calis') === '1';
  var planSiniri = uyarlama && uyarlama.sinir(new URLSearchParams(location.search).get('limit'));
  // Açılış sayfasındaki katman kartından gelen ?katman=3 (ya da 3,4): o katmanlar seçilir
  // ve tercih olarak kaydedilir; katman düğmesine basmakla aynı etki.
  var gelenKatman = (new URLSearchParams(location.search).get('katman') || '').split(',')
    .map(function (x) { return parseInt(x, 10); })
    .filter(function (k, i, a) { return k >= 1 && k <= 7 && a.indexOf(k) === i; })
    .sort(function (a, b) { return a - b; });
  if (gelenKatman.length) secili = gelenKatman;
  // Bu parametreler tek seferliktir: yenileme ya da geri/ileri, sonradan yapılan seçimi ezmesin
  // ve desteyi yeniden başlatmasın.
  if ((gelenKatman.length || dogrudanDeste) && window.history && window.history.replaceState) {
    try {
      var temiz = new URLSearchParams(location.search);
      temiz.delete('katman'); temiz.delete('calis'); temiz.delete('limit');
      var kalan = temiz.toString();
      window.history.replaceState(null, '', location.pathname + (kalan ? '?' + kalan : '') + location.hash);
    } catch (e) {}
  }

  /* Sözlük paneli: çevrilmemiş kartın kendi kelimesi panelde görünürse
     cevap ipucuyla sayılır. Panel yoksa sayfa aynen çalışır. */
  if (window.YDS.Sozluk) window.YDS.Sozluk.kaynakBagla({
    aktif: function () {
      var d = suzulmus[kartIndex];
      if (!kartModu || elKartAlan.hidden || kartAcik || !d) return null;
      return { tur: 'kelime', anahtar: d.e };
    },
    goruldu: function (anahtar) {
      var d = suzulmus[kartIndex];
      if (!d || d.e !== anahtar || sozlukBakilan[anahtar]) return;
      sozlukBakilan[anahtar] = true;
      kartCiz();
    },
    isaretli: function (anahtar) { return !!sozlukBakilan[anahtar]; }
  });

  function dogrudanBaslat(hazir) {
    if (!hazir || !dogrudanDeste) return;
    dogrudanDeste = false;
    if (!$('desteBasla').disabled) desteyiBaslat(true, planSiniri);
    else if (planSiniri) {
      $('planDonus').hidden = false;
      $('planSonuc').textContent = 'Bu seçimle çalışılacak kart yok. Katmanları veya deste ayarlarını değiştirebilirsin.';
    }
  }
  katmanlariCiz();
  katmanlariUygula().then(dogrudanBaslat);
})();
