/* Mukesh Kumar — portfolio behaviour. No libraries. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.documentElement;

  /* ================= clock ================= */
  const clock = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
  const tick = () => { if (clock) clock.textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 15000);

  /* ================= grounds: the page wears each section's colours ================= */
  const grounds = $$('[data-ground]');
  const nav = $('#nav');
  let current = null;
  function paint() {
    const mid = innerHeight * 0.5;
    let pick = grounds[0];
    for (const s of grounds) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { pick = s; break; } }
    if (pick !== current) {
      current = pick;
      root.style.setProperty('--bg', pick.dataset.ground);
      root.style.setProperty('--fg', pick.dataset.fg);
      root.style.setProperty('--accent', pick.dataset.accent || '#FF5B1F');
      const meta = $('meta[name="theme-color"]'); if (meta) meta.content = pick.dataset.ground;
    }
    nav.classList.toggle('is-solid', scrollY > 40);
  }

  /* ================= history as a diff ================= */
  const versions = [
    { date: '2021-03', msg: 'init: school in Kathua, J&K', text: 'Mukesh Kumar. Science student in Kathua, Jammu & Kashmir. Finished school with 94.6% in science.' },
    { date: '2021-11', msg: 'feat: B.Tech in IT, New Delhi', text: 'Mukesh Kumar. Information technology student at BPIT, IP University, New Delhi. Studying on an AICTE full scholarship.' },
    { date: 'B.Tech', msg: 'feat: hackathons and 400+ DSA problems', text: 'Mukesh Kumar. Information technology student at BPIT, New Delhi. 400+ DSA problems solved, four hackathons, third place at Build UI, IIT Delhi.' },
    { date: '2025-01', msg: 'feat: software developer intern, Daapen', text: 'Mukesh Kumar. Software developer intern at Daapen, New Delhi. Shipped an edtech MVP, accessible interfaces and the scripts that build and sync it.' },
    { date: '2025-06', msg: 'release: B.Tech IT, CGPA 8.1', text: 'Mukesh Kumar. Software developer in New Delhi. B.Tech in information technology, CGPA 8.1. Builds web apps end to end in Next.js, TypeScript and Postgres.' },
    { date: '2026-12', msg: 'HEAD: building CurryAF', text: 'Mukesh Kumar. Software developer in New Delhi. Builds web apps end to end in Next.js, TypeScript and Postgres. Now shipping CurryAF, exam prep for students in Jammu & Kashmir.' },
  ];
  // a real short hash of each version's text (FNV-1a), so every "commit" is honest about its content
  const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7); };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function diff(a, b) {
    const A = a.split(' '), B = b.split(' '), n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ops = []; let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { ops.push({ t: 'eq', w: A[i] }); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) ops.push({ t: 'del', w: A[i++] });
      else ops.push({ t: 'add', w: B[j++] });
    }
    while (i < n) ops.push({ t: 'del', w: A[i++] });
    while (j < m) ops.push({ t: 'add', w: B[j++] });
    return ops;
  }
  const diffs = versions.slice(1).map((v, i) => diff(versions[i].text, v.text));
  const log = $('#log'), bio = $('#bio'), stat = $('#diffstat'), bar = $('#bioBar'), hist = $('#history');
  if (log) {
    log.innerHTML = versions.map(v => `<li><span class="log__hash">${fnv(v.text)}</span><span class="log__date">${esc(v.date)}</span><span class="log__msg">${esc(v.msg)}</span></li>`).join('') + '<span class="log__fill"></span>';
  }
  const logItems = log ? $$('li', log) : [];
  const fill = log ? $('.log__fill', log) : null;
  let lastKey = '';
  function renderHistory() {
    if (!hist || reduce) return;
    const r = hist.getBoundingClientRect();
    const p = clamp(-r.top / (hist.offsetHeight - innerHeight));
    const segs = versions.length - 1;
    const pos = p * segs;
    let k = Math.min(segs - 1, Math.floor(pos));
    let f = clamp((pos - k - 0.1) / 0.8);
    const key = k + ':' + Math.round(f * 160);
    if (bar) bar.style.width = (p * 100).toFixed(2) + '%';
    if (key === lastKey) return; lastKey = key;
    const ops = diffs[k];
    // group changes into hunks; the cursor visits each hunk in reading order, backspaces, then types
    const hunks = []; let cur = null;
    ops.forEach((o, i) => { if (o.t === 'eq') { cur = null; return; } if (!cur) { cur = { del: 0, add: 0 }; hunks.push(cur); } o.h = hunks.length - 1; cur[o.t] += o.w.length + 1; });
    const H = hunks.length, g = clamp((f - 0.06) / 0.86), settle = f > 0.95;
    const prog = hunks.map((hk, i) => clamp(g * H - i));
    const state = hunks.map((hk, i) => { const t = prog[i], tot = hk.del + hk.add || 1, cut = hk.del / tot; return { d: t <= 0 ? 0 : clamp(t / Math.max(cut, 1e-3)) * hk.del, a: t <= cut ? 0 : clamp((t - cut) / Math.max(1 - cut, 1e-3)) * hk.add, live: t > 0 && t < 1 }; });
    const used = hunks.map(() => ({ d: 0, a: 0 }));
    let out = [], nd = 0, na = 0, caretDone = false;
    // deletions: remove characters from the end of the hunk backwards
    const delLeft = hunks.map(() => 0);
    ops.forEach(o => { if (o.t === 'del') delLeft[o.h] += o.w.length + 1; });
    ops.forEach(o => {
      if (o.t === 'eq') { out.push(esc(o.w)); return; }
      const st = state[o.h];
      if (o.t === 'del') {
        nd++;
        delLeft[o.h] -= o.w.length + 1;
        const removeHere = clamp(st.d - delLeft[o.h], 0, o.w.length + 1);
        const keep = Math.max(0, Math.ceil(o.w.length - removeHere + 1) - 1);
        const txt = o.w.slice(0, Math.min(o.w.length, keep));
        if (txt) out.push(f > 0 ? `<span class="w-del">${esc(txt)}</span>` : esc(txt));
        return;
      }
      na++;
      const left = st.a - used[o.h].a;
      if (left <= 0) { if (st.live && !caretDone) { out.push('<span class="caret"></span>'); caretDone = true; } return; }
      const take = Math.min(o.w.length, Math.floor(left)); used[o.h].a += o.w.length + 1;
      let html = esc(o.w.slice(0, take));
      if (st.live && !caretDone && take < o.w.length || (st.live && !caretDone && used[o.h].a >= st.a)) { html += '<span class="caret"></span>'; caretDone = true; }
      out.push(settle ? html : `<span class="w-add">${html}</span>`);
    });
    bio.innerHTML = out.join(' ');
    stat.innerHTML = `<span class="a">+${na}</span><span class="d">−${nd}</span>`;
    const now = f > 0.5 ? k + 1 : k;
    logItems.forEach((li, i) => { li.classList.toggle('is-now', i === now); li.classList.toggle('is-done', i < now); });
    if (fill) { const a = logItems[0], b = logItems[now]; if (a && b) fill.style.height = (b.offsetTop - a.offsetTop + 6) + 'px'; }
  }
  if (reduce && log) { logItems.forEach(li => li.classList.add('is-done')); logItems[logItems.length - 1].classList.add('is-now'); }
  else if (bio) bio.textContent = versions[0].text;

  /* the CurryAF screens hang on the washing line in threads.js */

  // the deal and the hand are the CurryAF centrepiece: fetch their screens before they are reached
  const work = $('#work');
  if (work) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { $$('#dealGrid img, #hand img').forEach(i => i.loading = 'eager'); o.disconnect(); } }, { rootMargin: '1200px 0px' }).observe(work);

  /* ================= hand of phones ================= */
  const hand = $('#hand');
  const phones = hand ? $$('.phone', hand) : [];
  let handOpen = false, hover = -1;
  function layoutHand() {
    if (!hand || innerWidth <= 640) { phones.forEach(p => p.style.transform = ''); return; }
    const n = phones.length, c = (n - 1) / 2;
    phones.forEach((p, i) => {
      const off = i - c;
      let a = off * 7.5, y = Math.abs(off) * 6, s = 1;
      if (!handOpen) { a = off * .8; y = 120; }
      else if (hover >= 0) {
        if (i === hover) { a = off * 2.5; y = -60; s = 1.06; }
        else a += Math.sign(i - hover) * 4.5;
      }
      p.style.transform = `translateX(-50%) rotate(${a}deg) translateY(${y}px) scale(${s})`;
      p.style.zIndex = i === hover ? 50 : 10 - Math.abs(Math.round(off));
    });
  }
  if (hand) {
    phones.forEach((p, i) => {
      p.addEventListener('pointerenter', () => { hover = i; layoutHand(); });
      p.addEventListener('focus', () => { hover = i; layoutHand(); });
      p.addEventListener('blur', () => { hover = -1; layoutHand(); });
    });
    hand.addEventListener('pointerleave', () => { hover = -1; layoutHand(); });
    if (reduce) handOpen = true;
    else new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { handOpen = true; layoutHand(); o.disconnect(); } }, { threshold: .35 }).observe(hand);
    layoutHand();
  }

  /* ================= blueprint: every screenshot develops from its own wireframe ================= */
  function buildBlueprint(bp, img) {
    if (bp.dataset.bpBuilt) return; bp.dataset.bpBuilt = '1';
    const tall = img.naturalHeight > img.naturalWidth;
    const w = tall ? 300 : 640, h = Math.round(w * img.naturalHeight / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.className = 'bp__c';
    const x = c.getContext('2d', { willReadFrequently: true });
    try {
      x.drawImage(img, 0, 0, w, h);
      const src = x.getImageData(0, 0, w, h).data;
      const L = new Float32Array(w * h);
      for (let i = 0, j = 0; i < L.length; i++, j += 4) L[i] = (src[j] * .299 + src[j + 1] * .587 + src[j + 2] * .114) / 255;
      const out = x.createImageData(w, h), o = out.data;
      for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
        const i = yy * w + xx;
        const gx = -L[i - w - 1] - 2 * L[i - 1] - L[i + w - 1] + L[i - w + 1] + 2 * L[i + 1] + L[i + w + 1];
        const gy = -L[i - w - 1] - 2 * L[i - w] - L[i - w + 1] + L[i + w - 1] + 2 * L[i + w] + L[i + w + 1];
        const m = Math.sqrt(gx * gx + gy * gy);
        const a = clamp((m - .12) * 3.2);
        const k = i * 4; o[k] = 214; o[k + 1] = 232; o[k + 2] = 255; o[k + 3] = a * 255;
      }
      x.putImageData(out, 0, 0);
    } catch (e) { return; } // file:// or cross-origin: leave the plain screenshot
    const scan = document.createElement('span'); scan.className = 'bp__scan';
    const ring = document.createElement('span'); ring.className = 'bp__ring';
    const tag = document.createElement('span'); tag.className = 'bp__tag'; tag.textContent = 'x-ray: layout lines';
    bp.classList.add('is-waiting');
    bp.append(c, scan, ring, tag);
    const go = () => {
      bp.classList.remove('is-waiting'); bp.classList.add('is-developing');
      c.addEventListener('animationend', () => { bp.classList.remove('is-developing'); bp.classList.add('is-done'); }, { once: true });
    };
    if (reduce) { bp.classList.remove('is-waiting'); bp.classList.add('is-done'); return; }
    new IntersectionObserver((es, ob) => { if (es[0].intersectionRatio >= .4) { ob.disconnect(); setTimeout(go, 120); } }, { threshold: [0, .4] }).observe(bp);
    if (fine) {
      bp.addEventListener('pointermove', e => {
        if (!bp.classList.contains('is-done')) return;
        const r = bp.getBoundingClientRect();
        bp.style.setProperty('--lx', (e.clientX - r.left) + 'px');
        bp.style.setProperty('--ly', (e.clientY - r.top) + 'px');
        bp.classList.add('is-lens');
      });
      bp.addEventListener('pointerleave', () => bp.classList.remove('is-lens'));
    }
  }
  const bpObs = new IntersectionObserver((es) => {
    es.forEach(en => {
      if (!en.isIntersecting) return;
      bpObs.unobserve(en.target);
      const bp = en.target, img = $('img', bp);
      const run = () => (window.requestIdleCallback || setTimeout)(() => buildBlueprint(bp, img));
      if (img.complete && img.naturalWidth) run(); else { img.loading = 'eager'; img.addEventListener('load', run, { once: true }); }
    });
  }, { rootMargin: '400px 0px' });
  $$('.bp').forEach(b => bpObs.observe(b));

  /* ================= patch bay: cables with real slack ================= */
  const TOOLS = [
    ['nextjs', 'Next.js'], ['react', 'React'], ['typescript', 'TypeScript'], ['javascript', 'JavaScript'], ['nodejs', 'Node.js'], ['express', 'Express'],
    ['postgres', 'PostgreSQL'], ['prisma', 'Prisma'], ['drizzle-orm', 'Drizzle'], ['mongodb', 'MongoDB'], ['tailwindcss', 'Tailwind CSS'], ['python', 'Python'],
    ['tensorflow', 'TensorFlow'], ['openai', 'OpenAI'], ['gemini', 'Gemini'], ['hono', 'Hono'], ['socket.io', 'Socket.IO'], ['vercel', 'Vercel'],
    ['supabase', 'Supabase'], ['razorpay', 'Razorpay'], ['vitejs', 'Vite'], ['html', 'HTML'], ['css', 'CSS'],
  ];
  const PROJECTS = [
    ['CurryAF', ['nextjs', 'react', 'typescript', 'postgres', 'drizzle-orm', 'tailwindcss', 'supabase', 'razorpay', 'vercel']],
    ['FORM', ['nextjs', 'react', 'javascript', 'css']],
    ['Retinopathy grader', ['python', 'tensorflow', 'react', 'vitejs']],
    ['Quizmify', ['nextjs', 'typescript', 'prisma', 'postgres', 'openai', 'tailwindcss']],
    ['BlogSphere', ['react', 'typescript', 'hono', 'prisma', 'postgres', 'vercel']],
    ['Chat app', ['javascript', 'nodejs', 'express', 'mongodb', 'socket.io']],
    ['Visa app', ['react', 'javascript', 'nodejs', 'express', 'mongodb']],
    ['Gemini mini', ['react', 'vitejs', 'gemini']],
    ['Cara', ['html', 'css', 'javascript']],
  ];
  const bay = $('#bay'), svg = $('#baySvg'), colL = $('#bayL'), colR = $('#bayR');
  if (bay) {
    colL.innerHTML = PROJECTS.map(([n], i) => `<li><button class="jack" data-p="${i}">${esc(n)}<span class="jack__hole"></span></button></li>`).join('');
    colR.innerHTML = TOOLS.map(([id, n]) => `<li><button class="jack" data-t="${id}"><span class="jack__hole"></span><img src="assets/icons/${id}.svg" alt="" width="20" height="20" loading="lazy">${esc(n)}</button></li>`).join('');
    bay.style.gridTemplateColumns = 'minmax(0,3fr) minmax(0,4fr) minmax(0,3fr)';
    colL.style.gridColumn = '1'; colL.style.alignItems = 'flex-end';
    colR.style.gridColumn = '3'; colR.style.alignItems = 'flex-start';
    svg.style.gridColumn = '1 / -1';
    const NS = 'http://www.w3.org/2000/svg';
    const ropes = [];
    PROJECTS.forEach(([, tools], pi) => tools.forEach(t => {
      const path = document.createElementNS(NS, 'path'); svg.appendChild(path);
      ropes.push({ p: pi, t, path, pts: [], rest: 0, off: Math.random(), ea: null, eb: null });
    }));
    // signal pulses that run down the lit cables, and the plug head of a pulled cable
    const pulses = Array.from({ length: 24 }, () => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '3.4'); c.setAttribute('class', 'bay__pulse'); c.style.display = 'none'; svg.appendChild(c); return c; });
    const plug = document.createElementNS(NS, 'rect');
    plug.setAttribute('width', '16'); plug.setAttribute('height', '9'); plug.setAttribute('rx', '2.5'); plug.setAttribute('class', 'bay__plug'); plug.style.display = 'none'; svg.appendChild(plug);
    const SEG = 18;
    let focus = null, awake = 0, running = false, inView = false, grab = null;
    const jackOf = (rp, end) => end === 0 ? $$('.jack', colL)[rp.p] : $$('.jack', colR).find(j => j.dataset.t === rp.t);
    const holeXY = (el) => { const b = bay.getBoundingClientRect(), r = $('.jack__hole', el).getBoundingClientRect(); return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top]; };
    function layoutBay() {
      const minH = Math.max(TOOLS.length * (innerWidth < 640 ? 30 : 32), 480);
      bay.style.minHeight = minH + 'px';
      colL.style.minHeight = minH + 'px';
      const L = $$('.jack', colL), R = $$('.jack', colR);
      ropes.forEach(rp => {
        const a = holeXY(L[rp.p]), b = holeXY(R.find(j => j.dataset.t === rp.t));
        rp.a = a; rp.b = b;
        const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
        rp.base = dist / (SEG - 1);
        if (!rp.pts.length) rp.pts = Array.from({ length: SEG }, (_, i) => { const f = i / (SEG - 1); const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; return { x, y, px: x, py: y }; });
      });
      wake();
    }
    function on(rp) { return (grab && grab.rp === rp) || (focus && (focus.p !== undefined ? rp.p === focus.p : rp.t === focus.t)); }
    // a pulled plug flies home on a spring and seats with a click: the cable twangs and the socket rings
    function home(rp, key, target, end) {
      const e = rp[key];
      if (!e || (grab && grab.rp === rp && grab.i === (end === 0 ? 0 : SEG - 1))) return false;
      e.vx = (e.vx || 0) * .72 + (target[0] - e[0]) * .16; e.vy = (e.vy || 0) * .72 + (target[1] - e[1]) * .16;
      e[0] += e.vx; e[1] += e.vy;
      if (Math.hypot(target[0] - e[0], target[1] - e[1]) < .8 && Math.hypot(e.vx, e.vy) < .8) {
        rp[key] = null;
        for (let i = 1; i < SEG - 1; i++) rp.pts[i].py -= (Math.random() - .3) * 9 * Math.sin(Math.PI * i / (SEG - 1));
        const j = jackOf(rp, end); if (j) { j.classList.remove('is-out', 'is-snap'); void j.offsetWidth; j.classList.add('is-snap'); }
      }
      return true;
    }
    function step() {
      let energy = 0;
      for (const rp of ropes) {
        const held = grab && grab.rp === rp;
        const slack = held ? 1.04 : on(rp) ? 1.005 : 1.13;
        const rest = rp.base * slack, P = rp.pts;
        for (let i = 1; i < SEG - 1; i++) {
          const q = P[i], vx = (q.x - q.px) * .975, vy = (q.y - q.py) * .975;
          q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + .38;
          energy += vx * vx + vy * vy;
        }
        if (held) {
          if (grab.i === 0) rp.ea = Object.assign(rp.ea || [0, 0], [grab.x, grab.y]);
          else if (grab.i === SEG - 1) rp.eb = Object.assign(rp.eb || [0, 0], [grab.x, grab.y]);
        }
        if (home(rp, 'ea', rp.a, 0)) energy += 1;
        if (home(rp, 'eb', rp.b, 1)) energy += 1;
        const A = rp.ea || rp.a, B = rp.eb || rp.b;
        const pin = held && grab.i > 0 && grab.i < SEG - 1 ? grab.i : -1;
        for (let it = 0; it < 12; it++) {
          P[0].x = A[0]; P[0].y = A[1]; P[SEG - 1].x = B[0]; P[SEG - 1].y = B[1];
          if (pin > 0) { P[pin].x = grab.x; P[pin].y = grab.y; }
          for (let i = 0; i < SEG - 1; i++) {
            const p1 = P[i], p2 = P[i + 1];
            const dx = p2.x - p1.x, dy = p2.y - p1.y, d = Math.hypot(dx, dy) || 1, k = (d - rest) / d * .5;
            const m1 = i > 0 && i !== pin, m2 = i + 1 < SEG - 1 && i + 1 !== pin;
            const s = m1 && m2 ? 1 : 2;
            if (m1) { p1.x += dx * k * s; p1.y += dy * k * s; }
            if (m2) { p2.x -= dx * k * s; p2.y -= dy * k * s; }
          }
        }
        if (pin > 0) { P[pin].x = P[pin].px = grab.x; P[pin].y = P[pin].py = grab.y; }
      }
      return energy;
    }
    function along(P, f) {
      const g = f * (SEG - 1), i = Math.min(SEG - 2, Math.floor(g)), t = g - i;
      return [P[i].x + (P[i + 1].x - P[i].x) * t, P[i].y + (P[i + 1].y - P[i].y) * t];
    }
    function draw() {
      for (const rp of ropes) {
        const P = rp.pts; let d = `M${P[0].x.toFixed(1)} ${P[0].y.toFixed(1)}`;
        for (let i = 1; i < SEG - 1; i++) { const mx = (P[i].x + P[i + 1].x) / 2, my = (P[i].y + P[i + 1].y) / 2; d += `Q${P[i].x.toFixed(1)} ${P[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`; }
        d += `L${P[SEG - 1].x.toFixed(1)} ${P[SEG - 1].y.toFixed(1)}`;
        rp.path.setAttribute('d', d);
        const hi = on(rp);
        rp.path.setAttribute('stroke', hi ? '#FF5B1F' : 'currentColor');
        rp.path.setAttribute('stroke-width', hi ? 2.6 : 1.5);
        rp.path.setAttribute('opacity', focus || grab ? (hi ? 1 : .07) : .3);
      }
      // pulses: data runs from the project out to its tools (or back, when a tool is in focus)
      let k = 0;
      if (focus && !reduce) {
        const now = performance.now();
        for (const rp of ropes) {
          if (!on(rp)) continue;
          for (let n = 0; n < 2 && k < pulses.length; n++, k++) {
            let f = ((now / 1300) + rp.off + n / 2) % 1; if (focus.t) f = 1 - f;
            const [x, y] = along(rp.pts, f), c = pulses[k];
            c.style.display = ''; c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1));
            c.setAttribute('opacity', (Math.sin(f * Math.PI) * .9 + .1).toFixed(2));
          }
        }
      }
      for (; k < pulses.length; k++) pulses[k].style.display = 'none';
      // the plug head on whichever cable end is out of its socket
      const out = ropes.find(rp => rp.ea || rp.eb);
      if (out) {
        const P = out.pts, end = out.ea ? 0 : SEG - 1, nb = out.ea ? 1 : SEG - 2;
        const ang = Math.atan2(P[end].y - P[nb].y, P[end].x - P[nb].x) * 180 / Math.PI;
        plug.style.display = '';
        plug.setAttribute('transform', `translate(${P[end].x.toFixed(1)} ${P[end].y.toFixed(1)}) rotate(${ang.toFixed(1)}) translate(-8 -4.5)`);
      } else plug.style.display = 'none';
    }
    function loop() {
      const e = step(); draw();
      if (inView && (e > .02 || performance.now() < awake || focus || grab)) requestAnimationFrame(loop); else running = false;
    }
    function wake(ms = 1800) { awake = performance.now() + ms; if (!running && inView) { running = true; requestAnimationFrame(loop); } }
    function setFocus(f) {
      focus = f;
      bay.classList.toggle('has-focus', !!f);
      $$('.jack', bay).forEach(j => {
        let isOn = false;
        if (f && f.p !== undefined) isOn = j.dataset.p == f.p || (j.dataset.t && PROJECTS[f.p][1].includes(j.dataset.t));
        if (f && f.t) isOn = j.dataset.t === f.t || (j.dataset.p !== undefined && PROJECTS[j.dataset.p][1].includes(f.t));
        j.classList.toggle('is-on', !!isOn);
      });
      wake(2500);
    }
    $$('.jack', bay).forEach(j => {
      const f = () => setFocus(j.dataset.p !== undefined ? { p: +j.dataset.p } : { t: j.dataset.t });
      j.addEventListener('pointerenter', f); j.addEventListener('focus', f);
      j.addEventListener('pointerleave', () => setFocus(null)); j.addEventListener('blur', () => setFocus(null));
      j.addEventListener('click', f);
    });
    let lp = null;
    function nearest(x, y, max) {
      let best = null, bd = max * max;
      for (const rp of ropes) for (let i = 0; i < SEG; i++) {
        const q = rp.pts[i], d = (q.x - x) ** 2 + (q.y - y) ** 2;
        // the plug ends win ties, so a cable can be pulled from its socket
        const w = (i === 0 || i === SEG - 1) ? d * .5 : d;
        if (w < bd) { bd = w; best = { rp, i }; }
      }
      return best;
    }
    bay.addEventListener('pointerdown', e => {
      if (reduce || e.pointerType === 'touch' || e.button !== 0) return;
      const b = bay.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      const onJack = e.target.closest('.jack');
      const hit = nearest(x, y, onJack ? 14 : 22);
      if (!hit) return;
      if (onJack && hit.i !== 0 && hit.i !== SEG - 1) return;
      e.preventDefault();
      grab = { rp: hit.rp, i: hit.i, x, y };
      if (hit.i === 0 || hit.i === SEG - 1) { const j = jackOf(hit.rp, hit.i === 0 ? 0 : 1); if (j) j.classList.add('is-out'); }
      bay.setPointerCapture(e.pointerId);
      bay.classList.add('is-grabbing');
      wake(3000);
    });
    const letGo = () => { if (!grab) return; grab = null; bay.classList.remove('is-grabbing'); wake(3000); };
    bay.addEventListener('pointerup', letGo); bay.addEventListener('pointercancel', letGo);
    bay.addEventListener('click', e => { if (bay.classList.contains('was-drag')) { e.preventDefault(); e.stopPropagation(); } bay.classList.remove('was-drag'); }, true);
    bay.addEventListener('pointermove', e => {
      const b = bay.getBoundingClientRect(); const x = e.clientX - b.left, y = e.clientY - b.top;
      if (grab) { if (Math.hypot(x - grab.x, y - grab.y) > 3) bay.classList.add('was-drag'); grab.x = x; grab.y = y; lp = [x, y]; return; }
      if (fine && !reduce) bay.classList.toggle('is-near', !!nearest(x, y, 12));
      if (lp && !reduce) {
        const vx = x - lp[0], vy = y - lp[1];
        for (const rp of ropes) for (let i = 1; i < SEG - 1; i++) {
          const q = rp.pts[i], d = Math.hypot(q.x - x, q.y - y);
          if (d < 26) { const k = (1 - d / 26) * .55; q.x += vx * k; q.y += vy * k; }
        }
        wake(1500);
      }
      lp = [x, y];
    }, { passive: true });
    bay.addEventListener('pointerleave', () => { lp = null; bay.classList.remove('is-near'); });
    // scrolling past gives every cable a little bounce
    let lsy = scrollY;
    addEventListener('scroll', () => {
      const dv = scrollY - lsy; lsy = scrollY;
      if (!inView || reduce) return;
      const k = clamp(dv, -50, 50) * .05;
      for (const rp of ropes) for (let i = 1; i < SEG - 1; i++) rp.pts[i].py += k * Math.sin(Math.PI * i / (SEG - 1));
      wake(1200);
    }, { passive: true });
    new IntersectionObserver(es => { inView = es[0].isIntersecting; if (inView) wake(reduce ? 4000 : 3000); }, { rootMargin: '100px 0px' }).observe(bay);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutBay); else layoutBay();
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { ropes.forEach(r => r.pts = []); layoutBay(); }, 150); });
  }

  /* ================= repository index with real language splits ================= */
  const LANG = { TypeScript: '#4A7BF7', JavaScript: '#E9C443', Python: '#3E9C6B', HTML: '#E8653A', CSS: '#39A0C9', PHP: '#8C9BD6', Hack: '#A3A39A', 'Jupyter Notebook': '#F2994A', Shell: '#9BB86A', Dockerfile: '#5B8DA8' };
  const REPOS = [
    ['curryaf', 2026, 'Exam prep for JKSSB aspirants: daily drops, mocks, weak-spot mocks and a district league.', { TypeScript: 1176787, CSS: 4884, JavaScript: 756 }],
    ['form-training-app', 2026, 'Local-first strength training: weekly plans, set logging and progression notes.', { JavaScript: 103234, HTML: 54572, CSS: 19396 }],
    ['diabetic_retinopathy_project_ml', 2026, 'Five-grade retinopathy classifier on InceptionV3, with a React screening interface.', { Python: 126192, JavaScript: 40348, CSS: 5927, 'Jupyter Notebook': 3835, Shell: 1398, HTML: 825 }],
    ['modern-design-highly-interactive-portfolio', 2026, 'An earlier dark portfolio build with 37 routes and expandable case studies.', { JavaScript: 42630, CSS: 21669, HTML: 502 }],
    ['Diabetic-Retinopathy-Detection-CNN', 2025, 'The first retinopathy model, trained and evaluated in notebooks.', { 'Jupyter Notebook': 2719199, Python: 11064, JavaScript: 3929, CSS: 3090, HTML: 1503 }],
    ['Mukesh-Portfolio', 2025, 'A PHP portfolio with a contact form that sends through SMTP.', { PHP: 322532, CSS: 18791, Hack: 15845, HTML: 13822, JavaScript: 1083 }],
    ['visa-app-client', 2025, 'Visa application app: React and Redux front end, Express and MongoDB API, Google sign-in.', { JavaScript: 491191, CSS: 22344, HTML: 1127 }],
    ['next-quizmify', 2025, 'OpenAI quiz generator with Google sign-in, quiz history and scores.', { TypeScript: 114031, JavaScript: 2516, Dockerfile: 1979, CSS: 1578 }],
    ['quizzy-app', 2025, 'A second quiz app on Next.js, Prisma and NextAuth with word-cloud topics.', { TypeScript: 92303, CSS: 4599, JavaScript: 751 }],
    ['Blogsphere-serverless', 2025, 'Serverless blogging on Hono, Prisma and Postgres with JWT sessions.', { TypeScript: 31568, JavaScript: 734, HTML: 421, CSS: 22 }],
    ['chat-app', 2025, 'Real-time chat on Socket.IO, Express and MongoDB with JWT sign-in.', { JavaScript: 25292, CSS: 495, HTML: 361 }],
    ['gemini-mini', 2025, 'A small Gemini chat client in React and Vite.', { JavaScript: 1 }],
    ['dash-client', 2024, 'A dashboard client in plain JavaScript.', { JavaScript: 10042, HTML: 3457, CSS: 2618 }],
    ['Cara-ecommerce-Front-end-website', 2023, 'A responsive clothing storefront in HTML and CSS.', { HTML: 68234, CSS: 24828, JavaScript: 929 }],
  ];
  const repos = $('#repos');
  if (repos) {
    repos.innerHTML = REPOS.map(([name, year, desc, langs]) => {
      const total = Object.values(langs).reduce((a, b) => a + b, 0);
      const parts = Object.entries(langs).sort((a, b) => b[1] - a[1]);
      const main = parts[0][0];
      const bars = parts.map(([l, v]) => { const pc = v / total * 100; return `<i style="width:${pc.toFixed(2)}%;background:${LANG[l] || '#999'}">${pc > 9 ? `<span>${esc(l)} ${pc >= 99.5 ? '100' : pc.toFixed(1)}%</span>` : ''}</i>`; }).join('');
      return `<li class="repo"><a href="https://github.com/mukeshloney67/${name}" target="_blank" rel="noopener"><span class="repo__year">${year}</span><span class="repo__name">${esc(name)}</span><span class="repo__desc">${esc(desc)}</span><span class="repo__lang">${esc(main)}</span></a><div class="repo__bar" aria-hidden="true">${bars}</div></li>`;
    }).join('');
  }

  /* ================= closing: split the letters; threads.js hangs each one on a thread ================= */
  const mega = $('#mega');
  if (mega) $$('.mega__word', mega).forEach(w => { w.innerHTML = [...w.textContent].map(ch => `<span class="ch">${esc(ch)}</span>`).join(''); });

  /* ================= lightbox ================= */
  const lb = $('#lightbox'), lbImg = $('#lbImg');
  function openLB(src, alt) {
    if (!lb || !lb.showModal) return;
    lbImg.src = src; lbImg.alt = alt || '';
    lb.showModal();
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-src],[data-zoom]');
    if (!t || t.tagName === 'A') return;
    const img = $('img', t);
    openLB(t.dataset.src || (img && img.currentSrc), img && img.alt);
  });
  if (lb) {
    $('#lbClose').addEventListener('click', () => lb.close());
    lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
  }

  /* ================= scroll loop ================= */
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { ticking = false; paint(); renderHistory(); });
  }
  addEventListener('scroll', onScroll, { passive: true });
  let rt2; addEventListener('resize', () => { clearTimeout(rt2); rt2 = setTimeout(() => { layoutHand(); lastKey = ''; onScroll(); }, 150); });
  addEventListener('load', onScroll);
  paint(); renderHistory();
})();
