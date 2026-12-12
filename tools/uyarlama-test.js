'use strict';
// Real history codec, storage model and page handlers. No network or browser profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const code = name => read('assets/js/' + name + '.js');
const noop = () => {};

function fixture(search = '') {
  let now = +new Date(2026, 0, 12, 12);
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const memory = new Map();
  const depot = {
    oku: (k, fallback) => memory.has(k) ? structuredClone(memory.get(k)) : fallback,
    yaz: (k, v) => { memory.set(k, structuredClone(v)); return true; },
    sil: k => { memory.delete(k); return true; }
  };
  const nodes = new Map();
  for (const [,id] of read('kelimeler.html').matchAll(/\bid="([^"]+)"/g)) {
    assert.ok(!nodes.has(id), 'Yinelenen id ' + id);
    nodes.set(id, {
      id, value: '', style: {}, listeners: {}, attrs: {}, hidden: false, scrollIntoView: noop,
      addEventListener(type, fn) { this.listeners[type] = fn; },
      setAttribute(key, value) { this.attrs[key] = value; },
      getAttribute(key) { return this.attrs[key] ?? null; },
      removeAttribute(key) { delete this.attrs[key]; },
      click() { this.listeners.click.call(this, {target: this, stopPropagation: noop}); },
      closest() { return null; }
    });
  }
  const node = id => { assert.ok(nodes.has(id), 'Eksik id ' + id); return nodes.get(id); };
  const context = {
    Date:Clock, URLSearchParams, addEventListener:noop,
    localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)},
    document:{getElementById:node,addEventListener:noop},
    location:{search, pathname:'/kelimeler.html', hash:''},
    history:{replaceState(_, unused, url) { context.cleaned = url; }},
    YDS:{Depo:depot, metinSecildi:()=>false, hareket:()=>'auto', sadelestir:String, kacar:String,
      karistir:x=>x, yildiz:()=>'', desteAyarlariBagla:noop,
      depolamaUyarisi:()=>{context.warned=true;}}
  };
  context.window = context;
  vm.createContext(context);
  const run = name => vm.runInContext(code(name), context, {filename:name + '.js'});
  ['esitleme-veri','ilerleme','uyarlama','plan'].forEach(run);
  const Y = context.YDS;
  const pool = ['new','alpha','beta','gamma','zzz','fresh'].map(e=>({k:1,y:'isim',e,t:e}));
  Y.Veri = {dizin:pool,seciliKatmanlar:()=>[1],katmanSayilari:()=>({1:pool.length}),
    KATMANLAR:[1],KATMAN_ADI:{1:'A'},KATMAN_ACIKLAMA:{1:'A'},katmanPuanMetni:()=>'50',
    katmanlariYukle:()=>Promise.resolve(), kayit:e=>({a:[{tr:'anlam',ex:e,exTr:'çeviri'}]})};
  return {memory,context,Y,Il:Y.Ilerleme,U:Y.Uyarlama,node,pool,
    advance:n=>{now+=86400000*n;}, load:async()=>{run('kelimeler');await new Promise(r=>setImmediate(r));}};
}

function intervals() {
  const {Il,U,Y,memory,advance} = fixture();
  const grade = word=>Il.dogru(word,'kelime','kart',U.aralik);
  for (const value of ['0','-1','2.5','99a','201','100000','1e1','',null]) assert.equal(U.sinir(value),0);
  assert.equal(U.sinir('200'),200);
  assert.equal(U.etkin(),false);
  assert.equal(Y.EsitlemeMotoru.TIPLER[U.anahtar],undefined,'Yerel tercih eşitlenmez');
  Il.yanlis('alpha','kelime'); Il.yanlis('beta','kelime');
  grade('gamma');
  advance(1);
  grade('alpha');
  assert.equal(Il.kalanGun('alpha','kelime'),3,'Kapalıyken aralık değişmez');
  const before = structuredClone(memory.get('yds-leitner'));
  assert.ok(U.ayarla(true));
  assert.deepEqual(memory.get('yds-leitner'),before);
  grade('beta');
  assert.equal(Il.kalanGun('beta','kelime'),2,'Unutulan kart erken gelir');
  assert.deepEqual(Object.keys(memory.get('yds-leitner').beta).sort(),['c','g','k','m']);
  grade('gamma'); advance(5); grade('gamma');
  assert.ok(Il.kalanGun('gamma','kelime')>7,'Gecikmeli hatırlama aralığı uzatır');
  Il.ipucuyla('gamma','kelime');
  assert.equal(Il.kalanGun('gamma','kelime'),7,'İpucuyla verilen cevap uzatmaz');
  Il.dogru('gamma','kelime','kart',()=>Infinity);
  assert.equal(Il.kalanGun('gamma','kelime'),15,'Bozuk öneride standart aralık');
  grade('gamma'); advance(100);
  assert.equal(Il.vadesiGeldiMi('gamma','kelime'),false);
  assert.equal(Il.yanlis('gamma','kelime'),4);
  assert.equal(Il.kalanGun('gamma','kelime'),1);
  grade('other');
  Il.dogru('other','kelime','kart',()=>{throw Error('geçmiş okunamadı');});
  assert.equal(Il.kalanGun('other','kelime'),3);
  Il.dogru('phrase','obek');Il.dogru('phrase','obek','kart',()=>1);
  assert.equal(Il.kalanGun('phrase','obek'),3,'Öbek etkilenmez');
}

