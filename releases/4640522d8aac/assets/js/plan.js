/* Kişisel plan tercihleri yalnızca bu cihazda. Mevcut eşitleme şemasına alan eklemez. */
(function (g) {
  'use strict';
  const GUN = 86400000, KEY = 'yds-plan-v1', DONE = 'yds-adim-v1';
  const Y = g.YDS = g.YDS || {};
  const turler = ['kelime','soru','yanlis','okuma'];
  function iso(d) {
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  }
  function gun(tarih) {
    if (typeof tarih!=='string' || !/^\d{4}-\d\d-\d\d$/.test(tarih)) return null;
    const d = new Date(tarih+'T00:00:00Z');
    return Number.isFinite(+d) && d.toISOString().slice(0,10) === tarih ? +d / GUN : null;
  }
  function ayar(a) {
    a = a || {};
    return {hedef:[50,65,80,90].includes(a.hedef) ? a.hedef : 0,
      tarih:gun(a.tarih) === null ? '' : a.tarih,
      dakika:[10,20,40].includes(a.dakika) ? a.dakika : 20,
      hafta:Number.isInteger(a.hafta) && a.hafta>=1 && a.hafta<=7 ? a.hafta : 5};
  }
  function oku(key) {
    try { return JSON.parse(g.localStorage.getItem(key)) || {}; } catch (_) { return {}; }
  }
  function yaz(key, value) {
    try { g.localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (_) { if (Y.depolamaUyarisi) Y.depolamaUyarisi(); return false; }
  }
  function temizle() {
    let ok = true;
    for(const key of [KEY,DONE,'yds-okuma-v1','yds-analiz-v1','yds-uyarlama-v1']) {
      try { g.localStorage.removeItem(key); } catch (_) { ok=false; }
    }
    return ok;
  }
  function tamamlanan(tarih = iso(new Date())) {
    const item = oku(DONE);
    return item.tarih === tarih && Array.isArray(item.bitti) ?
      item.bitti.filter(x=>turler.includes(x)) : [];
  }
  const planli = g.location && new URLSearchParams(g.location.search).get('plan')==='1';
  function tamamla(tur) {
    if(!turler.includes(tur) || !planli) return false;
    const tarih = iso(new Date());
    const bitti = Array.from(new Set(tamamlanan(tarih).concat(tur)));
    return yaz(DONE,{tarih,bitti});
  }
  function hesapla(ayarlar, durum) {
    const a = ayar(ayarlar), dk = a.dakika;
    const kalan = a.tarih ? gun(a.tarih)-gun(durum.bugun) : null;
    const son = durum.sonPuan;
    const fark = a.hedef && son != null ? Math.max(0,a.hedef-son) : null;
    // Bir soruluk örneklemle konu tavsiyesi verme. Aynı sorunun son denemesi sayılır.
    const zayif = durum.karne.filter(x=>x.toplam>=3 && x.yanlis>0 && durum.havuz[x.kat]>0)
      .sort((x,y)=> (y.yanlis+1)/(y.toplam+2)-(x.yanlis+1)/(x.toplam+2))[0];
    const ilkOdak={50:'Kelime',65:'Cümle Tamamlama',80:'Okuma',90:'Restatement'};
    const odak = zayif ? zayif.kat : (ilkOdak[a.hedef]||'');
    const yakin = kalan!==null && kalan>=0 && kalan<=14;
    const agirlik = yakin || a.hedef>=80 || (fark!==null && fark>10);
    const bitti=durum.bitti;
    const kart = durum.deste > 0 || bitti.includes('kelime');
    const defter = bitti.includes('yanlis') || (durum.yanlis > 0 && !bitti.includes('okuma'));
    const ek = defter ? 'yanlis':'okuma';
    const ekSure = defter ? Math.min(Math.max(1,durum.yanlis)*2,Math.ceil(dk*(yakin ? .35 : .2))) : (dk===10?4:dk===20?6:10);
    const kartSure = kart ? Math.min(Math.round(dk*(agirlik ? .2 : .3)), Math.max(1,Math.ceil(durum.deste/2))) : 0;
    const soruSure=dk-ekSure-kartSure;
    const soruN=Math.max(1, Math.min(durum.havuz[odak]||286,Math.floor(soruSure/(odak==='Okuma'?3:2))));
    const tekrarN=Math.min(durum.yanlis,Math.ceil(ekSure/2));
    const kartN=Math.min(durum.deste,kartSure*2);
    const quiz = (k,n)=>'quiz.html?kategori='+encodeURIComponent(k)+'&adet='+n+'&basla=1&plan=1';
    const adimlar=[];
    if(kart) adimlar.push({id:'kelime',ad:'Kelime çalışması',alt:kartN+' kart · '+Math.min(kartN,durum.tekrar)+' tekrar',sure:kartSure,
      url:'kelimeler.html?calis=1&limit='+Math.max(1,kartN)+'&plan=1'});
    adimlar.push({id:'soru',ad:odak || 'Karma alıştırma',alt:soruN+' soru · açıklamalı',sure:soruSure,url:quiz(odak,soruN)});
    adimlar.push({id:ek,ad:defter?'Yanlış defteri':'Okuma merkezi',alt:defter?tekrarN+' soruyu yeniden çöz':'Bir metin ve soruları',sure:ekSure,
      url:defter?quiz('__yanlis',tekrarN):'okuma.html?plan=1'});
    if(yakin && defter) adimlar.unshift(adimlar.pop());
    for (const s of adimlar) s.bitti=bitti.includes(s.id);
    return {adimlar,odak,zayif,kalan,fark,yakin};
  }
  function puanlar(model,gecmis,hafta) {
    const h=Y.IstatistikHesap, bugun=model.today;
    const days = new Map();
    const row = d=>{if(!days.has(d)) days.set(d,{kart:0,soru:0});return days.get(d)};
    for(const [d,v] of Object.entries(model.days)) if(v.t>0) row(+d).kart=v.t;
    const tam = [], kayitli = new Map();
    // Denemenin toplamından boşları çıkaramayız. Soru olayları gerçek yanıtları
    // içerir. Eski kayıtlarda yalnız bitmiş test ve doğrulanmış doğruları say.
    for(const cat of Object.values(Y.Depo?.oku('yds-kategori',{}) || oku('yds-kategori'))){
      if(!Array.isArray(cat?.r))continue;
      for(const event of cat.r.slice(-80)){
        if(!Number.isSafeInteger(event?.t)||event.t<=0)continue;
        const day=h.calendarDay(new Date(event.t));
        if(Number.isFinite(day)&&day<=bugun) kayitli.set(day,(kayitli.get(day)||0)+1);
      }
    }
    for(const x of gecmis) {
      if(!x||!Number.isSafeInteger(x.t)||!Number.isInteger(x.n)||x.n<=0||x.n>500) continue;
      const d=h.calendarDay(new Date(x.t));
      if(!Number.isFinite(d)||d>bugun) continue;
      const sayi=x.m==='deneme' ? (Number.isInteger(x.d)&&x.d>0&&x.d<=x.n?x.d:0) : x.n;
      if(sayi) row(d).soru+=sayi;
      if(x.m==='deneme' && x.n===80 && Number.isInteger(x.d) && x.d>=0 && x.d<=80) tam.push(x);
    }
    for(const [day,n] of kayitli)row(day).soru=Math.max(n,row(day).soru);
    for(const [date,adet] of Object.entries(oku('yds-okuma-v1').gunler||{})){
      const day=gun(date);
      if(day!==null && day<=bugun && Number.isInteger(adet)&&adet>0&&adet<=1000)row(day).soru+=adet;
    }
    tam.sort((a,b)=>a.t-b.t);
    const son=tam.length?tam[tam.length-1].d*1.25:null;
    let seri=0,haftalik=0,xp=0,uzun=0,onceki=-2,zincir=0;
    const pazartesi=bugun-h.weekday(bugun);
    for(const d of [...days.keys()].sort((a,b)=>a-b)) {
      const r=days.get(d);
      xp+=r.kart+2*r.soru;
      if(d>=pazartesi)haftalik++;
      zincir=d===onceki+1?zincir+1:1;
      uzun=Math.max(uzun,zincir);
      onceki=d;
    }
    if(onceki>=bugun-1) seri=zincir;
    const rozetler=[['İlk adım',xp>0,'İlk kartını yanıtla veya bir test bitir'],
      ['İstikrar',uzun>=3,'Üç gün üst üste çalış'],['Yüz puan',xp>=100,'100 çalışma puanı topla'],
      ['Maraton',tam.some(x=>x.d>0),'80 soruluk bir denemede en az bir doğru yap'],['Haftalık hedef',haftalik>=hafta,'Bu hafta '+hafta+' gün çalış']];
    return {days,bugun,son,seri,haftalik,xp,rozetler,seviye:Math.floor(xp/100)+1};
  }
  Y.Plan={iso,gun,ayar,oku:()=>ayar(oku(KEY)),kaydet:a=>yaz(KEY,ayar(a)),temizle,tamamla,tamamlanan,hesapla,puanlar};
  if(!g.document)return;
  g.document.addEventListener('DOMContentLoaded',()=>{
    const btn=g.document.getElementById('planSil');
    if(btn)btn.addEventListener('click',()=>{
      if(g.confirm('Bu tarayıcıdaki plan, okuma, hata nedenleri ve uyarlama tercihi silinsin mi? Bunlar yedeğe dahil değil.'))
        g.document.getElementById('planSilBilgi').textContent=temizle()?'Yerel plan, okuma ve analiz kayıtları silindi.':'Bazı kayıtlar silinemedi.';
    });
  });
})(window);
