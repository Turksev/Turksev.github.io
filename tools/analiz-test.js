'use strict';
// Ağ bağlantısı veya aktif profil kullanmadan gerçek banka ve oturum işleyicilerini sınar.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const noop = () => {};
let now = Date.now();
class Clock extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
function run(file, params = '', db = new Map(), session = new Map()) {
  const nodes = Object.create(null);
  const clicks = {}, completed = [];
  const make = id => {
    const node = {
      id, style: {}, options: [], children: [], parentNode: {setAttribute: noop}, value: '', checked: false,
      classList: {toggle: noop, add: noop}, setAttribute: noop, focus: noop, replaceChildren: noop,
      addEventListener(event, cb) { clicks[id + '.' + event] = cb; },
      click() { if (!this.disabled) clicks[id + '.click'].call(this); },
      appendChild(o) { if (o.id) nodes[o.id] = o; this.children.push(o); this.options.push(o); },
      add(o) { this.appendChild(o); },
      querySelectorAll() { return []; },
      querySelector() { return null; }
    };
    return node;
  };
  const html = read(file + '.html');
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) nodes[m[1]] = make(m[1]);
  nodes.adet.value = file === 'quiz' ? '20' : '80';
  if (nodes.tempoAc) nodes.tempoAc.checked = true;
  const document = {
    hidden: false,
    getElementById: id => nodes[id],
    addEventListener: (event, cb) => (clicks[event] ||= []).push(cb),
    createElement: make,
    querySelector: () => null
  };
  const Depo = {
    oku: (k, v) => db.has(k) ? JSON.parse(db.get(k)) : v,
    yaz: (k, v) => !!db.set(k, JSON.stringify(v)), sil: k => {db.delete(k); return true;}
  };
  const window = {
    YDS: { Depo, kacar: String, karistir: x => x.slice(), hareket: noop,
      Plan: { tamamla: type => completed.push(type) } },
    addEventListener: noop, scrollTo: noop, document
  };
  const ctx = vm.createContext({
    Date: Clock, window, document, URLSearchParams, location: {search: params}, confirm: () => true,
    Option: class Option {constructor(text, value) {Object.assign(this, {text, value});}},
    sessionStorage: {getItem: k => session.get(k), setItem: (k,v) => session.set(k,v), removeItem: k => session.delete(k)},
    setInterval: cb => (clicks.tick = cb), clearInterval: noop
  });
  for (let src of ['data/sorular.js', 'data/sorular-ek.js','assets/js/soru-konu.js', 'data/konular.js',
    'data/deneme-formlari.js', 'assets/js/ilerleme.js', 'assets/js/analiz.js', 'assets/js/deneme-oturum.js', 'assets/js/' + file + '.js']) {
    vm.runInContext(read(src), ctx, { filename: src });
  }
  const answer = i => clicks['qSecenekler.click']({target:{closest:()=>({getAttribute:()=>i})}});
  function visible(state) {
    document.hidden = !state;
    clicks.visibilitychange.forEach(cb => cb());
  }
  return {nodes, clicks, answer, visible, completed, db, session, window, Y: window.YDS};
}

const quiz = run('quiz', '?kategori=Ba%C4%9Fla%C3%A7&adet=2&basla=1&plan=1');
assert.equal(quiz.nodes.qSayac.textContent, '1 / 2');
assert.equal(quiz.nodes.qKat.textContent, 'Bağlaç');
now += 2000;
quiz.visible(false);
now += 50000;
quiz.visible(true);
now += 3500;
const bank = quiz.window.SORULAR.filter(s => s.kat === 'Bağlaç');
quiz.answer((bank[0].d + 1) % 5);
assert.match(quiz.nodes.qGeriBildirim.innerHTML, /0:05/);
assert.match(quiz.nodes.qGeriBildirim.innerHTML, /data-neden/);
now += 65000;
quiz.nodes.ileri.click();
now += 1500;
quiz.answer(bank[1].d);
quiz.nodes.ileri.click();
assert.equal(quiz.nodes.sYuzde.textContent, '%50');
assert.match(quiz.nodes.tempoSonuc.innerHTML, /0:07/);
assert.deepEqual(quiz.completed, ['soru']);
const retry = run('quiz', '?kategori=__yanlis&adet=5&basla=1&plan=1', quiz.db);
assert.equal(retry.nodes.qSayac.textContent, '1 / 1');
retry.answer(bank[0].d);
retry.nodes.ileri.click();
assert.deepEqual(retry.completed, ['yanlis']);
assert.equal(retry.Y.Ilerleme.yanlisDefter().length, 1);
now += 86400000;
const retry2 = run('quiz', '?kategori=__yanlis&adet=1&basla=1', quiz.db);
retry2.answer(bank[0].d);
assert.equal(retry2.Y.Ilerleme.yanlisDefter().length, 0);
const empty = run('quiz', '?kategori=__yanlis&adet=1&basla=1', quiz.db);
assert.equal(empty.nodes.soruUyari.hidden, false);
assert.equal(empty.nodes.kategori.value, '');
const invalid = run('quiz', '?kategori=%3Cscript%3E&adet=2&basla=1');
assert.equal(invalid.nodes.soruUyari.hidden, false);
assert.doesNotMatch(invalid.nodes.soruUyari.textContent, /script/);
const partial = run('quiz', '?kategori=Kelime&adet=3&plan=1&basla=1');
partial.answer(0);
partial.nodes.bitir.click();
assert.deepEqual(partial.completed, []);

