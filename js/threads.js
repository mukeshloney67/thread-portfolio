/* Threads: the string physics that runs through the whole page.
   1. The spine: one thread down the left edge. Scrolling drags it into a bow, the cursor can
      pluck it, and a bead rides on it for every section, ticking the thread as it passes.
   2. The needle: a short thread trails from the cursor.
   3. The washing line: the twelve CurryAF screens are pegged on three sagging lines. Scroll
      runs them out along the lines; they swing from the pull, the wind of scrolling and
      the cursor.
   4. The mobile: the closing letters hang on threads from two rails, drop in on arrival, and
      swing as coupled pendulums, so a knock to one letter travels down the word. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.documentElement;
  const cssVar = (n, d) => root.style.getPropertyValue(n).trim() || d;
  const rgba = (hex, a) => { const h = hex.replace('#', ''); if (h.length !== 6) return `rgba(238,234,225,${a})`; return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };
  const DPR = () => Math.min(window.devicePixelRatio || 1, 2);

  /* ---------- shared input ---------- */
  const P = { x: -1e4, y: -1e4, vx: 0, vy: 0, on: false };
  let sv = 0, lastY = scrollY, lastInput = performance.now(), running = false;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    if (P.on) { P.vx = e.clientX - P.x; P.vy = e.clientY - P.y; }
    P.x = e.clientX; P.y = e.clientY; P.on = true; wake();
  }, { passive: true });
  document.addEventListener('mouseout', e => { if (!e.relatedTarget) { P.on = false; P.x = P.y = -1e4; wake(); } });

  // a generic hanging rope (Verlet with distance constraints)
  function rope(ax, ay, bx, by, n, slack) {
    const pts = [];
    for (let i = 0; i < n; i++) { const f = i / (n - 1), x = ax + (bx - ax) * f, y = ay + (by - ay) * f; pts.push({ x, y, px: x, py: y }); }
    return { pts, n, ax, ay, bx, by, rest: Math.hypot(bx - ax, by - ay) / (n - 1) * slack };
  }
  function relax(r, it, pinB = true) {
    const p = r.pts, n = r.n;
    for (let k = 0; k < it; k++) {
      p[0].x = r.ax; p[0].y = r.ay; if (pinB) { p[n - 1].x = r.bx; p[n - 1].y = r.by; }
      for (let i = 0; i < n - 1; i++) {
        const a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - r.rest) / d * .5;
        const fa = i === 0 ? 0 : 1, fb = (i + 1 === n - 1 && pinB) ? 0 : 1, s = fa + fb || 1;
        a.x += dx * f * fa * 2 / s; a.y += dy * f * fa * 2 / s;
        b.x -= dx * f * fb * 2 / s; b.y -= dy * f * fb * 2 / s;
      }
    }
  }
  function integrate(r, g, damp, from = 1, to = r.n - 1) {
    let e = 0;
    for (let i = from; i < to; i++) {
      const q = r.pts[i], vx = (q.x - q.px) * damp, vy = (q.y - q.py) * damp;
      q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + g; e += vx * vx + vy * vy;
    }
    return e;
  }
  function smooth(x, pts, upto) {
    const n = Math.min(pts.length - 1, upto == null ? pts.length - 1 : upto);
    x.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) { const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2; x.quadraticCurveTo(pts[i].x, pts[i].y, mx, my); }
    x.lineTo(pts[n].x, pts[n].y);
  }

  /* =================================================================== 1 + 2: spine and needle */
  const fx = document.createElement('canvas');
  fx.className = 'fx'; fx.setAttribute('aria-hidden', 'true');
  document.body.appendChild(fx);
  const fxx = fx.getContext('2d');
  let W = innerWidth, H = innerHeight;
  const spine = { r: null, x: 0, on: false, beads: [], labels: false };
  const tail = fine && !reduce ? { r: null } : null;

  function layoutFx() {
    W = innerWidth; H = innerHeight;
    const d = DPR(); fx.width = Math.round(W * d); fx.height = Math.round(H * d);
    const wrap = $('.wrap');
    const gut = wrap ? parseFloat(getComputedStyle(wrap).paddingLeft) : 40;
    spine.on = W >= 900;
    spine.labels = W >= 1200;
    spine.x = Math.round(Math.max(0, (W - 1440) / 2) + gut * .44);
    spine.r = rope(spine.x, -30, spine.x, H + 30, 46, 1.0016);
    spine.beads = $$('[data-ground]').map((s, i) => ({ el: s, i, top: s.getBoundingClientRect().top + scrollY, prev: null, name: (s.id || '').replace(/^curryaf-/, '').replace(/-/g, ' ') }));
  }

  function ropeXAt(r, y) {
    const p = r.pts;
    for (let i = 0; i < p.length - 1; i++) if (p[i + 1].y >= y) { const f = clamp((y - p[i].y) / ((p[i + 1].y - p[i].y) || 1)); return p[i].x + (p[i + 1].x - p[i].x) * f; }
    return p[p.length - 1].x;
  }

  function stepFx(now) {
    let busy = false;
    if (spine.on && spine.r) {
      const r = spine.r, n = r.n, vs = clamp(sv, -80, 80);
      if (!reduce) {
        for (let i = 1; i < n - 1; i++) {
          const q = r.pts[i], vx = (q.x - q.px) * .955, vy = (q.y - q.py) * .9;
          q.px = q.x; q.py = q.y;
          q.x += vx + vs * .003 * Math.sin(Math.PI * i / (n - 1)) + (spine.x - q.x) * .012;
          q.y += vy;
          if (P.on) {
            const dx = q.x - P.x, dy = q.y - P.y;
            if (dx * dx < 324 && dy * dy < 2500) { q.x += P.vx * .55; }
          }
          busy = busy || Math.abs(vx) > .03;
        }
        // section beads tick the thread as they pass the middle of the screen
        const mid = H * .5;
        for (const b of spine.beads) {
          const y = b.top - scrollY;
          if (b.prev !== null && (b.prev - mid) * (y - mid) < 0) {
            for (let i = 1; i < n - 1; i++) { const q = r.pts[i], g = Math.exp(-(((q.y - mid) / 140) ** 2)); q.px -= 9 * g * Math.sign(sv || 1); }
            busy = true;
          }
          b.prev = y;
        }
        relax(r, 14);
      }
    }
    if (tail) {
      if (P.on) {
        if (!tail.r) { tail.r = rope(P.x, P.y, P.x, P.y + 88, 12, 1); tail.r.rest = 8; }
        const r = tail.r; r.ax = P.x; r.ay = P.y;
        const e = integrate(r, .45, .93, 1, r.n);
        relax(r, 6, false);
        busy = busy || e > .05;
      } else tail.r = null;
    }
    return busy;
  }

  function drawFx() {
    const x = fxx, d = DPR();
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, W, H);
    const fg = cssVar('--fg', '#EEEAE1'), acc = cssVar('--accent', '#FF5B1F');
    if (spine.on && spine.r) {
      x.beginPath(); smooth(x, spine.r.pts);
      x.strokeStyle = rgba(fg, .32); x.lineWidth = 1.1; x.stroke();
      const mid = H * .5;
      // which section owns the middle of the screen
      let cur = 0; spine.beads.forEach((b, i) => { if (b.top - scrollY <= mid) cur = i; });
      x.font = '500 10px "JetBrains Mono", monospace'; x.textBaseline = 'middle';
      for (const b of spine.beads) {
        const y = b.top - scrollY;
        if (y < -10 || y > H + 10) continue;
        const bx = ropeXAt(spine.r, y), on = b.i === cur;
        x.beginPath(); x.arc(bx, y, on ? 5 : 3.2, 0, Math.PI * 2);
        x.fillStyle = on ? acc : (b.el.dataset.ground || '#000'); x.fill();
        x.lineWidth = 1.2; x.strokeStyle = rgba(fg, on ? .9 : .6); x.stroke();
        if (spine.labels) { x.fillStyle = rgba(fg, on ? .85 : .4); x.fillText(String(b.i + 1).padStart(2, '0'), bx + 10, y); }
      }
    }
    if (tail && tail.r && P.on) {
      x.beginPath(); smooth(x, tail.r.pts);
      x.strokeStyle = acc; x.lineWidth = 1.5; x.lineCap = 'round'; x.stroke();
      const e = tail.r.pts[tail.r.n - 1];
      x.beginPath(); x.arc(e.x, e.y, 2.6, 0, Math.PI * 2); x.fillStyle = acc; x.fill();
    }
  }

  /* =================================================================== 3: washing line */
  const deal = $('#curryaf-screens');
  const line = deal ? {
    sticky: $('.deal__sticky', deal), box: $('#lineBox'), layer: $('#dealGrid'), c: $('#lineC'),
    cards: [], ropes: [], inView: false, W: 0, H: 0,
  } : null;
  if (line) line.x = line.c.getContext('2d');

  function layoutLine() {
    if (!line) return;
    const sr = line.sticky.getBoundingClientRect(), b = line.box.getBoundingClientRect();
    const LW = line.W = sr.width, LH = line.H = sr.height, d = DPR();
    line.c.width = Math.round(LW * d); line.c.height = Math.round(LH * d);
    const bl = b.left - sr.left, bt = b.top - sr.top, bw = b.width, bh = Math.max(240, b.height);
    const cols = LW < 640 ? 2 : LW < 1024 ? 3 : 4;
    const all = $$('.card', line.layer);
    const count = Math.min(all.length, LW < 640 ? 8 : LW < 1024 ? 9 : 12);
    const rows = Math.ceil(count / cols), rowH = bh / rows;
    const cw = Math.max(90, Math.min(bw / cols - (LW < 640 ? 14 : 30), (rowH * .6 - 14) / .625)), ch = cw * .625;
    const ax = -14, bx = LW + 14, span = bx - ax;
    line.ropes = [];
    for (let k = 0; k < rows; k++) {
      const ay = bt + k * rowH - 6;
      const r = rope(ax, ay, bx, ay, 26, LW < 640 ? 1.01 : 1.004);
      line.ropes.push(r);
    }
    line.cards = [];
    all.forEach((el, i) => {
      if (i >= count) { el.style.display = 'none'; return; }
      el.style.display = '';
      el.style.width = cw.toFixed(1) + 'px'; el.style.height = ch.toFixed(1) + 'px';
      const k = Math.floor(i / cols), c = i % cols;
      const tx = bl + (c + .5) * bw / cols;
      line.cards.push({ el, k, c, s: -.2, ts: (tx - ax) / span, cw, ch, th: 0, w: 0, pvx: 0, ppx: null, ppy: null, ph: Math.random() * 6.28 });
    });
    // the rightmost card on each line travels furthest, so it leaves first
    const order = line.cards.slice().sort((a, b) => (a.k - b.k) || (b.c - a.c));
    order.forEach((cd, g) => { cd.start = .04 + g * (.56 / order.length); });
    // settle the lines under their loads before the first frame
    progressLine(true);
    for (let i = 0; i < 240; i++) stepLine(true);
    drawLine();
  }

  function ropeAt(r, s) {
    if (s <= 0) return [r.ax + s * (r.bx - r.ax), r.ay];
    const f = clamp(s) * (r.n - 1), i = Math.min(r.n - 2, Math.floor(f)), t = f - i, a = r.pts[i], b = r.pts[i + 1];
    return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
  }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function progressLine(settle) {
    const r = deal.getBoundingClientRect();
    const p = settle && reduce ? 1 : clamp(-r.top / Math.max(1, deal.offsetHeight - innerHeight));
    for (const cd of line.cards) {
      const t = reduce ? 1 : clamp((p - cd.start) / .2);
      cd.s = -.22 + (cd.ts + .22) * ease(t);
    }
  }

  function stepLine(quiet) {
    if (!line || !line.cards.length) return;
    const sr = quiet ? null : line.sticky.getBoundingClientRect();
    const lx = sr ? P.x - sr.left : -1e4, ly = sr ? P.y - sr.top : -1e4;
    for (const r of line.ropes) {
      const vs = quiet ? 0 : clamp(sv, -60, 60);
      for (let i = 1; i < r.n - 1; i++) { const q = r.pts[i]; q.py += vs * .035 * Math.sin(Math.PI * i / (r.n - 1)); }
      integrate(r, .32, .982);
    }
    // each card's weight pulls on the line where it is pegged
    for (const cd of line.cards) {
      if (cd.s <= 0) continue;
      const r = line.ropes[cd.k], f = cd.s * (r.n - 1), i = Math.floor(f), t = f - i;
      if (i > 0 && i < r.n - 1) r.pts[i].y += .4 * (1 - t);
      if (i + 1 > 0 && i + 1 < r.n - 1) r.pts[i + 1].y += .4 * t;
    }
    if (!quiet && P.on) {
      for (const r of line.ropes) for (let i = 1; i < r.n - 1; i++) {
        const q = r.pts[i], dx = q.x - lx, dy = q.y - ly;
        if (dx * dx + dy * dy < 900) { q.x += P.vx * .3; q.y += P.vy * .3; }
      }
    }
    for (const r of line.ropes) relax(r, 26);
    for (const cd of line.cards) {
      const [x, y] = ropeAt(line.ropes[cd.k], cd.s);
      const vx = cd.ppx === null ? 0 : x - cd.ppx;
      const acc = clamp(vx - cd.pvx, -10, 10); cd.pvx = clamp(vx, -40, 40); cd.ppx = x; cd.ppy = y;
      const L = cd.ch * .6;
      let torque = -.016 * Math.sin(cd.th) - acc / L * 1.4 * Math.cos(cd.th);
      if (!quiet) {
        torque += clamp(sv, -60, 60) * .00009 * Math.sin(cd.ph + cd.c);
        if (P.on && lx > x - cd.cw / 2 && lx < x + cd.cw / 2 && ly > y && ly < y + cd.ch) torque += clamp(P.vx, -40, 40) * .0011 / (1 + (ly - y) / cd.ch * -0.5);
      }
      cd.w = clamp((cd.w + torque) * .952, -.07, .07);
      cd.th += cd.w;
      if (Math.abs(cd.th) > .6) { cd.th = Math.sign(cd.th) * .6; cd.w *= -.35; }
      cd.x = x; cd.y = y;
    }
  }

  function drawLine() {
    if (!line) return;
    const x = line.x, d = DPR();
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, line.W, line.H);
    x.lineWidth = 1.4; x.strokeStyle = 'rgba(244,241,232,.55)'; x.lineCap = 'round';
    for (const r of line.ropes) { x.beginPath(); smooth(x, r.pts); x.stroke(); }
    for (const cd of line.cards) {
      cd.el.style.transform = `translate3d(${(cd.x - cd.cw / 2).toFixed(1)}px, ${(cd.y - 4).toFixed(1)}px, 0) rotate(${cd.th.toFixed(4)}rad)`;
    }
  }

  /* =================================================================== 4: the mobile */
  const closing = $('#contact'), mega = $('#mega');
  const mob = closing && mega ? { c: document.createElement('canvas'), letters: [], rails: [], inView: false, dropped: false, energy: 1 } : null;
  if (mob) {
    mob.c.className = 'closing__c'; mob.c.setAttribute('aria-hidden', 'true');
    closing.prepend(mob.c); mob.x = mob.c.getContext('2d');
  }

  function layoutMob() {
    if (!mob) return;
    const chars = $$('.ch', mega);
    if (!chars.length) return;
    const cr = closing.getBoundingClientRect(), d = DPR();
    mob.W = cr.width; mob.H = cr.height;
    mob.c.width = Math.round(cr.width * d); mob.c.height = Math.round(cr.height * d);
    const prev = mob.letters;
    chars.forEach(ch => { ch.style.transform = 'none'; });
    mob.rails = [];
    mob.letters = chars.map((ch, i) => {
      const r = ch.getBoundingClientRect(), word = ch.parentElement, wr = word.getBoundingClientRect();
      const fs = parseFloat(getComputedStyle(ch).fontSize);
      const railY = wr.top - cr.top - fs * .32;
      const top = r.top - cr.top + fs * .05;
      const L = top - railY;
      const ax = r.left - cr.left + r.width / 2;
      ch.style.transformOrigin = `50% ${(railY - (r.top - cr.top)).toFixed(1)}px`;
      const o = prev[i] || { th: 0, w: 0, dy: 0, vy: 0, held: !reduce, rel: 0 };
      return Object.assign(o, { ch, word, ax, railY, L, fs, top });
    });
    // one rail per word
    const words = [...new Set(mob.letters.map(l => l.word))];
    words.forEach(w => {
      const ls = mob.letters.filter(l => l.word === w);
      mob.rails.push({ y: ls[0].railY, x0: ls[0].ax - ls[0].fs * .3, x1: ls[ls.length - 1].ax + ls[0].fs * .3, ls });
    });
    if (!mob.dropped && !reduce) mob.letters.forEach(l => { l.held = true; l.dy = -(l.L + l.fs * .55); l.ch.style.opacity = '0'; });
    applyMob(); drawMob();
  }

  function dropMob() {
    if (!mob || mob.dropped) return;
    mob.dropped = true;
    const now = performance.now();
    mob.letters.forEach((l, i) => { l.rel = now + 120 + i * 85 + (l.word === mob.letters[0].word ? 0 : 140); });
    wake();
  }

  function stepMob(now) {
    if (!mob || !mob.letters.length || reduce) return false;
    const ls = mob.letters; let e = 0;
    const cr = mob.inView ? closing.getBoundingClientRect() : null;
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      if (l.held) { if (l.rel && now >= l.rel) { l.held = false; l.vy = 0; l.w = (Math.random() - .5) * .05; l.ch.style.opacity = ''; } else { e += 1; continue; } }
      // vertical: free fall while the thread is slack, an elastic catch once it is taut
      if (l.dy < 0) l.vy += 1.1; else l.vy += -.16 * l.dy;
      l.vy *= l.dy < 0 ? .995 : .84;
      l.dy += l.vy;
      // swing: a pendulum on its own thread, coupled to its neighbours on the same rail
      const left = ls[i - 1] && ls[i - 1].word === l.word ? ls[i - 1].th : l.th;
      const right = ls[i + 1] && ls[i + 1].word === l.word ? ls[i + 1].th : l.th;
      let torque = -(.7 / Math.max(30, l.L + l.fs * .4)) * Math.sin(l.th) + .012 * (left + right - 2 * l.th);
      if (cr && P.on) {
        const px = P.x - cr.left, py = P.y - cr.top;
        const cx = l.ax + Math.sin(l.th) * (l.L + l.fs * .4), cy = l.railY + Math.cos(l.th) * (l.L + l.fs * .4);
        if (Math.abs(px - cx) < l.fs * .26 && Math.abs(py - cy) < l.fs * .45) torque += clamp(P.vx, -50, 50) * .0009;
      }
      l.w = (l.w + torque) * .982;
      l.th = clamp(l.th + l.w, -1.1, 1.1);
      e += Math.abs(l.w) * 40 + Math.abs(l.vy) + Math.abs(l.dy) * .05;
    }
    mob.energy = e;
    return e > .06;
  }

  function applyMob() {
    if (!mob) return;
    for (const l of mob.letters) l.ch.style.transform = (l.th || l.dy) ? `rotate(${l.th.toFixed(4)}rad) translateY(${l.dy.toFixed(1)}px)` : '';
  }

  function drawMob() {
    if (!mob) return;
    const x = mob.x, d = DPR();
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, mob.W, mob.H);
    const fg = '#EEEAE1';
    x.lineCap = 'round';
    for (const rl of mob.rails) {
      x.beginPath(); x.moveTo(rl.x0, rl.y); x.lineTo(rl.x1, rl.y);
      x.strokeStyle = rgba(fg, .35); x.lineWidth = 1; x.stroke();
      x.beginPath(); x.arc(rl.x0, rl.y, 3, 0, 7); x.arc(rl.x1, rl.y, 3, 0, 7); x.fillStyle = rgba(fg, .5); x.fill();
    }
    x.lineWidth = 1.2;
    for (const l of mob.letters) {
      if (l.held && !reduce) continue;
      const len = l.L + l.dy, s = Math.sin(l.th), c = Math.cos(l.th);
      const ex = l.ax + s * len, ey = l.railY + c * len;
      x.beginPath(); x.moveTo(l.ax, l.railY);
      if (l.dy < -1) {
        const slack = Math.min(-l.dy, l.L * 2), side = l.ax % 2 ? 1 : -1;
        x.quadraticCurveTo(l.ax + side * slack * .5, Math.max(l.railY, ey) + slack * .45, ex, ey);
      } else x.lineTo(ex, ey);
      x.strokeStyle = rgba(fg, .62); x.stroke();
      x.beginPath(); x.arc(l.ax, l.railY, 2, 0, 7); x.fillStyle = '#FF5B1F'; x.fill();
    }
  }

  /* =================================================================== the clock */
  function tick(now) {
    sv = scrollY - lastY; lastY = scrollY;
    if (sv) lastInput = now;
    const a = stepFx(now); drawFx();
    let b = false;
    if (line && line.inView && !reduce) { progressLine(); stepLine(false); drawLine(); b = true; }
    const c = mob && mob.inView ? stepMob(now) : false;
    if (mob && mob.inView) { applyMob(); drawMob(); }
    P.vx *= .5; P.vy *= .5;
    if (a || b || c || now - lastInput < 1600) requestAnimationFrame(tick);
    else running = false;
  }
  function wake() { lastInput = performance.now(); if (!running) { running = true; requestAnimationFrame(tick); } }
  addEventListener('scroll', () => { if (reduce) { drawFx(); return; } wake(); }, { passive: true });

  function layoutAll() { layoutFx(); layoutLine(); layoutMob(); drawFx(); wake(); }
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layoutAll, 160); });
  if (line) new IntersectionObserver(es => { line.inView = es[0].isIntersecting; if (line.inView) wake(); }, { rootMargin: '80px 0px' }).observe(deal);
  if (mob) new IntersectionObserver(es => {
    mob.inView = es[0].isIntersecting; if (mob.inView) wake();
    if (es[0].intersectionRatio > .3) dropMob();
  }, { threshold: [0, .3, .6] }).observe(closing);
  const go = () => layoutAll();
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(go, 60));
  window.threads = { layoutAll };
})();
