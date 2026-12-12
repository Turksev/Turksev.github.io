/* ============================================================
   İlerleme modülü — tüm sayfaların paylaştığı öğrenme durumu

   Sakladıkları (localStorage):
     yds-leitner   { "abandon": {k: kutu 1-5, g: sonraki tekrar günü}, ... }
     yds-yanlis    yanlış cevaplanan soruların defteri
     yds-kategori  { "Kelime": {d: doğru, y: yanlış}, ... }
     yds-gecmis    son 50 test sonucu
     yds-bilinen   (eski sürüm) ilk açılışta Leitner'a taşınır

   Gün hesabı: yerel saat diliminde gün numarası. Saat farkı sorunları
   olmasın diye tarih değil, "epoch'tan bu yana kaçıncı gün" saklanır.
   ============================================================ */

(function () {
  'use strict';

  var Depo = window.YDS.Depo;
  var Motor = window.YDS.EsitlemeMotoru;

  function ilerlemeKimligi(en, tur) {
    return Motor && Motor.ilerlemeKimligi
      ? Motor.ilerlemeKimligi(en, tur || 'kelime')
      : String(en || '');
  }

  function kimlikCoz(id) {
    return Motor && Motor.ilerlemeKimliginiCoz
      ? Motor.ilerlemeKimliginiCoz(id)
      : { ad: String(id || ''), tur: '' };
  }

  function leitnerKaydiSec(a, b) {
    if (!a) return b;
    if (!b) return a;
    var ca = typeof a.c === 'number' ? a.c : (a.g || 0);
    var cb = typeof b.c === 'number' ? b.c : (b.g || 0);
    if (ca !== cb) return ca > cb ? a : b;
    return (a.k || 0) >= (b.k || 0) ? a : b;
  }

  var K_LEITNER = 'yds-leitner';
  var K_YANLIS = 'yds-yanlis';
  var K_KATEGORI = 'yds-kategori';
  var K_GECMIS = 'yds-gecmis';
  var K_BILINEN = 'yds-bilinen';
  var K_TEST_YANLIS = 'yds-test-yanlis';  // günün testinde bilinemeyen kelimeler {en: {n, t}}
  var K_YEDEK = 'yds-son-yedek';          // sıfırlamadan hemen önceki hal (geri almak için)
  var K_GUNLUK = 'yds-gunluk-yeni';     // günlük yeni kelime kotası
  var K_YENI_SAYAC = 'yds-yeni-sayac';  // {g: gün, n: bugün açılan yeni kart (toplam), ek, p: cihaz payları}
  var K_TAVAN = 'yds-gunluk-tavan';     // günlük TOPLAM kart sınırı (yeni + tekrar)
  var TARIHCE_ALANLARI = Motor && Motor.KART_GECMISI_ALANLARI ? Motor.KART_GECMISI_ALANLARI : [];
  var tarihceAktor = Depo.aktor || ('h'+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2)).slice(0,24);

  /* Kutu numarasına göre tekrar aralığı (gün). 5. kutu son duraktır:
     kullanıcı ilerlemeyi sıfırlayana kadar öğrenilmiş olarak kalır ve
     çalışma destesine yeniden girmez. */
  var ARALIK = { 1: 1, 2: 3, 3: 7, 4: 15 };
  var EN_UST_KUTU = 5;
  var GECMIS_SINIRI = 50;

  /* Günde kaç YENİ kelime açılacağı. Tekrarı gelenler bu kotaya dahil
     değildir — onlar zaten başlanmış kelimelerdir ve ertelenirse birikir. */
  var GUNLUK_VARSAYILAN = 20;

  // Kalıcı eski gün anahtarı. UTC takvim sıra numarası değildir; değiştirmek
  // geçmiş kayıtları ve tekrar vadelerini kaydırır. Görünümde gunTarihi kullanılır.
  function tarihGunu(d) {
    if (!d || typeof d.getTime !== 'function' || !isFinite(d.getTime())) return NaN;
    var geceYarisi = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.floor(geceYarisi / 86400000);
  }
  function bugun() { return tarihGunu(new Date()); }

  function gunTarihi(g) {
    if (!Number.isSafeInteger(g) || g < 0) return null;
    var taban = new Date(g * 86400000), adaylar = [];
    if (!isFinite(taban.getTime())) return null;
    for (var i = 0; i <= 1; i++) {
      var aday = new Date(taban.getUTCFullYear(), taban.getUTCMonth(), taban.getUTCDate() + i, 12);
      if (tarihGunu(aday) === g) adaylar.push(aday);
    }
    // Bazı eski DST geçişleri iki tarihi aynı anahtara sıkıştırmıştır.
    // Kayıp bilgiyi tahmin ederek yanlış bir güne atama; depo değişmez.
    return adaylar.length === 1 ? adaylar[0] : null;
  }

  /* ---------- Leitner ---------- */

  var okunanLeitner = Depo.oku(K_LEITNER, null);
  var leitner = (okunanLeitner && typeof okunanLeitner === 'object' &&
    !Array.isArray(okunanLeitner)) ? okunanLeitner : {};

  // Eski "bilinen kelimeler" listesini mevcut Leitner'a kayıpsız ekle.
  // Kaynak anahtar ancak yeni zarf gerçekten yazıldıktan sonra tüketilir;
  // kota/gizli mod hatasında sonraki açılış güvenle yeniden dener.
  var eskiBilinen = Depo.oku(K_BILINEN, null);
  if (Array.isArray(eskiBilinen)) {
    var gocAdayi = {};
    Object.keys(leitner).forEach(function (en) { gocAdayi[en] = leitner[en]; });
    eskiBilinen.forEach(function (en) {
      en = ilerlemeKimligi(en, 'kelime');
      // Eski liste yalnız eksik kartları tamamlar. Kaynak anahtarın silinmesi
      // ayrı bir nedenle başarısız olup göç yeniden denenirse, sonradan
      // çalışılmış mevcut kartı tekrar 4. kutuya yükseltmez.
      if (!gocAdayi[en]) gocAdayi[en] = { k: 4, g: bugun() + ARALIK[4] };
    });
    if (Depo.yaz(K_LEITNER, gocAdayi) !== false) {
      leitner = gocAdayi;
      Depo.sil(K_BILINEN);
    }
  } else if (!okunanLeitner) {
    // Boş başlangıcı da yalnız başarılı yazımdan sonra kalıcı kabul et.
    Depo.yaz(K_LEITNER, leitner);
  }

  /* Öbek anahtar standardı (06.09.2026): çekimli eski anahtarlarla ("looking at")
     kaydedilmiş ilerleme lemmaya ("look at") taşınır; iki kayıt varsa daha ileri
     olan kalır. Tablo (window.OBEK_TAKMA) obekler.js ile gelir; veri.js öbekleri
     sonradan yüklediğinde de çağrılır. Eşitlemeden eski kimlik geri gelirse bir
     sonraki yüklemede yeniden taşınır. */
  function obekTakmaGocu() {
    var takma = window.OBEK_TAKMA;
    if (!takma) return 0;
    leitneriTazele();
    var aday = null, tasinan = 0;
    Object.keys(takma).forEach(function (eski) {
      if (!leitner[eski]) return;
      if (!aday) aday = leitnerKopyasi();
      var yeni = String(takma[eski]);
      aday[yeni] = leitnerKaydiSec(aday[yeni], aday[eski]);
      delete aday[eski];
      tasinan++;
    });
    if (aday) {
      if (Depo.yaz(K_LEITNER, aday) === false) return 0;
      leitner = aday;
    }
    return tasinan;
  }
  obekTakmaGocu();

  function leitnerKopyasi() {
    var sonuc = {};
    Object.keys(leitner).forEach(function (en) { sonuc[en] = leitner[en]; });
    return sonuc;
  }

  function kaydet(aday) {
    var basarili = Depo.yaz(K_LEITNER, aday) !== false;
    if (basarili) leitner = aday;
    return basarili;
  }

  /* Başka sekmenin yazımı bu sekmeye olay olarak ulaşmadan (ya da bir okuma
     onu sessizce birleştirdikten sonra) bellekteki kopya bayat kalabilir. Kart
     sonucunu hesaplayan ve tam kopya yazan her işlem önce bunu çağırır; yoksa
     öbür sekmenin yeni kartı silinir, aynı kart iki kez "yeni" sayılırdı. */
  function leitneriTazele() {
    var guncel = Depo.oku(K_LEITNER, {});
    leitner = (guncel && typeof guncel === 'object' && !Array.isArray(guncel)) ? guncel : {};
  }

  function kayitYaz(en, kayit, tur) {
    en = ilerlemeKimligi(en, tur);
    var aday = leitnerKopyasi();
    aday[en] = kayit;
    // İlk açılış: kelime ilk kez bir kutuya giriyor. Yalnız "sona at" işareti taşıyan (k: 0)
    // kaydı olan kelime de ilk cevabında yeni açılmış sayılır; işaretin kendisi sayılmaz.
    var onceki = leitner[en];
    var ilk = (!onceki || !(onceki.k > 0)) && kayit.k > 0;
    if (ilk && Depo.paketYaz) {
      var p = {}, s = bugunkuSayac();
      p[K_LEITNER] = aday;
      p[K_YENI_SAYAC] = sayacKaydi(s, true, 0);
      if (Depo.paketYaz(p, 'kart') === false) return false;
      leitneriTazele();
      return true;
    }
    var basarili;
    if (Depo.kayitlariYaz) {
      var degisiklik = {};
      degisiklik[en] = kayit;
      basarili = Depo.kayitlariYaz(K_LEITNER, degisiklik) !== false;
      if (basarili) leitneriTazele();
    } else basarili = kaydet(aday);
    if (basarili && ilk && !Depo.paketYaz) return yeniAcildiSay();
    return basarili;
  }

  function kayitlariYaz(degisiklikler, tur) {
    var duzeltilmis = {};
    var aday = leitnerKopyasi();
    Object.keys(degisiklikler || {}).forEach(function (en) {
      var yeni = tur === 'depo' ? en : ilerlemeKimligi(en, tur);
      duzeltilmis[yeni] = leitnerKaydiSec(duzeltilmis[yeni], degisiklikler[en]);
    });
    Object.keys(duzeltilmis).forEach(function (en) { aday[en] = duzeltilmis[en]; });
    var basarili;
    if (Depo.kayitlariYaz) {
      basarili = Depo.kayitlariYaz(K_LEITNER, duzeltilmis) !== false;
      if (basarili) leitneriTazele();
    } else basarili = kaydet(aday);
    return basarili;
  }

  function kayitlariSil(adlar, tur) {
    leitneriTazele();
    var duzeltilmis = (adlar || []).map(function (en) {
      return ilerlemeKimligi(en, tur);
    });
    var aday = leitnerKopyasi();
    var paket = {};
    duzeltilmis.forEach(function(en){var oldHistory=false;
      if(TARIHCE_ALANLARI.length){var key=tarihceAnahtari(en,tur||'kelime');oldHistory=!!(Depo.oku(key.alan,{})||{})[key.kart];}
      if(aday[en]||oldHistory)tarihcePaketeEkle(paket,en,tur||'kelime','sifirla',aday[en],null,'durum');});
    duzeltilmis.forEach(function (en) { delete aday[en]; });
    if(TARIHCE_ALANLARI.length){var sil={};sil[K_LEITNER]=duzeltilmis;if(!paketKalici(paket,'kart-sifirla',sil))return false;leitneriTazele();return true;}
    var basarili;
    if (Depo.kayitlariSil) {
      basarili = Depo.kayitlariSil(K_LEITNER, duzeltilmis) !== false;
      if (basarili) leitneriTazele();
    } else basarili = kaydet(aday);
    return basarili;
  }

  // Başka sekme veya bulut yeni bir zarf uyguladığında bellekteki Leitner
  // kopyasını da yenile; sonraki kart eski anlık görüntüyü geri yazmasın.
  window.addEventListener('yds-depo-degisti', function (e) {
    var adlar = e && e.detail && e.detail.anahtarlar;
    if (adlar && adlar.indexOf(K_LEITNER) !== -1) leitneriTazele();
  });

  function kutu(en, tur) {
    en = ilerlemeKimligi(en, tur);
    return leitner[en] ? leitner[en].k : 0;
  }

  function kayit(en, tur) {
    en = ilerlemeKimligi(en, tur);
    var r = leitner[en];
    if (!r) return null;
    var sonuc = {
      k: r.k,
      g: r.g,
      c: r.c,
      m: r.m || 0,
      kalan: Math.max(0, r.g - bugun())
    };
    if (r.s) sonuc.s = 1;   // sona atıldı (bkz. sonaAt)
    return sonuc;
  }

  /* Calisilmis her sey: {"abandon": {k: kutu, g: tekrar gunu}, …}
     Durum sayfasi bunu kullanir — kelime, obek, aile uyesi hepsi ayni tabloda. */
  function tumKayitlar() {
    var kopya = {};
    Object.keys(leitner).forEach(function (a) {
      // Sona atılmış ama hiç çalışılmamış kelime (k: 0) çalışılmış değildir.
      if (!(leitner[a].k > 0)) return;
      kopya[a] = {
        k: leitner[a].k,
        g: leitner[a].g,
        c: leitner[a].c,
        m: leitner[a].m || 0,
        kalan: Math.max(0, leitner[a].g - bugun())
      };
    });
    return kopya;
  }

  /* Yalnizca BASLANMIS kelimeler icin: tekrar gunu geldi mi?
     Hic calisilmamis kelime "vadesi gelmis" sayilmaz — o yeni kelimedir ve
     gunluk kotayla acilir. Ikisini ayirmazsak ilk gun 7.912 kart cikardi. */
  /* En üst kutuya çıkan kelime öğrenilmiş sayılır ve yeniden vadesi gelmez. */
  function mezunMu(en, tur) { return kutu(en, tur) >= EN_UST_KUTU; }

  function vadesiGeldiMi(en, tur) {
    en = ilerlemeKimligi(en, tur);
    var kayit = leitner[en];
    // k: 0 kayıt yalnız "sona at" işareti taşır (bkz. sonaAt): çalışılmamıştır, vadesi olmaz.
    if (!kayit || !(kayit.k > 0) || kayit.k >= EN_UST_KUTU) return false;
    return kayit.g <= bugun();
  }

  /* Hiç çalışılmamış kelime: kaydı yok ya da kaydı yalnız "sona at" işareti taşıyor (k: 0). */
  function yeniMi(en, tur) {
    var r = leitner[ilerlemeKimligi(en, tur)];
    return !r || !(r.k > 0);
  }

  function hamKayit(en, tur) { return leitner[ilerlemeKimligi(en, tur)] || null; }

  /* Cevap kaydı. "Sona at" işareti (s) cevaplarla silinmez: kullanıcı "geri al" demeden
     kelime deste sonunda kalır. */
  function kayitKur(k, g, onceki) {
    var r = { k: k, g: g, c: bugun(), m: 0 };
    if (onceki && onceki.s) r.s = 1;
    return r;
  }

  /* ---------- sona atma ----------
     Kullanıcının şimdilik öğrenmek istemediği kelime (17 Ekim 2026 kararı). Kayıt
     silinmez, s: 1 işareti konur; hiç çalışılmamış kelimeye k: 0'lık bir kayıt açılır
     (yeni sayılmaya devam eder, vadesi gelmez, günlük yeni sayacını artırmaz; durum
     sayfası onu çalışılmış saymaz). Deste (destelik) ve oyun sırası (oyun-hesap.js sira)
     işaretli kelimeleri kendi gruplarının sonuna koyar: başka yeni ya da tekrar kelime
     kaldığı sürece gelmezler. "Geri al" işareti kaldırır; k: 0 kayıt tamamen silinir.
     Eşitlemeye ayrı alan gerekmez: işaret yds-leitner kaydının içinde taşınır. */
  function sonaAtildiMi(en, tur) {
    var r = leitner[ilerlemeKimligi(en, tur)];
    return !!(r && r.s);
  }

  function sonaAt(en, tur) {
    leitneriTazele();
    var ham = hamKayit(en, tur);
    if (ham && ham.s) return true;
    var r = {};
    if (ham) Object.keys(ham).forEach(function (alan) { r[alan] = ham[alan]; });
    else { r.k = 0; r.g = 0; r.c = bugun(); r.m = 0; }
    r.s = 1;
    return kayitYaz(en, r, tur);
  }

  function sonaAtmayiGeriAl(en, tur) {
    leitneriTazele();
    var ham = hamKayit(en, tur);
    if (!ham || !ham.s) return true;
    if (!(ham.k > 0)) return kayitlariSil([en], tur);
    var r = {};
    Object.keys(ham).forEach(function (alan) { if (alan !== 's') r[alan] = ham[alan]; });
    return kayitYaz(en, r, tur);
  }

  /* ---------- günlük yeni kelime kotası ---------- */

  function gunlukHedef() {
    var n = Depo.oku(K_GUNLUK, GUNLUK_VARSAYILAN);
    return Number.isSafeInteger(n) && n >= 0 ? n : GUNLUK_VARSAYILAN;
  }

  function kartSayisi(n) {
    if ((typeof n !== 'number' && typeof n !== 'string') || String(n).trim() === '') return null;
    var sayi = Number(n);
    return Number.isSafeInteger(sayi) && sayi >= 0 ? sayi : null;
  }

  function gunlukHedefAyarla(n) {
    var sayi = kartSayisi(n);
    return sayi !== null && Depo.yaz(K_GUNLUK, sayi) !== false;
  }

  /* ---------- günlük toplam kart tavanı ----------
     Tekrarlar eskiden sınırsızdı: aylarca biriken vadeler tek destede karşına
     çıkıyordu. Tavan, destenin boyunu senin belirlediğin sayıda tutar.
     Vadesi gelmiş tekrarlar kapasiteyi önce kullanır; kalan yer yeni kartlara
     ayrılır. Böylece tekrar borcu büyürken yeni kart yükü otomatik azalır. */

  var TAVAN_VARSAYILAN = 30;

  function gunlukTavan() {
    var n = Depo.oku(K_TAVAN, TAVAN_VARSAYILAN);
    if (n === 'sinirsiz') return Infinity;
    return Number.isSafeInteger(n) && n >= 0 ? n : TAVAN_VARSAYILAN;
  }

  function gunlukTavanAyarla(n) {
    if (n === 'sinirsiz') return Depo.yaz(K_TAVAN, n) !== false;
    var sayi = kartSayisi(n);
    return sayi !== null && Depo.yaz(K_TAVAN, sayi) !== false;
  }

  function bugunkuSayac() {
    var s = Depo.oku(K_YENI_SAYAC, null);
    if (!s || s.g !== bugun()) return { n: 0, ek: 0, p: {} };
    var p = paylariCoz(s, ['n']);
    return { n: paylariTopla(p, ['n']).n, ek: sayacDegeri(s.ek), p: p };
  }

  /* Bugünün sayaç kaydı: bu cihazın payı bir artırılır (ekle) ya da ek pay
     genişletilir; toplam payların toplamıdır. Diğer cihazların payları korunur. */
  function sayacKaydi(s, ekle, ekFark) {
    var p = {};
    Object.keys(s.p || {}).forEach(function (c) { p[c] = { n: s.p[c].n }; });
    if (ekle) {
      var benim = p[cihaz()] || { n: 0 };
      benim.n += 1;
      p[cihaz()] = benim;
    }
    return { g: bugun(), n: paylariTopla(p, ['n']).n, ek: s.ek + (ekFark || 0), p: p };
  }

  function bugunAcilanYeni() { return bugunkuSayac().n; }

  /* Bugünün kotası = günlük hedef + kullanıcının elle eklediği pay. */
  function yeniKotasiKalan() {
    var s = bugunkuSayac();
    var hedef = gunlukHedef();
    return hedef === 0 ? 0 : Math.max(0, hedef + s.ek - s.n);
  }

  function desteKapasitesi() {
    var tavan = gunlukTavan();
    return tavan === 0 ? 0 : tavan + bugunkuSayac().ek;
  }

  /* "Devam et": kotayı bugünlük genişletir. Hedefi kalıcı değiştirmez. */
  function kotaArtir(n) {
    var s = bugunkuSayac();
    return Depo.yaz(K_YENI_SAYAC, sayacKaydi(s, false, parseInt(n, 10) || gunlukHedef())) !== false;
  }

  function yeniAcildiSay() {
    var s = bugunkuSayac();
    return Depo.yaz(K_YENI_SAYAC, sayacKaydi(s, true, 0)) !== false;
  }

  /* ---------- günlük çalışma sayaçları ----------
     İstatistik sayfası "hız ve ivme"yi buradan hesaplar. Leitner kaydı yalnız
     kartın SON çalışıldığı günü (c) tutar; aynı kart ikinci kez çalışılınca eski
     gün kaybolur, dolayısıyla geçmiş günlerin gerçek yükü ondan çıkarılamaz.
     Bu yüzden günlük toplamlar ayrı ve yalnız artan sayaçlarda tutulur.

       { "20338": {t, y, d, m, z} }
       t: cevaplanan kart (Bildim + İpucuyla + Bilemedim)
       y: o gün ilk kez açılan kart
       d: doğru bilinen kart
       m: 5. kutuya (mezuniyet) ilk kez çıkan kart
       z: "Zaten biliyorum" işaretlemeleri. Ham t/d/n/b dışında saklanır;
          gunlukKayitlar bunları istatistik toplamlarına bir kez ekler.

     Cihazlar arası: her günün kaydı cihaz payları taşır, p = { cihaz: {t,y,d,m,z} };
     toplam alanlar payların toplamıdır ve okuyucular yalnız toplamı görür. Bu
     cihaz yalnız kendi payını artırır; eşitleme payları cihaz başına "büyük olan"
     kuralıyla birleştirir (esitleme-veri.js). Böylece aynı gün iki cihazda yapılan
     çalışma ne kaybolur ne yeniden sayılır. Pay bilgisi olmayan eski kayıt '*'
     payı sayılır. Sınır: eski sürümle açık kalmış bir sekme payı olmayan toplam
     yazarsa o gün bir kez fazla sayılabilir. */
  var K_GUNLUK_KAYIT = 'yds-gunluk-kayit';
  var K_GUNLUK_SONUC = 'yds-gunluk-sonuc';
  var GUNLUK_KAYIT_SINIRI = 800;              // ~2 yıl; fazlası en eskiden budanır
  // n/b are the new, hint-inclusive assessed/known counts. Old t-d cannot
  // separate failed answers from hinted successes and is never reconstructed.
  var GUNLUK_ALANLAR = ['t', 'y', 'd', 'm', 'z', 'n', 'b'];

  function gunlukKayitlar() {
    var ham = Depo.oku(K_GUNLUK_KAYIT, null);
    var sonuc = {};
    if (!ham || typeof ham !== 'object' || Array.isArray(ham)) ham={};
    Object.keys(ham).forEach(function (g) {
      var kayit = ham[g];
      if (!/^\d{1,7}$/.test(g) || !kayit || typeof kayit !== 'object') return;
      var temiz = {};
      GUNLUK_ALANLAR.forEach(function (alan) {
        var v = kayit[alan];
        temiz[alan] = (typeof v === 'number' && isFinite(v) && v > 0) ? Math.floor(v) : 0;
      });
      sonuc[g] = temiz;
    });
    var yeni=Depo.oku(K_GUNLUK_SONUC,{})||{};
    Object.keys(yeni).forEach(function(g){if(!/^\d{1,7}$/.test(g)||!yeni[g])return;
      var r=sonuc[g]||{t:0,y:0,d:0,m:0,z:0,n:0,b:0};r.n=sayacDegeri(yeni[g].n);r.b=sayacDegeri(yeni[g].b);
      // New per-page counts are a proven lower bound if legacy same-device
      // counters lost a concurrent tab's increment.
      r.t=Math.max(r.t,r.n);r.d=Math.max(r.d,r.b);sonuc[g]=r;});
    // Keep the stored protocol compatible with older tabs/backups. The reader
    // includes every recorded "already known" choice in assessed/known totals,
    // including older z counts, without rewriting or double-counting the data.
    Object.keys(sonuc).forEach(function(g){var r=sonuc[g];
      ['t','d','n','b'].forEach(function(field){r[field]+=r.z;});});
    return sonuc;
  }

  /* Bugünün sayacına ekler. Yazma başarısız olursa (kota dolu, gizli mod)
     sessizce geçilir: istatistik kaydı hiçbir zaman çalışmayı engellememeli. */
  function cihaz() { return (typeof Depo.cihaz === 'string' && Depo.cihaz) || 'yerel'; }
  function sayacDegeri(v) { return (typeof v === 'number' && isFinite(v) && v > 0) ? Math.floor(v) : 0; }
  function paylariCoz(kayit, alanlar) {
    var p = {};
    if (kayit && kayit.p && typeof kayit.p === 'object' && !Array.isArray(kayit.p)) {
      Object.keys(kayit.p).forEach(function (c) {
        var pay = kayit.p[c], temiz = {}, dolu = false;
        if (!pay || typeof pay !== 'object' || !/^[a-z0-9*]{1,24}$/.test(c)) return;
        alanlar.forEach(function (alan) { temiz[alan] = sayacDegeri(pay[alan]); if (temiz[alan]) dolu = true; });
        if (dolu) p[c] = temiz;
      });
    } else if (kayit && typeof kayit === 'object') {
      var eski = {}, eskiDolu = false;
      alanlar.forEach(function (alan) { eski[alan] = sayacDegeri(kayit[alan]); if (eski[alan]) eskiDolu = true; });
      if (eskiDolu) p['*'] = eski;
    }
    return p;
  }
  function paylariTopla(p, alanlar) {
    var v = {};
    alanlar.forEach(function (alan) {
      v[alan] = Object.keys(p).reduce(function (n, c) { return n + p[c][alan]; }, 0);
    });
    v.p = p;
    return v;
  }
  function hamGunlukKayitlar() {
    var ham = Depo.oku(K_GUNLUK_KAYIT, null);
    return (ham && typeof ham === 'object' && !Array.isArray(ham)) ? ham : {};
  }

  function gunlukIsle(ekler) {
    var g = String(bugun());
    var ham = hamGunlukKayitlar();
    var p = paylariCoz(ham[g], GUNLUK_ALANLAR);
    var benim = p[cihaz()] || {};
    GUNLUK_ALANLAR.forEach(function (alan) { benim[alan] = sayacDegeri(benim[alan]) + (ekler[alan] || 0); });
    p[cihaz()] = benim;
    var yeni = paylariTopla(p, GUNLUK_ALANLAR);
    if (Depo.kayitlariYaz) {
      var degisiklik = {};
      degisiklik[g] = yeni;
      Depo.kayitlariYaz(K_GUNLUK_KAYIT, degisiklik);
    } else {
      ham[g] = yeni;
      Depo.yaz(K_GUNLUK_KAYIT, ham);
    }
    gunlukBuda(gunlukKayitlar(), g);
  }

  function gunlukBuda(kayitlar, bugunku) {
    var gunler = Object.keys(kayitlar);
    if (gunler.length <= GUNLUK_KAYIT_SINIRI || !Depo.kayitlariSil) return;
    gunler.sort(function (a, b) { return Number(a) - Number(b); });
    var silinecek = gunler.slice(0, gunler.length - GUNLUK_KAYIT_SINIRI)
      .filter(function (g) { return g !== bugunku; });
    if (silinecek.length) {Depo.kayitlariSil(K_GUNLUK_KAYIT, silinecek);Depo.kayitlariSil(K_GUNLUK_SONUC, silinecek);}
  }

  function paketKalici(paket,kaynak,sil) {
    if (Depo.paketKayitlariYaz) return Depo.paketKayitlariYaz(paket,sil||{},kaynak)!==false;
    var tam={};Object.keys(paket).concat(Object.keys(sil||{})).forEach(function(k){
      if(k===K_YENI_SAYAC||(Motor&&Motor.TIPLER[k]==='tek')){tam[k]=paket[k];return;}
      tam[k]=Depo.oku(k,{})||{};Object.keys(paket[k]||{}).forEach(function(id){tam[k][id]=paket[k][id];});
      (sil&&sil[k]||[]).forEach(function(id){delete tam[k][id];});
    });paket=tam;
    if (Depo.paketYaz) return Depo.paketYaz(paket,kaynak)!==false;
    // Compatibility for small isolated/old clients. The deployed store commits
    // the whole packet in one envelope write; this fallback rolls back failures.
    var old={},done=[],ok=true;
    Object.keys(paket).some(function(k){old[k]=Depo.oku(k,undefined);if(Depo.yaz(k,paket[k])===false){ok=false;return true;}done.push(k);return false;});
    if(!ok)done.reverse().forEach(function(k){if(old[k]===undefined)Depo.sil(k);else Depo.yaz(k,old[k]);});
    return ok;
  }
  function tarihceAnahtari(id,tur) {
    var key=tur+':'+id;return {alan:Motor.kartGecmisiAlani(key),kart:key};
  }
  var tarihceSira=0;
  var tarihceDonemAktorleri=Object.create(null);
  function tarihceYazari(epoch){
    if(!epoch)return tarihceAktor;
    if(!tarihceDonemAktorleri[epoch])tarihceDonemAktorleri[epoch]=olayKimligi(Date.now()).split('-')[1];
    return tarihceDonemAktorleri[epoch];
  }
  function olayKimligi(at) {
    // The page actor is already random and independent of cloned sessions.
    // A page never reuses its sequence, including across resets/clock rollback.
    return at.toString(36)+'-'+(++tarihceSira).toString(36).padStart(6,'0')+tarihceAktor.slice(-18);
  }
  function tarihcePaketeEkle(paket,id,tur,result,onceki,sonraki,source) {
    if(!TARIHCE_ALANLARI.length)return;
    tur=['kelime','obek','cumle'].indexOf(tur)!==-1?tur:'kelime';
    var key=tarihceAnahtari(id,tur),map=paket[key.alan]||{},stored=Depo.oku(key.alan,{});
    var old=map[key.kart]||(stored&&stored[key.kart]),at=Date.now(),res=['bildim','bilemedim','zaten','sifirla'].indexOf(result);
    var epoch=Depo.alanSifirlama?Depo.alanSifirlama(key.alan):0;
    var valid=Motor.kartGecmisiKaydiGecerli(old)&&Motor.metaKarsilastir(old.q,epoch)>=0,r=valid?JSON.parse(JSON.stringify(old)):
      {v:1,q:epoch,k:['kelime','obek','cumle'].indexOf(tur),p:{},f:at,u:[],e:[]};
    var prev=valid && old.u[1]<3 ? parseInt(old.u[0].split('-')[0],36):null;
    // A legacy client may have reviewed the card without producing an event.
    // Its later day proves that our last event is no longer the previous answer.
    if(prev!==null&&onceki&&typeof onceki.c==='number'&&onceki.c>tarihGunu(new Date(prev)))prev=null;
    // Clock rollback or reset makes the elapsed interval unknown, never negative.
    if(prev!==null && (!Number.isSafeInteger(prev)||prev>at))prev=null;
    var event={id:olayKimligi(at),at:at,day:bugun(),result:result,from:onceki&&onceki.k||0,to:sonraki?sonraki.k:(result==='sifirla'?0:(onceki&&onceki.k||0)),
      previousAt:prev,dueDay:onceki&&typeof onceki.g==='number'?onceki.g:null,source:source||'kart'};
    var writer=tarihceYazari(epoch),p=r.p[writer]||[0,0,0,0,0];
    if(res<3)p[res]++;if(res===1 && event.from>event.to)p[3]++;p[4]++;
    r.p[writer]=p;r.f=Math.min(r.f,at);r.u=[event.id,res];r.e.push(Motor.kartGecmisiOlayKodla(event));
    r.e=r.e.slice(-20);map[key.kart]=r;paket[key.alan]=Motor.kartGecmisiBuda(map);
  }
  function gunlukPaketeEkle(paket,ekler) {
    if(!ekler)return;
    var fields=['t','y','d','m','z'],g=String(bugun()),ham=hamGunlukKayitlar(),p=paylariCoz(ham[g],fields),mine=p[cihaz()]||{};
    fields.forEach(function(a){mine[a]=sayacDegeri(mine[a])+(ekler[a]||0);});
    p[cihaz()]=mine;var patch={};patch[g]=paylariTopla(p,fields);paket[K_GUNLUK_KAYIT]=patch;
    if(ekler.n){var daily=Depo.oku(K_GUNLUK_SONUC,{})||{},epoch=Depo.alanSifirlama?Depo.alanSifirlama(K_GUNLUK_SONUC):0;
      var old=daily[g],shares=paylariCoz(old&&(!Motor||Motor.metaKarsilastir(old.q,epoch)>=0)?old:null,['n','b']);
      var writer=tarihceYazari(epoch),own=shares[writer]||{n:0,b:0};own.n+=ekler.n;own.b+=ekler.b||0;shares[writer]=own;
      var value=paylariTopla(shares,['n','b']);value.q=epoch;paket[K_GUNLUK_SONUC]={};paket[K_GUNLUK_SONUC][g]=value;}
  }
  function sonucKaydet(en,tur,kayit,result,ekler,source,ekPaket,sil) {
    var id=ilerlemeKimligi(en,tur),onceki=leitner[id],p=ekPaket||{};
    if(kayit){var aday={};aday[id]=kayit;p[K_LEITNER]=aday;
      if((!onceki||!(onceki.k>0))&&kayit.k>0)p[K_YENI_SAYAC]=sayacKaydi(bugunkuSayac(),true,0);}
    tarihcePaketeEkle(p,id,tur||'kelime',result,onceki,kayit,source);
    gunlukPaketeEkle(p,ekler);
    if(!paketKalici(p,'kart-sonucu',sil))return false;
    leitneriTazele();if(ekler)gunlukBuda(gunlukKayitlar(),String(bugun()));return true;
  }
  function kartGecmisi() {
    var out={available:!!TARIHCE_ALANLARI.length,partial:false,events:[],cards:[],retainedLimit:20000,perCardLimit:20,earliestAt:null,truncated:false};
    TARIHCE_ALANLARI.forEach(function(key){var map=Depo.oku(key,{});
      if(!map||typeof map!=='object'||Array.isArray(map)){out.partial=true;return;}
      Object.keys(map).forEach(function(id){var r=map[id];if(!Motor.kartGecmisiKaydiGecerli(r)){out.partial=true;return;}
        var kind=['kelime','obek','cumle'][r.k],prefix=kind+':';
        if(id.indexOf(prefix)!==0||Motor.kartGecmisiAlani(id)!==key){out.partial=true;return;}
        var card=id.slice(prefix.length),counts=[0,0,0,0,0];
        Object.keys(r.p).forEach(function(c){for(var i=0;i<5;i++)counts[i]+=r.p[c][i];});
        var kept=0;r.e.forEach(function(s){var e=Motor.kartGecmisiOlayCoz(s);if(!e){out.partial=true;return;}e.card=card;e.kind=kind;out.events.push(e);kept++;
          if(out.earliestAt===null||e.at<out.earliestAt)out.earliestAt=e.at;});
        var pruned=Math.max(0,counts[4]-kept);if(pruned)out.truncated=true;
        out.cards.push({card:card,kind:kind,known:counts[0],unknown:counts[1],sorted:counts[2],drops:counts[3],total:counts[4],firstAt:r.f,
          lastAt:parseInt(r.u[0].split('-')[0],36),retained:kept,pruned:pruned});
      });
    });
    out.events.sort(function(a,b){return a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0);});return out;
  }

  /* Ayıklama: "bunu zaten biliyorum". Kelimeyi en üst kutuya koyar, yani
     doğrudan mezun eder. Hızlıca "Bildim" demekten farkı, kelimenin 1. kutuya
     düşüp ertesi gün tekrara gelmemesidir — 4.760 kelimeyi elden geçirirken
     yarın 4.760 tekrarlık çığ oluşmasın diye. */
  function zatenBiliyorum(en, tur, source) {
    leitneriTazele();
    var ilk = yeniMi(en, tur);
    var onceki = kutu(en, tur);
    if (!sonucKaydet(en,tur,kayitKur(EN_UST_KUTU,bugun(),hamKayit(en,tur)),'zaten',
      {z:1,y:ilk?1:0,m:onceki<EN_UST_KUTU?1:0},source)) return false;
    return EN_UST_KUTU;
  }

  function kalanGun(en, tur) {
    en = ilerlemeKimligi(en, tur);
    var kayit = leitner[en];
    if (!kayit) return 0;
    return Math.max(0, kayit.g - bugun());
  }

  /* Doğru bilindi: bir üst kutuya çık, tekrarı ilerlet. */
  function dogru(en, tur, source, aralikHesapla) {
    leitneriTazele();
    var ilk = yeniMi(en, tur);
    var onceki = kutu(en, tur);
    var k = Math.min(EN_UST_KUTU, onceki + 1);
    var aralik = k >= EN_UST_KUTU ? 0 : ARALIK[k];
    // İsteğe bağlı öneri aynı işlemde kaydedilir. Diğer çalışma türleri,
    // ilk cevap ve mezuniyet her zaman standart aralığı kullanır.
    if (tur === 'kelime' && k > 1 && k < EN_UST_KUTU && typeof aralikHesapla === 'function') {
      try {
        var uyarlanmis = aralikHesapla(en, aralik, kayit(en, tur), bugun());
        if (Number.isSafeInteger(uyarlanmis) && uyarlanmis >= 1 && uyarlanmis <= aralik * 2) aralik = uyarlanmis;
      } catch (e) { /* Geçmiş yoksa kart yine kaydedilmeli. */ }
    }
    if (!sonucKaydet(en,tur,kayitKur(k,bugun()+aralik,hamKayit(en,tur)),'bildim',
      {t:1,d:1,n:1,b:1,y:ilk?1:0,m:(k>=EN_UST_KUTU&&onceki<EN_UST_KUTU)?1:0},source))return false;
    return k;
  }

  /* İpucuyla bilindi: terfi ettirme, aynı kutuda bırak ve yeniden zamanla.
     Hiç çalışılmamış bir kelime bu yolla en fazla 1. kutuya girer. */
  function ipucuyla(en, tur, source) {
    leitneriTazele();
    var ilk = yeniMi(en, tur);
    var onceki = kutu(en, tur);
    var k = Math.max(1, onceki);
    var aralik = k >= EN_UST_KUTU ? 0 : ARALIK[k];
    if(!sonucKaydet(en,tur,kayitKur(k,bugun()+aralik,hamKayit(en,tur)),'bildim',
      {t:1,d:1,n:1,b:1,y:ilk?1:0},source))return false;
    return k;
  }

  /* Yanlış bilindi: BİR kutu geri düş (sıfırlanma yok), yarın tekrar sor.
     Bir aydır bildiğin kelimeyi tek şaşırmada baştan başlatmak, tekrar yükünü
     katlıyordu; bir kutu geri düşmek hem cezayı hem yükü ölçülü tutar. */
  function yanlis(en, tur, source) {
    leitneriTazele();
    var ilk = yeniMi(en, tur);
    var onceki = kutu(en, tur);
    var k = Math.max(1, onceki - 1);
    // Hangi kutuya düşerse düşsün yarın sorulur.
    if(!sonucKaydet(en,tur,kayitKur(k,bugun()+1,hamKayit(en,tur)),'bilemedim',
      {t:1,n:1,y:ilk?1:0},source))return false;
    return k;
  }

  /* ---------- birikmiş tekrarları takvime yayma ----------
     Eski kurgu (her "Bilemedim" 1. kutuya atıyordu, tekrarlara tavan yoktu)
     yüzlerce kelimeyi aynı güne yığmış olabilir. Bu tek seferlik düzeltme
     kayıtları SİLMEZ: verilen havuzdaki vadesi geçmiş kelimeleri, en çok
     gecikmiş olan önce gelecek şekilde günlük tavana göre günlere dağıtır.
     Döndürdüğü değer: {tasinan, gun}. */

  function birikmisiYay(adlar, gunlukPay, tur) {
    leitneriTazele();
    var pay = Math.max(1, parseInt(gunlukPay, 10) || gunlukTavan());
    var b = bugun();
    var kapsam = Object.create(null);
    (adlar || []).forEach(function (ad) { kapsam[ilerlemeKimligi(ad, tur)] = true; });
    var gecikmis = Object.keys(leitner).filter(function (en) {
      var r = leitner[en];
      // Mezun (5. kutu) kart desteye girmez; vadesi geçmiş sayılıp dağıtılmaz.
      return kapsam[en] && r && r.k > 0 && r.k < EN_UST_KUTU && r.g <= b;
    }).sort(function (x, y) { return leitner[x].g - leitner[y].g; });

    if (gecikmis.length <= pay) return { tasinan: 0, gun: 0 };

    var degisiklikler = {};
    gecikmis.forEach(function (en, i) {
      var kayit = {};
      Object.keys(leitner[en]).forEach(function (alan) { kayit[alan] = leitner[en][alan]; });
      kayit.g = b + Math.floor(i / pay);
      degisiklikler[en] = kayit;
    });
    if (!kayitlariYaz(degisiklikler, 'depo')) return { tasinan: 0, gun: 0, basarili: false };
    return { tasinan: gecikmis.length - pay, gun: Math.ceil(gecikmis.length / pay) };
  }

  /* ---------- sıfırlama öncesi yedek ----------
     Sıfırlama geri alınamaz bir işlem; yanlışlıkla basıldığında tek çare kalmasın
     diye silinen hal buraya kopyalanır. Yalnız SON sıfırlama saklanır. */

  var YEDEK_ALANLARI = [
    'yds-leitner', 'yds-yanlis', 'yds-kategori', 'yds-gecmis', 'yds-konular',
    'yds-test-yanlis', 'yds-rekor', 'yds-yeni-sayac', 'yds-gunluk-kayit', 'yds-gunluk-sonuc'
  ].concat(TARIHCE_ALANLARI);

  function yedekAl(kapsam, kayitSayisi) {
    var kopya = { z: Date.now(), kapsam: kapsam, veri: {} };
    if (typeof kayitSayisi === 'number') kopya.kayit = kayitSayisi;
    YEDEK_ALANLARI.forEach(function (a) {
      var v = Depo.oku(a, null);
      if (v !== null && v !== undefined) kopya.veri[a] = v;
    });
    return Depo.yaz(K_YEDEK, kopya) !== false;
  }

  function yedekBilgisi() {
    var y = Depo.oku(K_YEDEK, null);
    if (!y || !y.veri) return null;
    var n = typeof y.kayit === 'number'
      ? y.kayit
      : ((y.veri['yds-leitner'] && Object.keys(y.veri['yds-leitner']).length) || 0);
    return { zaman: y.z, kapsam: y.kapsam, kayit: n };
  }

  /* Yedeği geri yükler; mevcut kayıtların üzerine BİRLEŞTİRİR, silmez. */
  function yedegiGeriAl() {
    var y = Depo.oku(K_YEDEK, null);
    if (!y || !y.veri) return false;
    if (!Motor || !Depo.paketYaz) return false;

    var mevcut = {};
    YEDEK_ALANLARI.forEach(function (a) {
      var v = Depo.oku(a, undefined);
      if (v !== undefined) mevcut[a] = v;
    });
    // İki tarafı sürümsüz zarf olarak birleştirmek, veri motorundaki alan
    // semantiklerini devreye sokar: daha güçlü kategori/konu, en yüksek yanlış
    // sayısı, daha iyi rekor ve son 50 geçmiş; ayrık kayıtların tümü korunur.
    var gelen=JSON.parse(JSON.stringify(y.veri));
    TARIHCE_ALANLARI.concat([K_GUNLUK_SONUC]).forEach(function(a){var epoch=Depo.alanSifirlama?Depo.alanSifirlama(a):0;
      Object.keys(gelen[a]||{}).forEach(function(id){gelen[a][id].q=epoch;});});
    var birlesmis = Motor.paket(Motor.birlestir(
      Motor.zarfaCevir(mevcut), Motor.zarfaCevir(gelen)));
    if (Depo.paketYaz(birlesmis, 'geri-al') === false) return false;
    leitneriTazele();
    // Yalnız bütün ilerleme alanları kalıcılaştıktan sonra yedeği tüket.
    return Depo.sil(K_YEDEK) !== false;
  }

  function sifirlaKelime(en, tur) {
    return kayitlariSil([en], tur);
  }

  function leitnerSifirla(yedekle) {
    if (yedekle !== false && !yedekAl('kelime ve öbek kutuları')) return false;
    // Eski kaynak yerinde kalırsa bir sonraki açılışta sıfırlanan kartları
    // yeniden göç ettirir. Önce bunu güvenle tüket, sonra Leitner'ı sıfırla.
    if (Depo.sil(K_BILINEN) === false) return false;
    if (Depo.anahtarlariSil ? Depo.anahtarlariSil([K_LEITNER].concat(TARIHCE_ALANLARI))===false : Depo.sil(K_LEITNER)===false) return false;
    leitner = {};
    return true;
  }

  /* Yalnızca verilen türdeki kayıtları sil. Aynı görünen başlığa sahip
     kelime ve öbekler iç kimlikte ayrıldığı için biri diğerini silemez. */
  function listeyiSifirla(adlar, tur) {
    return kayitlariSil(adlar || [], tur);
  }

  /* Bugünün yükü: deste önce yeni kelimelerle başlar (günlük hedef kadar, kapasiteyle
     sınırlı), tekrarlar kalan yeri doldurur; sığmayan tekrar "bekleyen" olur. (17 Ekim 2026
     kararı: önce yeni, sonra tekrar. Eski kural tekrarları öne alıp yeni kartı sıkıştırıyordu;
     tekrar borcu tavanı aşan gün hiç yeni kelime açılmıyordu.) */
  function gunlukYuk(o) {
    var kapasite = desteKapasitesi();
    o.acilacakYeni = Math.min(o.yeni, o.kotaKalan, kapasite);
    o.gosterilecekTekrar = Math.min(o.tekrar, Math.max(0, kapasite - o.acilacakYeni));
    o.bekleyen = o.tekrar - o.gosterilecekTekrar;
    o.bugun = o.gosterilecekTekrar + o.acilacakYeni;
    return o;
  }

  /* Kutu dağılımı ve bugünün iş yükü.
       tekrar → tekrar günü gelmiş, başlanmış kelimeler
       yeni   → hiç çalışılmamış kelime havuzu (sona atılanlar dahil; sonaAtilan ayrıca)
       acilacakYeni → bunlardan bugün açılacak kadarı (günlük hedef, kapasiteyle sınırlı)
       gosterilecekTekrar → kalan yere sığan tekrar; bekleyen → sığmayan
       bugun  → destedeki toplam kart = acilacakYeni + gosterilecekTekrar   */
  function leitnerOzet(tumKelimeler, tur) {
    var o = {
      k0: 0, k1: 0, k2: 0, k3: 0, k4: 0, k5: 0,
      tekrar: 0, yeni: 0, acilacakYeni: 0, bugun: 0, sonaAtilan: 0,
      ogrenilen: 0, calisilan: 0,
      hedef: gunlukHedef(), kotaKalan: yeniKotasiKalan(),
      tavan: gunlukTavan(), bekleyen: 0
    };
    (tumKelimeler || []).forEach(function (kel) {
      var k = kutu(kel.en, tur);
      o['k' + k]++;
      if (k > 0) o.calisilan++; else o.yeni++;
      if (k >= EN_UST_KUTU) o.ogrenilen++;
      if (vadesiGeldiMi(kel.en, tur)) o.tekrar++;
      if (sonaAtildiMi(kel.en, tur)) o.sonaAtilan++;
    });
    return gunlukYuk(o);
  }

  /* Dizin yüklenmeden özet: yalnızca toplam kelime sayısı bilinir (sayilar.js),
     kutular ilerleme kayıtlarından sayılır. Ana sayfa bu özet için 698 KB'lık
     kelime dizinini yüklüyordu (denetim B8, 5 Eylül 2026). Öbek ve cümle
     kayıtları türlerine göre dışlanır; dizinden düşmüş eski bir kayıt varsa
     yalnız "çalışılan" sayısına girer, yeni sayısı buna göre azalır. */
  function leitnerOzetSayidan(toplam, tur) {
    tur = tur || 'kelime';
    var o = {
      k0: 0, k1: 0, k2: 0, k3: 0, k4: 0, k5: 0,
      tekrar: 0, yeni: 0, acilacakYeni: 0, bugun: 0, sonaAtilan: 0,
      ogrenilen: 0, calisilan: 0,
      hedef: gunlukHedef(), kotaKalan: yeniKotasiKalan(),
      tavan: gunlukTavan(), bekleyen: 0
    };
    var gun = bugun();
    Object.keys(leitner).forEach(function (id) {
      var t = kimlikCoz(id).tur || 'kelime';
      if (t !== tur) return;
      var r = leitner[id];
      if (r.s) o.sonaAtilan++;
      var k = Math.max(0, Math.min(EN_UST_KUTU, r.k | 0));
      o['k' + k]++;
      if (k > 0) o.calisilan++;
      if (k >= EN_UST_KUTU) o.ogrenilen++;
      if (k > 0 && k < EN_UST_KUTU && r.g <= gun) o.tekrar++;
    });
    o.yeni = Math.max(0, (toplam | 0) - o.calisilan);
    o.k0 = o.yeni;
    return gunlukYuk(o);
  }

  /* Bugünün destesi: önce yeni kelimeler (günlük hedef kadar, kapasiteyle sınırlı), sonra
     kalan yere tekrarı gelenler (en çok gecikmiş önce). Sona atılanlar kendi gruplarının
     sonundadır: başka yeni/tekrar kelime kaldığı sürece desteye girmezler.
     Liste [{en:…}] biçiminde gelir; yeni blok + tekrar blok olarak aynı biçimde döner. */
  function destelik(tumKelimeler, tur) {
    var liste = tumKelimeler || [];
    var sonaKoy = function (dizi) {
      var oncelikli = [], sona = [];
      dizi.forEach(function (k) { (sonaAtildiMi(k.en, tur) ? sona : oncelikli).push(k); });
      return oncelikli.concat(sona);
    };
    var kapasite = desteKapasitesi();
    var yeniler = sonaKoy(liste.filter(function (k) { return yeniMi(k.en, tur); }))
                    .slice(0, Math.max(0, Math.min(yeniKotasiKalan(), kapasite)));

    // Tekrarlar: en çok gecikmiş önce (vadesi en eski olan başta)
    var tekrarlar = sonaKoy(liste.filter(function (k) { return vadesiGeldiMi(k.en, tur); })
                         .sort(function (a, b) {
                           return leitner[ilerlemeKimligi(a.en, tur)].g -
                             leitner[ilerlemeKimligi(b.en, tur)].g;
                         }));
    return yeniler.concat(tekrarlar.slice(0, Math.max(0, kapasite - yeniler.length)));
  }

  /* Tavana sığmadığı için bugün gösterilmeyen tekrar sayısı (yeni kelimeler yeri önce alır). */
  function bekleyenTekrar(tumKelimeler, tur) {
    var liste = tumKelimeler || [];
    var kapasite = desteKapasitesi();
    var yeni = liste.filter(function (k) { return yeniMi(k.en, tur); }).length;
    var vadesi = liste.filter(function (k) { return vadesiGeldiMi(k.en, tur); }).length;
    return Math.max(0, vadesi - Math.max(0, kapasite - Math.min(yeni, yeniKotasiKalan(), kapasite)));
  }

  /* ---------- yanlış defteri ---------- */

  function yanlisAnahtar(soru) {
    return (soru.kat || '') + '|' + (soru.soru || soru.s || '');
  }

  function yanlisEkle(kayit) {
    var defter = Depo.oku(K_YANLIS, []);
    if (!Array.isArray(defter)) defter = [];
    var anahtar = yanlisAnahtar(kayit);
    var mevcut = defter.filter(function (y) { return y.a === anahtar; })[0];
    if (mevcut) {
      mevcut.n = (mevcut.n || 1) + 1;      // kaç kez yanlış yapıldı
      mevcut.t = Date.now();
      mevcut.u = Date.now();
      mevcut.c = 0;
      delete mevcut.sd;
    } else {
      defter.push({ a: anahtar, kat: kayit.kat, n: 1, t: Date.now(), u: Date.now(), c: 0 });
    }
    return Depo.yaz(K_YANLIS, defter) !== false;
  }

  /* Yanlış defteri tek tesadüfi doğruyla temizlenmez. Aynı sorunun iki ayrı
     günde doğru çözülmesi gerekir; aynı günkü tekrarlar bir kez sayılır. */
  function yanlisCoz(kayit) {
    var defter = Depo.oku(K_YANLIS, []);
    if (!Array.isArray(defter)) return true;
    var anahtar = yanlisAnahtar(kayit);
    var mevcut = defter.filter(function (y) { return y.a === anahtar; })[0];
    if (!mevcut || mevcut.sd === bugun()) return true;
    mevcut.c = (mevcut.c || 0) + 1;
    mevcut.sd = bugun();
    mevcut.u = Date.now();
    if (mevcut.c >= 2) defter = defter.filter(function (y) { return y.a !== anahtar; });
    return (defter.length ? Depo.yaz(K_YANLIS, defter) : Depo.sil(K_YANLIS)) !== false;
  }

  function yanlisDefter() {
    var d = Depo.oku(K_YANLIS, []);
    return Array.isArray(d) ? d : [];
  }

  function yanlisAnahtarlari() {
    var kume = {};
    yanlisDefter().forEach(function (y) { kume[y.a] = true; });
    return kume;
  }

  function yanlisTemizle() { return Depo.sil(K_YANLIS) !== false; }

  /* ---------- kategori istatistiği ---------- */

  function kategoriKaydet(kat, dogruMu, soruId) {
    var s = Depo.oku(K_KATEGORI, {});
    if (!s || typeof s !== 'object') s = {};
    if (!s[kat]) s[kat] = { d: 0, y: 0 };
    if (dogruMu) s[kat].d++; else s[kat].y++;
    if (!Array.isArray(s[kat].r)) s[kat].r = [];
    s[kat].r.push({ id: String(soruId || ('eski-' + Date.now() + '-' + s[kat].r.length)), d: dogruMu ? 1 : 0, t: Date.now() });
    if (s[kat].r.length > 80) s[kat].r = s[kat].r.slice(-80);
    return Depo.yaz(K_KATEGORI, s) !== false;
  }

  function kategoriOzet() {
    var s = Depo.oku(K_KATEGORI, {});
    if (!s || typeof s !== 'object') return [];
    return Object.keys(s).map(function (kat) {
      var son = Array.isArray(s[kat].r) ? s[kat].r.slice().reverse() : [];
      var gorulen = Object.create(null);
      son = son.filter(function (x) {
        var id = String(x.id || '');
        if (!id || gorulen[id]) return false;
        gorulen[id] = true;
        return true;
      }).slice(0, 40);
      var toplam = son.length || (s[kat].d + s[kat].y);
      var dogru = son.length ? son.reduce(function (n, x) { return n + (x.d ? 1 : 0); }, 0) : s[kat].d;
      return {
        kat: kat,
        dogru: dogru,
        yanlis: toplam - dogru,
        toplam: toplam,
        yuzde: toplam ? Math.round(dogru / toplam * 100) : 0,
        kapsam: son.length ? 'son ' + toplam + ' farklı soru' : 'tüm geçmiş'
      };
    }).sort(function (a, b) { return a.yuzde - b.yuzde; });   // en zayıf önce
  }

  function kategoriSifirla() { return Depo.sil(K_KATEGORI) !== false; }

  /* ---------- test geçmişi ---------- */

  function sonucEkle(kayit) {
    var g = Depo.oku(K_GECMIS, []);
    if (!Array.isArray(g)) g = [];
    g.push({
      t: Date.now(),
      d: kayit.dogru,
      n: kayit.toplam,
      y: kayit.yuzde,
      m: kayit.mod || 'alistirma',
      f: kayit.form || '',
      a: kayit.tur || ''
    });
    if (g.length > GECMIS_SINIRI) g = g.slice(-GECMIS_SINIRI);
    return Depo.yaz(K_GECMIS, g) !== false;
  }

  function gecmis() {
    var g = Depo.oku(K_GECMIS, []);
    return Array.isArray(g) ? g : [];
  }

  function gecmisSifirla() { return Depo.sil(K_GECMIS) !== false; }

  /* ---------- günün testi: bilinemeyenler ----------
     Bağlamda bilinemeyen kelime tekrar programında bir kutu geri açılır.
     Defterden çıkması için iki ayrı günde doğru cevap gerekir. */

  function testDefteri() {
    var d = Depo.oku(K_TEST_YANLIS, {});
    return (d && typeof d === 'object' && !Array.isArray(d)) ? d : {};
  }

  function testYanlis(en, tur) {
    var ad = en;
    en = ilerlemeKimligi(ad, tur);
    var d = testDefteri(), k = d[en] || { n: 0 };
    k.n = (k.n || 0) + 1; k.t = Date.now(); k.u = k.t; k.c = 0;
    delete k.sd; d[en] = k;
    // Wrong-answer notebook, SRS demotion and daily counter are one durable
    // operation. A quota failure cannot leave only half the learning result.
    leitneriTazele();
    var onceki=leitner[en];
    var kayit = { k: Math.max(1, ((onceki && onceki.k) || 0) - 1),
      g: bugun() + 1, c: bugun(), m: 0 };
    var p = {};
    p[K_TEST_YANLIS] = {};p[K_TEST_YANLIS][en]=k;
    return sonucKaydet(ad,tur,kayit,'bilemedim',null,'gunun-testi',p);
  }

  function testDogru(en, tur) {
    var ad=en;en = ilerlemeKimligi(en, tur);
    var d = testDefteri();
    var p={},sil={};
    if(d[en] && d[en].sd!==bugun()){
      d[en].c=(d[en].c||0)+1;d[en].sd=bugun();d[en].u=Date.now();
      if(d[en].c>=2)sil[K_TEST_YANLIS]=[en];else {p[K_TEST_YANLIS]={};p[K_TEST_YANLIS][en]=d[en];}
    }
    leitneriTazele();return sonucKaydet(ad,tur,null,'bildim',null,'gunun-testi',p,sil);
  }

  function testYanlisKumesi(tur) {
    var d = testDefteri();
    if (!tur) return d;
    var sonuc = {};
    Object.keys(d).forEach(function (id) {
      var cozum = kimlikCoz(id);
      if (cozum.tur && cozum.tur !== tur) return;
      sonuc[cozum.ad] = d[id];
    });
    return sonuc;
  }
  function testYanlisSayisi(en, tur) {
    var k = testDefteri()[ilerlemeKimligi(en, tur)];
    return k ? (k.n || 1) : 0;
  }
  function testTemizle() { return Depo.sil(K_TEST_YANLIS) !== false; }

  /* ---------- konu takibi ---------- */

  /* Kaynak Excel'de her ünite için Durum / Tanı % / Gecikmeli % / Not
     sütunları vardı; onları burada tutuyoruz.
       d → 0 başlamadı · 1 çalışılıyor · 2 tamamlandı
       t → ilk çalışmadan sonraki test yüzdesi
       g → bir hafta sonraki gecikmeli test yüzdesi
       n → hata / örnek notu                                        */
  var K_KONU = 'yds-konular';

  function konuKayitlari() {
    var s = Depo.oku(K_KONU, {});
    return (s && typeof s === 'object') ? s : {};
  }

  function konu(kod) {
    return konuKayitlari()[kod] || { d: 0, t: null, g: null, n: '' };
  }

  function konuYaz(kod, alanlar) {
    var hepsi = konuKayitlari();
    var mevcut = hepsi[kod] || { d: 0, t: null, g: null, n: '' };
    Object.keys(alanlar).forEach(function (a) { mevcut[a] = alanlar[a]; });
    mevcut.u = Date.now();

    // Tamamen boş kayıt tutmaya gerek yok
    if (!mevcut.d && mevcut.t == null && mevcut.g == null && !mevcut.n) {
      delete hepsi[kod];
    } else {
      hepsi[kod] = mevcut;
    }
    if (Depo.yaz(K_KONU, hepsi) === false) return false;
    return mevcut;
  }

  function konuSifirla() { return Depo.sil(K_KONU) !== false; }

  /* ---------- hepsini sıfırla ---------- */

  function hepsiniSifirla() {
    if (!yedekAl('her şey')) return false;
    if (Depo.sil(K_BILINEN) === false) return false;
    if (!Depo.anahtarlariSil || Depo.anahtarlariSil(YEDEK_ALANLARI, 'sifirla') === false) {
      return false;
    }
    leitner = {};
    return true;
  }

  window.YDS.Ilerleme = {
    ARALIK: ARALIK,
    bugun: bugun,
    tarihGunu: tarihGunu,
    gunTarihi: gunTarihi,
    ilerlemeKimligi: ilerlemeKimligi,
    kimlikCoz: kimlikCoz,
    obekTakmaGocu: obekTakmaGocu,
    kayit: kayit,
    kutu: kutu,
    // Bellekteki kopyayı depodan yeniler: başka sekmenin ya da sayfanın yazımı bu sayfaya
    // olay olarak ulaşmamışsa (geri/ileri önbelleğinden dönüş) okuyan önce bunu çağırır.
    tazele: leitneriTazele,
    tumKayitlar: tumKayitlar,
    vadesiGeldiMi: vadesiGeldiMi,
    yeniMi: yeniMi,
    kalanGun: kalanGun,
    mezunMu: mezunMu,
    yedekAl: yedekAl,
    yedekBilgisi: yedekBilgisi,
    yedegiGeriAl: yedegiGeriAl,
    gunlukHedef: gunlukHedef,
    gunlukHedefAyarla: gunlukHedefAyarla,
    gunlukTavan: gunlukTavan,
    gunlukTavanAyarla: gunlukTavanAyarla,
    gunlukKayitlar: gunlukKayitlar,
    kartGecmisi: kartGecmisi,
    bekleyenTekrar: bekleyenTekrar,
    birikmisiYay: birikmisiYay,
    bugunAcilanYeni: bugunAcilanYeni,
    yeniKotasiKalan: yeniKotasiKalan,
    kotaArtir: kotaArtir,
    zatenBiliyorum: zatenBiliyorum,
    destelik: destelik,
    sonaAt: sonaAt,
    sonaAtmayiGeriAl: sonaAtmayiGeriAl,
    sonaAtildiMi: sonaAtildiMi,
    dogru: dogru,
    ipucuyla: ipucuyla,
    yanlis: yanlis,
    sifirlaKelime: sifirlaKelime,
    leitnerSifirla: leitnerSifirla,
    listeyiSifirla: listeyiSifirla,
    leitnerOzet: leitnerOzet,
    leitnerOzetSayidan: leitnerOzetSayidan,
    yanlisAnahtar: yanlisAnahtar,
    yanlisEkle: yanlisEkle,
    yanlisCoz: yanlisCoz,
    yanlisDefter: yanlisDefter,
    yanlisAnahtarlari: yanlisAnahtarlari,
    yanlisTemizle: yanlisTemizle,
    kategoriKaydet: kategoriKaydet,
    kategoriOzet: kategoriOzet,
    kategoriSifirla: kategoriSifirla,
    konu: konu,
    konuYaz: konuYaz,
    konuKayitlari: konuKayitlari,
    konuSifirla: konuSifirla,
    sonucEkle: sonucEkle,
    gecmis: gecmis,
    gecmisSifirla: gecmisSifirla,
    testYanlis: testYanlis,
    testDogru: testDogru,
    testYanlisKumesi: testYanlisKumesi,
    testYanlisSayisi: testYanlisSayisi,
    testTemizle: testTemizle,
    hepsiniSifirla: hepsiniSifirla
  };
})();
