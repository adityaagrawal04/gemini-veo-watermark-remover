(() => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ----------------------------------------
     1. SCROLL PROGRESS RAIL & THEME TOGGLE
  ---------------------------------------- */
  const scrollBar = document.getElementById('scroll-progress');
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollBar.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
  }, { passive: true });

  const html = document.documentElement;
  const themeBtn = document.getElementById('theme-toggle');
  try { html.dataset.theme=localStorage.getItem('clearlayer.public.theme')||'dark'; }catch{}
  themeBtn.setAttribute('aria-pressed',String(html.dataset.theme==='dark'));
  themeBtn.addEventListener('click', () => {
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next); try{localStorage.setItem('clearlayer.public.theme',next)}catch{}
    themeBtn.setAttribute('aria-pressed', String(next === 'dark'));
  });

  /* ----------------------------------------
     2. AMBIENT OPTICAL BACKGROUND CANVAS
  ---------------------------------------- */
  const bgCanvas = document.getElementById('bg-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  let pointer = { x: window.innerWidth * 0.65, y: window.innerHeight * 0.35 };
  window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

  const dust = Array.from({ length: 38 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 1.7,
    vx: (Math.random() - 0.5) * 0.00016, vy: (Math.random() - 0.5) * 0.00016,
    a: 0.14 + Math.random() * 0.24
  }));

  function resizeBg() { bgCanvas.width = window.innerWidth; bgCanvas.height = window.innerHeight; }
  resizeBg();
  window.addEventListener('resize', resizeBg);

  function drawBg() {
    const w = bgCanvas.width, h = bgCanvas.height;
    const isLight = html.getAttribute('data-theme') === 'light';
    bgCtx.clearRect(0, 0, w, h);

    const g = bgCtx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, Math.max(w, h) * 0.38);
    g.addColorStop(0, isLight ? 'rgba(225, 29, 72, 0.07)' : 'rgba(255, 77, 90, 0.12)');
    g.addColorStop(0.5, isLight ? 'rgba(249, 115, 22, 0.03)' : 'rgba(255, 140, 102, 0.04)');
    g.addColorStop(1, 'transparent');
    bgCtx.fillStyle = g;
    bgCtx.fillRect(0, 0, w, h);

    bgCtx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.04)' : 'rgba(255, 255, 255, 0.028)';
    bgCtx.lineWidth = 1;
    const step = 68;
    for (let x = 0; x < w; x += step) { bgCtx.beginPath(); bgCtx.moveTo(x, 0); bgCtx.lineTo(x, h); bgCtx.stroke(); }
    for (let y = 0; y < h; y += step) { bgCtx.beginPath(); bgCtx.moveTo(0, y); bgCtx.lineTo(w, y); bgCtx.stroke(); }

    for (const p of dust) {
      if (!prefersReduced) { p.x = (p.x + p.vx + 1) % 1; p.y = (p.y + p.vy + 1) % 1; }
      bgCtx.beginPath();
      bgCtx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
      bgCtx.fillStyle = isLight ? `rgba(225, 29, 72, ${p.a * 0.45})` : `rgba(255, 140, 120, ${p.a})`;
      bgCtx.fill();
    }
    // Background is static, not a perpetual full-window animation.
  }
  drawBg();

  /* ----------------------------------------
     3. SLIDING TOOL SWITCHER
  ---------------------------------------- */
  const tabs = Array.from(document.querySelectorAll('.tool-tab'));
  const indicator = document.querySelector('.pill-indicator');
  const activeMode = document.body.dataset.mode || 'image';
  const positionIndicator=()=>{const tab=tabs.find(t=>t.dataset.mode===activeMode);if(tab&&indicator){indicator.style.width=tab.offsetWidth+'px';indicator.style.transform='translateX('+(tab.offsetLeft-4)+'px)'}};
  requestAnimationFrame(positionIndicator);window.addEventListener('resize',positionIndicator,{passive:true});

  /* ----------------------------------------
     4. PHOTOREALISTIC BUFFERS & REAL WEBGL SHADER WIPE
  ---------------------------------------- */
  const W = 960, H = 580;
  const demoCanvas = document.getElementById('demo-canvas');
  const pCanvas = document.getElementById('particle-canvas');
  const pCtx = pCanvas.getContext('2d');
  const loupeCanvas = document.getElementById('loupe-canvas');
  const lCtx = loupeCanvas.getContext('2d');
  const splitLine = document.getElementById('split-line');
  const autoScanBtn = document.getElementById('auto-scan-toggle');
  const loupeAlpha = document.getElementById('loupe-alpha');
  const stageRes = document.getElementById('stage-res');

  const cleanBuffer = document.createElement('canvas');
  cleanBuffer.width = W; cleanBuffer.height = H;
  const cBuf = cleanBuffer.getContext('2d');

  const markedBuffer = document.createElement('canvas');
  markedBuffer.width = W; markedBuffer.height = H;
  const mBuf = markedBuffer.getContext('2d');

  const sparkleX = 810, sparkleY = 434;

  function drawCover(ctx, img, w, h, zoom = 1, panX = 0, panY = 0) {
    const ir = img.naturalWidth / img.naturalHeight;
    const cr = w / h;
    let dw, dh;
    if (ir > cr) { dh = h * zoom; dw = dh * ir; }
    else { dw = w * zoom; dh = dw / ir; }
    ctx.drawImage(img, (w - dw) / 2 + panX, (h - dh) / 2 + panY, dw, dh);
  }

  function drawSparkle(ctx, x, y, size, alpha = 0.85) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? size : size * 0.24;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Attempt real WebGL context for GLSL shader distortion
  const gl = !prefersReduced && (demoCanvas.getContext('webgl', { antialias: true, alpha: false }) || demoCanvas.getContext('experimental-webgl'));

  let glState = null;
  let fallback2D = null;

  if (gl) {
    const vsSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = vec2(aPos.x * 0.5 + 0.5, 1.0 - (aPos.y * 0.5 + 0.5));
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;

    const fsSrc = `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uMarked;
      uniform sampler2D uClean;
      uniform float uSplit;
      uniform float uVelocity;
      uniform float uTime;

      void main() {
        float dist = vUv.x - uSplit;
        float absDist = abs(dist);

        // Velocity-reactive liquid refraction ripple near the laser wipe seam
        float waveEnv = exp(-absDist * absDist * 420.0);
        float amp = (0.008 + min(abs(uVelocity) * 1.4, 0.032)) * waveEnv;
        float ripple = sin(vUv.y * 34.0 - uTime * 9.0) * amp;
        vec2 uv = vec2(clamp(vUv.x + ripple, 0.0, 1.0), clamp(vUv.y + ripple * 0.35, 0.0, 1.0));

        // Chromatic aberration RGB split right inside the laser refraction band
        float chroma = (0.0025 + min(abs(uVelocity) * 0.45, 0.014)) * exp(-absDist * absDist * 520.0);

        vec3 markedCol;
        markedCol.r = texture2D(uMarked, vec2(clamp(uv.x + chroma, 0.0, 1.0), uv.y)).r;
        markedCol.g = texture2D(uMarked, uv).g;
        markedCol.b = texture2D(uMarked, vec2(clamp(uv.x - chroma, 0.0, 1.0), uv.y)).b;

        vec3 cleanCol;
        cleanCol.r = texture2D(uClean, vec2(clamp(uv.x + chroma, 0.0, 1.0), uv.y)).r;
        cleanCol.g = texture2D(uClean, uv).g;
        cleanCol.b = texture2D(uClean, vec2(clamp(uv.x - chroma, 0.0, 1.0), uv.y)).b;

        // Crisp anti-aliased split edge blend
        float mask = smoothstep(-0.002, 0.002, dist);
        vec3 col = mix(markedCol, cleanCol, mask);

        // Luminous coral-white energy bloom along the wipe seam
        float seamGlow = exp(-absDist * absDist * 1600.0);
        float energyBoost = 0.28 + min(abs(uVelocity) * 18.0, 0.55);
        col += vec3(1.0, 0.36, 0.42) * seamGlow * energyBoost;

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compileShader(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    function makeTex(unit) {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 9, 13, 255]));
      return tex;
    }

    glState = {
      prog,
      texMarked: makeTex(0),
      texClean: makeTex(1),
      uMarked: gl.getUniformLocation(prog, 'uMarked'),
      uClean: gl.getUniformLocation(prog, 'uClean'),
      uSplit: gl.getUniformLocation(prog, 'uSplit'),
      uVelocity: gl.getUniformLocation(prog, 'uVelocity'),
      uTime: gl.getUniformLocation(prog, 'uTime')
    };
    gl.uniform1i(glState.uMarked, 0);
    gl.uniform1i(glState.uClean, 1);
  } else {
    fallback2D = demoCanvas.getContext('2d');
    if(activeMode==='image')document.getElementById('stage-mode-label').textContent = 'SYNTHETIC MARK · 2D WIPE';
  }

  function uploadTextures() {
    if (!glState) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, glState.texMarked);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, markedBuffer);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glState.texClean);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cleanBuffer);
  }

  function bakeScene(img) {
    cBuf.clearRect(0, 0, W, H);
    drawCover(cBuf, img, W, H);

    mBuf.clearRect(0, 0, W, H);
    mBuf.drawImage(cleanBuffer, 0, 0);
    drawSparkle(mBuf, sparkleX, sparkleY, 50, 0.88);
    drawSparkle(mBuf, 480, 290, 42, 0.42);
    stageRes.textContent = `${img.naturalWidth || 3840} × ${img.naturalHeight || 2160}`;
    uploadTextures();
  }

  const scenes = { alpine: new Image(), neon: new Image() };
  let activeScene = 'alpine';
  scenes.alpine.onload = () => { if (activeScene === 'alpine') bakeScene(scenes.alpine); };
  scenes.alpine.src = 'assets/alpine-dusk.webp';
  scenes.neon.onload=()=>{if(activeScene==='neon')bakeScene(scenes.neon)};scenes.neon.src = 'assets/neon-tokyo.webp';

  document.querySelectorAll('.scene-btn[data-scene]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.scene;
      activeScene = key;
      document.querySelectorAll('.scene-btn[data-scene]').forEach(b => b.classList.toggle('is-active', b === btn));
      if (scenes[key].complete && scenes[key].naturalWidth) bakeScene(scenes[key]);
    });
  });

  // Dissolve particles along the laser seam
  const dissolveParticles = [];
  function spawnDissolve(x) {
    if (prefersReduced || dissolveParticles.length > 96) return;
    for (let i = 0; i < 3; i++) {
      dissolveParticles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: Math.random() * (H - 56),
        vx: (Math.random() - 0.15) * 2.4,
        vy: (Math.random() - 0.5) * 1.6,
        life: 1,
        r: 1 + Math.random() * 2.3
      });
    }
  }

  let splitPos = 0.52;
  let lastSplit = splitPos;
  let smoothVelocity = 0;
  let autoScan = false;
  let dragging = false;
  let scanPhase = 0;
  let startClock = performance.now();

  function updateSplit(pct) {
    splitPos = Math.max(0.05, Math.min(0.95, pct));
    const delta = splitPos - lastSplit;
    if (Math.abs(delta) > 0.0015) spawnDissolve(splitPos * W);
    smoothVelocity = smoothVelocity * 0.84 + delta * 0.45;
    lastSplit = splitPos;
    splitLine.style.left = `${(splitPos * 100).toFixed(2)}%`;
    splitLine.setAttribute('aria-valuenow', String(Math.round(splitPos * 100)));
  }

  function renderImageStage(now) {
    const elapsed = (now - startClock) * 0.001;
    // Decay velocity cleanly when paused/still
    smoothVelocity *= 0.94;

    if (glState) {
      gl.viewport(0, 0, W, H);
      gl.uniform1f(glState.uSplit, splitPos);
      gl.uniform1f(glState.uVelocity, smoothVelocity);
      gl.uniform1f(glState.uTime, elapsed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (fallback2D) {
      const cutX = splitPos * W;
      fallback2D.clearRect(0, 0, W, H);
      fallback2D.save(); fallback2D.beginPath(); fallback2D.rect(0, 0, cutX, H); fallback2D.clip();
      fallback2D.drawImage(markedBuffer, 0, 0); fallback2D.restore();
      fallback2D.save(); fallback2D.beginPath(); fallback2D.rect(cutX, 0, W - cutX, H); fallback2D.clip();
      fallback2D.drawImage(cleanBuffer, 0, 0); fallback2D.restore();
    }

    // Dissolve particles & sparkle target ring on overlay canvas
    pCtx.clearRect(0, 0, W, H);
    pCtx.save();
    pCtx.strokeStyle = 'rgba(255, 77, 90, 0.72)';
    pCtx.setLineDash([5, 5]);
    pCtx.lineWidth = 1.6;
    pCtx.beginPath();
    pCtx.arc(sparkleX, sparkleY, 58, 0, Math.PI * 2);
    pCtx.stroke();
    pCtx.restore();

    for (let i = dissolveParticles.length - 1; i >= 0; i--) {
      const pt = dissolveParticles[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.life -= 0.032;
      if (pt.life <= 0) { dissolveParticles.splice(i, 1); continue; }
      pCtx.beginPath();
      pCtx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      pCtx.fillStyle = pt.life > 0.5
        ? `rgba(255, 255, 255, ${pt.life * 0.9})`
        : `rgba(255, 77, 90, ${pt.life * 0.9})`;
      pCtx.fill();
    }

    // 4x Optical Loupe
    const lw = loupeCanvas.width, lh = loupeCanvas.height;
    lCtx.clearRect(0, 0, lw, lh);
    const s = 112;
    const sx = sparkleX - s / 2, sy = sparkleY - s / 2;
    lCtx.drawImage(markedBuffer, sx, sy, s * 0.5, s, 0, 0, lw * 0.5, lh);
    lCtx.drawImage(cleanBuffer, sx + s * 0.5, sy, s * 0.5, s, lw * 0.5, 0, lw * 0.5, lh);
    lCtx.strokeStyle = '#ff4d5a';
    lCtx.lineWidth = 2;
    lCtx.beginPath(); lCtx.moveTo(lw / 2, 0); lCtx.lineTo(lw / 2, lh); lCtx.stroke();

    loupeAlpha.textContent = 'SYNTHETIC SAMPLE';
  }

  const imageStage = document.getElementById('image-stage');
  function setFromEvent(e) {
    if (e.target.closest('.scene-switcher')) return;
    const rect = imageStage.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    updateSplit((clientX - rect.left) / rect.width);
  }
  imageStage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.scene-switcher')) return;
    dragging = true;
    autoScan = false;
    autoScanBtn.classList.remove('is-active');
    autoScanBtn.setAttribute('aria-pressed', 'false');
    setFromEvent(e);
  });
  window.addEventListener('pointermove', (e) => { if (dragging) setFromEvent(e); });
  window.addEventListener('pointerup', () => { dragging = false; });

  splitLine.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); autoScan = false; autoScanBtn.setAttribute('aria-pressed','false');autoScanBtn.classList.remove('is-active');updateSplit(splitPos - 0.04); }
    if (e.key === 'ArrowRight') { e.preventDefault(); autoScan = false; autoScanBtn.setAttribute('aria-pressed','false');autoScanBtn.classList.remove('is-active');updateSplit(splitPos + 0.04); }
  });

  autoScanBtn.addEventListener('click', () => {
    autoScan = !autoScan;
    autoScanBtn.classList.toggle('is-active', autoScan);
    autoScanBtn.setAttribute('aria-pressed', String(autoScan));
  });

  /* ----------------------------------------
     5. CINEMATIC VIDEO OPTICAL-FLOW STAGE
  ---------------------------------------- */
  const videoCanvas = document.getElementById('video-demo-canvas');
  const vCtx = videoCanvas.getContext('2d');
  const frameCounter = document.getElementById('video-frame-counter');
  const filmProgress = document.getElementById('filmstrip-progress');
  const vidPlayBtn = document.getElementById('vid-play-btn');
  const filmTrack = document.getElementById('filmstrip-track');

  let vidPlaying = !prefersReduced;
  let vidTime = 0;

  vidPlayBtn.addEventListener('click', () => {
    vidPlaying = !vidPlaying;
    vidPlayBtn.textContent = vidPlaying ? '❚❚' : '▶';
  });
  filmTrack.addEventListener('pointerdown', (e) => {
    const r = filmTrack.getBoundingClientRect();
    vidTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 10;
  });

  function renderVideoStage(t) {
    vCtx.clearRect(0, 0, W, H);
    if (scenes.neon.complete && scenes.neon.naturalWidth) {
      drawCover(vCtx, scenes.neon, W, H, 1.12, Math.sin(t * 0.45) * 32, Math.cos(t * 0.35) * 14);
    }
    const mx = 680 + Math.sin(t * 0.95) * 120;
    const my = 385 + Math.cos(t * 0.72) * 44;
    drawSparkle(vCtx, mx, my, 24, 0.2);

    vCtx.save();
    const box = 82;
    vCtx.strokeStyle = '#ff4d5a';
    vCtx.lineWidth = 2;
    vCtx.strokeRect(mx - box / 2, my - box / 2, box, box);
    vCtx.fillStyle = 'rgba(255, 77, 90, 0.14)';
    vCtx.fillRect(mx - box / 2, my - box / 2, box, box);
    vCtx.fillStyle = '#fff';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => {
      vCtx.beginPath();
      vCtx.arc(mx + dx * (box / 2), my + dy * (box / 2), 3.2, 0, Math.PI * 2);
      vCtx.fill();
    });
    vCtx.fillStyle = '#ff4d5a';
    vCtx.fillRect(mx - box / 2, my - box / 2 - 20, 122, 18);
    vCtx.fillStyle = '#fff';
    vCtx.font = '600 10px "JetBrains Mono", monospace';
    vCtx.fillText('SIMULATED TRACK', mx - box / 2 + 7, my - box / 2 - 7);
    vCtx.restore();

    const frame = (Math.floor(t * 24) % 240) + 1;
    frameCounter.textContent = `FRAME ${String(frame).padStart(3, '0')} / 240`;
    filmProgress.style.width = `${((frame / 240) * 100).toFixed(1)}%`;
  }

  /* ----------------------------------------
     6. METADATA SCRUB ANIMATION
  ---------------------------------------- */
  const metaItems = Array.from(document.querySelectorAll('#meta-list .meta-item:not(.keep)'));
  const metaRemaining = document.getElementById('meta-remaining');
  let metaTimers = [];

  function runMetadataScrub() {
    metaTimers.forEach(clearTimeout); metaTimers = [];
    metaItems.forEach(el => {
      el.classList.remove('is-cleaned');
      el.querySelector('.meta-state').textContent = 'SCRUBBING';
    });
    metaRemaining.textContent = `${metaItems.length} example fields`;
    metaItems.forEach((el, idx) => {
      metaTimers.push(setTimeout(() => {
        el.classList.add('is-cleaned');
        el.querySelector('.meta-state').textContent = 'REMOVED';
        const left = metaItems.length - (idx + 1);
        metaRemaining.textContent = left > 0
          ? `${left} ${left === 1 ? 'field' : 'fields'} remaining`
          : 'Illustration complete';
      }, 420 + idx * 500));
    });
  }
  document.getElementById('meta-replay-btn').addEventListener('click', runMetadataScrub);if(activeMode==='metadata')runMetadataScrub();

  /* Main animation loop */
  let stageVisible=true,lastFrame=0;
  new IntersectionObserver(entries=>{stageVisible=entries[0].isIntersecting},{threshold:0.01}).observe(document.getElementById('demo-stage-shell'));
  function tick(now) {
    if(document.hidden || !stageVisible || now-lastFrame<40){requestAnimationFrame(tick);return;}lastFrame=now;
    if (autoScan && activeMode === 'image' && !prefersReduced) {
      scanPhase += 0.011;
      updateSplit(0.56 + Math.sin(scanPhase) * 0.36);
    }
    if (activeMode === 'image') renderImageStage(now);
    else if (activeMode === 'video') {
      if (vidPlaying && !prefersReduced) vidTime += 0.022;
      renderVideoStage(vidTime);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  /* ----------------------------------------
     7. INTERACTIVE 3D TILT CARDS (Spring Lerp)
  ---------------------------------------- */
  if (!prefersReduced && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    const tiltCards = Array.from(document.querySelectorAll('.tilt-card')).map(el => ({
      el,
      max: Number(el.dataset.tiltMax || 6),
      tx: 0, ty: 0,
      cx: 0, cy: 0
    }));

    tiltCards.forEach(card => {
      card.el.addEventListener('pointermove', (e) => {
        if (dragging) return;
        const r = card.el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.tx = (0.5 - py) * 2 * card.max;
        card.ty = (px - 0.5) * 2 * card.max;
        card.el.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
        card.el.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
        card.el.style.setProperty('--glare-opacity', '1');
      });
      card.el.addEventListener('pointerleave', () => {
        card.tx = 0; card.ty = 0;
        card.el.style.setProperty('--glare-opacity', '0');
      });
    });

    function animateTilts() {
      if(document.hidden){requestAnimationFrame(animateTilts);return;}
      for (const c of tiltCards) {
        c.cx += (c.tx - c.cx) * 0.14;
        c.cy += (c.ty - c.cy) * 0.14;
        if (Math.abs(c.cx) > 0.01 || Math.abs(c.cy) > 0.01) {
          c.el.style.transform = `perspective(1000px) rotateX(${c.cx.toFixed(2)}deg) rotateY(${c.cy.toFixed(2)}deg)`;
        } else if (c.tx === 0 && c.ty === 0) {
          c.el.style.transform = '';
        }
      }
      requestAnimationFrame(animateTilts);
    }
    requestAnimationFrame(animateTilts);
  }

  /* ----------------------------------------
     8. SCROLL REVEALS, COUNTERS & PERF BARS
  ---------------------------------------- */
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in-view');

      entry.target.querySelectorAll('.counter').forEach(counter => {
        if (counter.dataset.done) return;
        counter.dataset.done = '1';
        const target = Number(counter.dataset.target);
        const suffix = counter.dataset.suffix || '';
        const start = performance.now();
        function step(now) {
          const p = Math.min(1, (now - start) / 1050);
          counter.textContent = `${Math.round(target * (1 - Math.pow(1 - p, 3)))}${suffix}`;
          if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });

      entry.target.querySelectorAll('.perf-fill').forEach(bar => {
        bar.style.width = `${bar.dataset.width}%`;
      });
    });
  }, { threshold: 0.14 });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

  /* ----------------------------------------
     9. SPOTLIGHT GLOW + MAGNETIC CTA
  ---------------------------------------- */
  document.querySelectorAll('.spotlight-card').forEach(card => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  if (!prefersReduced) {
    document.querySelectorAll('.magnetic').forEach(btn => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.transform = `translate(${(e.clientX - (r.left + r.width / 2)) * 0.15}px, ${(e.clientY - (r.top + r.height / 2)) * 0.15}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });
  }

  /* ----------------------------------------
     10. SMOOTH FAQ ACCORDION
  ---------------------------------------- */
  document.querySelectorAll('.faq-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const willOpen = !item.classList.contains('is-open');
      document.querySelectorAll('.faq-item.is-open').forEach(open => {
        open.classList.remove('is-open');
        open.querySelector('.faq-trigger').setAttribute('aria-expanded', 'false');
      });
      item.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });
  });
})();
