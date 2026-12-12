'use strict';
const assert=require('node:assert/strict'), path=require('node:path'), fs=require('node:fs'), vm=require('node:vm');
for(const test of ['uyarlama','analiz','okuma'])require('../'+test+'-test');
const root=path.resolve(__dirname,'../..');
const store=new Map();
const c={window:{location:{search:'?plan=1'},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}},URLSearchParams};
vm.createContext(c);
for(const f of ['data/sayilar','data/sorular','data/sorular-ek','assets/js/istatistik-hesap','assets/js/ogretmen','assets/js/plan'])vm.runInContext(fs.readFileSync(path.join(root,f+'.js'),'utf8'),c);
const P=c.window.YDS.Plan, H=c.window.YDS.IstatistikHesap, T=c.window.YdsOgretmen;
const durum={bugun:'2026-12-12',sonPuan:62.5,deste:50,tekrar:7,yanlis:0,karne:[],havuz:c.window.SAYILAR.kategoriler,bitti:[]};
assert.equal(P.gun('2026-02-29'),null);
assert.equal(P.gun('2028-03-01')-P.gun('2028-02-28'),2);
for(const dakika of [10,20,40])for(const hedef of [0,50,65,80,90])for(const yanlis of [0,1,3,20])for(const deste of [0,1,30]){
  const a=P.hesapla({dakika,hedef,tarih:'2026-12-16'},{...durum,yanlis,deste});
  assert.equal(a.kalan,4);
  assert.equal(a.adimlar.reduce((n,s)=>n+s.sure,0),dakika);
  assert.ok(a.adimlar.every(s=>s.sure>0&&s.url.includes('plan=1')));
  assert.equal(a.adimlar.length,deste?3:2);
  if(yanlis)assert.equal(a.adimlar[0].id,'yanlis');
}
const z=P.hesapla({hedef:80},{...durum,karne:[{kat:'Çeviri',toplam:1,yanlis:1},{kat:'Bağlaç',toplam:5,yanlis:4}]});
assert.equal(z.odak,'Bağlaç');assert.equal(z.fark,17.5);
assert.ok(z.adimlar[1].url.includes('Ba%C4%9Fla%C3%A7'));
P.kaydet({hedef:90,hafta:3,dakika:40,tarih:'2027-01-04'});
assert.equal(P.oku().hedef,90);
assert.equal(P.tamamla('hata'),false);P.tamamla('kelime');P.tamamla('kelime');
assert.equal(P.tamamlanan().length,1);
assert.equal(P.tamamlanan('2000-01-01').length,0);
const d=new Date(2026,11,12,12), n=H.calendarDay(d);
const m=H.create({[n-2]:{t:10},[n-1]:{t:20}}, {}, n);
const h=P.puanlar(m,[{t:+d,m:'deneme',n:80,d:68},{t:+d,m:'deneme',n:20,d:1}],3);
assert.equal(h.seri,3);assert.equal(h.haftalik,3);assert.equal(h.xp,168);assert.equal(h.son,85);
store.set('yds-kategori',JSON.stringify({Okuma:{r:[{t:+d,d:0}]}}));
store.set('yds-okuma-v1',JSON.stringify({gunler:{'2026-12-12':2}}));
assert.equal(P.puanlar(m,[{t:+d,m:'deneme',n:80,d:0}],3).days.get(n).soru,3);
store.delete('yds-kategori');
assert.equal(P.puanlar(m,[{t:+d,m:'deneme',n:80,d:0}],3).days.get(n).soru,2);
store.set('yds-leitner','eski');store.set('yds-okuma-v1','x');
assert.equal(P.temizle(),true);
assert.equal(store.size,1);assert.equal(store.get('yds-leitner'),'eski');
store.set('yds-plan-v1','{');assert.equal(P.oku().dakika,20);
const banka=c.window.SORULAR;
for(const s of banka){
  const soru={soru:s.s,aciklama:s.ac,dogru:s.se[s.d],cevap:s.se[(s.d+1)%5],kat:s.kat,metin:s.metin||c.window.PARCALAR[s.pid]};
  const r=T.benzer(soru,banka);
  assert.ok(r && r!==s && r.kat===s.kat);
  assert.ok(T.karsilastir(soru).length>10);
}
for (const file of ['index.html','gramer.html','ana-sayfa.html']){
  const html=fs.readFileSync(path.join(root,file),'utf8');
  assert.ok(html.includes(c.window.SAYILAR.konu+' ünite'));
  assert.ok(html.includes('href="index.html">Bugün</a>'));
}
console.log('Günlük plan, hedef, takvim, geçmiş ve öğretmen kontrolleri geçti.');
