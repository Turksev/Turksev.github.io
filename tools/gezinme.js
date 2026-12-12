'use strict';
// Tüm sayfalara aynı bağlantılar statik yazılır. JavaScript olmadan da gruplar açılır.
module.exports = function gezinme(base = '') {
  const link = (url, title) => '<a href="' + base + url + '">' + title + '</a>';
  const group = (label, items) => '<details class="nav-grup"><summary>' + label +
    '</summary><div class="nav-alt">' + items.map(item => link(...item)).join('') + '</div></details>';
  return '<nav class="site-nav" aria-label="Ana menü">\n      ' + [
    link('index.html','Bugün'),
    link('kelimeler.html','Kelimeler'),
    group('Kütüphane', [
      ['index.html#harita','Kelime haritası'],['favoriler.html','Favorilerim'],['okuma.html#iliskiler','Kelime ilişkileri'],
      ['aileler.html','Kelime aileleri'],['obekler.html','Öbekler'],['cumleler.html','Cümleler'],
      ['konular.html','Konu haritası'],['gramer.html','Hızlı gramer'],['baglaclar.html','Bağlaçlar']
    ]),
    link('okuma.html','Okuma'),
    group('Sorular', [['quiz.html','Alıştırma'],['deneme.html','Süreli deneme'],
      ['quiz.html?kategori=__yanlis#defterAnaliz','Yanlış defteri'],['oyunlar.html','Oyunlar']]),
    group('Gelişim', [['istatistik.html','İstatistik'],['ana-sayfa.html','Sınav karnesi'],['index.html#basarilar','Başarılarım'],
      ['durum.html','Kart durumum'],['ayarlar.html','Veri ayarları']]),
    link('ara.html','Ara')
  ].join('\n      ') + '\n    </nav>';
};