function ordering() {
  const {Il,U,pool,advance} = fixture();
  Il.dogru('alpha','kelime'); Il.yanlis('beta','kelime');
  Il.zatenBiliyorum('zzz','kelime');
  Il.dogru('gamma','kelime'); Il.sonaAt('gamma','kelime');
  advance(1);
  const initial = pool.slice(0,3);
  assert.equal(U.hazirla(pool,initial,0),initial);
  assert.equal(U.hazirla(pool,initial,1)[0].e,'alpha','Plan yeni kartı vadeden önce açmaz');
  U.ayarla(true);
  assert.deepEqual(Array.from(U.hazirla(pool,initial,0),x=>x.e),['new','beta','alpha']);
  assert.deepEqual(Array.from(U.hazirla(pool,initial,2),x=>x.e),['beta','alpha']);
  assert.equal(U.hazirla(pool,initial,100).length,3,'Üst sınır korunur');
  assert.equal(U.hazirla(pool,[],1).length,0,'Durdurulan deste açılmaz');
}

async function page() {
  const url = '?calis=1&limit=2&plan=1';
  const {Il,U,node,advance,Y,context,load} = fixture(url);
  U.ayarla(true); Il.yanlis('alpha','kelime'); advance(1);
  await load();
  assert.ok(!context.cleaned.includes('limit=') && !context.cleaned.includes('calis='));
  assert.equal(node('kartOn').textContent,'alpha');
  assert.equal(node('kartSayac').textContent,'1 / 2');
  assert.equal(node('kartIliskiler').hidden,true);
  node('kart').click();
  assert.equal(node('kartIliskiler').href,'okuma.html?kelime=alpha#iliskiler');
  assert.equal(node('kartIliskiler').hidden,false);
  assert.match(node('kartTakvim').textContent,/2 gün/);
  node('bildim').click();
  assert.equal(Il.kalanGun('alpha','kelime'),2);
  assert.equal(node('planIlerleme').value,1);
  assert.equal(Y.Plan.tamamlanan().length,0);
  const write = Y.Depo.yaz;
  Y.Depo.yaz = ()=>false; node('bildim').click();
  assert.equal(context.warned,true);
  assert.equal(Y.Plan.tamamlanan().length,0,'Yazma başarısızsa puanlanmaz');
  Y.Depo.yaz=write; node('bilmedim').click();
  assert.equal(node('planDonus').hidden,false);
  assert.deepEqual(Array.from(Y.Plan.tamamlanan()),['kelime']);
  assert.equal(Il.gunlukHedef(),20,'Plan kalıcı hedefi değiştirmez');
  const skip=fixture(url); await skip.load();
  skip.node('sonaAt').click(); skip.node('bildim').click();
  assert.equal(skip.Y.Plan.tamamlanan().length,0,'Atlanan kartlar sayılmaz');
  const blocked=fixture(url); blocked.Il.gunlukTavanAyarla(0); await blocked.load();
  assert.equal(blocked.node('desteBasla').disabled,true);
  assert.equal(blocked.node('planDonus').hidden,false);
  assert.equal(blocked.Y.Plan.tamamlanan().length,0);
}

intervals();
ordering();
page().then(()=>console.log('Uyarlama, gerçek kart geçmişi, günlük plan, hata ve geri dönüş denetimleri geçti.'))
  .catch(error=>{ console.error(error); process.exitCode=1; });
