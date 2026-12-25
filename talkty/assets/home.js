(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const figure = (root) => window.TalktyFigure.of($('canvas[data-figure]', root));
  const icon = (n) => `<svg class="i" aria-hidden="true"><use href="assets/icons.svg#${n}"/></svg>`;

  const synth = window.speechSynthesis;
  const voice = () => synth && synth.getVoices().filter((v) => v.localService && /^en[-_]/i.test(v.lang)).sort((a, b) => /US/i.test(b.lang) - /US/i.test(a.lang))[0];
  function speak(text, el, onWord) {
    const v = voice();
    if (!v) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = 0.9;
    const end = () => { el && el.classList.remove('is-speaking'); onWord && onWord(-1); };
    u.onend = u.onerror = end;
    if (onWord) u.onboundary = (e) => { if (e.name === 'word') onWord(text.slice(0, e.charIndex).split(' ').length - 1); };
    el && el.classList.add('is-speaking');
    synth.speak(u);
    return true;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('.say'); if (b) speak(b.textContent, b); });
  const say = (text) => (synth ? `<button class="say" type="button" title="Dokun, sesli okunsun">${text}</button>` : text);

  function whileVisible(el, enter, leave) {
    new IntersectionObserver(([e]) => (e.isIntersecting ? enter() : leave && leave()), { threshold: 0.35 }).observe(el);
  }

  const stage = $('#stage'), hero = figure(stage), en = $('.en', stage), tr = $('.tr', stage);
  const lines = [
    ['Hi! How was your day?', 'Merhaba! Günün nasıl geçti?'],
    ["Take your time. I'm listening.", 'Acele etme. Seni dinliyorum.'],
    ['What did you have for breakfast?', 'Kahvaltıda ne yedin?'],
    ['Good job! Say it one more time.', 'Güzel! Bir kez daha söyle.'],
  ];
  let turn = 0, greeting = 0;
  async function greet(id) {
    while (id === greeting) {
      const [a, b] = lines[turn];
      tr.style.opacity = 0; tr.textContent = b; hero.listen(false);
      if (still) en.textContent = a;
      else {
        en.textContent = ''; const words = a.split(' '); hero.say(words.length * 0.24);
        for (const w of words) { en.textContent += (en.textContent ? ' ' : '') + w; await wait(230); if (id !== greeting) return; }
      }
      tr.style.opacity = 1;
      if (still) return;
      await wait(900); hero.listen(true); await wait(2900); turn = (turn + 1) % lines.length;
    }
  }
  whileVisible(stage, () => greet(++greeting), () => { greeting++; });
  $$('.poke').forEach((b) => b.addEventListener('click', () => { const f = figure(b); f.listen(false); f.cheer(); }));

  const road = $('.road'), stops = $$('li', road), day = figure($('.greeting'));
  const colors = ['vocabulary', 'cloze', 'reading', 'speaking', 'goal'].map((c) => `var(--${c})`);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'path'); svg.setAttribute('aria-hidden', 'true'); road.prepend(svg);
  let centers = [], fills = [], step = -1;
  function layRoad() {
    const box = road.getBoundingClientRect();
    centers = stops.map((li) => { const r = $('.stone', li).getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2]; });
    const seg = (a, b) => `M${a}C${a[0]} ${(a[1] + b[1]) / 2} ${b[0]} ${(a[1] + b[1]) / 2} ${b}`;
    const parts = centers.slice(1).map((b, i) => [centers[i], b]);
    svg.innerHTML = '<defs>' + parts.map(([a, b], i) => `<linearGradient id="r${i}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${a[1]}" y2="${b[1]}"><stop style="stop-color:${colors[i]}"/><stop offset="1" style="stop-color:${colors[i + 1]}"/></linearGradient>`).join('') + '</defs>'
      + parts.map(([a, b]) => `<path class="dots" d="${seg(a, b)}"/>`).join('')
      + parts.map(([a, b], i) => `<path class="fill" pathLength="1" stroke-dasharray="1 2" d="${seg(a, b)}" stroke="url(#r${i})"/>`).join('');
    fills = $$('.fill', svg); walk();
  }
  const greetings = ['Bugün 10 dakikalık bir pratik hedefin var.', 'Güzel gidiyorsun!', 'Güzel gidiyorsun!', 'Az kaldı!', 'Az kaldı!', 'Hedefini bugün tutturdun!'];
  function walk() {
    if (!centers.length) return;
    const line = innerHeight * 0.62 - road.getBoundingClientRect().top;
    let at = 0;
    centers.forEach((c, i) => {
      if (!i) { at = line > c[1] ? 1e-6 : -1; return; }
      if (line > centers[i - 1][1]) at = i - 1 + Math.min((line - centers[i - 1][1]) / (c[1] - centers[i - 1][1]), 1);
    });
    fills.forEach((f, i) => { const k = Math.min(Math.max(at - i, 0), 1); f.style.strokeDashoffset = 1 - k; f.style.opacity = k > 0 ? 1 : 0; });
    const done = at < 0 ? 0 : Math.floor(at + 1e-6) + 1;
    $('.greeting').style.setProperty('--done', done / 5);
    if (done === step) return;
    const forward = done > step && step >= 0; step = done;
    stops.forEach((li, i) => { li.classList.toggle('is-done', i < done); li.classList.toggle('is-next', i === done); });
    $('.greeting strong').textContent = greetings[done];
    $('.greeting small').textContent = done === 5 ? 'Günlük hedef tamam' : `${done * 2}/10 dk · 4 adım`;
    if (!forward) return;
    if (done === 5) day.cheer(2.6); else if (done) { day.wink(); day.say(0.8); }
  }
  new ResizeObserver(layRoad).observe(road);
  let queued = false;
  addEventListener('scroll', () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; walk(); }); }, { passive: true });

  (function () {
    const demo = $('[data-demo="konusma"]'), chat = $('.chat', demo), state = $('.state', demo), f = figure(demo);
    const parts = [...chat.children].map((n) => n.cloneNode(true));
    parts.forEach((p) => $$('[lang="en"]', p).forEach((t) => { if (t.tagName === 'P') t.innerHTML = say(t.textContent); }));
    const ear = document.createElement('span'); ear.className = 'levels'; ear.innerHTML = '<i></i>'.repeat(7);
    const [hi, me, fix, reply] = parts;
    let run = 0, played = false;
    const put = (n) => { n.classList.add('pop'); chat.append(n); };
    async function play() {
      const id = ++run, on = () => id === run; played = true;
      chat.replaceChildren(); f.listen(false); f.think(false);
      if (still) { chat.append(...parts); return; }
      const beats = [
        [300, () => { state.textContent = 'Konuşuyor'; put(hi); f.say(1.6); }],
        [2000, () => { state.textContent = 'Seni dinliyor'; f.listen(true); put(ear); }],
        [2300, () => { ear.remove(); put(me); }],
        [900, () => { f.listen(false); f.think(true); state.textContent = 'Düşünüyor'; put(fix); }],
        [1900, () => { f.think(false); state.textContent = 'Konuşuyor'; put(reply); f.say(2); }],
        [2100, () => { state.textContent = 'Seni dinliyor'; f.listen(true); }],
      ];
      for (const [ms, go] of beats) { await wait(ms); if (!on()) return; go(); }
    }
    whileVisible(demo, () => { if (!played) play(); });
    $('[data-act="replay"]', demo).addEventListener('click', play);
    $('[data-act="translate"]', demo).addEventListener('click', (e) => {
      const on = chat.classList.toggle('shows-tr');
      e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Çeviriyi gizle' : 'Çeviriyi göster';
    });
  })();

  (function () {
    const demo = $('[data-demo="kelimeler"]'), deck = $('.deck', demo), row = $('.row', demo), [again, know] = $$('.press', row);
    const words = [
      { w: 'crowded', k: 'Günlük hayat · Sıfat', m: 'kalabalık', e: 'The bus was crowded this morning.', t: 'Bu sabah otobüs kalabalıktı.' },
      { w: 'borrow', k: 'Günlük hayat · Fiil', m: 'ödünç almak', e: 'Can I borrow your pen?', t: 'Kalemini ödünç alabilir miyim?' },
      { w: 'reliable', k: 'İş · Sıfat', m: 'güvenilir', e: 'She is a reliable friend.', t: 'O, güvenilir bir arkadaş.' },
    ];
    let queue = [];
    const enable = (on) => [again, know].forEach((b) => { b.disabled = !on; b.style.opacity = on ? 1 : 0.55; });
    function swap(node, first) {
      const old = deck.lastElementChild;
      if (first) { deck.replaceChildren(node); return; }
      old.classList.remove('slide-in'); old.classList.add('slide-out'); old.inert = true; node.classList.add('slide-in'); deck.append(node);
      setTimeout(() => old.remove(), still ? 0 : 400);
    }
    function show(first) {
      enable(false);
      const node = document.createElement('div'); node.className = 'sheet word';
      const card = queue[0];
      if (!card) {
        node.innerHTML = '<p class="meta-line">Örnek deste</p><h4>Üç kelime tamam!</h4><p>Uygulamada yeni kelimeler seviyene göre gelmeye devam eder.</p><button class="press" type="button">Baştan dene</button>';
        $('button', node).onclick = () => { queue = words.map((x) => ({ ...x })); show(); };
      } else {
        node.innerHTML = `<p class="meta-line"><span>A2 · ${card.k}</span>${card.r ? '<span class="again">Tekrar</span>' : ''}</p><h4 lang="en">${say(card.w)}</h4><div class="back"></div><button class="press" type="button">Anlamını göster</button>`;
        $('.press', node).onclick = (e) => {
          e.currentTarget.remove(); enable(true);
          $('.back', node).innerHTML = `<div class="pop"><p class="meaning">${card.m}</p><p class="example" lang="en">${say(card.e)}</p><p>${card.t}</p></div>`;
        };
      }
      swap(node, first);
    }
    again.onclick = () => { queue.push({ ...queue.shift(), r: true }); show(); };
    know.onclick = () => { queue.shift(); show(); };
    queue = words.map((x) => ({ ...x })); show(true);
  })();

  (function () {
    const quiz = $('.quiz');
    const questions = [
      { q: ['I have lived here ', ' 2019.'], o: ['for', 'since', 'from', 'in'], a: 'since', y: 'Başlangıç noktası söylenince since kullanılır. Süre söylenince for gelir: for five years.' },
      { q: ['She is really good ', ' swimming.'], o: ['at', 'in', 'on', 'for'], a: 'at', y: 'Bir işte iyi olmak good at ile söylenir.' },
      { q: ['You look tired. ', ' a break.'], o: ['Do', 'Make', 'Take', 'Go'], a: 'Take', y: 'Mola vermek take a break diye söylenir. Do ya da make burada kullanılmaz.' },
    ];
    let queue = [...questions];
    function show() {
      const item = queue.shift();
      if (!item) {
        quiz.innerHTML = '<p class="meta-line">Örnek sorular</p><p class="question">Üç sorunun da doğrusunu buldun!</p><p class="why">Uygulamada yanlış yaptığın soru 10 dakika, 1 gün ve 3 gün sonra yeniden gelir.</p><button class="press" type="button">Baştan dene</button>';
        $('button', quiz).onclick = () => { queue = [...questions]; show(); }; return;
      }
      quiz.innerHTML = `<p class="meta-line"><span>A2 · Dil bilgisi</span>${item.r ? '<span class="again">Tekrar</span>' : ''}</p><p class="question" lang="en">${item.q[0]}<span class="gap">&nbsp;</span>${item.q[1]}</p><div class="options" lang="en">${item.o.map((o) => `<button class="press option" type="button">${o}</button>`).join('')}</div><p class="why">Boşluğa uyan kelimeyi seç.</p><button class="press go" type="button" disabled style="visibility:hidden">Sonraki soru</button>`;
      const options = $$('.option', quiz), go = $('.go', quiz);
      go.onclick = show;
      options.forEach((b) => (b.onclick = () => {
        const right = b.textContent === item.a;
        options.forEach((x) => { x.disabled = true; if (x.textContent === item.a) { x.classList.add('right', 'is-settled'); x.insertAdjacentHTML('beforeend', icon('check')); } });
        if (!right) { b.classList.add('wrong', 'is-settled'); b.insertAdjacentHTML('beforeend', icon('cross')); queue.push({ ...item, r: true }); }
        const gap = $('.gap', quiz); gap.textContent = item.a; gap.classList.add('pop');
        $('.why', quiz).innerHTML = `<strong>${right ? 'Doğru!' : 'Olmadı, bu soru birazdan yeniden gelecek.'}</strong>${item.y}`;
        go.disabled = false; go.style.visibility = '';
      }));
    }
    show();
  })();

  (function () {
    const demo = $('[data-demo="okuma"]'), read = $('.read', demo), num = $('.num', demo), ring = $('.ring', demo), verdict = $('.verdict', demo);
    const text = read.textContent.trim(), listen = $('[data-act="listen"]', demo);
    read.innerHTML = text.split(' ').map((w) => `<span>${w}</span>`).join(' ');
    const words = $$('span', read), missed = 7;
    let run = 0, played = false;
    const clear = () => { words.forEach((w) => (w.className = '')); ring.style.setProperty('--score', 0); num.textContent = '%0'; };
    const mark = (i) => words.forEach((w, n) => w.classList.toggle('now', n === i));
    async function play() {
      const id = ++run; played = true; synth && synth.cancel(); clear(); verdict.textContent = 'Okuyor…';
      for (let i = 0; i < words.length; i++) {
        if (!still) { mark(i); await wait(230 + words[i].textContent.length * 24); if (id !== run) return; }
        words[i].className = i === missed ? 'miss' : 'ok';
      }
      for (let s = still ? 94 : 0; s <= 94; s += 2) { ring.style.setProperty('--score', s); num.textContent = '%' + s; if (!still) await wait(14); if (id !== run) return; }
      verdict.innerHTML = '<strong style="color:var(--text)">Çok iyi!</strong> Yalnız <strong lang="en">early</strong> kelimesini bir daha dene.';
    }
    $('[data-act="read"]', demo).addEventListener('click', play);
    whileVisible(demo, () => { if (!played) play(); });
    if (!synth) listen.hidden = true;
    listen.addEventListener('click', () => {
      ++run; clear(); played = true;
      verdict.textContent = speak(text, null, mark) ? 'Şimdi dinle, sonra sen oku.' : 'Bu tarayıcıda İngilizce ses bulunamadı.';
    });
  })();
})();
