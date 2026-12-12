'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function planTest(browser,base) {
  const ctx=await browser.newContext({timezoneId:'Europe/Istanbul',reducedMotion:'reduce',serviceWorkers:'block'});
  const p=await ctx.newPage();
  const errors=[];
  p.setDefaultTimeout(8500);
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('response',r=>{if(r.url().startsWith(base+'/')&&r.status()>=400)errors.push(r.status()+' '+r.url())});
  const shot=async name=>{
    if(!process.env.YDS_QA_IMAGES)return;
    fs.mkdirSync('test-results',{recursive:true});
    await p.screenshot({path:'test-results/'+name+'.png',animations:'disabled'});
  };
  const go=async path=>{await p.goto(base+'/'+path,{waitUntil:'domcontentloaded'});};
  const size=async width=>{
    await p.setViewportSize({width,height:width>740?880:830});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url()+' overflow '+width);
  };
  try{
    await p.clock.setFixedTime(new Date('2026-12-12T11:00:00Z'));
    await go('index.html');
    for(const w of [320,390,768,1060,1380])await size(w);
    await shot('bugun');
    await p.click('[data-dk="40"]');
    assert.match(await p.getAttribute('#gunBasla','href'),/limit=20/);
    await p.click('#hedefAc');
    await p.selectOption('#hedefForm [name="puan"]','80');
    await p.fill('#hedefForm [name="tarih"]','2027-03-14');
    await p.selectOption('#hedefForm [name="hafta"]','3');
    await p.click('#hedefForm button[type="submit"]');
    await p.reload();
    assert.match(await p.innerText('#hedefDurum'),/80 puan/);
    assert.match(await p.innerText('#gunPuan'),/0 \/ 3/);
    await p.click('[data-gun="30"]');
    assert.equal(await p.locator('#gunGrafik button').count(),30);
    await p.locator('#gunGrafik button').first().focus();
    assert.match(await p.innerText('#gunDetay'),/0 kart/);
    await p.click('[data-rozet="1"]');
    assert.match(await p.innerText('#rozetIpucu'),/İstikrar/);
    await size(375);await p.click('[data-dk="10"]');
    await p.click('.theme-toggle:not(.esit-dugme)');
    await shot('telefon');
    await p.click('.menu-toggle');
    await p.locator('.site-nav summary').filter({hasText:'Kütüphane'}).click();
    await p.locator('.site-nav a[href="okuma.html#iliskiler"]').click();
    await p.waitForSelector('#okAg h2, #okAg h3');
    await p.fill('#okAra','affect');
    await p.press('#okAra','Enter');
    assert.match(await p.innerText('#okAg'),/effect/i);
    await size(320);
    await go('kelimeler.html');
    await p.waitForSelector('#desteBasla:enabled');
    assert.ok((await p.locator('#desteBasla').boundingBox()).y<650);
    await p.check('#uyarlama');await shot('kelimeler');
    await go('index.html');await p.click('#gunBasla');
    await p.waitForSelector('#planSayac');
    assert.match(await p.innerText('#planSayac'),/0 \/ 4/);
    for(let i=0;i<4;i++){
      await p.click('#kartOn');
      assert.ok(await p.locator('#kartIliskiler').isVisible());
      await p.click('#bildim');
    }
    await p.waitForSelector('#planDonus');
    await go('index.html');
    assert.match(await p.innerText('#gunAdim'),/tamamladın/);
    await p.click('#gunBasla');await p.waitForSelector('#qSecenekler button');
    await p.locator('#qSecenekler button').first().click();
    await p.click('#qGeriBildirim [data-ogretmen]');
    await p.waitForSelector('dialog.ogretmen[open]');
    await p.locator('dialog [data-ornek]').first().waitFor({state:'attached'});
    await p.locator('dialog details').last().locator('summary').click();
    await p.locator('dialog [data-ornek]').first().click();
    assert.ok((await p.innerText('dialog [data-sonuc]')).length>6);
    // Exercise the optional on-device API without installing a model or contacting a service.
    await p.evaluate(()=>Object.defineProperty(window,'LanguageModel',{configurable:true,value:{
      availability:async options=>options.expectedOutputs[0].languages.includes('tr')?'unavailable':'available',
      create:async()=>({prompt:async text=>text.includes('"selected"')?'QA result':'missing selection',destroy(){}})
    }}));
    await p.click('dialog [data-model] summary');
    await p.click('dialog [data-uret]');
    await p.waitForFunction(()=>document.querySelector('.og-yanit').textContent==='QA result');
    assert.equal(await p.getAttribute('.og-yanit','lang'),'en');
    await p.click('dialog [data-kapat]');await p.click('#ileri');
    assert.equal(await p.locator('#sonuc').isVisible(),true,'1 planned reading question in 4 minutes');
    await p.waitForSelector('#sonucPlan');await p.click('#sonucPlan');
    await p.waitForSelector('.gun-adim.tamam');
    assert.equal(await p.locator('.gun-adim.tamam').count(),2);
    await go('okuma.html?plan=1');
    await p.locator('#okGovde [data-bicim]').first().click();
    await size(390);await shot('okuma');
    for(let i=0;i<2;i++)await p.click('[data-soru="'+i+'"][data-sik="1"]');
    assert.equal(await p.evaluate(()=>YDS.Depo.oku('yds-okuma-v1').gunler[YDS.Plan.iso(new Date())]),2);
    await p.click('[data-ogretmen="1"]');await p.waitForSelector('dialog.ogretmen[open]');
    await p.evaluate(()=>Object.defineProperty(window,'LanguageModel',{configurable:true,value:undefined}));
    await p.click('dialog [data-model] summary');
    await p.waitForFunction(()=>document.querySelector('.og-yanit').textContent.includes('yerel dil modeli hazır değil'));
    await p.keyboard.press('Escape');
    await p.waitForSelector('#okSonuc');
    assert.ok(await p.evaluate(()=>window.YDS.Plan.tamamlanan().includes('okuma')));
    await go('deneme.html');
    await p.selectOption('#adet','20');await p.click('#basla');
    await p.waitForSelector('#soruSuresi');
    await p.locator('#qSecenekler button').first().click();
    p.once('dialog',d=>d.accept());await p.click('#bitir');await p.waitForSelector('#sPuan');
    await size(375);await shot('analiz');
    await go('index.html');await size(1280);await shot('ilerleme');
    assert.ok(await p.evaluate(()=>window.YDS.Ilerleme.gecmis().length>=2));
    assert.deepEqual(errors,[]);
    console.log('Plan QA passed: 320–1380px, targets, chart, cards, tutor, reading, exam and daily state.');
  }catch(e){await shot('error');console.error(p.url(),errors);throw e}
  finally{await ctx.close()}
};
