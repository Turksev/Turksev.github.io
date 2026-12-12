(function () {
  'use strict';
  const Y=window.YDS, P=Y.Plan, I=Y.Ilerleme, H=Y.IstatistikHesap;
  const $=id=>document.getElementById(id), esc=Y.kacar;
  const form=$('hedefForm'), dialog=$('hedefDialog');
  let config=P.oku(), range=7, state, today, raf;
  const icons={
    kelime:'M3 7l9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5',
    soru:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 14l2 2 5-5',
    yanlis:'M4 4h14v5M4 4v16h12M2 8h4M2 12h4M2 16h4M11 15l8-8 3 3-8 8-4 1z',
    okuma:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    ok:'M4 12l5 5L20 6',ileri:'M9 5l7 7-7 7',
    hedef:'M12 12l9-9m-4 0v4h4M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4',
    kilit:'M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v2',
    madalya:'M7 2l5 8 5-8M5 2h5l2 4 2-4h5l-5 9M18 16a6 6 0 1 1-12 0 6 6 0 0 1 12 0z',
    seri:'M12 22C3 21 2 13 8 7c0 3 1 4 2 4 2-2 4-5 3-9 10 8 9 19-1 20z',
    kitap:'M12 2l3 6 7 2-5 5 1 7-6-4-6 4 1-7-5-5 7-2z',
    kupa:'M6 3h12v6a6 6 0 1 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-4 0h8',
    bayrak:'M5 22V4q3-3 7 0t7 0v10q-3 3-7 0t-7 0'
  };
  const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
  function grafik(){
    const days=[];
    for(let d=state.bugun-range+1;d<=state.bugun;d++){
      const r=state.days.get(d)||{kart:0,soru:0};
      const date=new Date(d*86400000);
      const label=date.toLocaleDateString('tr-TR',{day:'numeric',month:'short',timeZone:'UTC'});
      days.push({r,label,day:date.getUTCDate(),text:label+' · '+r.kart+' kart · '+r.soru+' soru'});
    }
    const max=Math.max(1,...days.map(x=>x.r.kart+x.r.soru));
    $('gunGrafik').innerHTML=days.map((x,i)=>{
      const show=range===7||i===range-1||(!((range-i-1)%(range===14?3:7)));
      return '<button type="button" aria-pressed="'+(i===range-1)+'" aria-label="'+x.text+'"><span class="gun-cubuk"><i style="height:'+100*x.r.soru/max+'%"></i><b style="height:'+100*x.r.kart/max+'%"></b></span><span>'+(show?x.day:'')+'</span></button>';
    }).join('');
    $('gunDetay').textContent=days.at(-1).text;
    $('gunBos').hidden=days.some(x=>x.r.kart+x.r.soru>0);
    $('gunBos').textContent=state.xp?'Seçtiğin dönemde kayıtlı yanıt yok.':'İlk kartını yanıtladığında veya bir soru çözdüğünde grafik dolmaya başlayacak.';
    document.querySelectorAll('[data-gun]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.gun===range)));
  }
  function rozet(){
    $('gunSeri').textContent=state.seri+' gün üst üste';
    $('gunPuan').innerHTML='<div class="gun-yan"><b>Seviye '+state.seviye+'</b><span>'+state.xp+' puan</span></div>'+
      '<progress aria-label="Sonraki seviye" max="100" value="'+(state.xp%100)+'"></progress>'+
      '<span>Bu hafta '+state.haftalik+' / '+config.hafta+' gün'+(state.haftalik>=config.hafta?' · Hedef tamamlandı':'')+'</span>';
    $('gunRozet').innerHTML=state.rozetler.map(([name,ok,tip],i)=>'<button type="button" class="'+(ok?'alindi':'')+
      '" data-rozet="'+i+'" aria-label="'+name+' · '+(ok?'Kazanıldı':'Kilitli')+'">'+icon(['madalya','seri','kitap','kupa','bayrak'][i])+'</button>').join('');
  }
  function ciz(){
    today=P.iso(new Date());
    I.tazele();
    const d=Y.Acilis.bugunOzeti();
    const model=H.create(I.gunlukKayitlar(),{},I.bugun(),{today:new Date(),decode:I.gunTarihi,encode:I.tarihGunu});
    state=P.puanlar(model,I.gecmis(),config.hafta);
    const plan=P.hesapla(config,{bugun:today,sonPuan:state.son,deste:d.bugun,tekrar:d.tekrar,
      yanlis:I.yanlisDefter().length,karne:I.kategoriOzet(),havuz:window.SAYILAR.kategoriler,bitti:P.tamamlanan(today)});
    $('gunTarih').textContent=new Date().toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long'});
    document.querySelectorAll('[data-dk]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.dk===config.dakika)));
    const next=plan.adimlar.find(s=>!s.bitti);
    const completed=plan.adimlar.filter(s=>s.bitti).length;
    $('gunBasla').href=next?next.url:'istatistik.html';
    $('gunBasla').querySelector('span').textContent=next?(completed?'Devam et':'Çalışmaya başla'):'Sonuçları gör';
    $('gunToplam').textContent=next?(completed?completed+' adım bitti':'Yaklaşık '+config.dakika+' dk'):'Plan tamamlandı';
    $('gunAdim').innerHTML=plan.adimlar.map(s=>{
      const body='<span class="gun-simge">'+icon(s.bitti?'ok':s.id)+'</span><span><strong>'+esc(s.ad)+'</strong><small>'+
        (s.bitti?'Bugün tamamladın':esc(s.alt))+'</small></span>'+(s.bitti?'':'<span class="gun-dk">'+s.sure+' dk</span>'+icon('ileri'));
      return s.bitti?'<div class="gun-adim tamam">'+body+'</div>':'<a class="gun-adim '+s.id+'" href="'+esc(s.url)+'">'+body+'</a>';
    }).join('');
    $('hedefAc').textContent=config.hedef||config.tarih?'Düzenle':'Hedef belirle';
    const count=plan.kalan===null?'':plan.kalan<0?'Sınav tarihi geçti':plan.kalan===0?'Sınav bugün':plan.kalan+' gün kaldı';
    const target=config.hedef?'<strong>'+config.hedef+' puan</strong>':'';
    const last=state.son===null?'':('Son tam denemen '+state.son.toLocaleString('tr-TR')+' puan.'+
      (plan.fark===null?'':plan.fark?' Hedef için '+Math.ceil(plan.fark/1.25)+' doğru daha gerekiyor.':' Hedefe ulaştın.'));
    $('hedefDurum').innerHTML=(target||count?'<div class="gun-yan">'+target+'<b>'+count+'</b></div>':'')+
      '<p>'+(last||(config.hedef?'80 soruda hedefin en az '+Math.ceil(config.hedef/1.25)+' doğru.':'Puanını ve sınav tarihini seç. Planın kalan süreye göre değişsin.'))+'</p>';
    const z=plan.zayif;
    const reason=z?z.toplam+' soruda '+z.yanlis+' yanlışın var. Bugün bu konuyu pekiştir.':
      plan.odak?'Hedefine göre bu konudan başla. Sonuçların geldikçe öneri değişecek.':'Bir kategoride üç farklı soru çözdüğünde yanlışlarına göre konu önereceğiz.';
    $('odakBilgi').innerHTML='<div class="gun-etiket">'+icon('hedef')+'Günün odağı</div><strong>'+esc(plan.odak||'Karma alıştırma')+'</strong><p>'+reason+'</p><a class="gun-link" href="ana-sayfa.html">Sınav karnem →</a>';
    rozet();grafik();
  }
  function save(a){
    config=P.ayar(a);
    P.kaydet(config);
    ciz();
  }
  document.querySelectorAll('[data-dk]').forEach(b=>b.addEventListener('click',()=>save({...config,dakika:+b.dataset.dk})));
  document.querySelectorAll('[data-gun]').forEach(b=>b.addEventListener('click',()=>{range=+b.dataset.gun;grafik()}));
  for(const type of ['focusin','click','pointerover'])$('gunGrafik').addEventListener(type,e=>{
    const b=e.target.closest('button'); if(!b)return;
    $('gunDetay').textContent=b.getAttribute('aria-label');
    for(const x of $('gunGrafik').children)x.setAttribute('aria-pressed',String(x===b));
  });
  $('gunRozet').addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b)return;
    const [name,ok,tip]=state.rozetler[+b.dataset.rozet];
    $('rozetIpucu').textContent=name+' · '+(ok?'Kazandın. ':'')+tip+'.';
  });
  $('hedefAc').addEventListener('click',()=>{
    form.elements.puan.value=config.hedef; form.elements.tarih.value=config.tarih;
    form.elements.tarih.min=P.iso(new Date()); form.elements.hafta.value=config.hafta;
    dialog.showModal();
  });
  $('hedefVazgec').addEventListener('click',()=>dialog.close());
  form.addEventListener('submit',e=>{
    e.preventDefault();
    save({...config,hedef:+form.elements.puan.value,tarih:form.elements.tarih.value,hafta:+form.elements.hafta.value});
    dialog.close();
  });
  function refresh(){
    clearTimeout(raf);raf=setTimeout(()=>{config=P.oku();ciz()},125);
  }
  window.addEventListener('storage',refresh);
  window.addEventListener('yds-depo-degisti',refresh);
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  setInterval(()=>{if(!document.hidden && today!==P.iso(new Date())) refresh()},60000);
  ciz();
})();
