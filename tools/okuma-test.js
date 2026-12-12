'use strict';
// node tools/okuma-test.js — içerik bütünlüğü ve çevrimdışı arayüz senaryoları.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const file = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const windowData = {};
const db = vm.createContext({window:windowData});
for (const name of ['okuma', 'aileler', 'kelime-dizin', 'olumsuzlar', 'baglaclar']) {
  vm.runInContext(file('data/' + name + '.js'), db);
}
const {metinler, anlamlar, karisan, ekAnlam} = windowData.YDS_OKUMA;
const words = new Set([...windowData.KELIME_DIZIN.map(x => x.e), ...windowData.BAGLACLAR.map(x => x.f), ...Object.keys(ekAnlam)]);
for (const row of anlamlar) for (const word of row.slice(0,3)) if (word) assert.ok(words.has(word), word);
for (const row of karisan) for (const word of row.slice(0,2)) assert.ok(words.has(word), word);
assert.equal(metinler.length, new Set(metinler.map(t => t.id)).size);
for (const level of ['B1','B2','C1']) assert.ok(metinler.filter(t => t.duzey === level).length >= 3);
for (const t of metinler) {
  assert.match(t.id, /^[a-z-]+$/);
  assert.equal(t.en.length, t.tr.length);
  assert.ok(t.en.join(' ').split(/\s+/).length >= 80);
  assert.ok(t.sorular.length >= 2);
  for (const [prompt, options, answer, explanation] of t.sorular) {
    assert.equal(options.length, 5);
    assert.equal(new Set(options).size, options.length);
    assert.ok(prompt && options[answer] && explanation);
  }
  const tokens = t.en.join(' ').toLowerCase().split(/[^a-z]+/);
  for (const [form, [word, tr]] of Object.entries(t.sozluk)) {
    assert.ok(tokens.includes(form), t.id + ': ' + form);
    assert.ok(words.has(word) && tr, word);
  }
}
const html = file('okuma.html');
const js = file('assets/js/okuma.js');
const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), m => m[1]);
assert.equal(ids.length, new Set(ids).size);
const store = new Map([['yds-leitner','{"test":1}']]);
const key = 'yds-okuma-v1';
function page(search = '', hash = '') {
  const handlers = {}, elements = {};
  const control = { quota:false, confirm:true, completed:[] };
  function node() {
    return {
      value:'', hidden:false, innerHTML:'', textContent:'', isConnected:true,
      addEventListener(k, f) { this[k] = f; },
      setAttribute(k, v) { this[k]=v; }, focus() {}, querySelector:node
    };
  }
  for (const id of [...ids,'okNot0','okNot1','okKelime','okKullanim']) elements[id] = node();
  const document = {getElementById:id => { assert.ok(elements[id],id); return elements[id]; }, querySelectorAll:() => []};
  const YDS = {
    Depo: {
      oku(k, fallback) { try { return JSON.parse(store.get(k)); } catch { return fallback; } },
      yaz(k, v) { if (control.quota) return false; store.set(k,JSON.stringify(v)); return true; },
      sil(k) { if (control.quota) return false; store.delete(k); return true; }
    },
    Plan: { iso:()=> '2026-12-12', tamamla:type => control.completed.push(type) },
    kacar:x => String(x).replace(/</g,'&lt;'),
    sadelestir:s => s.toLowerCase(),
    Veri: {
      katmanYukle:() => Promise.resolve(),
      kayit:() => ({a:[{ex:'A sufficient amount of evidence.', exTr:'Yeterli miktarda kanıt.'}]})
    }
  };
  const window = {...windowData, YDS, YdsOgretmen:{ac:q => { control.tutor = q; }}, location:{search, hash},
    confirm:() => control.confirm, addEventListener:(k,f) => { handlers[k] = f; }};
  vm.runInNewContext(js, {document, window, URLSearchParams});
  function click(dataset) {
    const target = {dataset, closest:s => s === '#okAnlam' ? null : target};
    elements.icerik.click({target, preventDefault() {}});
  }
  return {elements, click, control, handlers};
}
async function run() {
  const a = page();
  assert.ok(!store.has(key));
  const {elements:e,click,control} = a;
  assert.match(e.okGovde.innerHTML, /data-bicim="extend"/);
  click({bicim:'extend'});
  assert.match(e.okAnlam.innerHTML, /uzatmak/);
  click({soru:'0', sik:'2'});
  click({soru:'0', sik:'4'});
  assert.equal(JSON.parse(store.get(key)).cevaplar.kutuphane[0], 2);
  assert.ok(e.okSonuc.hidden);
  assert.equal(control.completed.length, 0);
  click({soru:'1',sik:'1'});
  assert.equal(JSON.parse(store.get(key)).gunler['2026-12-12'], 2);
  click({ogretmen:'1'});
  assert.equal(control.tutor.kat,'Okuma');
  assert.equal(control.tutor.cevap,metinler[0].sorular[1][1][1]);
  assert.equal(control.tutor.dogru,metinler[0].sorular[1][1][0]);
  assert.ok(control.tutor.metin && control.tutor.soru && control.tutor.aciklama && control.tutor.secenekler.length===5);
  assert.match(e.okSinav.innerHTML, /Doğru cevap A/);
  assert.match(e.okPuan.textContent, /1 doğru/);
  assert.deepEqual(control.completed,['okuma']);
  assert.equal(e.okIlerleme.value,1);
  assert.equal(page().elements.okIlerleme.value,1);
  assert.notEqual(page('?plan=1').elements.okMetin.value,'kutuphane');
  e.okDuzey.value = 'C1'; e.okDuzey.change();
  assert.match(e.okEtiket.textContent, /C1/);
  assert.equal(page().elements.okMetin.value,'arsiv');
  const b = page('?kelime=sufficient','#iliskiler');
  assert.ok(b.elements.metinler.hidden);
  for (const match of ['adequate','insufficient','efficient','Aynı aileden']) assert.ok(b.elements.okAg.innerHTML.includes(match),match);
  b.click({kullanim:''});
  await new Promise(resolve => setImmediate(resolve));
  assert.match(b.elements.okKullanim.innerHTML,/Yeterli miktarda/);
  b.click({kelime:'although'});
  assert.match(b.elements.okAg.innerHTML,/despite/);
  b.click({sakla:'although'});
  assert.deepEqual(JSON.parse(store.get(key)).kayitli,['although']);
  b.click({metin:'kent'});
  assert.match(b.elements.okAnlam.innerHTML,/although/);
  b.elements.okAra.value = 'yeterli'; b.elements.okAra.input();
  assert.match(b.elements.okAdaylar.innerHTML,/data-kelime=/);
  assert.ok(!page('?kelime=%3Cscript%3E','#iliskiler').elements.okAg.innerHTML.includes('<script>'));
  control.quota = true;
  click({soru:'0',sik:'0'}); click({soru:'1',sik:'3'});
  assert.equal(e.okUyari.hidden,false);
  assert.match(e.okPuan.textContent,/2 doğru/);
  control.quota=false;
  a.handlers.storage({key, newValue:null});
  control.confirm=false;
  e.okSil.click();
  assert.ok(store.has(key));
  control.confirm=true;
  e.okSil.click();
  assert.ok(!store.has(key));
  assert.equal(e.okIlerleme.value,0);
  assert.equal(store.get('yds-leitner'),'{"test":1}');
  store.set(key,'{bad');
  assert.equal(page().elements.okIlerleme.value,0);
  store.set(key, JSON.stringify({v:1,son:'__proto__',kayitli:['<img>'],cevaplar:{kutuphane:[-2,'1']}}));
  assert.equal(page().elements.okIlerleme.value,0);
  store.set(key, JSON.stringify({v:2}));
  const newer = page();
  newer.click({soru:'0',sik:'2'});
  assert.equal(JSON.parse(store.get(key)).v,2);
  console.log('Okuma Merkezi doğrulandı. %d metin, %d soru, %d anlam grubu, %d karışan çift.', metinler.length, metinler.flatMap(t=>t.sorular).length, anlamlar.length, karisan.length);
}
run().catch(e=>{console.error(e);process.exitCode=1;});
