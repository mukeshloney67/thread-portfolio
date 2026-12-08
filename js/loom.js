/* The loom: the hero name is woven into a curtain of hanging threads.
   Every thread is a hanging string (a 1-D wave chain pinned at the top). Where a thread crosses
   a letter it is drawn thick in paper, elsewhere it is a faint hair. The cursor parts the
   curtain like a hand through a bead curtain; a click plucks a ripple that runs out sideways.
   Disturbed threads glow from paper to signal while they swing. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- fit the DOM name: each line fills the measure, together they stay under a height cap ---- */
  function fitName(h1) {
    const lines = [...h1.querySelectorAll('[data-fit]')];
    if (!lines.length) return;
    const W = h1.clientWidth;
    const sizes = lines.map(l => {
      l.style.fontSize = '100px';
      l.style.width = 'max-content';
      const w = l.getBoundingClientRect().width;
      l.style.width = '';
      const share = window.innerWidth < 640 ? 1 : 0.74;
      return 100 * W * share / Math.max(1, w);
    });
    const vh = window.innerHeight;
    const cap = vh * (window.innerWidth < 640 ? 0.40 : window.innerWidth < 1024 ? 0.46 : 0.58);
    const total = sizes.reduce((a, s) => a + s * 0.82, 0);
    const k = total > cap ? cap / total : 1;
    lines.forEach((l, i) => { l.style.fontSize = (sizes[i] * k * 0.975).toFixed(2) + 'px'; });
  }

  const PAPER = '#EEEAE1', MID = '#F4A27F', SIG = '#FF5B1F';

  function Loom(canvas, host, spans) {
    this.c = canvas; this.x = canvas.getContext('2d'); this.host = host; this.spans = spans;
    this.m = { x: -1e4, y: -1e4, px: null, py: null, vx: 0, vy: 0, on: false };
    this.waves = []; this.visible = true; this.running = false; this.t0 = performance.now();
    this.threads = [];
    this.bind();
  }

  Loom.prototype.layout = function (intro) {
    const c = this.c, r = c.getBoundingClientRect();
    const W = this.W = r.width, H = this.H = r.height;
    const dpr = this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);

    // the name, drawn once into a mask at CSS-pixel resolution
    const o = document.createElement('canvas'); o.width = Math.ceil(W); o.height = Math.ceil(H);
    const x = o.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    this.spans.forEach(s => {
      const sr = s.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(s).fontSize);
      x.font = `900 ${size}px Archivo`;
      if ('fontStretch' in x) x.fontStretch = 'extra-condensed';
      const txt = s.textContent.toUpperCase();
      const m = x.measureText(txt);
      const cy = sr.top - r.top + sr.height / 2;
      x.fillText(txt, sr.left - r.left, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    });
    const data = x.getImageData(0, 0, o.width, o.height).data, OW = o.width, OH = o.height;

    const gap = this.gap = W < 640 ? 3.6 : W < 1100 ? 4.4 : 5;
    const n = Math.floor((W - 2) / gap) + 1, off = (W - (n - 1) * gap) / 2;
    const M = this.M = Math.max(26, Math.round(H / 17));
    this.seg = H / (M - 1);
    const old = this.threads;
    this.threads = [];
    for (let i = 0; i < n; i++) {
      const x0 = off + i * gap, col = Math.min(OW - 1, Math.max(0, Math.round(x0)));
      const runs = []; let on = false, start = 0;
      for (let y = 0; y < OH; y++) {
        const a = data[(y * OW + col) * 4 + 3] > 110;
        if (a && !on) { on = true; start = y; } else if (!a && on) { on = false; if (y - start > 1) runs.push(start, y); }
      }
      if (on) runs.push(start, OH);
      const t = { x0, runs, u: new Float32Array(M), p: new Float32Array(M), e: 0, len: 1, d: 0, ph: Math.random() * 6.28 };
      if (intro && !reduce) {
        // tangled at birth: each thread starts thrown sideways and unrolls from the top
        const k = (Math.random() - .5) * 90;
        for (let j = 0; j < M; j++) { t.u[j] = t.p[j] = k * Math.pow(j / (M - 1), 1.6); }
        t.len = 0; t.d = this.t0 + 150 + (i / n) * 900 + Math.random() * 160;
      } else if (old[i]) { t.u.set(old[i].u.length === M ? old[i].u : t.u); t.p.set(t.u); }
      this.threads.push(t);
    }
    this.kick();
  };

  Loom.prototype.bind = function () {
    const host = this.host, m = this.m;
    const move = e => {
      const r = this.c.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (m.px !== null) { m.vx = x - m.px; m.vy = y - m.py; }
      m.px = x; m.py = y; m.x = x; m.y = y; m.on = true; m.last = performance.now();
      this.kick();
    };
    host.addEventListener('pointermove', move, { passive: true });
    host.addEventListener('pointerleave', () => { m.on = false; m.px = m.py = null; m.x = m.y = -1e4; });
    host.addEventListener('pointerdown', e => {
      if (e.target.closest('a,button')) return;
      const r = this.c.getBoundingClientRect();
      this.pluck(e.clientX - r.left, e.clientY - r.top, 1);
    });
    new IntersectionObserver(es => { this.visible = es[0].isIntersecting; if (this.visible) this.kick(); }).observe(this.c);
  };

  Loom.prototype.pluck = function (x, y, amp) {
    this.waves.push({ x, y, t: performance.now(), r: 0, amp });
    this.kick();
  };

  Loom.prototype.kick = function () {
    if (this.running || !this.visible || reduce) return;
    this.running = true; this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  };

  Loom.prototype.step = function (now) {
    const M = this.M, seg = this.seg, m = this.m, gap = this.gap;
    const R = Math.max(54, Math.min(110, this.W * .06));
    const tension = .3, restore = .006, damp = .972;
    // ripples from plucks run out sideways at ~1.1 px per ms
    const ws = this.waves;
    for (const w of ws) { w.pr = w.r; w.r = (now - w.t) * 1.1; }
    for (let i = ws.length - 1; i >= 0; i--) if (ws[i].r > this.W + 200) ws.splice(i, 1);
    const wind = now * .0011;
    const near = m.on && performance.now() - (m.last || 0) < 1400;
    for (const t of this.threads) {
      const u = t.u, p = t.p;
      if (t.len < 1) {
        if (now > t.d) t.len = Math.min(1, t.len + .028 + t.len * .05);
      }
      // ripple impulses
      for (const w of ws) {
        const dx = Math.abs(t.x0 - w.x);
        if (dx >= w.pr && dx < w.r) {
          const s = Math.sign(t.x0 - w.x) || 1, fall = w.amp * 7 * Math.exp(-dx / 520);
          for (let j = 1; j < M; j++) { const q = (j * seg - w.y) / 210, g = Math.exp(-q * q); p[j] -= s * fall * g; }
        }
      }
      let e = 0;
      const nx = this.nx || (this.nx = new Float32Array(256));
      const breeze = Math.sin(wind + t.x0 * .006 + t.ph * .2) * .018;
      for (let j = 1; j < M; j++) {
        const lap = (j < M - 1 ? u[j + 1] : u[j]) + u[j - 1] - 2 * u[j];
        nx[j] = u[j] + (u[j] - p[j]) * damp + lap * tension - u[j] * restore + breeze * (j / M);
      }
      for (let j = 1; j < M; j++) { p[j] = u[j]; u[j] = nx[j]; }
      // the cursor parts the curtain: points inside its circle are pushed to the rim
      if (near) {
        const dxr = t.x0 - m.x;
        if (Math.abs(dxr) < R + 140) {
          for (let j = 1; j < M; j++) {
            const y = j * seg, dy = y - m.y;
            if (dy > R || dy < -R) continue;
            const w = Math.sqrt(1 - (dy / R) ** 2) * R;
            const cx = t.x0 + u[j], d = cx - m.x;
            if (Math.abs(d) < w) {
              const side = d === 0 ? (Math.sign(dxr) || 1) : Math.sign(d);
              u[j] += (m.x + side * w - cx) * .45;
              p[j] = u[j] - m.vx * .12 * Math.max(0, 1 - Math.abs(d) / w);
            }
          }
        }
      }
      for (let j = 1; j < M; j++) { const a = Math.abs(u[j]); if (a > e) e = a; }
      t.e = t.e * .85 + e * .15;
    }
    m.vx *= .8; m.vy *= .8;
  };

  Loom.prototype.draw = function () {
    const x = this.x, H = this.H, seg = this.seg, M = this.M, d = this.dpr;
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, this.W, H);
    // the hairs: every thread full length, faint
    x.beginPath();
    for (const t of this.threads) {
      if (t.len <= 0) continue;
      const u = t.u, last = Math.max(1, Math.round((M - 1) * t.len));
      x.moveTo(t.x0 + u[0], 0);
      for (let j = 1; j <= last; j++) x.lineTo(t.x0 + u[j], j * seg);
    }
    x.strokeStyle = 'rgba(238,234,225,.075)'; x.lineWidth = 1; x.stroke();
    // the weave: letter runs in three heat buckets
    const lw = this.gap * .66;
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    for (const t of this.threads) {
      if (!t.runs.length || t.len <= 0) continue;
      const P = paths[t.e < 5 ? 0 : t.e < 18 ? 1 : 2], u = t.u, lim = H * t.len;
      for (let k = 0; k < t.runs.length; k += 2) {
        const ya = t.runs[k], yb = Math.min(t.runs[k + 1], lim);
        if (ya >= yb) continue;
        let jf = ya / seg, j = Math.floor(jf);
        P.moveTo(t.x0 + u[j] + (u[Math.min(M - 1, j + 1)] - u[j]) * (jf - j), ya);
        for (let q = j + 1; q * seg < yb && q < M; q++) P.lineTo(t.x0 + u[q], q * seg);
        jf = yb / seg; j = Math.min(M - 2, Math.floor(jf));
        P.lineTo(t.x0 + u[j] + (u[j + 1] - u[j]) * (jf - j), yb);
      }
    }
    x.lineWidth = lw; x.lineCap = 'butt';
    x.strokeStyle = PAPER; x.stroke(paths[0]);
    x.strokeStyle = MID; x.stroke(paths[1]);
    x.strokeStyle = SIG; x.stroke(paths[2]);
    // a needle-sized lens ring follows the pointer while it is parting the curtain
    const m = this.m;
    if (m.on && !reduce) {
      x.beginPath(); x.arc(m.x, m.y, 4, 0, Math.PI * 2); x.fillStyle = SIG; x.fill();
    }
  };

  Loom.prototype.frame = function (t) {
    if (!this.visible) { this.running = false; return; }
    this.step(t); this.draw();
    requestAnimationFrame(tt => this.frame(tt));
  };

  /* ---- boot the hero ---- */
  function boot() {
    const h1 = document.getElementById('heroName');
    const canvas = document.getElementById('drip');
    if (!h1) return;
    const spans = [...h1.querySelectorAll('[data-fit]')];
    fitName(h1);
    const done = () => document.documentElement.classList.add('name-ready');
    if (!canvas || !canvas.getContext) return done();
    const loom = new Loom(canvas, canvas.parentElement, spans);
    document.documentElement.classList.add('gl-on');
    loom.layout(true);
    if (reduce) loom.draw();
    done();
    window.loom = loom;
    let rt, lw = innerWidth;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { if (innerWidth === lw && Math.abs(canvas.getBoundingClientRect().height - loom.H) < 120) return; lw = innerWidth; fitName(h1); loom.layout(false); if (reduce) loom.draw(); }, 140);
    });
    // a welcome pluck once the curtain has dropped
    if (!reduce) setTimeout(() => loom.pluck(loom.W * .5, loom.H * .55, .32), 1900);
  }
  window.fitName = fitName;
  const ready = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('900 100px Archivo'), document.fonts.ready]) : Promise.resolve();
  Promise.race([ready, new Promise(r => setTimeout(r, 2500))]).then(boot);
})();
