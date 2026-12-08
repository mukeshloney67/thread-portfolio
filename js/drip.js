/* Drip-sort type.
   The name is drawn into a texture; a per-column "smear" field drags each column's pixels
   downward like a pixel-sort, coloured paper -> signal along the tail. The pointer's speed
   feeds the field, the field relaxes back to clean letterforms. On load every column starts
   smeared and retracts into the name. */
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

  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
  varying vec2 v;
  uniform sampler2D uText, uSmear;
  uniform vec2 uRes; uniform float uMax, uDir, uCols;
  uniform vec3 uInk, uPaper, uSig;
  float h(float n){return fract(sin(n*91.7)*43758.5453);}
  void main(){
    float ci = floor(v.x*uCols);
    float cx = (ci+.5)/uCols;
    float sm = texture2D(uSmear, vec2(v.x,.5)).r;
    float sb = texture2D(uSmear, vec2(cx,.5)).r;
    float s = mix(sm, sb, .75);
    float len = s*uMax*(.45+1.1*h(ci));
    float base = texture2D(uText, v).r;
    float best = base, tail = 0.;
    if (len > .0015) {
      float x = mix(v.x, cx, .85);
      for (int i = 1; i <= 36; i++) {
        float f = float(i)/36.;
        float t = texture2D(uText, vec2(x, v.y + uDir*len*f)).r * (1. - f*.8);
        if (t > best) { best = t; tail = f; }
      }
      float ch = texture2D(uText, vec2(v.x + .0025*s, v.y + uDir*len*.25)).r;
      best = max(best, ch*.35*s);
    }
    vec3 col = mix(uPaper, uSig, smoothstep(.02, .45, tail));
    col = mix(col, mix(uSig, uInk, .55), smoothstep(.55, 1., tail));
    gl_FragColor = vec4(mix(uInk, col, best), 1.);
  }`;

  function hex(c) { c = c.replace('#', ''); return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16) / 255); }

  function Drip(canvas, opts) {
    this.c = canvas; this.o = Object.assign({ dir: 1, cols: 300, max: .42, intro: true, ink: '#0C0C0A', paper: '#EEEAE1', sig: '#FF5B1F' }, opts);
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(pr); this.pr = pr;
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n);
    this.u = { text: U('uText'), smear: U('uSmear'), res: U('uRes'), max: U('uMax'), dir: U('uDir'), cols: U('uCols'), ink: U('uInk'), paper: U('uPaper'), sig: U('uSig') };
    gl.uniform1i(this.u.text, 0); gl.uniform1i(this.u.smear, 1);
    gl.uniform3fv(this.u.ink, hex(this.o.ink)); gl.uniform3fv(this.u.paper, hex(this.o.paper)); gl.uniform3fv(this.u.sig, hex(this.o.sig));
    gl.uniform1f(this.u.dir, this.o.dir); gl.uniform1f(this.u.max, this.o.max);

    this.N = 256;
    this.field = new Float32Array(this.N);
    this.bytes = new Uint8Array(this.N);
    this.tText = gl.createTexture(); this.tSmear = gl.createTexture();
    [this.tText, this.tSmear].forEach(t => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); });
    this.off = document.createElement('canvas');
    this.running = false; this.visible = true; this.last = 0; this.t0 = performance.now();
    if (this.o.intro) for (let i = 0; i < this.N; i++) this.field[i] = .75 + Math.random() * .25;
    this.introUntil = this.o.intro ? this.t0 + 2300 : 0;
    this.bind();
  }

  Drip.prototype.layout = function (spans) {
    const c = this.c, gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const r = c.getBoundingClientRect();
    c.width = Math.max(2, Math.round(r.width * dpr)); c.height = Math.max(2, Math.round(r.height * dpr));
    gl.viewport(0, 0, c.width, c.height);
    gl.uniform2f(this.u.res, c.width, c.height);
    gl.uniform1f(this.u.cols, Math.round(r.width / 5));
    const o = this.off; o.width = c.width; o.height = c.height;
    const x = o.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, o.width, o.height);
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    spans.forEach(s => {
      const sr = s.getBoundingClientRect();
      const cs = getComputedStyle(s);
      const size = parseFloat(cs.fontSize) * dpr;
      x.font = `900 ${size}px Archivo`;
      if ('fontStretch' in x) x.fontStretch = 'extra-condensed';
      const txt = s.textContent.toUpperCase();
      const m = x.measureText(txt);
      const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
      const cy = (sr.top - r.top + sr.height / 2) * dpr;
      x.fillText(txt, (sr.left - r.left) * dpr, cy + (asc - desc) / 2);
    });
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tText);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, o);
    this.kick();
  };

  Drip.prototype.bind = function () {
    const c = this.c; let lx = null, ly = null;
    const move = e => {
      const r = c.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (lx !== null) {
        const v = Math.hypot(x - lx, y - ly);
        const amt = Math.min(1, v / 55) * .85;
        const ci = x / r.width * this.N, rad = 9;
        for (let i = Math.max(0, Math.floor(ci - rad * 2)); i < Math.min(this.N, ci + rad * 2); i++) {
          const g = Math.exp(-((i - ci) ** 2) / (2 * rad * rad));
          this.field[i] = Math.min(1, this.field[i] + amt * g * .5);
        }
        this.kick();
      }
      lx = x; ly = y;
    };
    const host = this.o.host || c;
    host.addEventListener('pointermove', move, { passive: true });
    host.addEventListener('pointerleave', () => { lx = ly = null; });
    host.addEventListener('pointerdown', e => {
      if (e.target.closest('a,button')) return;
      const r = c.getBoundingClientRect(); const ci = (e.clientX - r.left) / r.width * this.N;
      for (let i = 0; i < this.N; i++) this.field[i] = Math.min(1, this.field[i] + Math.exp(-((i - ci) ** 2) / 900) * .9 + Math.random() * .08);
      this.kick();
    });
    new IntersectionObserver(es => { this.visible = es[0].isIntersecting; if (this.visible) this.kick(); }).observe(c);
  };

  Drip.prototype.kick = function () {
    if (this.running || !this.visible) return;
    this.running = true; this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  };

  Drip.prototype.frame = function (t) {
    const gl = this.gl, dt = Math.min(50, t - this.last) / 16.67; this.last = t;
    const intro = t < this.introUntil;
    let energy = 0;
    for (let i = 0; i < this.N; i++) {
      // intro: retract left to right, a column at a time
      let k;
      if (intro) { const start = this.t0 + 300 + (i / this.N) * 1100; k = t < start ? 1 : Math.pow(.9, dt); }
      else k = Math.pow(.935, dt);
      let f = this.field[i] * k; if (f < .004) f = 0;
      this.field[i] = f; energy += f;
      this.bytes[i] = Math.round(f * 255);
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tSmear);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, this.N, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, this.bytes);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if ((energy > 0 || intro) && this.visible) requestAnimationFrame(tt => this.frame(tt));
    else this.running = false;
  };

  /* ---- boot the hero ---- */
  function boot() {
    const h1 = document.getElementById('heroName');
    const canvas = document.getElementById('drip');
    if (!h1) return;
    const spans = [...h1.querySelectorAll('[data-fit]')];
    fitName(h1);
    const done = () => document.documentElement.classList.add('name-ready');
    if (!canvas || reduce) return done();
    let d;
    try {
      d = new Drip(canvas, { host: canvas.parentElement });
    } catch (e) { return done(); }
    document.documentElement.classList.add('gl-on');
    d.layout(spans);
    done();
    let rt;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { fitName(h1); d.layout(spans); }, 120); });
  }
  window.Drip = Drip; window.fitName = fitName;
  const ready = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('900 100px Archivo'), document.fonts.ready]) : Promise.resolve();
  Promise.race([ready, new Promise(r => setTimeout(r, 2500))]).then(boot);
})();
