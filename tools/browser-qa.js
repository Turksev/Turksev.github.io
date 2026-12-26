'use strict';
// CI uses an isolated Chromium profile: no real user account or saved progress.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const SAHTE_FIREBASE = require('./sahte-firebase');
const root = path.resolve(__dirname,'..');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const server = http.createServer((req,res)=>{
  let pathname;
  try {pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);} catch {res.writeHead(400).end();return;}
  let file=path.resolve(root,'.'+pathname);
  if (!file.startsWith(root+path.sep) && file!==root) {res.writeHead(403).end();return;}
  if (file===root || (fs.existsSync(file) && fs.statSync(file).isDirectory())) file=path.join(file,'index.html');
  if(process.env.YDS_SOURCE==='1') file=file.replace(/([\\\/])releases[\\\/][0-9a-f]{12}[\\\/]/,'$1');
  let status=200;
  if (!fs.existsSync(file)) {file=path.join(root,'404.html');status=404;}
  res.writeHead(status,{'Content-Type':(mime[path.extname(file)]||'application/octet-stream')+'; charset=utf-8','Cache-Control':'no-store'});
  fs.createReadStream(file).pipe(res);
});
async function main() {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  // Windows'ta boş bağlantı noktası Chromium'un yasak listesinden (6666, 6000, 10080…) gelebilir: izin ver.
  const browser=await chromium.launch({args:['--explicitly-allowed-ports='+server.address().port]});
  const context=await browser.newContext({serviceWorkers:'block',timezoneId:'Europe/Istanbul'});
  const errors=[];
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  const page=await context.newPage();
  try {
    if(process.argv.includes('--plan')) {
      await require('./plan-browser')(browser,base);
      // This origin registers the real service worker. No shared browser profile or account.
      const offline=await browser.newContext({serviceWorkers:'allow'});
      const local=base.replace('127.0.0.1','localhost');
      try {
        const tab=await offline.newPage();
        tab.setDefaultTimeout(15000);
        // The chooser belongs to the separate /sinav/ deployment.
        await tab.route(local+'/sinav/',route=>route.fulfill({
          contentType:'text/html',body:'<a href="/index.html">YDS</a>'
        }));
        await tab.goto(local+'/',{waitUntil:'commit'});
        await tab.waitForURL(local+'/sinav/#ana-sayfa');
        await tab.getByRole('link',{name:'YDS',exact:true}).click();
        await tab.waitForURL(local+'/index.html');
        await tab.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
        await offline.setOffline(true);
        for (const [route,selector] of [
          ['index.html','#gunBasla[href]'],
          ['okuma.html?plan=1','#okGovde [data-bicim]'],
          ['quiz.html?adet=1&basla=1&plan=1','#qSecenekler button'],
          ['deneme.html','#basla']
        ]) {
          const response=await tab.goto(local+'/'+route);
          assert.equal(response.status(),200,route);
          assert.ok(response.fromServiceWorker(),route);
          await tab.locator(selector).first().waitFor({state:'visible'});
        }
        console.log('Offline QA passed: installed worker, plan, reading, quiz and exam pages.');
      } finally {await offline.close()}
      return;
    }
    const pages=fs.readdirSync(root).filter(f=>f.endsWith('.html')&&f!=='404.html');
    for (const route of pages) {
      await page.goto(base+'/'+route);
      assert.equal(await page.locator('h1').count(),1,route+': h1');
      assert.equal(await page.locator('.skip-link,.atla').count(),1,route+': skip');
      assert.equal(await page.locator('.footer-links a').count(),3,route+': footer');
    }
    const visualFailures=[];
    for (const theme of ['light','dark']) for (const width of [375,1280]) {
      await page.emulateMedia({colorScheme:theme});
      await page.setViewportSize({width,height:812});
      for (const route of ['index.html','ana-sayfa.html','okuma.html','quiz.html','oyunlar.html','kelimeler.html','favoriler.html','obekler.html','aileler.html','cumleler.html','baglaclar.html','gramer.html','konular.html','deneme.html','ayarlar.html','istatistik.html','konu/T01.html','konu/E68.html']) {
        await page.goto(base+'/'+route);
        // Giriş animasyonu (opacity) bitmeden ölçülen metin düşük kontrastlı görünür; sonsuz döngüler dekoratiftir.
        await page.waitForFunction(()=>document.getAnimations().every(a=>{const t=a.effect.getTiming();return a.playState!=='running'||t.iterations===Infinity||t.duration>=5000;}));
        await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
        const result=await page.evaluate(async()=>{
          const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
          return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>[n.target,n.failureSummary])}));
        });
        if (result.length) visualFailures.push({theme,width,route,accessibility:result});
        const layout=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,
          elements:Array.from(document.querySelectorAll('body *')).filter(el=>{
            const r=el.getBoundingClientRect();let right=r.right;
            for(let parent=el.parentElement;parent;parent=parent.parentElement){
              if(/^(auto|scroll|hidden|clip)$/.test(getComputedStyle(parent).overflowX))right=Math.min(right,parent.getBoundingClientRect().right);
            }
            return r.width>0&&right>innerWidth+1;
          }).slice(0,8).map(el=>({tag:el.tagName,id:el.id,class:el.className,right:el.getBoundingClientRect().right,text:el.textContent.slice(0,100)}))}));
        if (layout.scroll>layout.viewport+1) visualFailures.push({theme,width,route,overflow:layout});
        // Genis yazi tipli platformda (CI Linux) ya da yaziyi buyuten kullanicida
        // tasma olmamali: 375 px'te kok yazi %25 buyutulerek de olculur. 07.09.2026'da
        // gizli bir ::after baloncugu tam bu kosulda sayfayi yatay kaydirilabilir
        // yapmisti ve dar yazi tipli Windows'ta gorunmuyordu.
        if (width===375) {
          const buyukYazi=await page.evaluate(()=>{
            document.documentElement.style.fontSize='20px';
            const olcum={viewport:innerWidth,scroll:document.documentElement.scrollWidth};
            document.documentElement.style.fontSize='';
            return olcum;});
          if (buyukYazi.scroll>buyukYazi.viewport+1) visualFailures.push({theme,width,route,buyukYazi});
        }
      }
    }
    assert.equal(visualFailures.length,0,'Visual regressions: '+JSON.stringify(visualFailures));
    // Yalniz izole test profilinde: bos durumdan kayitli gorunume gecis,
    // gercek depo olayi, donem/tarih secimi, salt okunur plan ve dolu grafikler.
    await page.setViewportSize({width:375,height:812});
    await page.clock.setFixedTime(new Date('2026-09-08T09:00:00Z'));
    await page.goto(base+'/istatistik.html');
    assert.equal(await page.locator('#bosDurum').isVisible(),true);
    await page.evaluate(()=>{
      const gun=window.YDS.Ilerleme.bugun();
      const gunluk={},leitner={};
      for (let i=0;i<40;i++) gunluk[String(gun-i)]={t:10+(i%7),y:3,d:7,m:1,z:0};
      window.YDS.Veri.dizin.slice(0,30).forEach((item,i)=>{leitner[item.e]={k:(i%5)+1,g:gun+i,c:gun-i,m:0};});
      window.YDS.Depo.paketYaz({'yds-gunluk-kayit':gunluk,'yds-leitner':leitner},'qa-fixture');
    });
    await page.waitForFunction(()=>document.getElementById('bosDurum').hidden);
    await page.locator('#istatistikAyrintilar > summary').click();
    await page.waitForSelector('#gunlukGrafik svg');
    assert.equal(await page.locator('#gunSec').getAttribute('max'),'2026-09-08','Turkey local today, not previous UTC day');
    assert.match(await page.locator('#donemTarih').innerText(),/8 Eyl$/);
    assert.match(await page.locator('#haftalikOzet').innerText(),/aynı 2 gününde/,'Tuesday compares two elapsed weekdays');
    assert.equal(await page.locator('#isiGrafik .today-cell').getAttribute('y'),'51.00','Tuesday row in calendar');
    assert.match(await page.locator('#birikimOzet').innerText(),/^Tüm katmanlar: 30 \/ /,'Only actual word cards counted');
    // Usage and the two local display preferences may change; learning/settings stay intact.
    const progressBefore=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>!k.startsWith('yds-kullanim-v1:')&&!['yds-istatistik-aralik','yds-istatistik-bolumler'].includes(k)).sort().map(k=>[k,localStorage.getItem(k)])));
    for (const days of [1,7,90,30]) {
      await page.locator('#aralik button[data-gun="'+days+'"]').click();
      assert.equal(await page.locator('#gunlukTablo tr').count(),days);
      assert.equal(await page.locator('#aralik button[aria-pressed="true"]').count(),1);
      assert.equal(await page.locator('#aralik button[data-gun="'+days+'"]').getAttribute('aria-pressed'),'true');
    }
    assert.equal(await page.locator('#hizDeger').innerText(),'12,8','Daily average follows the recorded answer totals');
    const yesterday='2026-09-07';
    await page.locator('#gunSec').fill(yesterday);
    await page.locator('#gunSec').dispatchEvent('change');
    assert.match(await page.locator('#gunDetay').innerText(),/11 yanıt/);
    await page.getByText('Günlük verileri tablo olarak aç',{exact:true}).click();
    assert.equal(await page.locator('#gunlukTablo').isVisible(),true);
    await page.locator('#planHiz').fill('0');
    assert.equal(await page.locator('#planHiz').getAttribute('aria-invalid'),'false');
    assert.match(await page.locator('#tahminMetin').innerText(),/gün hesabı yapılamaz/);
    await page.locator('#planHiz').fill('25');
    assert.equal(await page.locator('#planHiz').getAttribute('aria-invalid'),'false');
    assert.match(await page.locator('#tahminMetin').innerText(),/Günde 25 yeni kelimeyle/);
    assert.deepEqual(await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>!k.startsWith('yds-kullanim-v1:')&&!['yds-istatistik-aralik','yds-istatistik-bolumler'].includes(k)).sort().map(k=>[k,localStorage.getItem(k)]))),progressBefore,'Stats controls never mutate saved progress or quota');
    const latestTargets=[['gunlukGrafik','.today-bar'],['haftalikGrafik','.current-bar'],['isiGrafik','.today-cell']];
    for(const width of [1920,1200,1024,375,320]){
      await page.setViewportSize({width,height:812});
      await page.waitForFunction(()=>{
        const el=document.getElementById('haftalikGrafik');return el.querySelector('svg').viewBox.baseVal.width===Math.max(480,Math.round(el.clientWidth));
      });
      for(const [id,target] of latestTargets){
        await page.waitForFunction(({id,target})=>{
          const el=document.getElementById(id),point=el.querySelector(target).getBoundingClientRect(),box=el.getBoundingClientRect();
          return point.left>=box.left-1&&point.right<=box.right+1;
        },{id,target});
      }
    }
    await page.locator('#gunlukGrafik').evaluate(el=>new Promise(resolve=>{el.addEventListener('scroll',resolve,{once:true});el.scrollLeft=0;}));
    const oldSvg=await page.locator('#gunlukGrafik svg').elementHandle();
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(old=>!old.isConnected,oldSvg);await oldSvg.dispose();
    assert.equal(await page.locator('#gunlukGrafik').evaluate(el=>el.scrollLeft),0,'Refresh preserves intentional history position');
    for(const width of [1920,320]){
      const beforeResize=await page.locator('#gunlukGrafik svg').elementHandle();
      await page.setViewportSize({width,height:812});
      await page.waitForFunction(old=>!old.isConnected,beforeResize);await beforeResize.dispose();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.equal(await page.locator('#gunlukGrafik').evaluate(el=>el.scrollLeft),0,'Wide/narrow resize preserves deliberate history browsing');
    }
    await page.locator('#aralik button[data-gun="7"]').click();
    await page.waitForFunction(()=>{const e=document.getElementById('gunlukGrafik');return e.scrollWidth-e.clientWidth-e.scrollLeft<=3;});
    await page.locator('#aralik button[data-gun="30"]').click();
    await page.setViewportSize({width:375,height:812});
    for (const theme of ['light','dark']) {
      await page.emulateMedia({colorScheme:theme});
      await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
      const dolu=await page.evaluate(async()=>{
        const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
        return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>[n.target,n.failureSummary])}));
      });
      assert.equal(dolu.length,0,'istatistik.html ('+theme+', veri dolu): '+JSON.stringify(dolu));
      const tasma=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));
      assert.ok(tasma.scroll<=tasma.viewport+1,'istatistik.html yatay tasma: '+JSON.stringify(tasma));
    }
    for (const width of [320,375,1280]) for (const font of ['', 'monospace']) {
      await page.setViewportSize({width,height:812});
      const enlarged=await page.evaluate(font=>{
        document.documentElement.style.fontSize='32px';
        document.querySelector('main').style.fontFamily=font;
        const result={font,viewport:innerWidth,scroll:document.documentElement.scrollWidth,
          overflowing:Array.from(document.querySelectorAll('main *')).filter(el=>{
            const r=el.getBoundingClientRect();let right=r.right;
            for(let parent=el.parentElement;parent;parent=parent.parentElement)if(/^(auto|scroll|hidden|clip)$/.test(getComputedStyle(parent).overflowX))right=Math.min(right,parent.getBoundingClientRect().right);
            return r.width>0&&right>innerWidth+1;
          }).slice(0,8).map(el=>({tag:el.tagName,id:el.id,class:String(el.className),text:el.textContent.slice(0,70)}))};
        document.documentElement.style.fontSize='';document.querySelector('main').style.fontFamily='';return result;
      },font);
      assert.ok(enlarged.scroll<=enlarged.viewport+1,'Stats 200% text reflow: '+JSON.stringify(enlarged));
    }
    await page.evaluate(()=>window.YDS.Depo.anahtarlariSil(['yds-gunluk-kayit'],'qa-clear'));
    await page.waitForFunction(()=>!document.getElementById('bosDurum').hidden);
    assert.equal(await page.locator('#hizDeger').innerText(),'—');
    assert.match(await page.locator('#birikimOzet').innerText(),/^Tüm katmanlar: 30 \/ /,'Clearing daily logs preserves word accumulation');
    await page.setViewportSize({width:320,height:812});
    const emptyEnlarged=await page.evaluate(()=>{
      document.documentElement.style.fontSize='32px';document.querySelector('main').style.fontFamily='monospace';
      const result={viewport:innerWidth,scroll:document.documentElement.scrollWidth};
      document.documentElement.style.fontSize='';document.querySelector('main').style.fontFamily='';return result;
    });
    assert.ok(emptyEnlarged.scroll<=emptyEnlarged.viewport+1,'Stats empty state 200% wide-font reflow: '+JSON.stringify(emptyEnlarged));
    await page.evaluate(()=>localStorage.clear());
    await page.emulateMedia({colorScheme:'light'});
    await page.setViewportSize({width:1280,height:812});
    await page.goto(base+'/cumleler.html');
    const sentence=page.locator('#liste .cum').first();
    await sentence.waitFor(); await sentence.focus(); await page.keyboard.press('Enter');
    assert.equal(await sentence.getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Space');
    assert.equal(await sentence.getAttribute('aria-expanded'),'true','An open sentence stays open after Space');
    await sentence.click();
    assert.equal(await sentence.getAttribute('aria-expanded'),'true','An open sentence stays open after another click');
    await page.goto(base+'/konular.html');
    assert.equal(await page.locator('.kat.acik').count(),1,'Initial topic expansion');
    await page.goto(base+'/ara.html?q=despite');
    await page.getByRole('button',{name:/despite/}).first().click();
    assert.match(await page.locator('#kartIcerik').innerText(),/edat/);
    await page.goto(base+'/deneme.html');
    await page.locator('#basla').click();
    const options=page.locator('#qSecenekler [role=radio]');
    await options.first().focus(); await page.keyboard.press('ArrowRight');
    assert.equal(await options.nth(1).getAttribute('aria-checked'),'true');
    assert.match(await page.locator('#oturumKayitDurumu').innerText(),/kaydedildi/);
    const question=await page.locator('#qText').innerText();
    page.once('dialog',dialog=>dialog.accept());
    await page.reload();
    await page.locator('#oturumDevam').click();
    assert.equal(await page.locator('#qText').innerText(),question,'Resumed question');
    assert.equal(await page.locator('#qSecenekler [role=radio]').nth(1).getAttribute('aria-checked'),'true','Persisted answer after reload');
    // ---------- Açılış sayfası: katman haritası, menü sırası, hareket azaltma, katman bağlantısı ----------
    const acilis=await context.newPage();
    acilis.on('pageerror',error=>errors.push('acilis: '+error.message));
    await acilis.setViewportSize({width:1280,height:900});
    await acilis.emulateMedia({colorScheme:'light'});
    const sayacBekle=()=>acilis.waitForFunction(()=>Array.from(document.querySelectorAll('[data-sayac]')).every(b=>b.textContent===Number(b.dataset.sayac).toLocaleString('tr-TR')));
    await acilis.goto(base+'/index.html');
    await acilis.waitForFunction(()=>document.querySelectorAll('.kcard').length===7);
    await sayacBekle();
    assert.equal(await acilis.locator('a.brand').getAttribute('href'),'index.html','Brand opens the landing page');
    assert.deepEqual(await acilis.locator('.site-nav > a').evaluateAll(as=>[as[0],as.at(-1)].map(a=>[a.textContent.trim(),a.getAttribute('href')])),
      [['Bugün','index.html'],['Ara','ara.html']],'Logo and first tab open the same dashboard');
    assert.equal(await acilis.locator('.site-nav a[href="durum.html"]').count(),1,'Durumum is reachable from Gelişim');
    assert.equal(await acilis.locator('.site-nav a[aria-current="page"]').count(),1,'The dashboard tab is current');
    // Paylaşılan ders başlığı da tek satırda kalır.
    const konuBasligi=await context.newPage();
    await konuBasligi.setViewportSize({width:1024,height:768});
    await konuBasligi.goto(base+'/konu/T01.html');
    const konuBaslikBoyu=(await konuBasligi.locator('.site-header').boundingBox()).height;
    assert.ok(konuBaslikBoyu<80,'Topic page header stays on one row at 1024 px: '+konuBaslikBoyu);
    await konuBasligi.close();
    // Dar ekranlarda menü düğmesi görünür.
    // Yalnız ortam sorgusuna bakar; yazı tipinden bağımsızdır. Sözlük panelli kırılım sozluk-browser-qa.js'te.
    const menuKirilimi=await context.newPage();
    await menuKirilimi.setViewportSize({width:1059,height:768});
    await menuKirilimi.goto(base+'/durum.html');
    assert.deepEqual([await menuKirilimi.locator('.menu-toggle').isVisible(),await menuKirilimi.locator('.site-nav').isVisible()],[true,false],'Menu button replaces the inline navigation up to 1059 px');
    await menuKirilimi.setViewportSize({width:1060,height:768});
    assert.deepEqual([await menuKirilimi.locator('.menu-toggle').isVisible(),await menuKirilimi.locator('.site-nav').isVisible()],[false,true],'Inline navigation returns at 1060 px');
    await menuKirilimi.close();
    assert.match(await acilis.locator('#acilisDeste').innerText(),/\(\d+ kart\)$/,'Empty state still offers today\'s deck');
    assert.equal(await acilis.locator('#acilisStatik').isHidden(),true,'Static fallback list hides once cards render');
    assert.deepEqual(await acilis.locator('.kcard.secili').evaluateAll(els=>els.map(e=>e.dataset.k)),['2'],'Default selection marks Çekirdek');
    assert.equal(await acilis.locator('.kcard[data-k="1"] .r-yeni b').innerText(),'920','Empty state: every Temel word is new');
    assert.equal(await acilis.locator('.kcard.baslanmadi').count(),7,'Empty state: every layer shows the compact untouched row');
    assert.match(await acilis.locator('#acilisNot').innerText(),/^Deste: \d+ yeni · günlük hedefin \d+ yeni kelime$/,'Empty state deck note');
    // Fixture: bazı kelimeler mezun/çalışılıyor/vadeli; öbek kaydı katmana sızmaz.
    await acilis.evaluate(()=>{
      const Il=window.YDS.Ilerleme,gun=Il.bugun(),U=window.KATMAN_UYELIK,leitner={};
      U[2].slice(0,100).forEach(w=>{leitner[w]={k:5,g:gun+20,c:gun-3,m:0};});
      U[2].slice(100,130).forEach(w=>{leitner[w]={k:2,g:gun-1,c:gun-4,m:0};});
      U[3].slice(0,10).forEach(w=>{leitner[w]={k:3,g:gun+3,c:gun-1,m:0};});
      leitner['as well']={k:3,g:gun-2,c:gun-5,m:0};
      window.YDS.Depo.paketYaz({'yds-leitner':leitner,'yds-katmanlar':[2,3]},'qa-fixture');
    });
    await acilis.reload();
    await acilis.waitForFunction(()=>document.querySelectorAll('.kcard').length===7&&document.getElementById('acilisKatmanlar').classList.contains('dolu'));
    await sayacBekle();
    assert.deepEqual(await acilis.locator('.kcard[data-k="2"] .krakam b').evaluateAll(bs=>bs.map(b=>b.textContent)),['100','30','703','30'],'Çekirdek: learned, studying, new, due today');
    assert.deepEqual(await acilis.locator('.kcard.secili').evaluateAll(els=>els.map(e=>e.dataset.k)),['2','3'],'Selected layers come from yds-katmanlar');
    assert.equal(await acilis.locator('.kcard[data-k="1"].baslanmadi').count(),1,'Phrase record never counts toward a word layer: Temel stays untouched');
    // Deste önce günlük hedef kadar yeni kelimeyle başlar (17 Ekim 2026); 30 vadeli tekrarın 10'u kalan yere sığar.
    assert.match(await acilis.locator('#acilisNot').innerText(),/^Deste: 10 tekrar \+ 20 yeni · 20 tekrar yarına sarkıyor$/,'Deck note shows the capped deck: new words first, the rest of the reviews wait');
    // Halka geçişle dolar (1,1 s + gecikme): hedefe ulaşmasını bekle.
    await acilis.waitForFunction(()=>{const el=document.querySelector('.kcard[data-k="2"] .halka-dolu');return Math.abs(parseFloat(getComputedStyle(el).strokeDashoffset)-parseFloat(el.style.getPropertyValue('--dolu')))<0.5;});
    const halka=await acilis.locator('.kcard[data-k="2"] .halka-dolu').evaluate(el=>parseFloat(el.style.getPropertyValue('--dolu')));
    assert.ok(halka>0&&halka<125,'Ring target reflects the learned share: '+halka);
    assert.match(await acilis.locator('#acilisBaslik').innerText(),/^Bugün 30 tekrar bekliyor$/,'Headline counts due reviews of selected layers only');
    assert.match(await acilis.locator('#acilisOzet').innerText(),/^9\.379 kelimenin 100’ü öğrenildi, 40’ı çalışılıyor; 9\.239 kelimeye henüz bakmadın\./,'Summary sentence with correct Turkish suffixes');
    assert.deepEqual(await acilis.locator('#acilisGenel .iz li').evaluateAll(ls=>ls.map(l=>l.className)),['yeni','basladi aktif','basladi aktif','yeni','yeni','yeni','yeni'],'Seven-dot track reflects layer status and selection');
    // Yeniden çizim (tavan değişti): sayılar güncellenir, giriş koreografisi tekrarlanmaz.
    await acilis.evaluate(()=>window.YDS.Depo.yaz('yds-gunluk-tavan',10));
    await acilis.waitForFunction(()=>document.getElementById('icerik').classList.contains('sessiz')&&/\(10 kart\)$/.test(document.getElementById('acilisDeste').textContent));
    assert.equal(await acilis.evaluate(()=>getComputedStyle(document.querySelector('.kcard')).animationName),'none','Re-render does not replay the entry animation');
    assert.equal(await acilis.locator('.kcard[data-k="2"] .r-mezun b').innerText(),'100','Re-render keeps final numbers, no count-up');
    // Hareket azaltma: sayaçlar ve halkalar anında son değerde.
    await acilis.emulateMedia({reducedMotion:'reduce'});
    await acilis.reload();
    await acilis.waitForFunction(()=>document.querySelectorAll('.kcard').length===7);
    assert.equal(await acilis.locator('.kcard[data-k="2"] .r-mezun b').innerText(),'100','Reduced motion: no count-up, final value at once');
    assert.equal(await acilis.evaluate(()=>document.getElementById('acilisKatmanlar').classList.contains('dolu')),true);
    assert.equal(await acilis.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.getTiming().duration>50).length),0,'Reduced motion: nothing keeps animating');
    await acilis.emulateMedia({reducedMotion:'no-preference'});
    // Katman kartı: Kelimeler sayfasını o katman seçili açar.
    await acilis.locator('.kcard[data-k="3"] a[href="kelimeler.html?katman=3"]').click();
    await acilis.waitForURL(/kelimeler\.html(\?.*)?$/);
    await acilis.waitForFunction(()=>window.YDS&&window.YDS.Veri&&/\d/.test(document.getElementById('sayac').textContent)&&!/yükleniyor/i.test(document.getElementById('sayac').textContent));
    assert.deepEqual(await acilis.locator('.katman.acik').evaluateAll(els=>els.map(e=>e.dataset.k)),['3'],'?katman=3 selects exactly that layer');
    assert.deepEqual(await acilis.evaluate(()=>window.YDS.Depo.oku('yds-katmanlar')),[3],'Selection is stored like a layer button press');
    assert.equal(await acilis.evaluate(()=>location.search),'','One-shot ?katman= is removed from the URL so a reload keeps later choices');
    // Sınav karnesi gelişim grubunda vurgulanır; dağılım tablosu dolu.
    await acilis.goto(base+'/ana-sayfa.html');
    await acilis.waitForFunction(()=>document.querySelectorAll('#ydsDagilim tbody tr').length===13);
    assert.equal(await acilis.locator('.site-nav a[aria-current="page"]').textContent(),'Sınav karnesi');
    assert.equal(await acilis.locator('h1').innerText(),'Sınav karnesi');
    assert.equal(await acilis.locator('#panel').isVisible(),true,'Progress panel shows for the fixture profile');
    await acilis.close();
    // ---------- Bulut eşitleme: girişli düğme eşitler, uzun aradan dönen sayfa kaçanı kendisi getirir ----------
    // Sahte Firebase SDK yalnız bu yalıtılmış bağlamda yüklenir; gerçek hesaba ya da buluta dokunulmaz.
    const esitBaglam=await browser.newContext({serviceWorkers:'block',timezoneId:'Europe/Istanbul'});
    await esitBaglam.addInitScript(()=>{try{localStorage.setItem('yds-bulut-etkin','true');}catch(e){}});
    await esitBaglam.route('https://www.gstatic.com/firebasejs/**',route=>{
      const ad=route.request().url().split('/').pop();
      route.fulfill({contentType:'text/javascript',body:SAHTE_FIREBASE[ad]||'throw new Error("beklenmeyen Firebase dosyası")'});
    });
    const esit=await esitBaglam.newPage();
    esit.on('pageerror',error=>errors.push('esitleme: '+error.message));
    let diyaloglar=0;
    esit.on('dialog',dialog=>{diyaloglar++;dialog.dismiss();});
    await esit.clock.install();
    await esit.goto(base+'/ayarlar.html');
    await esit.waitForFunction(()=>window.YDS.Esitleme&&window.YDS.Esitleme.oturumDurumu().hazir);
    const esitDugme=esit.locator('.esit-dugme');
    assert.equal(await esitDugme.innerText(),'T','Signed-in button shows the account initial');
    assert.match(await esitDugme.getAttribute('title'),/Şimdi eşitlemek için tıkla/,'Tooltip explains that a click syncs now');
    assert.equal(await esit.locator('#bulutDurum').innerText(),'Bağlı: qa@example.com','Settings shows the connected account');
    // Öbür cihaz yazar; canlı akış sessizce ölmüş olduğundan kayıt kendiliğinden gelmez.
    const uzaktanYaz=(id,k)=>esit.evaluate(([id,k])=>{
      const M=window.YDS.EsitlemeMotoru,q=window.__qaBulut,yol='kullanicilar/qa-u1/alanlar/yds-leitner';
      const eski=q.belge(yol),zarf={surum:2,alanlar:{}};
      if (eski) zarf.alanlar['yds-leitner']=M.bulutAlaniniCoz('yds-leitner',JSON.parse(eski.json));
      const kayitlar={};kayitlar[id]={k:k||4,g:50,c:40};
      const yeni=M.kayitlariYaz(zarf,'yds-leitner',kayitlar,()=>(Date.now()+5)+':uzak');
      q.yaz(yol,{surum:3,anahtar:'yds-leitner',zaman:Date.now(),json:M.bulutAlanJson('yds-leitner',yeni.alanlar['yds-leitner'])});
    },[id,k]);
    const yerelde=id=>esit.evaluate(id=>!!(window.YDS.EsitlemeDepo.paket()['yds-leitner']||{})[id],id);
    await esit.evaluate(()=>{window.__qaBulut.akisOlu=true;});
    await uzaktanYaz('evdeki');
    await esit.clock.runFor(1000);
    assert.equal(await yerelde('evdeki'),false,'Precondition: a dead stream delivers nothing');
    const islemOnce=await esit.evaluate(()=>window.__qaBulut.islemler.length);
    await esitDugme.click();
    await esit.waitForFunction(()=>!!(window.YDS.EsitlemeDepo.paket()['yds-leitner']||{}).evdeki);
    const esitBilgi=esit.locator('.esit-uyari.bilgi');
    await esitBilgi.waitFor();
    assert.match(await esitBilgi.locator('span').innerText(),/^Eşitlendi /,'Manual sync confirms');
    assert.equal(await esitBilgi.getAttribute('role'),'status');
    assert.equal(diyaloglar,0,'Clicking the signed-in button no longer asks to sign out');
    assert.equal(await esit.evaluate(()=>window.__qaCikis||0),0,'Manual sync keeps the session');
    assert.equal(await esit.evaluate(n=>window.__qaBulut.islemler.length-n,islemOnce),1,'One click, one full merge');
    assert.equal(await esitDugme.evaluate(el=>el.classList.contains('esitleniyor')||el.hasAttribute('aria-busy')),false,'Busy state clears');
    await esit.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    assert.deepEqual(await esit.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id)),[],'Sync confirmation is accessible');
    await esit.clock.runFor(3500);
    await esitBilgi.waitFor({state:'detached'});
    // Uzun süre gizli kalıp dönen sayfa, tıklama ya da yeniden yükleme olmadan kaçanı getirir.
    await uzaktanYaz('donuste');
    const gorunurluk=durum=>esit.evaluate(durum=>{
      Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>durum});
      document.dispatchEvent(new Event('visibilitychange'));
    },durum);
    await esit.evaluate(()=>{window.__qaAyniSayfa=1;});
    await gorunurluk('hidden');
    await esit.clock.fastForward(6*60*1000);
    await gorunurluk('visible');
    await esit.waitForFunction(()=>!!(window.YDS.EsitlemeDepo.paket()['yds-leitner']||{}).donuste);
    assert.equal(await esit.evaluate(()=>window.__qaAyniSayfa),1,'Wake catch-up applies without a reload');
    assert.equal(diyaloglar,0);
    // Yakalama sayfayı yeniden yüklemez; bulut değişikliğini dinlemeyen eski panel ve
    // Durumum listesi de canlı gelen kaydı yerinde gösterir.
    await esit.goto(base+'/ana-sayfa.html');
    await esit.waitForFunction(()=>window.YDS.Esitleme&&window.YDS.Esitleme.oturumDurumu().hazir);
    await esit.clock.runFor(1000);
    const ogrenilen=Number(await esit.locator('#p-ogrenilen').innerText());
    // page.clock performance.timeOrigin'i de sahteler; yenilenmeyi pencere işaretiyle sına.
    await esit.evaluate(()=>{window.__qaAyniSayfa=1;});
    await uzaktanYaz('establish',5);
    await esit.clock.runFor(500);
    await esit.waitForFunction(n=>Number(document.getElementById('p-ogrenilen').textContent)===n+1,ogrenilen);
    assert.equal(await esit.evaluate(()=>window.__qaAyniSayfa),1,'Panel updated in place, no reload');
    await esit.goto(base+'/durum.html');
    await esit.waitForFunction(()=>window.YDS.Esitleme&&window.YDS.Esitleme.oturumDurumu().hazir&&/çalışılan|çalışıldı/.test(document.getElementById('sayac').textContent));
    const once=await esit.evaluate(()=>{const m=document.getElementById('sayac').textContent.match(/bu kapsamda çalışılan (\d+)/);return m?Number(m[1]):NaN;});
    assert.ok(once>0,'Precondition: Durumum lists the synced records');
    await uzaktanYaz('repair',2);
    await esit.clock.runFor(500);
    await esit.waitForFunction(n=>{const m=document.getElementById('sayac').textContent.match(/bu kapsamda çalışılan (\d+)/);return m&&Number(m[1])===n+1;},once);
    assert.equal(diyaloglar,0);
    await esit.goto(base+'/ayarlar.html');
    await esit.waitForFunction(()=>window.YDS.Esitleme&&window.YDS.Esitleme.oturumDurumu().hazir);
    // Bağlantıyı kesmek Ayarlar'da kalır.
    await esit.locator('#bulutCik').click();
    await esit.waitForFunction(()=>document.querySelector('.esit-dugme').textContent==='⇅');
    assert.equal(await esit.evaluate(()=>window.__qaCikis),1,'Settings still disconnects');
    await esitBaglam.close();
    // A fresh test page avoids interacting with the exam's real unload dialog.
    const notFound=await context.newPage();
    const response=await notFound.goto(base+'/missing/nested/route');
    assert.equal(response.status(),404);
    assert.equal(await notFound.getByRole('link',{name:'Başa dön',exact:true}).getAttribute('href'),'/index.html');
    assert.equal(await notFound.getByRole('link',{name:'Okuma merkezi',exact:true}).getAttribute('href'),'/okuma.html');
    assert.ok(await notFound.locator('main').evaluate(el=>getComputedStyle(el).maxWidth==='640px'));
    assert.ok(await notFound.locator('body').evaluate(el=>getComputedStyle(el).fontFamily.includes('system-ui')),'Nested 404 stylesheet loaded');
    assert.deepEqual(errors,[],'browser runtime errors');
    console.log('Browser QA passed: root routes, light/dark 375/1280px axe, keyboard, search, exam reload persistence, landing layer map, cloud sync button and wake catch-up, nested 404.');
  } finally {await browser.close(); await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{
  console.error(error);
  // Public test annotations expose only the isolated fixture's failure, never credentials.
  if (process.env.GITHUB_ACTIONS) {
    const detail=String(error.stack||error).replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A');
    console.error('::error title=Browser QA::'+detail);
  }
  server.close();process.exitCode=1;
});
