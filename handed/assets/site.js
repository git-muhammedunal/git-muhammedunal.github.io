(function () {
  const book = document.querySelector('.book');
  if (!book) return;
  const leaf = book.querySelector('.leaf');
  const tabs = [...book.querySelectorAll('[role="tab"]')];
  const scenes = [...book.querySelectorAll('.scene')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer;

  const setSaved = (scene, saved) => {
    const acts = scene.querySelector('.acts');
    if (!acts) return;
    acts.hidden = saved;
    scene.querySelector('.done').hidden = !saved;
  };

  function play(scene) {
    clearTimeout(timer);
    scenes.forEach((s) => s.classList.remove('play'));
    setSaved(scene, false);
    leaf.classList.remove('talking');
    if (reduce.matches) return;
    const count = scene.querySelectorAll('.bubble span').length;
    scene.style.setProperty('--count', count);
    void scene.offsetWidth;
    scene.classList.add('play');
    leaf.classList.add('talking');
    timer = setTimeout(() => leaf.classList.remove('talking'), count * 170 + 300);
  }

  function select(i, focus) {
    tabs.forEach((t, n) => {
      t.setAttribute('aria-selected', n === i);
      t.tabIndex = n === i ? 0 : -1;
      scenes[n].hidden = n !== i;
    });
    if (focus) tabs[i].focus();
    play(scenes[i]);
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      select((i + step + tabs.length) % tabs.length, true);
    });
  });
  book.querySelector('.pad').addEventListener('click', () => play(scenes.find((s) => !s.hidden)));
  scenes.forEach((s) => {
    const save = s.querySelector('.save');
    if (!save) return;
    const undo = s.querySelector('.undo');
    save.addEventListener('click', () => { setSaved(s, true); undo.focus({ preventScroll: true }); });
    undo.addEventListener('click', () => { setSaved(s, false); save.focus({ preventScroll: true }); });
  });
  play(scenes[0]);
})();

(function () {
  const stage = document.querySelector('.stage');
  if (!stage) return;
  const crew = [...stage.querySelectorAll('.who-w')];
  const parts = [...stage.querySelectorAll('[data-at]')];
  const buttons = [...document.querySelectorAll('.steps button')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const STEPS = [[1, 2], [3, 4], [5, 6, 7]];
  const SPEAKER = [-1, 0, 0, 1, 1, 1, 1, 2];
  const HOLD = [0, 0, 2200, 0, 2400, 0, 1900, 0];
  let timer;

  function fly(el, from) {
    const a = from.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const x = a.left + a.width / 2 - b.left - b.width / 2;
    const y = a.top + a.height / 2 - b.top - b.height / 2;
    el.animate([
      { transform: `translate(${x}px, ${y}px) scale(${a.width / b.width})`, easing: 'cubic-bezier(.45, 0, .3, 1)' },
      { transform: 'translate(0, -16px) scale(1.7)', offset: 0.7, easing: 'ease-in' },
      { transform: 'scale(.88)', offset: 0.86, easing: 'ease-out' },
      { transform: 'none' },
    ], { duration: 850 });
  }

  function show(phase, live) {
    stage.classList.toggle('live', live);
    parts.forEach((el) => {
      const on = +el.dataset.at <= phase && !(phase >= +el.dataset.until);
      const fresh = on && !el.classList.contains('on');
      el.classList.toggle('on', on);
      if (live && fresh && el.matches('.spread .ws')) fly(el, crew[SPEAKER[phase]].querySelector('.ws'));
    });
    crew.forEach((c, i) => c.classList.toggle('talk', i === SPEAKER[phase]));
    buttons.forEach((b, i) => {
      if (STEPS[i].includes(phase)) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
  }

  function run(phase, last) {
    show(phase, true);
    if (phase === last) return;
    const spoken = stage.querySelectorAll('.bubble.on span').length * 170 + 700;
    timer = setTimeout(() => run(phase + 1, last), HOLD[phase] || spoken);
  }

  buttons.forEach((b, i) => b.addEventListener('click', () => {
    clearTimeout(timer);
    seen.disconnect();
    const last = STEPS[i][STEPS[i].length - 1];
    if (reduce.matches) return show(last, false);
    show(STEPS[i][0] - 1, false);
    void stage.offsetWidth;
    run(STEPS[i][0], last);
  }));

  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen.disconnect();
    run(1, 7);
  }, { threshold: 0.6 });
  if (reduce.matches) show(7, false);
  else {
    show(0, false);
    seen.observe(stage.querySelector('.crew'));
  }
})();

(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.film').forEach((film) => {
    const holds = film.dataset.film.split(' ').map(Number);
    const parts = [...film.querySelectorAll('[data-at]')];
    let timer;

    function fly(el) {
      const a = film.querySelector(`[data-src="${el.dataset.from}"]`).getBoundingClientRect();
      const b = el.getBoundingClientRect();
      const shadow = '0 6px 12px rgb(0 0 0 / .2)';
      el.animate([
        { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, boxShadow: shadow, easing: 'cubic-bezier(.45, 0, .2, 1)' },
        { transform: 'translate(0, -4px)', boxShadow: shadow, offset: 0.85 },
        { transform: 'none', boxShadow: '0 0 0 transparent' },
      ], { duration: 750 });
    }

    function show(phase, live) {
      film.classList.toggle('live', live);
      parts.forEach((el) => {
        const on = +el.dataset.at <= phase && !(phase >= +el.dataset.until);
        const fresh = on && !el.classList.contains('on');
        el.classList.toggle('on', on);
        if (live && fresh && el.dataset.from) fly(el);
      });
    }

    function run(phase) {
      show(phase, true);
      if (phase < holds.length) timer = setTimeout(() => run(phase + 1), holds[phase - 1]);
    }

    function start() {
      clearTimeout(timer);
      seen.disconnect();
      show(0, false);
      void film.offsetWidth;
      run(1);
    }

    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) start();
    }, { threshold: 0.6 });
    film.closest('section').querySelector('.again').addEventListener('click', start);
    if (reduce.matches) show(holds.length, false);
    else {
      show(0, false);
      seen.observe(film);
    }
  });
})();

(function () {
  const end = document.querySelector('.end');
  if (!end || !end.querySelector('.hold')) return;
  const asks = [...end.querySelectorAll('.ask')];
  const hold = end.querySelector('.hold');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const STAY = 5000;
  let now = 0;
  let timer;
  let visible = false;
  let held = false;

  function show(i) {
    now = i;
    asks.forEach((a, n) => {
      a.classList.toggle('on', n === i);
      if (n === i) a.classList.add('play');
      else setTimeout(() => n !== now && a.classList.remove('play'), 350);
    });
  }

  function sync() {
    clearInterval(timer);
    if (visible && !held) timer = setInterval(() => show((now + 1) % asks.length), STAY);
  }

  hold.addEventListener('click', () => {
    held = !held;
    hold.classList.toggle('held', held);
    hold.setAttribute('aria-label', held ? hold.dataset.go : hold.dataset.stop);
    if (!held) show((now + 1) % asks.length);
    sync();
  });

  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible && !held) show(now);
    sync();
  }, { threshold: 0.5 }).observe(end.querySelector('.asks'));
})();