const { Analiz, Ilerleme } = quiz.Y;
const same = quiz.window.SORULAR.filter(s => s.s === 'What is the main idea of the passage?');
assert.ok(same.length > 1);
Analiz.kaydet(same[0], false);
assert.ok(Analiz.defterde(same[0], Ilerleme.yanlisAnahtarlari()));
assert.ok(!Analiz.defterde(same[1], Ilerleme.yanlisAnahtarlari()));
Ilerleme.yanlisEkle(same[1]);
assert.ok(Analiz.defterde(same[1], Ilerleme.yanlisAnahtarlari()), 'Eski kayıt da çalışılabilmeli');
const select = {}, hint = {}, teacher = {};
const row = { dataset: {soruId: bank[0].id}, querySelector: s => ({'[data-neden]':select,'[data-ipucu]':hint,'[data-ogretmen]':teacher})[s] };
const input = {...bank[0], soru:bank[0].s, secenekler:bank[0].se, dogruIndex:bank[0].d, cevap:(bank[0].d+1)%5};
Analiz.geribildirimBagla({querySelectorAll:()=>[row]}, [input]);
select.value = 'dikkat'; select.onchange();
assert.equal(Analiz.etiketler()[bank[0].id], 'dikkat');
let called;
quiz.window.YdsOgretmen = { ac: msg => {called = msg;} };
teacher.onclick();
assert.equal(called.soru, input.soru);
assert.equal(called.dogru, input.secenekler[input.dogruIndex]);
assert.equal(called.cevap, input.secenekler[input.cevap]);
assert.doesNotMatch(called.aciklama, /<b>/);
quiz.Y.Depo.yaz('yds-analiz-v1', {[bank[0].id]: 'constructor', garip:'dikkat'});
assert.equal(Object.keys(Analiz.etiketler()).length, 0);

const exam = run('deneme'), n = exam.nodes;
n.basla.click();
assert.equal(n.qSayac.textContent, '1 / 80');
assert.equal(n.kalanPay.textContent, '2:15');
now += 3100;
exam.answer(0); n.isaretle.click(); n.siradakiBos.click();
assert.equal(n.qSayac.textContent, '2 / 80');
now += 1000;
n.siradakiIsaret.click();
assert.equal(n.qSayac.textContent, '1 / 80');
now += 1000;
exam.visible(false);
now += 5000;
exam.visible(true);
assert.equal(n.soruSuresi.textContent, '0:04');
const resumed = run('deneme', '', exam.db, exam.session);
resumed.nodes.oturumDevam.click();
assert.equal(resumed.nodes.soruSuresi.textContent, '0:04');
assert.equal(resumed.nodes.sure.textContent, '179:50');
now += 1200;
resumed.nodes.ileri.click();
now += 10800000;
resumed.answer(2); // Son saniye ile zamanlayıcı arasındaki cevap reddedilmeli.
assert.equal(resumed.nodes.sonuc.hidden, false);
assert.match(resumed.nodes.sOzet.textContent, /79 boş/);
assert.match(resumed.nodes.sBaslik.textContent, /Süre doldu/);
assert.equal(resumed.nodes.incelemeFiltre.children.length, 5);
resumed.nodes.incelemeKategori.value = 'Okuma';
resumed.nodes.incelemeKategori.onchange();
assert.equal(resumed.nodes.incelemeFiltre.children[0].textContent, 'Tümü · 20');
assert.equal(resumed.nodes.incelemeFiltre.children[2].textContent, 'Boş · 20');
assert.equal(resumed.nodes.incelemeFiltre.children[1].disabled, true);
assert.equal(resumed.Y.Ilerleme.gecmis().length, 1);
assert.equal(exam.session.size, 0);
const quick = run('deneme');
quick.nodes.adet.value = '20';
quick.nodes.tempoAc.checked = false;
quick.nodes.basla.click();
assert.equal(quick.nodes.tempoSoru.hidden, true);
assert.equal(quick.nodes.tempoPay.hidden, true);
assert.equal(quick.nodes.sure.textContent, '45:00');
quick.answer(1);
const key = quick.Y.DenemeOturum.anahtar;
const saved = JSON.parse(quick.session.get(key));
saved.sorular[0].sureMs = 40000;
quick.session.set(key, JSON.stringify(saved));
const safe = quick.Y.DenemeOturum.geriYukle(quick.window.SORULAR, quick.window.PARCALAR, quick.window.DENEME_FORMLARI);
assert.equal(safe.test[0].sureMs, 0, 'Kaydedilen süre gerçek zamandan uzun olamaz');
assert.equal(safe.test[0].cevap, 1, 'Bozuk ek bilgi geçerli sınav cevabını silmemeli');
assert.equal(safe.tempo, false);
assert.ok(!quick.session.get(key).includes('dogruIndex'));
console.log('Analiz, plan, yanlış nedenleri, öğretmen, süre ve sınav devamı doğrulandı.');
