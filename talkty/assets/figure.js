(function () {
  const R = 1.95, SX = 1.07, SY = 0.97, GROUND = -2.05, CAM = 7.6;
  const INK = [26, 28, 41], BLUSH = '247,143,128';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const mix = (c, to, by) => c.map((v, i) => Math.round(v + (to[i] - v) * by));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  function rotation(x, y) {
    const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y);
    return (v) => [c * v[0] + d * v[2], b * d * v[0] + a * v[1] - b * c * v[2], -a * d * v[0] + b * v[1] + a * c * v[2]];
  }

  function hull(points) {
    const p = points.slice().sort((m, n) => m[0] - n[0] || m[1] - n[1]);
    if (p.length < 3) return p;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const out = [];
      for (const q of list) {
        while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
        out.push(q);
      }
      out.pop();
      return out;
    };
    return half(p).concat(half(p.reverse()));
  }

  function smooth(points) {
    const h = hull(points), path = new Path2D();
    if (h.length < 3) return null;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    path.moveTo(...mid(h[h.length - 1], h[0]));
    h.forEach((c, i) => path.quadraticCurveTo(c[0], c[1], ...mid(c, h[(i + 1) % h.length])));
    path.closePath();
    return path;
  }

  const outline = (() => {
    const path = new Path2D();
    for (let i = 0; i < 160; i++) {
      const t = (i / 160) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), k = 2 / 2.12;
      path.lineTo(R * SX * Math.sign(c) * Math.abs(c) ** k, R * SY * Math.sign(s) * Math.abs(s) ** k);
    }
    path.closePath();
    return path;
  })();

  const microphone = Array.from({ length: 25 }, (_, i) => {
    const u = i / 24, az = 1.5 - 0.86 * u, y = -0.5 - 0.72 * Math.sin((u * Math.PI) / 2);
    const ring = Math.sqrt(Math.max(R * R - y * y, 0)) + 0.2;
    return [-ring * Math.sin(az), y, ring * Math.cos(az)];
  });

  function draw(g, w, h, pose, shell) {
    const light = mix(shell, [255, 255, 255], 0.34), edge = mix(shell, [0, 0, 0], 0.36);
    const box = Math.min(h, w / (340 / 300));
    const unit = box / 2 / Math.tan(Math.PI / 8) / CAM;
    const cx = w / 2, cy = h / 2 + box * 0.04, t = pose.time, amb = pose.still ? 0 : 1;
    const floatY = Math.sin(t * 1.2) * 0.06 * amb + pose.jump;

    const soft = (x, y, rx, ry, color, alpha) => {
      g.save(); g.translate(x, y); g.scale(1, ry / rx);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      f.addColorStop(0, `rgba(${color},${alpha})`); f.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = f; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
    };
    const lift = clamp(Math.max(floatY, 0) / 1.2, 0, 1);
    soft(cx, cy + 2.42 * unit, 1.6 * (1 - 0.25 * lift) * unit, 0.22 * (1 - 0.25 * lift) * unit, '0,0,0', 0.26 * (1 - 0.55 * lift));

    g.save();
    const sq = clamp(pose.squash, 0.6, 1.4);
    g.translate(cx, cy - (GROUND + floatY) * unit);
    g.rotate(Math.sin(t * 0.8) * 0.02 * amb + pose.px * 0.05 + 0.1 * pose.listening - 0.07 * pose.thinking);
    g.scale(unit / Math.sqrt(sq), -unit * sq);
    g.translate(0, R * SY);

    const turn = rotation(-pose.py * 0.24 + Math.sin(t * 0.9) * 0.03 * amb, pose.px * 0.3 + Math.sin(t * 0.6) * 0.05 * amb);
    const flat = (p) => { const n = CAM / (CAM - p[2]); return [p[0] * SX * n, p[1] * SY * n]; };
    const point = (v) => flat(turn(v));
    const surface = (x, y) => [x, y, Math.sqrt(Math.max(R * R - x * x - y * y, 0.01))];
    const onFace = (x, y, fn) => {
      const o = point(surface(x, y)), r = point(surface(x + 0.1, y)), u = point(surface(x, y + 0.1));
      g.save();
      g.transform((r[0] - o[0]) / 0.1, (r[1] - o[1]) / 0.1, (u[0] - o[0]) / 0.1, (u[1] - o[1]) / 0.1, o[0], o[1]);
      fn(); g.restore();
    };
    const line = (points, width, color, cap = 'round') => {
      g.beginPath(); points.forEach((p) => g.lineTo(p[0], p[1]));
      g.lineWidth = width; g.strokeStyle = color; g.lineCap = cap; g.lineJoin = 'round'; g.stroke();
    };
    const arc = (dist, a, b) => Array.from({ length: 49 }, (_, i) => {
      const n = a + ((b - a) * i) / 48; return point([dist * Math.cos(n), dist * Math.sin(n), 0]);
    });

    const voice = clamp(pose.voice, 0, 1);
    if (voice > 0.02) [0.75, 0.4].forEach((strength, i) => [0, Math.PI].forEach((m) => {
      const half = 0.2 + 0.05 * i;
      g.beginPath(); g.arc(0, 0, 3 + 0.24 * i + 0.08 * voice, m - half, m + half);
      g.lineWidth = 0.1; g.lineCap = 'round'; g.strokeStyle = css(shell, strength * voice); g.stroke();
    }));

    const puck = (side, inner, outer, height, depth) => {
      const rings = 9, steps = 28, mid = (inner + outer) / 2, half = (outer - inner) / 2, pts = [];
      for (let r = 0; r < rings; r++) {
        const a = (r / (rings - 1)) * Math.PI, round = 0.7 + 0.3 * Math.sin(a);
        for (let s = 0; s < steps; s++) {
          const b = (s / steps) * 2 * Math.PI;
          pts.push(turn([side * (mid - half * Math.cos(a)), -0.05 + height * round * Math.sin(b), depth * round * Math.cos(b)]));
        }
      }
      const all = pts.map(flat), front = [];
      pts.forEach((p, i) => {
        if (p[2] >= 0) front.push(all[i]);
        const r = Math.floor(i / steps), near = [r * steps + ((i % steps) + 1) % steps];
        if (r + 1 < rings) near.push(i + steps);
        near.forEach((j) => {
          const q = pts[j];
          if ((p[2] >= 0) === (q[2] >= 0)) return;
          const k = p[2] / (p[2] - q[2]);
          front.push(flat([0, 1, 2].map((n) => p[n] + (q[n] - p[n]) * k)));
        });
      });
      const ys = all.map((p) => p[1]);
      return { whole: smooth(all), front: smooth(front), top: Math.max(...ys), bottom: Math.min(...ys) };
    };
    const layers = [-1, 1].flatMap((side) => {
      const a = R + 0.15, b = R + 0.43;
      const cushion = { ...puck(side, R - 0.15, a, 0.68, 0.6), stops: [[0, edge], [1, mix(edge, [0, 0, 0], 0.35)]] };
      const body = { ...puck(side, a, b, 0.8, 0.7), stops: [[0, light], [0.3, shell], [1, mix(shell, edge, 0.7)]] };
      const cap = { ...puck(side, b, R + 0.57, 0.58, 0.5), stops: [[0, shell], [0.8, edge]] };
      const cam = CAM * turn([side, 0, 0])[2];
      return cam > b ? [cushion, body, cap] : cam > a ? [cushion, cap, body] : [cap, body, cushion];
    });
    const fillLayer = (l, path) => {
      if (!path) return;
      const f = g.createLinearGradient(0, l.top, 0, l.bottom);
      l.stops.forEach(([at, c]) => f.addColorStop(at, css(c)));
      g.fillStyle = f; g.fill(path);
    };
    const band = (frontOnly) => {
      let a = 0.2, b = Math.PI - 0.2;
      if (frontOnly) {
        let near = Math.atan2(turn([0, 1, 0])[2], turn([1, 0, 0])[2]);
        if (near < -Math.PI / 2) near += 2 * Math.PI;
        a = Math.max(a, near - Math.PI / 2); b = Math.min(b, near + Math.PI / 2);
        if (a >= b) return;
      }
      line(arc(R + 0.2, a, b), 0.26, css(shell), 'butt');
      line(arc(R + 0.115, a, b), 0.09, css(edge, 0.45), 'butt');
      line(arc(R + 0.255, a, b), 0.05, css(light, 0.8), 'butt');
    };
    const arm = (frontOnly) => {
      const pts = microphone.map(turn);
      const from = frontOnly ? pts.reduce((k, p, i) => (p[2] < 0 ? i + 1 : k), 0) : 0;
      if (from < pts.length - 1) line(pts.slice(from).map(flat), 0.1, css(edge));
    };

    line(arc(R + 0.08, 0.25, Math.PI - 0.25), 0.24, css(edge));
    band(false);
    layers.forEach((l) => fillLayer(l, l.whole));
    arm(false);

    const lx = -0.55 - 0.15 * pose.px, ly = 0.95 - 0.15 * pose.py;
    let f = g.createRadialGradient(lx, ly, 0, lx, ly, R * 1.68);
    [[0, '#fff'], [0.5, '#f9f9fa'], [0.82, '#e3e4e9'], [1, '#c7c9d2']].forEach(([at, c]) => f.addColorStop(at, c));
    g.fillStyle = f; g.fill(outline);
    f = g.createRadialGradient(-0.1, 0.4, 0, -0.1, 0.4, R * 1.24);
    f.addColorStop(0, css(shell, 0)); f.addColorStop(0.8, css(shell, 0)); f.addColorStop(1, css(shell, 0.16));
    g.fillStyle = f; g.fill(outline);

    g.save(); g.clip(outline);
    [-1, 1].forEach((side) => {
      const at = [side * (R - 0.02), -0.1, 0.1], p = turn(at);
      soft(...flat(p), 0.52, 1.05, edge.join(','), 0.42 * clamp(1 + p[2] / 0.7, 0, 1));
    });
    f = g.createLinearGradient(0, R * SY, 0, R * SY - 0.7);
    f.addColorStop(0, css(edge, 0.17)); f.addColorStop(1, css(edge, 0));
    g.fillStyle = f; g.fill(outline);

    [-1, 1].forEach((side) => {
      onFace(side * 1.12, -0.42, () => soft(0, 0, 0.36, 0.24, BLUSH, 0.2 + 0.4 * clamp(pose.cheer, 0, 1)));
      onFace(side * 0.62, 0.12, () => {
        const open = clamp(side < 0 ? pose.left : pose.right, 0, 1.15), happy = pose.cheer > 0.5;
        g.lineCap = 'round';
        if (happy || open <= 0.25) {
          const bend = happy && open > 0.25 ? 0.42 : -0.32;
          g.beginPath(); g.moveTo(-0.3, -bend * 0.35); g.quadraticCurveTo(0, bend, 0.3, -bend * 0.35);
          g.lineWidth = 0.125; g.strokeStyle = css(INK); g.stroke();
          return;
        }
        const k = 1 + 0.1 * pose.listening, ew = 0.48 * k, eh = 0.8 * open * k;
        g.beginPath(); g.ellipse(0, 0, ew / 2, eh / 2, 0, 0, 7); g.fillStyle = css(INK); g.fill();
        const e = g.createRadialGradient(0, -eh * 0.46, 0, 0, -eh * 0.46, eh * 0.5);
        e.addColorStop(0, css(shell, 0.8)); e.addColorStop(1, css(shell, 0)); g.fillStyle = e; g.fill();
        if (open <= 0.5) return;
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-ew * 0.15, eh * 0.2, 0.1, 0.115, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(ew * 0.17, -eh * 0.2, 0.045, 0, 7); g.fill();
      });
      const show = clamp(Math.max(pose.listening, pose.thinking), 0, 1);
      if (show > 0.01) onFace(side * 0.64, 0.82, () => {
        const raise = 0.1 * pose.listening + (side > 0 ? 0.16 : -0.08) * pose.thinking;
        g.beginPath(); g.moveTo(-0.19, raise + side * 0.05); g.quadraticCurveTo(0, raise + 0.13, 0.19, raise - side * 0.05);
        g.lineWidth = 0.085; g.strokeStyle = css(INK, 0.8 * show); g.stroke();
      });
    });
    onFace(0, -0.58, () => {
      const th = clamp(pose.thinking, 0, 1), open = clamp(pose.mouth, 0, 1.5) * (1 - th);
      const half = (0.31 - 0.04 * Math.max(0, open - 1)) * (1 - 0.45 * th), shift = 0.12 * th;
      const l = [shift - half, 0.08 - 0.06 * th], r = [shift + half, 0.08 + 0.04 * th];
      const depth = 0.24 * (1 - 0.8 * th) + 0.6 * open, m = new Path2D();
      m.moveTo(...l); m.bezierCurveTo(l[0] + 0.08, l[1] - depth, r[0] - 0.08, r[1] - depth, ...r);
      g.lineWidth = 0.1; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = css(INK);
      if (open <= 0.08) { g.stroke(m); return; }
      m.quadraticCurveTo(shift, l[1] - 0.06, ...l); m.closePath();
      g.stroke(m); g.fillStyle = '#5c1a24'; g.fill(m);
      g.save(); g.clip(m); g.fillStyle = '#f27873'; g.beginPath();
      g.ellipse(shift, l[1] - depth * 0.75 + 0.01, 0.21, 0.15, 0, 0, 7); g.fill(); g.restore();
    });
    g.restore();

    band(true);
    layers.forEach((l) => fillLayer(l, l.front));
    arm(true);
    const tip = point(microphone[24]), before = point(microphone[22]);
    g.translate(...tip); g.rotate(Math.atan2(tip[1] - before[1], tip[0] - before[0]));
    const pill = (x, y, pw, ph, rad, color) => { g.beginPath(); g.roundRect(x, y, pw, ph, rad); g.fillStyle = color; g.fill(); };
    pill(-0.16, -0.18, 0.5, 0.36, 0.18, css(edge));
    pill(-0.02, 0.04, 0.2, 0.07, 0.035, css(shell));
    g.restore();
  }

  class Figure {
    constructor(canvas) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.pose = { time: 1, px: 0, py: 0, jump: 0, squash: 1, left: 1, right: 1, mouth: 0, voice: 0, listening: 0, thinking: 0, cheer: 0 };
      this.goal = { px: 0, py: 0, listening: 0, thinking: 0, cheer: 0 };
      this.talkUntil = this.cheerUntil = this.winkUntil = this.now = 0;
      this.nextBlink = 2 + Math.random() * 2;
      this.blinkAt = this.jumpAt = -9;
      this.visible = false;
      this.recolor();
      new ResizeObserver(() => this.resize()).observe(canvas);
      new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.run(); }).observe(canvas);
      document.addEventListener('visibilitychange', () => this.run());
      still.addEventListener('change', () => this.run());
      dark.addEventListener('change', () => { this.recolor(); this.render(); });
    }
    recolor() {
      const d = this.canvas.dataset;
      this.shell = hex(dark.matches ? d.dark || '#0a84ff' : d.light || '#0066cc');
    }
    resize() {
      const r = Math.min(devicePixelRatio || 1, 2), c = this.canvas;
      c.width = Math.round(c.clientWidth * r); c.height = Math.round(c.clientHeight * r);
      this.render();
    }
    look(x, y) { this.goal.px = clamp(x, -1.3, 1.3); this.goal.py = clamp(y, -1.2, 1.2); }
    say(seconds) { this.talkUntil = this.now + seconds; }
    hush() { this.talkUntil = 0; }
    listen(on) { this.goal.listening = on ? 1 : 0; this.settle(); }
    think(on) { this.goal.thinking = on ? 1 : 0; this.settle(); }
    wink() { this.winkUntil = this.now + 0.9; }
    cheer(seconds = 1.8) {
      this.cheerUntil = this.now + seconds; this.jumpAt = this.now;
      if (still.matches) { this.pose.cheer = 1; this.render(); setTimeout(() => { this.pose.cheer = 0; this.render(); }, seconds * 1000); }
    }
    settle() {
      if (!still.matches) return;
      Object.assign(this.pose, { listening: this.goal.listening, thinking: this.goal.thinking });
      this.render();
    }
    run() {
      const go = this.visible && !document.hidden && !still.matches;
      if (!go) { cancelAnimationFrame(this.frame); this.frame = 0; this.render(); return; }
      if (this.frame) return;
      let last = 0;
      const tick = (ms) => {
        const dt = last ? Math.min((ms - last) / 1000, 0.05) : 0.016;
        last = ms; this.step(dt); this.render(); this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    }
    step(dt) {
      const p = this.pose, now = (this.now += dt), ease = (k) => 1 - Math.exp(-dt * k);
      p.time += dt;
      this.goal.cheer = now < this.cheerUntil ? 1 : 0;
      p.px += (this.goal.px - p.px) * ease(6); p.py += (this.goal.py - p.py) * ease(6);
      ['listening', 'thinking', 'cheer'].forEach((k) => { p[k] += (this.goal[k] - p[k]) * ease(10); });
      const talking = now < this.talkUntil;
      const beat = talking ? 0.25 + 0.6 * Math.abs(Math.sin(now * 9) * Math.sin(now * 5.3 + 1)) : p.cheer * 0.55;
      p.mouth += (beat - p.mouth) * ease(18);
      p.voice += ((talking ? 0.4 + 0.6 * Math.abs(Math.sin(now * 6)) : 0) - p.voice) * ease(12);
      if (now > this.nextBlink) { this.blinkAt = now; this.nextBlink = now + 2.4 + Math.random() * 3; }
      const b = (now - this.blinkAt) / 0.2, lid = b < 1 ? 1 - Math.sin(b * Math.PI) : 1;
      p.left = now < this.winkUntil ? 0.1 : lid; p.right = lid;
      const j = now - this.jumpAt;
      if (j < 0.12) { p.squash = 1 - 0.14 * (j / 0.12); p.jump = 0; }
      else if (j < 0.62) { const u = (j - 0.12) / 0.5; p.jump = 0.75 * 4 * u * (1 - u); p.squash = 1 + 0.08 * Math.cos(u * Math.PI); }
      else if (j < 1.1) { const u = (j - 0.62) / 0.48; p.jump = 0; p.squash = 1 - 0.14 * Math.sin(u * Math.PI * 2) * (1 - u); }
      else { p.jump = 0; p.squash = 1; }
    }
    render() {
      const c = this.canvas;
      if (!c.width) return;
      this.pose.still = still.matches;
      this.g.clearRect(0, 0, c.width, c.height);
      draw(this.g, c.width, c.height, this.pose, this.shell);
    }
  }

  const all = new Map();
  document.querySelectorAll('canvas[data-figure]').forEach((c) => all.set(c, new Figure(c)));
  window.TalktyFigure = { of: (c) => all.get(c), all: () => [...all.values()] };

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    all.forEach((f, c) => {
      if (!f.visible) return;
      const r = c.getBoundingClientRect();
      f.look((e.clientX - r.left - r.width / 2) / 420, (r.top + r.height / 2 - e.clientY) / 380);
    });
  }, { passive: true });
})();
