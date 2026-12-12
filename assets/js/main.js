/* ============================================================
   Ortak yardımcılar: tema, menü, localStorage
   Her sayfada <head> içinde yüklenir (defer'siz kısmı tema için).
   ============================================================ */

(function () {
  'use strict';

  document.documentElement.classList.add('js');

  /* ---------- tema ---------- */

  var THEME_KEY = 'yds-tema';

  function kayitliTema() {
    try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
  }

  function temaUygula(t) {
    if (t === 'dark' || t === 'light') {
      document.documentElement.setAttribute('data-theme', t);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  // Sayfa boyanmadan önce çalışsın diye script <head>'de, senkron duruyor.
  temaUygula(kayitliTema());

  function temaDegistir() {
    var suan = document.documentElement.getAttribute('data-theme');
    if (!suan) {
      // Sistem tercihinin tersine geç.
      var karanlikMi = window.matchMedia('(prefers-color-scheme: dark)').matches;
      suan = karanlikMi ? 'dark' : 'light';
    }
    var yeni = suan === 'dark' ? 'light' : 'dark';
    temaUygula(yeni);
    try { localStorage.setItem(THEME_KEY, yeni); } catch (e) {}
    butonuGuncelle();
  }

  function butonuGuncelle() {
    var btn = document.querySelector('.theme-toggle:not(.esit-dugme)');
    if (!btn) return;
    var karanlik = document.documentElement.getAttribute('data-theme') === 'dark' ||
      (!document.documentElement.getAttribute('data-theme') &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    btn.textContent = karanlik ? '☀' : '☾';
    btn.setAttribute('title', karanlik ? 'Aydınlık temaya geç' : 'Karanlık temaya geç');
    btn.setAttribute('aria-label', btn.getAttribute('title'));
  }

  /* ---------- depolama yardımcıları ---------- */

  var Depo = {
    oku: function (anahtar, varsayilan) {
      try {
        var ham = localStorage.getItem(anahtar);
        return ham === null ? varsayilan : JSON.parse(ham);
      } catch (e) {
        return varsayilan;
      }
    },
    yaz: function (anahtar, deger) {
      try { localStorage.setItem(anahtar, JSON.stringify(deger)); return true; }
      catch (e) { return false; }
    },
    sil: function (anahtar) {
      try { localStorage.removeItem(anahtar); return true; }
      catch (e) { return false; }
    }
  };

  /* ---------- küçük araçlar ---------- */

  // Türkçe'ye duyarlı, aksansız karşılaştırma için sadeleştirme.
  function sadelestir(s) {
    return (s || '')
      .toLocaleLowerCase('tr')
      .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
      .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
  }

  function karistir(dizi) {
    var d = dizi.slice();
    for (var i = d.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = d[i]; d[i] = d[j]; d[j] = t;
    }
    return d;
  }

  function kacar(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function hareket() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto' : 'smooth';
  }

  /* ---------- güvenli yeniden yükleme koordinatörü ----------
     Servis çalışanı ve ilk bulut birleşimi aynı açılışta yenileme
     isteyebilir. Bütün teknik yenilemeler bu tek kapıdan geçer; aynı belge
     yaşamında kaç istek gelirse gelsin yalnız bir kez yeniden yüklenir. */

  var yenidenYuklemePlanlandi = false;
  var yenidenYuklemeNedenleri = Object.create(null);

  function yenidenYukle(neden) {
    yenidenYuklemeNedenleri[String(neden || 'bilinmiyor')] = true;
    if (yenidenYuklemePlanlandi) return false;
    yenidenYuklemePlanlandi = true;

    // Aynı olay turunda gelen SW + bulut isteklerinin birleşmesine fırsat ver.
    setTimeout(function () {
      try {
        sessionStorage.setItem('yds-son-yeniden-yukleme', JSON.stringify({
          zaman: Date.now(),
          yol: location.pathname,
          nedenler: Object.keys(yenidenYuklemeNedenleri)
        }));
      } catch (e) {}
      location.reload();
    }, 100);
    return true;
  }

  /* ---------- gezinme: aktif bağlantı ---------- */

  function aktifBaglanti() {
    var yol = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.site-nav a').forEach(function (a) {
      var hedef = a.getAttribute('href');
      if (hedef === '../'+yol || hedef === yol || (yol === 'index.html' && hedef === './')) {
        a.setAttribute('aria-current', 'page');
        /* Bağlantı açılır bir grubun içindeyse grup başlığı da vurgulanır.
           Grup bilerek açılmıyor: yoksa o sayfa her açıldığında panel açık gelirdi. */
        var grup = a.closest ? a.closest('.nav-grup') : null;
        if (grup) grup.classList.add('etkin');
      }
    });
  }

  function mobilMenu() {
    if (!document.querySelector('.site-nav')) return;
    var nav = document.createElement('nav');
    nav.className='alt-menu';
    nav.setAttribute('aria-label','Hızlı erişim');
    var prefix = location.pathname.includes('/konu/') ? '../' : '';
    var page = location.pathname.split('/').pop() || 'index.html';
    if(!nav || !document.body || !document.body.appendChild) return;
    nav.innerHTML = [
      ['index','Bugün','M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9'],
      ['kelimeler','Kelimeler','M4 6h16v12H4zM7 3h10M7 21h10M9 14l3-5 3 5M10 13h4'],
      ['okuma','Okuma','M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'],
      ['quiz','Sorular','M9 5H5v16h14V5h-4M9 3h6v4H9zM9 14l2 2 5-5'],
      ['istatistik','Gelişim','M3 21h18M6 17V9m6 8V3m6 14v-5']
    ].map(function(row){
      var active = row[0]+'.html'===page || (page==='deneme.html' && row[0]==='quiz') ||
        (['ana-sayfa.html','durum.html'].includes(page) && row[0]==='istatistik');
      return '<a href="'+prefix+row[0]+'.html"'+(active?' aria-current="location"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+row[2]+'"/></svg>'+row[1]+'</a>';
    }).join('');
    document.body.appendChild(nav);
  }

  /* ---------- ortak erişilebilir gezinme ---------- */

  function sayfaIskeleti() {
    var ana = document.querySelector('main');
    if (ana) {
      if (!ana.id) ana.id = 'anaIcerik';
      if (!ana.hasAttribute('tabindex')) ana.setAttribute('tabindex', '-1');
      if (!document.querySelector('.skip-link, .atla')) {
        var atla = document.createElement('a');
        atla.className = 'skip-link';
        atla.href = '#' + ana.id;
        atla.textContent = 'Ana içeriğe geç';
        document.body.insertBefore(atla, document.body.firstChild);
      }
    }

    var nav = document.querySelector('.site-nav');
    if (nav) {
      nav.id = nav.id || 'anaMenu';
      nav.setAttribute('aria-label', 'Ana menü');

      var dugme = document.createElement('button');
      dugme.type = 'button';
      dugme.className = 'menu-toggle';
      dugme.setAttribute('aria-controls', nav.id);
      dugme.setAttribute('aria-expanded', 'false');
      dugme.setAttribute('aria-label', 'Ana menüyü aç');
      dugme.innerHTML = '<span aria-hidden="true">☰</span><span>Menü</span>';
      nav.parentNode.insertBefore(dugme, nav);

      function menuDurumu(acik) {
        nav.classList.toggle('acik', acik);
        dugme.setAttribute('aria-expanded', acik ? 'true' : 'false');
        dugme.setAttribute('aria-label', acik ? 'Ana menüyü kapat' : 'Ana menüyü aç');
      }
      dugme.addEventListener('click', function () {
        menuDurumu(dugme.getAttribute('aria-expanded') !== 'true');
      });
      nav.addEventListener('click', function (e) {
        if (e.target.closest('a')) menuDurumu(false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && dugme.getAttribute('aria-expanded') === 'true') {
          menuDurumu(false);
          dugme.focus();
        }
      });
      document.addEventListener('click', function (e) {
        if (dugme.getAttribute('aria-expanded') === 'true' &&
            !nav.contains(e.target) && !dugme.contains(e.target)) menuDurumu(false);
      });

      /* Açılır gruplar (Gramer, Sorular). Açıp kapama işini <details> kendi
         yapıyor; burada yalnızca aynı anda tek panelin açık kalmasını, dışarıya
         tıklayınca ve Esc ile kapanmasını sağlıyoruz. */
      var gruplar = [].slice.call(nav.querySelectorAll('.nav-grup'));
      gruplar.forEach(function (g) {
        g.addEventListener('toggle', function () {
          if (!g.open) return;
          gruplar.forEach(function (o) { if (o !== g) o.open = false; });
        });
      });
      if (gruplar.length) {
        document.addEventListener('click', function (e) {
          gruplar.forEach(function (g) { if (g.open && !g.contains(e.target)) g.open = false; });
        });
        document.addEventListener('keydown', function (e) {
          if (e.key !== 'Escape') return;
          gruplar.forEach(function (g) {
            if (!g.open) return;
            g.open = false;
            var baslik = g.querySelector('summary');
            if (baslik) baslik.focus();
          });
        });
      }
    }

    document.querySelectorAll('button[title]:not([aria-label])').forEach(function (b) {
      b.setAttribute('aria-label', b.getAttribute('title'));
    });
    document.querySelectorAll('.progress').forEach(function (p) {
      if (!p.hasAttribute('role')) p.setAttribute('role', 'progressbar');
      if (!p.hasAttribute('aria-valuemin')) p.setAttribute('aria-valuemin', '0');
      if (!p.hasAttribute('aria-valuemax')) p.setAttribute('aria-valuemax', '100');
      if (!p.hasAttribute('aria-valuenow')) p.setAttribute('aria-valuenow', '0');
      if (!p.hasAttribute('aria-label') && !p.hasAttribute('aria-labelledby')) {
        p.setAttribute('aria-label', 'Çalışma ilerlemesi');
      }
    });

    document.querySelectorAll('table').forEach(function (t) {
      t.querySelectorAll('thead th, tr:first-child th').forEach(function (h) { h.setAttribute('scope', 'col'); });
      if (!t.querySelector('caption') && !t.hasAttribute('aria-label')) {
        var bolum = t.closest('section, article, .card, main');
        var baslik = bolum && bolum.querySelector('h2, h1, h3');
        t.setAttribute('aria-label', baslik ? baslik.textContent.trim() : 'Kural ve örnekler');
      }
      if (t.scrollWidth > t.clientWidth + 2) {
        t.setAttribute('tabindex', '0');
        t.setAttribute('aria-description', 'Tablonun devamı için yatay kaydırın.');
      }
    });
    document.querySelectorAll('.tablo-kaydir, .tablo-kutu').forEach(function (kutu) {
      kutu.setAttribute('tabindex', '0'); kutu.setAttribute('role', 'region');
      if (!kutu.hasAttribute('aria-label')) {
        var tablo = kutu.querySelector('table');
        kutu.setAttribute('aria-label', (tablo && tablo.getAttribute('aria-label')) || 'Yatay kaydırılabilen tablo');
      }
    });

  }

  /* ---------- çevrimdışı çalışma ---------- */

  function surumBildiriminiYerlestir(kutu) {
    var alan = document.querySelector('.site-header') || document.body || document.documentElement;
    alan.insertBefore(kutu, alan.firstChild);
  }

  function servisCalisaniniKaydet() {
    // file:// üzerinde ve HTTPS olmayan sunucularda çalışmaz; sessizce geç.
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;

    function guncellemeBildir(kayit) {
      if (!kayit.waiting || document.getElementById('surumBildirimi')) return;
      var kutu = document.createElement('div');
      kutu.id = 'surumBildirimi';
      kutu.className = 'surum-bildirimi';
      kutu.setAttribute('role', 'status');
      kutu.innerHTML = '<span>Yeni sürüm hazır.</span>' +
        '<button class="btn sm" type="button">Şimdi güncelle</button>' +
        '<button class="btn ghost sm" type="button">Sonra</button>';
      var dugmeler = kutu.querySelectorAll('button');
      dugmeler[0].addEventListener('click', function () {
        // Yeni sürüm başka bir sekmeden etkinleştirildiyse bekleyen çalışan kalmaz;
        // bu sekme hâlâ eski betikleri çalıştırır: yalnız yenilenir.
        if (!kayit.waiting) {
          try { sessionStorage.removeItem('yds-sw-yenile'); } catch (e) {}
          yenidenYukle('servis-calisani');
          return;
        }
        try { sessionStorage.setItem('yds-sw-yenile', '1'); } catch (e) {}
        kayit.waiting.postMessage({ type: 'YENI_SURUMU_ETKINLESTIR' });
      });
      dugmeler[1].addEventListener('click', function () { kutu.remove(); });
      surumBildiriminiYerlestir(kutu);
    }

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      var onayli = false;
      try {
        onayli = sessionStorage.getItem('yds-sw-yenile') === '1';
        sessionStorage.removeItem('yds-sw-yenile');
      } catch (e) {}
      if (onayli) yenidenYukle('servis-calisani');
    });

    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').then(function (kayit) {
        guncellemeBildir(kayit);
        kayit.addEventListener('updatefound', function () {
          var yeni = kayit.installing;
          if (!yeni) return;
          yeni.addEventListener('statechange', function () {
            if (yeni.state === 'installed' && navigator.serviceWorker.controller) {
              guncellemeBildir(kayit);
            }
          });
        });
        kayit.update();
        setInterval(function () { kayit.update(); }, 30 * 60 * 1000);
      }).catch(function () { /* önemli değil */ });
    });
  }

  /* ---------- depo kullanımı ----------
     GitHub Pages'in yumuşak sınırı 1 GB. Yayımlanan dosyaların toplamı
     data/depo.js içinde (tools/depo-olcu.py üretir); burada yalnız gösteririz.
     30.08.2026: alt bilgideki bağlantı üçlüsünün yerini aldı ve her sayfada
     görünür oldu (önce yalnız localhost/?debug=depo ile açılıyordu). */

  function boyut(bayt) {
    if (bayt >= 1048576) return (bayt / 1048576).toFixed(1).replace('.', ',') + ' MB';
    if (bayt >= 1024) return Math.round(bayt / 1024) + ' KB';
    return bayt + ' B';
  }

  function depoCubugu() {
    if (!/[?&]debug=depo(?:&|$)/.test(location.search || '')) return;
    if (!window.DEPO && !document.getElementById('depoVerisi')) {
      var betik = document.createElement('script'); betik.id = 'depoVerisi'; betik.src = '/data/depo.js';
      betik.onload = depoCubugu; document.head.appendChild(betik); return;
    }
    var d = window.DEPO;
    var alt = document.querySelector('.site-footer .wrap');
    if (!d || !d.bayt || !alt || alt.querySelector('.depo')) return;

    var yuzde = d.bayt / d.sinir * 100;
    var sinif = yuzde >= 90 ? 'dolu' : (yuzde >= 70 ? 'yarim' : '');
    var yazi = yuzde < 10 ? yuzde.toFixed(1).replace('.', ',') : Math.round(yuzde);

    var ayrinti = (d.klasor || []).map(function (k) {
      return k.ad + ' ' + boyut(k.bayt);
    }).join(' · ');

    var el = document.createElement('span');
    el.className = 'depo' + (sinif ? ' ' + sinif : '');
    el.title = d.dosya + ' dosya · ' + ayrinti +
      '\nSon ölçüm: ' + d.zaman + ' · GitHub Pages yumuşak sınırı 1 GB';
    el.innerHTML =
      '<span class="depo-yazi">Depo <b>%' + yazi + '</b> dolu · ' + boyut(d.bayt) + ' / 1 GB</span>' +
      '<span class="depo-bar"><i style="width:' + Math.max(0.6, Math.min(100, yuzde)) + '%"></i></span>';
    alt.appendChild(el);
  }

  /* ---------- başlat ---------- */

  function baslat() {
    sayfaIskeleti();
    servisCalisaniniKaydet();
    var btn = document.querySelector('.theme-toggle:not(.esit-dugme)');
    if (btn) btn.addEventListener('click', temaDegistir);
    butonuGuncelle();
    aktifBaglanti();
    mobilMenu();

    depoCubugu();

    var yil = document.querySelector('[data-yil]');
    if (yil) yil.textContent = new Date().getFullYear();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', baslat);
  } else {
    baslat();
  }

  /* ---------- geri alınamaz işlemler için iki aşamalı onay ----------
     Sıfırlama düğmeleri tek tıkla ilerlemeyi siliyordu. Artık iki ayrı soru
     sorulur: ilki ne silineceğini sayısıyla söyler, ikincisi son uyarıdır.
     Eşitleme açıksa silme diğer cihazlara da gider — bunu da yazarız. */

  function ikiKereSor(ne, sayi, yedekli) {
    var esitli = !!(window.FIREBASE_AYAR);
    var ilk = ne + '\n\n' +
      (sayi ? sayi + ' kayıt silinecek.\n' : '') +
      (yedekli ? 'Önce bu tarayıcıda geri alma yedeği oluşturulacak.' : 'Bu işlem geri alınamaz.') +
      (esitli ? '\nEşitleme açıksa silme diğer cihazlarına da yansır.' : '') +
      '\n\nDevam edilsin mi?';
    if (!window.confirm(ilk)) return false;
    return window.confirm('SON UYARI\n\n' +
      (sayi ? sayi + ' kayıt' : 'İlerlemen') + (yedekli ? ' sıfırlanacak. Gerçekten emin misin?' : ' kalıcı olarak silinecek. Gerçekten emin misin?'));
  }

  /* Kelime ve öbek desteleri aynı çalışma ayarlarını kullanır. */
  function desteAyarlariBagla(sonra) {
    var hedef = document.getElementById('gunlukHedef');
    var tavan = document.getElementById('gunlukTavan');
    var sinirsiz = document.getElementById('gunlukSinirsiz');
    var mesaj = document.getElementById('desteAyarMesaj');
    var Il = window.YDS.Ilerleme;
    var sonHedef, sonTavan;
    if (!hedef || !tavan || !sinirsiz || !Il) return;
    function gecerli(el) {
      var n = Number(el.value);
      var ok = el.value.trim() !== '' && Number.isSafeInteger(n) && n >= 0;
      el.setCustomValidity(ok ? '' : '0 veya daha büyük bir tam sayı gir.');
      el.setAttribute('aria-invalid', ok ? 'false' : 'true');
      return ok;
    }
    function tazele() {
      var yeniHedef = Il.gunlukHedef(), toplam = Il.gunlukTavan();
      var degisti = yeniHedef !== sonHedef || toplam !== sonTavan;
      sonHedef = yeniHedef; sonTavan = toplam;
      hedef.value = String(yeniHedef);
      sinirsiz.checked = toplam === Infinity;
      tavan.disabled = sinirsiz.checked;
      if (!sinirsiz.checked) tavan.value = String(toplam);
      else if (!tavan.value) tavan.value = '30';
      hedef.setCustomValidity(''); tavan.setCustomValidity('');
      hedef.setAttribute('aria-invalid', 'false'); tavan.setAttribute('aria-invalid', 'false');
      return degisti;
    }
    function kaydet(el) {
      if (!gecerli(el)) { if (mesaj) mesaj.textContent = 'Ayar kaydedilmedi. 0 veya daha büyük bir tam sayı gir.'; return; }
      var ok = el === hedef ? Il.gunlukHedefAyarla(el.value) : Il.gunlukTavanAyarla(el.value);
      if (!ok) { depolamaUyarisi(); return; }
      sonHedef = Il.gunlukHedef(); sonTavan = Il.gunlukTavan();
      if (mesaj) mesaj.textContent = 'Deste ayarları kaydedildi.';
      if (sonra) sonra();
    }
    [hedef, tavan].forEach(function (el) {
      el.addEventListener('input', function () { gecerli(el); });
      el.addEventListener('change', function () { kaydet(el); });
    });
    sinirsiz.addEventListener('change', function () {
      if (!sinirsiz.checked && !gecerli(tavan)) { tavan.disabled = false; tavan.focus(); return; }
      if (!Il.gunlukTavanAyarla(sinirsiz.checked ? 'sinirsiz' : tavan.value)) { depolamaUyarisi(); tazele(); return; }
      tazele();
      if (mesaj) mesaj.textContent = 'Deste ayarları kaydedildi.';
      if (sonra) sonra();
    });
    window.addEventListener('yds-depo-degisti', function (e) {
      var d = e && e.detail;
      if (!d || (d.kaynak !== 'bulut' && d.kaynak !== 'sekme')) return;
      if (!d.anahtarlar || d.anahtarlar.some(function (k) { return k === 'yds-gunluk-yeni' || k === 'yds-gunluk-tavan'; })) {
        if (tazele() && sonra) sonra();
      }
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted && tazele() && sonra) sonra(); });
    tazele();
  }

  function depolamaUyarisi() {
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', depolamaUyarisi, { once: true });
      return;
    }
    if (document.getElementById('depolamaUyarisi')) return;
    var uyari = document.createElement('p');
    uyari.id = 'depolamaUyarisi'; uyari.className = 'card';
    uyari.setAttribute('role', 'alert');
    uyari.textContent = 'İlerlemenin bir bölümü veya yerel kopyası kaydedilemedi. Bu sekmeyi kapatmadan Ayarlar’dan yedek indir; tarayıcının depolama alanını kontrol et. Kaydetme tamamlanana kadar ilerleme göstergelerine güvenme.';
    var bag = document.createElement('a'); bag.href = '/ayarlar.html'; bag.textContent = ' Yedekleme ayarlarını aç';
    uyari.appendChild(bag); document.body.insertBefore(uyari, document.body.firstChild);
  }

  /* Sıfırlamadan sonra "Geri al" kutusunu yönetir. Yedek Ilerleme modülünde
     tutulur; burada yalnız gösterim ve tıklama vardır. */
  function geriAlKutusu(sonra) {
    var kutu = document.getElementById('geriAlKutu');
    if (!kutu || !window.YDS.Ilerleme || !window.YDS.Ilerleme.yedekBilgisi) return function () {};
    var Il = window.YDS.Ilerleme;

    function ciz() {
      var y = Il.yedekBilgisi();
      // Son kurtarma yedeği geri alınana veya yenisiyle değiştirilene kadar görünür.
      if (!y) { kutu.hidden = true; return; }
      kutu.hidden = false;
      var d = new Date(y.zaman);
      document.getElementById('geriAlMetin').textContent =
        'Son sıfırlama (' + d.toLocaleDateString('tr-TR') + ' ' +
        d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + ', ' +
        y.kayit + ' kayıt) geri alınabilir.';
    }

    document.getElementById('geriAl').addEventListener('click', function () {
      if (!Il.yedegiGeriAl()) { depolamaUyarisi(); return; }
      kutu.hidden = true;
      if (sonra) sonra();
    });

    ciz();
    return ciz;
  }

  /* Anlam yıldızı: çok anlamlı kelimelerde bu anlamın YDS önemi (1-4).
     Dolu yıldız kadar önemli; boşlar ölçeği görünür kılar (★★★☆). */
  var YILDIZ_BASLIK = {
    4: 'YDS\'de asıl sorulan anlam',
    3: 'Sık geçer, bilinmeli',
    2: 'Ara sıra geçer',
    1: 'Nadir, ikincil anlam'
  };

  function yildiz(a) {
    var n = a && a.yz;
    if (!n) return '';
    return '<span class="yildiz" title="' + YILDIZ_BASLIK[n] + '">' +
           '<b>' + Array(n + 1).join('★') + '</b>' +
           Array(5 - n).join('☆') + '</span>';
  }

  /* Kartın içinde metin seçili mi? Kartın her yeri tıklanınca çevrilir; ama
     kullanıcı örnek cümleyi kopyalamak için sürüklediyse ya da bir kelimeye
     çift tıkladıysa kart çevrilmemeli — yoksa seçim anında kaybolur.
     Seçim ucu kartın dışındaysa (sayfanın başka yerinden sürüklenmişse)
     tıklama normal davranır. */
  function metinSecildi(el) {
    var s = window.getSelection ? window.getSelection() : null;
    if (!s || s.isCollapsed || !s.rangeCount) return false;
    // Metin Selection'dan değil Range'den okunuyor: Selection.toString()
    // odaklanmamış belgede (başsız tarayıcı, test koşumu) boş dönebiliyor,
    // Range.toString() her durumda seçili metni veriyor.
    if (!String(s.getRangeAt(0)).trim()) return false;
    return el.contains(s.anchorNode) || el.contains(s.focusNode);
  }

  /* Tembel bir veri dosyası yüklenemediğinde: site yayınlanmış ve bu belgenin
     sürüm klasörü kaldırılmış olabilir. Güncel manifest başka sürüm söylüyorsa
     yenileme önerilir; ağ yoksa ya da sürüm aynıysa sessiz kalınır. */
  var eskiSurumUyarildi = false;
  function eskiSurumDenetle() {
    if (eskiSurumUyarildi || !window.YDS_SURUM || typeof window.fetch !== 'function') return;
    window.fetch('/release-manifest.json', { cache: 'no-store' }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (m) {
      if (eskiSurumUyarildi || !m || typeof m.surum !== 'string' || m.surum === window.YDS_SURUM) return;
      eskiSurumUyarildi = true;
      var kutu = document.createElement('div');
      kutu.id = 'eskiSurumBildirimi';
      kutu.className = 'surum-bildirimi';
      kutu.setAttribute('role', 'status');
      kutu.innerHTML = '<span>Site güncellendi; bu sayfa eski sürümde kaldı ve bazı veriler yüklenemiyor.</span>' +
        '<button class="btn sm" type="button">Sayfayı yenile</button>';
      kutu.querySelector('button').addEventListener('click', function () { yenidenYukle('eski-surum'); });
      surumBildiriminiYerlestir(kutu);
    }).catch(function () {});
  }

  window.YDS = {
    Depo: Depo, sadelestir: sadelestir, karistir: karistir, kacar: kacar,
    ikiKereSor: ikiKereSor, geriAlKutusu: geriAlKutusu, desteAyarlariBagla: desteAyarlariBagla, yildiz: yildiz,
    yenidenYukle: yenidenYukle, depolamaUyarisi: depolamaUyarisi, eskiSurumDenetle: eskiSurumDenetle,
    varlikYolu: function (yol) {
      var kok = window.YDS_VARLIK_KOKU || '';
      return /^(assets|data)\//.test(yol) ? kok + yol : yol;
    },
    hareket: hareket, metinSecildi: metinSecildi
  };
})();
