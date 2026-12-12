/* Okuma Merkezi. Okuma kayıtları genel kart ve sınav ilerlemesinden bağımsızdır. */
(function (w) {
  'use strict';
  const Y = w.YDS, data = w.YDS_OKUMA;
  const $ = id => document.getElementById(id), esc = Y.kacar, norm = Y.sadelestir;
  const key = 'yds-okuma-v1';
  const warn = text => { $('okUyari').hidden = !text; $('okUyari').textContent = text; };
  if (!data?.metinler?.length) {
    warn('Okuma metinleri yüklenemedi. Bağlantını kontrol edip sayfayı yenile.');
    return;
  }
  const { metinler, karisan, anlamlar } = data;
  const dictionary = new Map((w.KELIME_DIZIN || []).map(x => [x.e, x]));
  const meanings = new Map([...dictionary].map(([word, d]) => [word, d.t]));
  const families = new Map(), negatives = new Map(), links = new Map(), passages = new Map();
  const put = (map, k, v) => {
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(v);
  };
  function relate(a, b, type, note) {
    if (!b || a === b) return;
    put(links, a, { word: b, type, note });
  }
  for (const f of w.AILELER || []) for (const word of f.u) put(families, word, f);
  for (const [word, list] of Object.entries(w.OLUMSUZLAR || {})) {
    for (const { f, tr } of list) {
      if (!meanings.has(f)) meanings.set(f, tr);
      put(negatives, word, f); put(negatives, f, word);
    }
  }
  for (const [word, near, opposite, note] of anlamlar) {
    relate(word, near, 'near', note); relate(near, word, 'near', note);
    if (opposite) {
      relate(word, opposite, 'opposite', note);
      relate(opposite, word, 'opposite', note);
    }
  }
  for (const item of w.BAGLACLAR || []) {
    if (!meanings.has(item.f)) meanings.set(item.f, item.tr);
    for (const word of item.es || []) relate(item.f, word, 'connector', item.il);
  }
  for (const text of metinler) for (const [base, tr] of Object.values(text.sozluk)) {
    put(passages, base, text);
    if (!meanings.has(base)) meanings.set(base, tr);
  }
  for (const [k, v] of Object.entries(data.ekAnlam)) if (!meanings.has(k)) meanings.set(k, v);
  const searchRows = Array.from(meanings, ([word, tr]) => [word, norm(word), norm(tr)]);

  // Sadece bu sürümde tanımlı metin ve yanıt kimlikleri ekrana yansır.
  function clean(raw) {
    const s = { v: 1, son: '', cevaplar: {}, kayitli: [], gunler: {} };
    if (raw?.v !== 1) return s;
    for (const text of metinler) {
      if (raw.son === text.id) s.son = raw.son;
      const row = raw.cevaplar?.[text.id];
      if (!Array.isArray(row)) continue;
      s.cevaplar[text.id] = text.sorular.map((q, i) =>
        Number.isInteger(row[i]) && row[i] >= 0 && row[i] < q[1].length ? row[i] : null);
    }
    for (const [date, count] of Object.entries(raw.gunler||{})) {
      if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) && Number.isInteger(count) && count>0 && count<=1000) s.gunler[date]=count;
    }
    if (Array.isArray(raw.kayitli)) s.kayitli = [...new Set(raw.kayitli.filter(k => meanings.has(k)))];
    return s;
  }
  let pending = false;
  const load = () => Y.Depo.oku(key, null);
  let state = clean(load());
  function update(callback) {
    const disk = load();
    if (!pending && (!disk || disk.v === 1)) state = clean(disk);
    callback(state);
    pending = (disk && disk.v !== 1) || !Y.Depo.yaz(key, state);
    warn(pending ? 'Okuma kaydı güncellenemedi. Son değişiklikler yalnızca bu sekme açıkken korunacak.' : '');
  }
  const params = new URLSearchParams(w.location.search);
  const answered = text => text.sorular.every((_, i) => Number.isInteger(state.cevaplar[text.id]?.[i]));
  const byId = id => metinler.find(t => t.id === id);
  let active = byId(params.get('metin')) || byId(state.son) || metinler[0];
  if (params.get('plan') === '1' && answered(active)) active = metinler.find(t => !answered(t)) || active;
  let selected, explored;
  const filtered = () => metinler.filter(t => !$('okDuzey').value || t.duzey === $('okDuzey').value);
  function overview() {
    const n = metinler.filter(answered).length;
    $('okBitmis').textContent = n + ' / ' + metinler.length + ' metin tamamlandı';
    $('okIlerleme').max = metinler.length;
    $('okIlerleme').value = n;
    $('okMetin').innerHTML = filtered().map(t =>
      `<option value="${esc(t.id)}">${answered(t) ? '✓ ' : ''}${esc(t.duzey)} · ${esc(t.baslik)}</option>`).join('');
    $('okMetin').value = active.id;
  }
  function mark(word) {
    const saved = state.kayitli.includes(word);
    return `<button type="button" class="btn sm ghost" data-sakla="${esc(word)}" aria-pressed="${saved}">${saved ? 'Kayıttan çıkar' : 'Kelimeyi kaydet'}</button>`;
  }
  const wordButton = word => `<button type="button" lang="en" data-kelime="${esc(word)}">${esc(word)}</button>`;
  function glossary(form) {
    selected = form;
    const [base, tr] = active.sozluk[form];
    $('okAnlam').innerHTML = `<h3 lang="en">${esc(form)}</h3><p>${esc(tr)}</p>` +
      (base === form ? '' : `<p class="muted small">Madde başı · <b lang="en">${esc(base)}</b></p>`) +
      `<div class="ok-satir">${mark(base)}<a href="#iliskiler" data-kelime="${esc(base)}">İlişkileri gör →</a></div>`;
    document.querySelectorAll('[data-bicim]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.bicim === form)));
  }
  function paragraph(line) {
    return line.split(/([a-zA-Z]+)/).map(part => {
      const form = part.toLowerCase();
      if (!Object.hasOwn(active.sozluk, form)) return esc(part);
      const tr = active.sozluk[form][1];
      return `<button class="ok-vurgu" type="button" data-bicim="${esc(form)}" aria-controls="okAnlam">${esc(part)}</button>` +
        `<span class="ok-ici" lang="tr"> (${esc(tr)})</span>`;
    }).join('');
  }
  function read(text, remember) {
    active = text;
    if (remember) update(s => { s.son = active.id; });
    $('okEtiket').textContent = [text.duzey, text.konu, text.en.join(' ').split(/\s+/).length + ' kelime'].join(' · ');
    $('okBaslik').textContent = text.baslik;
    $('okGovde').innerHTML = text.en.map(line => '<p>' + paragraph(line) + '</p>').join('');
    $('okTurkce').innerHTML = text.tr.map(line => '<p>' + esc(line) + '</p>').join('');
    $('okCeviri').open = false;
    const words = Object.keys(text.sozluk);
    $('okSozcukler').innerHTML = words.map(k => `<button type="button" data-bicim="${esc(k)}" lang="en">${esc(k)}</button>`).join('');
    glossary(words[0]);
    questions();
  }
  function questions() {
    overview();
    const results = state.cevaplar[active.id] || [];
    let correct = 0, count = 0;
    $('okSinav').innerHTML = active.sorular.map(([prompt, choices, answer, note], i) => {
      const pick = results[i], done = Number.isInteger(pick), right = pick === answer;
      if (done) count++;
      if (right) correct++;
      const options = choices.map((option, j) => {
        const cls = !done ? '' : answer === j ? 'ok-dogru' : pick === j ? 'ok-yanlis' : '';
        const icon = cls === 'ok-dogru' ? '✓' : cls === 'ok-yanlis' ? '×' : '';
        return `<button type="button" class="ok-sik ${cls}" data-soru="${i}" data-sik="${j}" ${done ? 'disabled' : ''}>` +
          `<b>${'ABCDE'[j]}</b> <span>${esc(option)}</span> <strong>${icon}</strong></button>`;
      }).join('');
      const feedback = done ? `<p tabindex="-1" id="okNot${i}" class="ok-aciklama"><b>${right ? 'Doğru.' :
        'Yanıtın ' + 'ABCDE'[pick] + '. Doğru cevap ' + 'ABCDE'[answer] + '.'}</b> ${esc(note)}</p>` : '';
      const tutor = done && w.YdsOgretmen?.ac ? `<button type="button" class="btn ghost sm" data-ogretmen="${i}" aria-label="${i+1}. soruyu öğretmenle incele">Öğretmenle incele</button>` : '';
      return `<div class="ok-soru"><h3 lang="en">${i+1}. ${esc(prompt)}</h3><div lang="en">${options}</div>${feedback}${tutor}</div>`;
    }).join('');
    $('okPuan').textContent = count + ' / ' + active.sorular.length + ' yanıtlandı · ' + correct + ' doğru';
    $('okSonuc').hidden = !answered(active);
    const list = filtered();
    $('okSonraki').textContent = active === list.at(-1) ? 'İlk metne dön' : 'Sonraki metin →';
  }
  function search(q) {
    if (!q) return [];
    const starts = [], includes = [], tr = [];
    for (const [word, en, translation] of searchRows) {
      if (en.startsWith(q)) starts.push(word);
      else if (en.includes(q)) includes.push(word);
      else if (translation.includes(q)) tr.push(word);
    }
    return starts.concat(includes, tr).slice(0, 10);
  }
  function savedWords() {
    $('okDefter').innerHTML = state.kayitli.length ? state.kayitli.map(wordButton).join('') :
      '<span class="small muted">Burada veya metinlerde kaydettiğin kelimeler bu listede görünür.</span>';
  }
  // İlişki araması için yedi katmanı birden indirme. Örnekler yalnız istekle gelir.
  async function usage(button) {
    const word = explored, box = $('okKullanim');
    button.disabled = true;
    box.textContent = 'Örnekler yükleniyor…';
    try {
      await Y.Veri.katmanYukle(dictionary.get(word).k);
      if (!box.isConnected) return;
      const record = Y.Veri.kayit(word);
      if (!record?.a?.length) throw new Error('Eksik kart');
      const phrases = (record.kl || []).slice(0, 5);
      const examples = record.a.slice(0, 2);
      const usageWords = new Set();
      const examplesHtml = examples.map(({ex,exTr}) => {
        for (const token of ex.toLowerCase().match(/[a-z]+/g) || []) {
          if (token !== word && token.length >= 5 && dictionary.has(token)) usageWords.add(token);
        }
        return `<p class="ok-ornek"><span lang="en">${esc(ex)}</span><br>${esc(exTr)}</p>`;
      }).join('');
      box.innerHTML = (phrases.length ? '<h3>Birlikte kullanılan ifadeler</h3>' + phrases.map(p =>
        `<div class="ok-pair"><b lang="en">${esc(p.en)}</b> <span>${esc(p.tr)}</span></div>`).join('') : '') +
        '<h3>Örnek cümleler</h3>' + examplesHtml + (usageWords.size ?
          '<h3>Bu cümlelerdeki diğer kelimeler</h3><div class="ok-dugmeler">' +
          [...usageWords].slice(0, 8).map(wordButton).join('') + '</div>' : '');
      button.hidden = true;
      box.focus();
    } catch (_) {
      button.disabled = false;
      box.textContent = 'Bu kelimenin örnekleri yüklenemedi. Bağlantını kontrol edip yeniden dene.';
    }
  }
  function related(word) {
    if (!meanings.has(word)) return;
    explored = word;
    $('okAra').value = word;
    $('okAdaylar').innerHTML = '';
    const summary = meanings.get(word);
    const linksToWords = (words, label) => words.length ? `<h3>${label}</h3><div class="ok-dugmeler">` +
      [...new Set(words)].map(k => meanings.has(k) ? wordButton(k) : `<span lang="en">${esc(k)}</span>`).join('') + '</div>' : '';
    let html = '';
    for (const [type,title] of [['near','Eş ve yakın anlam'], ['opposite','Zıt anlam'], ['connector','Benzer bağlaç ve geçiş ifadeleri']]) {
      const rows = (links.get(word) || []).filter(link => link.type === type);
      if (!rows.length) continue;
      html += `<h3>${title}</h3>` + rows.map(link => `<div class="ok-pair">${meanings.has(link.word) ?
        wordButton(link.word) : '<b lang="en">' + esc(link.word) + '</b>'}<span>${esc(link.note)}</span></div>`).join('');
    }
    html += linksToWords(negatives.get(word) || [], 'Olumlu ve olumsuz biçimler');
    for (const [a, b, rule, ex] of karisan) if (a === word || b === word) {
      html += `<h3>Karıştırılan kelimeler</h3><div class="ok-pair">${wordButton(a)}${wordButton(b)}</div>` +
        `<p>${esc(rule)}</p><p lang="en" class="ok-ornek">${esc(ex)}</p>`;
    }
    for (const fam of families.get(word) || []) {
      html += linksToWords(fam.u.filter(k => k !== word), 'Aynı aileden') +
        `<a href="aileler.html?a=${encodeURIComponent(fam.k)}">Ailenin örnek cümleleri →</a>`;
    }
    if (passages.has(word)) {
      html += '<h3>Metinde gör</h3>' + passages.get(word).map(t =>
        `<a class="ok-metin-link" href="#metinler" data-metin="${esc(t.id)}" lang="en">${esc(t.baslik)} →</a>`).join('');
    }
    const path = encodeURIComponent(word);
    const link = dictionary.has(word) ? `<a href="kelimeler.html?q=${path}">Kartı aç →</a>` :
      `<a href="ara.html?q=${path}">Sitede ara →</a>`;
    $('okAg').innerHTML = `<div class="ok-satir"><h2 id="okKelime" lang="en" tabindex="-1">${esc(word)}</h2>${mark(word)}</div>` +
      `<p>${esc(summary)}</p>${link}` + (html || '<p class="ok-ornek">Bu kelime için henüz bir ilişki eklenmedi.</p>') +
      (dictionary.has(word) ? '<div class="ok-son"><button class="btn ghost sm" type="button" data-kullanim>Örneklerden kelime keşfet</button><div id="okKullanim" tabindex="-1"></div></div>' : '') +
      '<p class="muted small ok-son">Yakın anlamlı sözcüklerin kullanımı cümleye ve sözcük türüne göre değişebilir.</p>';
    savedWords();
  }
  function view() {
    const relations = w.location.hash === '#iliskiler';
    $('metinler').hidden = relations;
    $('iliskiler').hidden = !relations;
    $('okMetinBag').setAttribute('aria-current', relations ? 'false' : 'location');
    $('okIliskiBag').setAttribute('aria-current', relations ? 'location' : 'false');
    if (relations && !explored) {
      const query = (params.get('kelime') || 'sufficient').trim().slice(0, 80);
      const word = meanings.has(query) ? query : query.toLowerCase();
      if (meanings.has(word)) related(word);
      else { $('okAra').value = query; searchInput(); savedWords(); }
    }
  }
  function searchInput() {
    const query = norm($('okAra').value.trim());
    const found = search(query);
    $('okAdaylar').innerHTML = found.length ? found.map(wordButton).join('') :
      query ? '<span>Sonuç yok. Başka bir kelime veya anlam dene.</span>' : '';
    $('okAg').hidden = !!query && !found.length;
    return found;
  }
  function choose(word) {
    $('okAg').hidden = false;
    related(word);
    if (w.location.hash !== '#iliskiler') w.location.hash = 'iliskiler';
    view();
    $('okKelime')?.focus();
  }
  $('okDuzey').addEventListener('change', () => read(filtered()[0], true));
  $('okMetin').addEventListener('change', () => read(byId($('okMetin').value) || active, true));
  $('okBoyut').addEventListener('click', () => {
    const large = $('okGovde').classList.toggle('ok-buyuk');
    $('okBoyut').setAttribute('aria-pressed', String(large));
  });
  $('okAra').addEventListener('input', searchInput);
  $('okForm').addEventListener('submit', e => {
    e.preventDefault();
    const raw = $('okAra').value.trim();
    const word = meanings.has(raw) ? raw : meanings.has(raw.toLowerCase()) ? raw.toLowerCase() : searchInput()[0];
    if (word) choose(word);
  });
  $('okSonraki').addEventListener('click', () => {
    const list = filtered();
    read(list[(list.indexOf(active)+1) % list.length], true);
    $('okBaslik').focus();
  });
  $('okYenile').addEventListener('click', () => {
    if (!w.confirm('Bu metnin son yanıtları silinip sorular yeniden açılsın mı?')) return;
    update(s => { delete s.cevaplar[active.id]; });
    questions();
    $('okSinav').querySelector('button').focus();
  });
  $('okSil').addEventListener('click', () => {
    if (!w.confirm('Bu tarayıcıdaki tüm okuma yanıtları ve bu bölümde kaydettiğin kelimeler kalıcı olarak silinsin mi?')) return;
    if (!Y.Depo.sil(key)) { warn('Kayıtlar silinemedi. Tarayıcı izinlerini kontrol et.'); return; }
    state = clean(null); pending = false;
    refresh();
    warn('Okuma kayıtları silindi.');
  });
  $('icerik').addEventListener('click', e => {
    const el = e.target.closest('[data-bicim], [data-kelime], [data-sakla], [data-soru], [data-metin], [data-kullanim], [data-ogretmen]');
    if (!el) return;
    const {bicim, kelime, sakla, soru, sik, metin, ogretmen} = el.dataset;
    if (ogretmen !== undefined) {
      const i = Number(ogretmen), pick = state.cevaplar[active.id]?.[i];
      if (!Number.isInteger(pick)) return;
      const [prompt, choices, correct, explanation] = active.sorular[i];
      w.YdsOgretmen?.ac({kat:'Okuma', metin:active.en.join(' '), soru:prompt,
        secenekler:choices, dogru:choices[correct], cevap:choices[pick], aciklama:explanation});
    }
    if (el.dataset.kullanim !== undefined) usage(el);
    if (bicim) glossary(bicim);
    if (kelime) { e.preventDefault(); choose(kelime); }
    if (metin) {
      e.preventDefault();
      $('okDuzey').value = '';
      read(byId(metin), true);
      const match = Object.keys(active.sozluk).find(form => active.sozluk[form][0] === explored);
      if (match) glossary(match);
      w.location.hash = 'metinler'; view();
      $('okBaslik').focus();
    }
    if (sakla) {
      const panel = el.closest('#okAnlam') || $('okAg');
      update(s => { s.kayitli = s.kayitli.includes(sakla) ? s.kayitli.filter(k => k !== sakla) : [sakla, ...s.kayitli]; });
      if (active.sozluk[selected][0] === sakla) glossary(selected);
      if (explored === sakla) {
        const btn = $('okAg').querySelector('[data-sakla]');
        btn.setAttribute('aria-pressed', String(state.kayitli.includes(sakla)));
        btn.textContent = state.kayitli.includes(sakla) ? 'Kayıttan çıkar' : 'Kelimeyi kaydet';
      }
      savedWords();
      panel.querySelector('[data-sakla]').focus({preventScroll:true});
    }
    if (soru !== undefined) {
      const i = Number(soru), j = Number(sik);
      if (!active.sorular[i]?.[1][j] || Number.isInteger(state.cevaplar[active.id]?.[i])) return;
      update(s => {
        s.son = active.id;
        if (!s.cevaplar[active.id]) s.cevaplar[active.id] = [];
        s.cevaplar[active.id][i] = j;
        const day=Y.Plan?.iso?.(new Date());
        if(day) s.gunler[day]=Math.min(1000,(s.gunler[day]||0)+1);
      });
      questions();
      if (!pending && answered(active)) Y.Plan?.tamamla('okuma');
      $('okNot'+i).focus();
    }
  });
  function refresh() {
    questions(); glossary(selected); savedWords();
    if (explored) related(explored);
  }
  function sync(e) {
    if (e.key && e.key !== key) return;
    if (pending && e.newValue !== null) return;
    pending = false;
    state = clean(load()); refresh();
  }
  w.addEventListener('storage', sync);
  w.addEventListener('pageshow', e => { if (e.persisted) sync(e); });
  w.addEventListener('hashchange', view);
  $('okOrnekler').innerHTML = ['sufficient','affect','despite','reduce','economic','borrow','scarce'].map(wordButton).join('');
  read(active, false);
  view();
})(window);
