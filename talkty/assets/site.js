(function () {
  const NS = 'http://www.w3.org/2000/svg';

  function wave(host) {
    const svg = document.createElementNS(NS, 'svg');
    const ground = document.createElementNS(NS, 'path'), line = document.createElementNS(NS, 'path');
    svg.setAttribute('class', 'wave'); svg.setAttribute('aria-hidden', 'true');
    ground.setAttribute('class', 'wave-ground'); line.setAttribute('class', 'wave-line'); line.setAttribute('pathLength', '1');
    svg.append(ground, line); host.append(svg);
    let width = 0;
    new ResizeObserver(() => {
      const w = host.clientWidth;
      if (!w || w === width) return;
      width = w;
      let d = 'M0 6';
      for (let x = 2; x <= w; x += 2) {
        const s = x / w, loud = Math.sin(s * Math.PI) * (0.55 + 0.45 * Math.sin(s * Math.PI * 5));
        d += `L${x} ${(6 + 5 * loud * Math.sin(x / 9)).toFixed(2)}`;
      }
      svg.setAttribute('viewBox', `0 0 ${w} 14`);
      line.setAttribute('d', d); ground.setAttribute('d', `${d}L${w} -1L0 -1Z`);
    }).observe(host);
  }
  document.querySelectorAll('.nav, [data-wave]').forEach(wave);

  const items = document.querySelectorAll('[data-rise]');
  if (!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('rises');
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in'); seen.unobserve(e.target);
  }), { rootMargin: '0px 0px -8% 0px' });
  items.forEach((el) => seen.observe(el));
})();
