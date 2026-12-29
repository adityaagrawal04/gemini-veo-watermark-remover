// ClearLayer Motion FX — zero-dependency, CSP-safe, respects prefers-reduced-motion.
const editing = () => document.hidden || document.body.classList.contains("has-files") || document.body.classList.contains("meta-has-files");
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initScrollRail() {
  if (document.querySelector('.cl-scroll-rail')) return;
  const rail = document.createElement('div');
  rail.className = 'cl-scroll-rail';
  rail.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('span');
  rail.appendChild(bar);
  document.body.prepend(rail);

  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = `${max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0}%`;
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  update();
}

function initAmbientAura() {
  if (reduced || document.querySelector('.cl-aura')) return;
  const a = document.createElement('div');
  a.className = 'cl-aura cl-aura-a';
  a.setAttribute('aria-hidden', 'true');
  const b = document.createElement('div');
  b.className = 'cl-aura cl-aura-b';
  b.setAttribute('aria-hidden', 'true');
  document.body.prepend(b);
  document.body.prepend(a);
}

function initHeroShaderWipe() {
  const heading = document.querySelector('.ref-workbench .ref-heading');
  if (reduced || !heading || heading.querySelector('.cl-hero-fx')) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'cl-hero-fx';
  canvas.setAttribute('aria-hidden', 'true');
  heading.prepend(canvas);

  const gl = canvas.getContext('webgl', { alpha: true, antialias: false })
          || canvas.getContext('experimental-webgl', { alpha: true });
  if (!gl) { canvas.remove(); return; }

  const vs = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;
  const fs = `
    precision mediump float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2 uPointer;

    void main() {
      // Sweeping optical refraction laser beam + subtle chromatic prism
      float sweep = fract(uTime * 0.09) * 1.4 - 0.2;
      float d = abs(vUv.x - sweep + sin(vUv.y * 8.0 - uTime * 2.1) * 0.035);
      float beam = exp(-d * d * 180.0);
      float halo = exp(-d * d * 24.0) * 0.22;

      // Subtle RGB prism fringe along beam
      float r = exp(-pow(vUv.x - sweep - 0.012, 2.0) * 200.0);
      float b = exp(-pow(vUv.x - sweep + 0.012, 2.0) * 200.0);

      // Gentle pointer-reactive spotlight glow
      float pd = distance(vUv, uPointer);
      float spot = exp(-pd * pd * 7.5) * 0.28;

      vec3 col = vec3(1.0, 0.30, 0.35) * (beam * 0.32 + halo + r * 0.14);
      col += vec3(1.0, 0.62, 0.38) * spot;
      col += vec3(0.45, 0.72, 1.0) * (b * 0.09);

      float alpha = clamp(beam * 0.24 + halo * 0.35 + spot * 0.45, 0.0, 0.34);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uPointer = gl.getUniformLocation(prog, 'uPointer');
  let px = 0.72, py = 0.55;

  heading.addEventListener('pointermove', (e) => {
    const r = heading.getBoundingClientRect();
    px = (e.clientX - r.left) / Math.max(1, r.width);
    py = 1.0 - (e.clientY - r.top) / Math.max(1, r.height);
  }, { passive: true });

  const resize = () => {
    const r = heading.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const start = performance.now();
  const loop = (now) => {
    if(editing()){requestAnimationFrame(loop);return;}
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uTime, (now - start) * 0.001);
    gl.uniform2f(uPointer, px, py);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function initTiltCards() {
  if (reduced || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  const selector = '.method-guide, .setting-note, .ref-steps > span, .guide-table, .ref-drop-card.desk-card';
  const nodes = Array.from(document.querySelectorAll(selector));
  if (!nodes.length) return;

  const cards = nodes.map(el => {
    el.classList.add('cl-tilt');
    const max = el.classList.contains('desk-card') ? 2.5 : 5.5;
    return { el, max, tx: 0, ty: 0, cx: 0, cy: 0 };
  });

  cards.forEach(c => {
    c.el.addEventListener('pointermove', (e) => {
      const r = c.el.getBoundingClientRect();
      const px = (e.clientX - r.left) / Math.max(1, r.width);
      const py = (e.clientY - r.top) / Math.max(1, r.height);
      c.tx = (0.5 - py) * 2 * c.max;
      c.ty = (px - 0.5) * 2 * c.max;
      c.el.style.setProperty('--cl-gx', `${(px * 100).toFixed(1)}%`);
      c.el.style.setProperty('--cl-gy', `${(py * 100).toFixed(1)}%`);
      c.el.style.setProperty('--cl-go', '1');
    }, { passive: true });
    c.el.addEventListener('pointerleave', () => {
      c.tx = 0;
      c.ty = 0;
      c.el.style.setProperty('--cl-go', '0');
    }, { passive: true });
  });

  const tick = () => {
    if(editing()){for(const c of cards){c.el.style.transform='';c.tx=c.ty=c.cx=c.cy=0;}requestAnimationFrame(tick);return;}
    for (const c of cards) {
      c.cx += (c.tx - c.cx) * 0.14;
      c.cy += (c.ty - c.cy) * 0.14;
      if (Math.abs(c.cx) > 0.02 || Math.abs(c.cy) > 0.02) {
        c.el.style.transform = `perspective(1000px) rotateX(${c.cx.toFixed(2)}deg) rotateY(${c.cy.toFixed(2)}deg)`;
      } else if (c.tx === 0 && c.ty === 0 && c.el.style.transform) {
        c.el.style.transform = '';
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function initScrollReveals() {
  if (reduced || !('IntersectionObserver' in window)) return;
  const targets = document.querySelectorAll('.info-section, .method-guide, .setting-note, .guide-article h2, .guide-article .guide-table');
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('cl-in-view');
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.08 });
  targets.forEach(el => {
    el.classList.add('cl-reveal');
    obs.observe(el);
  });
}

initScrollRail();
initAmbientAura();
initHeroShaderWipe();
initTiltCards();
initScrollReveals();
