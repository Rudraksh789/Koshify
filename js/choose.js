(() => {
  'use strict';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
  const easeInCubic = (t) => Math.pow(clamp01(t), 3);
  const easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const x = clamp01(t) - 1;
    return 1 + c3 * x * x * x + c1 * x * x;
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const prefersReducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const SUB_TEXT = 'choose Koshify?';
  const ONLY_TEXT = 'Only 15 minutes';
  const EVERY_TEXT = 'every day';
  const KOSH_TEXT = 'An AI agent built to solve every doubt';
  const KOSH_ACCENT_START = KOSH_TEXT.indexOf('AI agent');
  const KOSH_ACCENT_END = KOSH_ACCENT_START + 'AI agent'.length;

  let shards = [];
  let onlyWindChars = [];
  let everyWindChars = [];
  let koshWindChars = [];
  let introDone = false;

  function seeded(idx, salt) {
    const x = Math.sin((idx + 1) * 12.9898 + salt * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function buildShatterShards() {
    const whyWord = document.getElementById('why-word');
    const typedEl = document.getElementById('choose-typed');
    const caretEl = document.getElementById('choose-caret');
    if (!whyWord || !typedEl) return;

    if (caretEl) caretEl.classList.add('is-hidden');
    shards = [];
    let globalIdx = 0;

    function splitIntoShards(el, text, isWhy) {
      const frag = document.createDocumentFragment();
      for (const ch of text) {
        const span = document.createElement('span');
        span.className = 'shatter-shard';
        span.textContent = ch === ' ' ? '\u00A0' : ch;
        frag.appendChild(span);

        const r1 = seeded(globalIdx, 1);
        const r2 = seeded(globalIdx, 2);
        const r3 = seeded(globalIdx, 3);
        const r4 = seeded(globalIdx, 4);
        const dir = r1 > 0.5 ? 1 : -1;
        shards.push({
          el: span,
          forceX: dir * (isWhy ? 140 + r2 * 260 : 80 + r2 * 220),
          forceY: (isWhy ? 380 : 320) + r3 * 420,
          rotX: (r2 - 0.5) * 180,
          rotY: (r3 - 0.5) * 200,
          rotZ: (r4 - 0.5) * 240
        });
        globalIdx++;
      }
      el.textContent = '';
      el.appendChild(frag);
    }

    splitIntoShards(whyWord, 'WHY', true);
    splitIntoShards(typedEl, SUB_TEXT, false);
  }

  function buildPersistentWindChars(container, text, className, accentRange = null) {
    if (!container) return [];
    const frag = document.createDocumentFragment();
    const list = [];
    const len = text.length;

    for (let i = 0; i < len; i++) {
      const ch = text[i];
      const span = document.createElement('span');
      span.className = className;
      if (accentRange && i >= accentRange[0] && i < accentRange[1]) {
        span.classList.add('is-accent');
      }
      span.textContent = ch === ' ' ? '\u00A0' : ch;
      frag.appendChild(span);

      const r1 = seeded(i, 11);
      const r2 = seeded(i, 17);
      const r3 = seeded(i, 23);

      list.push({
        el: span,
        idx: i,
        len,
        driftVW: 70 + r1 * 50,
        waveAmp: 12 + r2 * 30,
        waveDir: i % 2 === 0 ? -1 : 1,
        wavePhase: r3 * Math.PI * 2,
        rotDeg: 10 + r2 * 22,
        skewDeg: 8 + r1 * 12
      });
    }

    container.textContent = '';
    container.appendChild(frag);
    return list;
  }

  function buildClockTicks() {
    const ticksGroup = document.getElementById('clock-ticks');
    if (!ticksGroup) return;
    let html = '';
    const cx = 130;
    const cy = 156;
    for (let i = 0; i < 60; i++) {
      const isHour = i % 5 === 0;
      const angle = (i * 6 * Math.PI) / 180;
      const rOuter = 104;
      const rInner = isHour ? 92 : 98;
      const x1 = (cx + Math.sin(angle) * rInner).toFixed(1);
      const y1 = (cy - Math.cos(angle) * rInner).toFixed(1);
      const x2 = (cx + Math.sin(angle) * rOuter).toFixed(1);
      const y2 = (cy - Math.cos(angle) * rOuter).toFixed(1);
      const stroke = isHour ? 'rgba(248, 247, 244, 0.78)' : 'rgba(248, 247, 244, 0.24)';
      const width = isHour ? '2.6' : '1.2';
      html += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" />`;
    }
    ticksGroup.innerHTML = html;
  }

  // ================= 2D WEBGL 60,000-PARTICLE "KoshAI" DUST ENGINE =================
  // Zero-dependency GPU WebGL point cloud:
  // - 60,000 flat 2D particles forming edge-to-edge "KoshAI"
  // - Fixed orientation (never tilts with cursor)
  // - Smooth localized cursor deformation with a generous radius
  function createKoshParticleField(canvas) {
    if (!canvas || prefersReducedMotion) {
      return { resize() {}, setActive() {}, setPointer() {}, clearPointer() {}, setWind() {} };
    }

    const PARTICLE_COUNT = 60000;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    }) || canvas.getContext('experimental-webgl', { alpha: true, antialias: false, depth: false });

    if (!gl) {
      return createFallback2DField(canvas);
    }

    const VERT_SRC = `
      precision highp float;

      attribute vec3 aHome;
      attribute vec3 aSeed;
      attribute vec3 aColor;
      attribute float aSize;

      uniform float uTime;
      uniform float uAttract;
      uniform float uWind;
      uniform vec2 uMouse;
      uniform float uAspect;
      uniform float uDpr;
      uniform float uTiltX;
      uniform float uTiltY;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // Gentle floating dust micro-drift on the flat 2D letters
        float driftPhase = aSeed.x * 6.28318 + aSeed.y * 12.56637;
        vec2 p = aHome.xy;
        p.x += sin(uTime * 0.9 + driftPhase) * 0.0020;
        p.y += cos(uTime * 0.75 + driftPhase * 1.3) * 0.0024;

        // Localized cursor deformation with a larger radius (particles outside stay in crisp 2D KoshAI)
        vec2 cursorWorld = vec2(uMouse.x * uAspect, uMouse.y);
        vec2 toCursor = cursorWorld - p;
        float dist = length(toCursor);
        float deformRadius = 0.88;
        float influence = (1.0 - smoothstep(0.0, deformRadius, dist)) * uAttract * (1.0 - smoothstep(0.0, 0.25, uWind));

        float swirlSpeed = 1.6 + aSeed.z * 2.2;
        float angle = aSeed.y * 6.28318 + uTime * swirlSpeed;
        float jitterR = (0.015 + aSeed.z * 0.060) * influence;
        vec2 dir = dist > 0.0001 ? toCursor / dist : vec2(0.0);
        vec2 perp = vec2(-dir.y, dir.x);

        // Pull toward cursor + subtle organic swirl inside the deformation radius
        float pull = influence * influence * 0.72;
        p += dir * dist * pull + perp * sin(angle) * jitterR * 1.4;
        p.x += cos(angle) * jitterR * 0.6;
        p.y += sin(angle * 1.15) * jitterR * 0.6;

        // Left -> Right wind blowaway: particles peel off progressively like dust caught in a gust
        float normX = clamp((aHome.x / max(0.001, uAspect * 0.96) + 1.0) * 0.5, 0.0, 1.0);
        float windDelay = normX * 0.36 + aSeed.x * 0.16;
        float windLocal = clamp((uWind - windDelay) / max(0.001, 1.0 - windDelay * 0.78), 0.0, 1.0);
        float windEase = windLocal * windLocal * (1.35 - 0.35 * windLocal);
        if (windLocal > 0.0001) {
          float speedMult = 1.0 + aSeed.y * 1.65;
          p.x += windEase * uAspect * 2.35 * speedMult;
          float gustWave = sin(windLocal * 7.5 + aSeed.z * 12.56637) * (0.08 + aSeed.y * 0.24);
          float lift = (aSeed.x - 0.42) * 0.58 * windEase;
          p.y += gustWave * windEase + lift;
          // Fine turbulent scatter as dust rides the wind
          p.x += cos(angle * 1.6 + windLocal * 6.0) * 0.055 * windEase;
          p.y += sin(angle * 1.8 + windLocal * 6.0) * 0.045 * windEase;
        }

        // Clean flat 2D orthographic mapping (no 3D tilt or perspective)
        gl_Position = vec4(p.x / uAspect, p.y, 0.0, 1.0);

        gl_PointSize = clamp((aSize * (1.0 + influence * 0.25 + windEase * 0.35)) * uDpr, 1.2, 5.2);

        vColor = aColor * (1.0 + influence * 0.28 + windEase * 0.22);
        float baseAlpha = mix(0.68, 0.56, influence * 0.5);
        vAlpha = baseAlpha * clamp(1.0 - windLocal * 1.18, 0.0, 1.0);
      }
    `;

    const FRAG_SRC = `
      precision mediump float;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d2 = dot(uv, uv);
        if (d2 > 0.25) discard;
        // Bright glowing dust core with soft feather
        float core = exp(-d2 * 16.0);
        float rim = smoothstep(0.25, 0.02, d2) * 0.55;
        float strength = clamp(core + rim, 0.0, 1.0);
        gl_FragColor = vec4(vColor, vAlpha * strength);
      }
    `;

    function compileShader(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('[KoshAI Particle Shader]', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      return createFallback2DField(canvas);
    }

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('[KoshAI Particle Program]', gl.getProgramInfoLog(program));
      return createFallback2DField(canvas);
    }

    gl.useProgram(program);

    const aHomeLoc = gl.getAttribLocation(program, 'aHome');
    const aSeedLoc = gl.getAttribLocation(program, 'aSeed');
    const aColorLoc = gl.getAttribLocation(program, 'aColor');
    const aSizeLoc = gl.getAttribLocation(program, 'aSize');

    const uTimeLoc = gl.getUniformLocation(program, 'uTime');
    const uAttractLoc = gl.getUniformLocation(program, 'uAttract');
    const uWindLoc = gl.getUniformLocation(program, 'uWind');
    const uMouseLoc = gl.getUniformLocation(program, 'uMouse');
    const uAspectLoc = gl.getUniformLocation(program, 'uAspect');
    const uDprLoc = gl.getUniformLocation(program, 'uDpr');
    const uTiltXLoc = gl.getUniformLocation(program, 'uTiltX');
    const uTiltYLoc = gl.getUniformLocation(program, 'uTiltY');

    const homeBuf = gl.createBuffer();
    const seedBuf = gl.createBuffer();
    const colorBuf = gl.createBuffer();
    const sizeBuf = gl.createBuffer();

    // Brighter luminous palette (normalized RGB)
    const FACE_COLORS = [
      [0.44, 1.00, 0.79], // bright emerald mint
      [1.00, 0.87, 0.34], // bright warm gold
      [1.00, 0.99, 0.95], // luminous parchment white
      [0.28, 0.92, 0.84]  // bright aqua teal
    ];
    const SIDE_COLORS = [
      [0.16, 0.76, 0.62], // vivid deep emerald side wall
      [0.92, 0.66, 0.18], // warm metallic gold bevel
      [0.22, 0.68, 0.64]  // bright slate-teal extrusion
    ];

    let w = 0;
    let h = 0;
    let dpr = 1;
    let aspect = 1;
    let actualCount = 0;

    let mouseNdcX = 0;
    let mouseNdcY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let lastMoveTime = 0;
    let pointerActive = false;
    let attract = 0;
    let windAmount = 0;
    let fieldActive = false;
    let loopRaf = null;
    let lastFrameTime = performance.now();
    let elapsedTime = 0;

    function buildGeometry() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(320, Math.round(window.innerWidth));
      h = Math.max(240, Math.round(window.innerHeight));
      aspect = w / h;

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);

      // Rasterize crisp edge-to-edge "KoshAI" on an offscreen canvas
      const offW = Math.min(960, Math.max(480, Math.round(w * 0.75)));
      const offH = Math.max(260, Math.round(offW / aspect));
      const off = document.createElement('canvas');
      off.width = offW;
      off.height = offH;
      const octx = off.getContext('2d');
      octx.clearRect(0, 0, offW, offH);

      let fontSize = Math.round(offW * 0.34);
      octx.font = `700 ${fontSize}px "Bebas Neue", "Plus Jakarta Sans", sans-serif`;
      const measured = octx.measureText('KoshAI').width || 1;
      fontSize = Math.floor(fontSize * ((offW * 0.90) / measured));
      fontSize = Math.min(fontSize, Math.round(offH * 0.76));

      octx.font = `700 ${fontSize}px "Bebas Neue", "Plus Jakarta Sans", sans-serif`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillStyle = '#FFFFFF';
      octx.fillText('KoshAI', offW / 2, offH / 2 + fontSize * 0.03);

      const pixels = octx.getImageData(0, 0, offW, offH).data;
      const allPts = [];
      for (let y = 1; y < offH - 1; y++) {
        const row = y * offW;
        for (let x = 1; x < offW - 1; x++) {
          if (pixels[(row + x) * 4 + 3] > 128) {
            allPts.push(x, y);
          }
        }
      }

      const totalPts = allPts.length >> 1;
      if (totalPts === 0) return;

      actualCount = PARTICLE_COUNT;
      const homes = new Float32Array(actualCount * 3);
      const seeds = new Float32Array(actualCount * 3);
      const colors = new Float32Array(actualCount * 3);
      const sizes = new Float32Array(actualCount);

      const scaleX = aspect * 0.96;
      const scaleY = 0.96;

      for (let i = 0; i < actualCount; i++) {
        const o3 = i * 3;
        const pick = Math.floor(Math.random() * totalPts) * 2;
        const px = allPts[pick] + (Math.random() - 0.5) * 1.4;
        const py = allPts[pick + 1] + (Math.random() - 0.5) * 1.4;
        const col = FACE_COLORS[i % FACE_COLORS.length];

        // Flat 2D coordinates (z = 0)
        homes[o3] = ((px / offW) * 2 - 1) * scaleX;
        homes[o3 + 1] = (1 - (py / offH) * 2) * scaleY;
        homes[o3 + 2] = 0;

        seeds[o3] = Math.random();
        seeds[o3 + 1] = Math.random();
        seeds[o3 + 2] = Math.random();

        colors[o3] = col[0];
        colors[o3 + 1] = col[1];
        colors[o3 + 2] = col[2];

        sizes[i] = 1.45 + Math.random() * 1.55;
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, homeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, homes, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aHomeLoc);
      gl.vertexAttribPointer(aHomeLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
      gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aSeedLoc);
      gl.vertexAttribPointer(aSeedLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
      gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aColorLoc);
      gl.vertexAttribPointer(aColorLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, sizes, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aSizeLoc);
      gl.vertexAttribPointer(aSizeLoc, 1, gl.FLOAT, false, 0, 0);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.clearColor(0, 0, 0, 0);

      renderFrame(0.016);
    }

    function renderFrame(dt) {
      if (actualCount === 0) return;
      elapsedTime += dt;

      const now = performance.now();
      const interacting = pointerActive && (now - lastMoveTime) < 1050;
      const targetAttract = interacting ? 1.0 : 0.0;

      // Fast smooth pull when cursor moves; silky spring-back when cursor stops
      const attractRate = targetAttract > attract ? 5.2 : 2.3;
      attract = lerp(attract, targetAttract, 1 - Math.exp(-attractRate * dt));

      const mouseRate = 1 - Math.exp(-10.0 * dt);
      smoothMouseX = lerp(smoothMouseX, mouseNdcX, mouseRate);
      smoothMouseY = lerp(smoothMouseY, mouseNdcY, mouseRate);

      // Keep the 3D word orientation fixed (no cursor-following tilt)
      const tiltY = 0;
      const tiltX = 0;

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);

      gl.uniform1f(uTimeLoc, elapsedTime);
      gl.uniform1f(uAttractLoc, attract);
      gl.uniform1f(uWindLoc, windAmount);
      gl.uniform2f(uMouseLoc, smoothMouseX, smoothMouseY);
      gl.uniform1f(uAspectLoc, aspect);
      gl.uniform1f(uDprLoc, dpr);
      gl.uniform1f(uTiltXLoc, tiltX);
      gl.uniform1f(uTiltYLoc, tiltY);

      gl.drawArrays(gl.POINTS, 0, actualCount);
    }

    function tick(now) {
      if (!fieldActive) {
        loopRaf = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) * 0.001));
      lastFrameTime = now;
      renderFrame(dt);
      loopRaf = requestAnimationFrame(tick);
    }

    buildGeometry();

    return {
      resize() {
        buildGeometry();
      },
      setActive(on) {
        if (fieldActive === on) return;
        fieldActive = on;
        if (on && !loopRaf) {
          lastFrameTime = performance.now();
          loopRaf = requestAnimationFrame(tick);
        }
      },
      setPointer(clientX, clientY) {
        mouseNdcX = (clientX / Math.max(1, w)) * 2 - 1;
        mouseNdcY = 1 - (clientY / Math.max(1, h)) * 2;
        pointerActive = true;
        lastMoveTime = performance.now();
      },
      clearPointer() {
        pointerActive = false;
      },
      setWind(p) {
        windAmount = clamp01(p);
      }
    };
  }

  // Lightweight 2D fallback only if WebGL is unavailable on very old browsers
  function createFallback2DField(canvas) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return { resize() {}, setActive() {}, setPointer() {}, clearPointer() {}, setWind() {} };
    let w = 0;
    let h = 0;
    function draw() {
      w = Math.max(320, Math.round(window.innerWidth));
      h = Math.max(240, Math.round(window.innerHeight));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      let fontSize = Math.round(w * 0.34);
      ctx.font = `700 ${fontSize}px "Bebas Neue", "Plus Jakarta Sans", sans-serif`;
      const measured = ctx.measureText('KoshAI').width || 1;
      fontSize = Math.min(Math.floor(fontSize * ((w * 0.90) / measured)), Math.round(h * 0.76));
      ctx.font = `700 ${fontSize}px "Bebas Neue", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(110, 231, 183, 0.35)';
      ctx.fillText('KoshAI', w / 2, h / 2 + fontSize * 0.03);
    }
    draw();
    return { resize: draw, setActive() {}, setPointer() {}, clearPointer() {}, setWind() {} };
  }

  // ================= 1. OPENING INTRO =================
  async function runOpening() {
    const whyWord = document.getElementById('why-word');
    const whyWrap = document.getElementById('why-wrap');
    const typedEl = document.getElementById('choose-typed');
    const caretEl = document.getElementById('choose-caret');
    const scrollCue = document.getElementById('scroll-cue');
    const splitNav = document.getElementById('split-nav');

    let finished = false;
    function unlock() {
      if (finished) return;
      finished = true;
      whyWord?.classList.add('is-in');
      whyWrap?.classList.add('is-lifted');
      if (typedEl) typedEl.textContent = SUB_TEXT;
      caretEl?.classList.add('is-hidden');
      splitNav?.classList.add('is-active');
      scrollCue?.classList.add('is-visible');
      buildShatterShards();
      introDone = true;
      document.body.classList.remove('is-locked');
      document.body.classList.add('is-unlocked');
    }

    const failsafe = setTimeout(unlock, 4200);
    try { await Promise.race([document.fonts.ready, wait(1000)]); } catch (_) {}

    await wait(120);
    whyWord?.classList.add('is-in');
    await wait(680);
    whyWrap?.classList.add('is-lifted');
    await wait(440);

    caretEl?.classList.add('is-active');
    for (let i = 1; i <= SUB_TEXT.length; i++) {
      if (finished) return;
      if (typedEl) typedEl.textContent = SUB_TEXT.slice(0, i);
      await wait(46);
    }

    await wait(260);
    clearTimeout(failsafe);
    unlock();
  }

  // ================= 2. 60FPS SCROLL ENGINE (1550vh, FULLY REVERSIBLE, ZERO BLUR LAG) =================
  function initScrollStory() {
    const track = document.getElementById('choose-track');
    const heroStage = document.getElementById('hero-stage');
    const scrollCue = document.getElementById('scroll-cue');

    const clockStage = document.getElementById('clock-stage');
    const clockWrap = document.getElementById('clock-wrap');
    const clockSector = document.getElementById('clock-sector');
    const clockArc = document.getElementById('clock-arc');
    const minuteHand = document.getElementById('minute-hand');
    const hourHand = document.getElementById('hour-hand');
    const plunger = document.getElementById('stopwatch-plunger');

    const onlyTyped = document.getElementById('only-typed');
    const onlyCaret = document.getElementById('only-caret');
    const everydayLine = document.getElementById('everyday-line');

    const windStreaksWrap = document.getElementById('wind-streaks');
    const windStreakEls = windStreaksWrap ? Array.from(windStreaksWrap.querySelectorAll('.wind-streak')) : [];

    const koshStage = document.getElementById('kosh-stage');
    const koshCanvas = document.getElementById('kosh-particle-canvas');
    const koshAvatarWrap = document.getElementById('kosh-avatar-wrap');
    const koshVideo = document.getElementById('kosh-avatar-video');
    const koshCaption = document.getElementById('kosh-caption');

    // Stage 4: Open Notebook + Pen + Bending Pages
    const nbStage = document.getElementById('notebook-stage');
    const nbScene = document.getElementById('nb-scene');
    const nbBook = document.getElementById('nb-book');
    const nbSheet1 = document.getElementById('nb-sheet-1');
    const nbSheet2 = document.getElementById('nb-sheet-2');
    const nbShadow1 = document.getElementById('nb-shadow-1');
    const nbBackShadow1 = document.getElementById('nb-back-shadow-1');
    const nbShadow2 = document.getElementById('nb-shadow-2');
    const nbBackShadow2 = document.getElementById('nb-back-shadow-2');
    const nbPen = document.getElementById('nb-pen');
    const nbPenShadow = document.getElementById('nb-pen-shadow');

    // Cache handwriting SVG clip rects & guide path lengths ONCE (zero layout thrashing in render)
    function cachePageLines(svgId, rectPrefix) {
      const svg = document.getElementById(svgId);
      if (!svg) return [];
      const paths = Array.from(svg.querySelectorAll('.nb-guide'));
      const lines = paths.map((path, idx) => {
        const len = Math.max(1, path.getTotalLength());
        const startPt = path.getPointAtLength(0);
        const endPt = path.getPointAtLength(len);
        const rect = document.getElementById(`${rectPrefix}-${idx}`);
        return {
          path,
          rect,
          len,
          startX: startPt.x,
          endX: endPt.x,
          y: startPt.y,
          weight: len
        };
      });
      const totalLen = lines.reduce((sum, l) => sum + l.weight, 0) || 1;
      let acc = 0;
      for (const l of lines) {
        l.t0 = acc / totalLen;
        acc += l.weight;
        l.t1 = acc / totalLen;
      }
      return lines;
    }

    const nb1Lines = cachePageLines('nb-hw-1', 'nb1-rect');
    const nb2Lines = cachePageLines('nb-hw-2', 'nb2-rect');

    onlyWindChars = buildPersistentWindChars(onlyTyped, ONLY_TEXT, 'wind-char');
    everyWindChars = buildPersistentWindChars(everydayLine, EVERY_TEXT, 'wind-char');
    koshWindChars = buildPersistentWindChars(koshCaption, KOSH_TEXT, 'kosh-wind-char', [KOSH_ACCENT_START, KOSH_ACCENT_END]);

    const particleField = createKoshParticleField(koshCanvas);

    // Track mouse smoothly on window so dust particles react in Stage 3
    window.addEventListener('pointermove', (e) => {
      particleField.setPointer(e.clientX, e.clientY);
    }, { passive: true });
    document.addEventListener('pointerleave', () => {
      particleField.clearPointer();
    }, { passive: true });
    window.addEventListener('blur', () => {
      particleField.clearPointer();
    }, { passive: true });

    // Rebuild once Bebas Neue finishes loading so letters use the exact condensed display font
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        particleField.resize();
      }).catch(() => {});
    }

    const ARC_CIRCUMFERENCE = 590.62;
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let isMobile = vw <= 820;
    let trackScrollable = track ? Math.max(1, track.offsetHeight - vh) : 1;
    let clockCenterDx = 0;
    let nbWidth = 760;
    let nbHeight = 513;

    let tgtP = 0;
    let curP = 0;
    let rafId = null;
    let lastTime = 0;
    let koshVideoPlaying = false;

    function measureNotebook() {
      if (!nbBook) return;
      nbWidth = nbBook.offsetWidth || 760;
      nbHeight = nbBook.offsetHeight || 513;
    }

    function computeClockCenterOffset() {
      if (!clockWrap) return;
      if (isMobile) {
        clockCenterDx = 0;
        return;
      }
      const prev = clockWrap.style.transform;
      clockWrap.style.transform = 'none';
      const r = clockWrap.getBoundingClientRect();
      clockCenterDx = vw / 2 - (r.left + r.width / 2);
      clockWrap.style.transform = prev;
    }

    function updateMetrics() {
      vw = window.innerWidth;
      vh = window.innerHeight;
      isMobile = vw <= 820;
      trackScrollable = track ? Math.max(1, track.offsetHeight - vh) : 1;
      computeClockCenterOffset();
      measureNotebook();
      particleField.resize();
      onScroll();
    }
    computeClockCenterOffset();
    measureNotebook();

    function onScroll() {
      if (!track) return;
      const top = track.getBoundingClientRect().top;
      tgtP = clamp01(-top / trackScrollable);
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(render);
      }
    }

    function applyWindStreaks(progress, dir) {
      if (!windStreaksWrap || prefersReducedMotion) return;
      if (progress <= 0.002 || progress >= 0.998) {
        windStreaksWrap.style.opacity = '0';
        return;
      }
      windStreaksWrap.style.opacity = Math.sin(progress * Math.PI).toFixed(3);
      for (let i = 0; i < windStreakEls.length; i++) {
        const el = windStreakEls[i];
        const delay = i * 0.08;
        const local = clamp01((progress - delay) / (1 - delay * 0.7));
        const xVW = dir < 0 ? lerp(110, -65, local) : lerp(-65, 110, local);
        el.style.transform = `translate3d(${xVW.toFixed(1)}vw, 0, 0)`;
        el.style.opacity = Math.sin(local * Math.PI).toFixed(3);
      }
    }

    // Reveal handwriting lines cleanly via clip rects & return active nib position in SVG (320x420) space
    function updatePageWriting(lines, progress) {
      let activeX = 44;
      let activeY = 160;
      let writing = false;
      let liftOffset = 0;

      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        const local = clamp01((progress - l.t0) / Math.max(0.0001, l.t1 - l.t0));
        if (l.rect) {
          const clipW = local <= 0.001 ? 0 : Math.max(0, (l.endX - l.startX + 18) * local);
          l.rect.setAttribute('width', clipW.toFixed(1));
        }
        if (progress >= l.t0 && progress <= l.t1 && progress > 0.001 && progress < 0.999) {
          const pt = l.path.getPointAtLength(local * l.len);
          activeX = pt.x;
          activeY = pt.y + Math.sin(local * Math.PI * 10 + i * 2.1) * 2.4;
          writing = true;
          // Gentle lift briefly right at the start/end of each line jump
          if (local < 0.08) liftOffset = (1 - local / 0.08) * 10;
        }
      }

      if (!writing && lines.length > 0) {
        const ref = progress <= 0.001 ? lines[0] : lines[lines.length - 1];
        activeX = progress <= 0.001 ? ref.startX : ref.endX;
        activeY = ref.y;
      }

      return { x: activeX, y: activeY, writing, liftOffset };
    }

    // Apply realistic 3D bending turn (rotateY + midpoint skewY flex + dynamic crease shadows)
    function applySheetTurn(sheetEl, frontShadow, backShadow, turnP) {
      if (!sheetEl) return;
      const t = clamp01(turnP);
      // Smooth ease-in-out cubic so page accelerates gently then settles flat
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const angle = -eased * 180;
      const bend = Math.sin(eased * Math.PI);
      const skew = bend * 6.0;
      const flexX = 1 - bend * 0.04;
      const liftZ = bend * 14;
      sheetEl.style.transform = `translate3d(0, 0, ${liftZ.toFixed(1)}px) rotateY(${angle.toFixed(2)}deg) skewY(${skew.toFixed(2)}deg) scaleX(${flexX.toFixed(4)})`;

      if (frontShadow) frontShadow.style.opacity = (bend * 0.92).toFixed(3);
      if (backShadow) backShadow.style.opacity = (bend * 0.86).toFixed(3);
    }

    // Position the gel pen nib exactly over the right-hand page coordinate (viewBox 320x420)
    function positionPen(svgX, svgY, opacity, liftPx, tiltExtra) {
      if (!nbPen) return;
      const pageLeft = nbWidth * 0.5;
      const pageW = nbWidth * 0.5;
      const scale = Math.min(pageW / 320, nbHeight / 420);
      const px = pageLeft + svgX * scale;
      const py = svgY * scale - liftPx;
      const angle = -32 + tiltExtra;
      nbPen.style.opacity = clamp01(opacity).toFixed(3);
      nbPen.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotateZ(${angle.toFixed(2)}deg) scale(${(1 + liftPx * 0.0022).toFixed(3)})`;
      if (nbPenShadow) {
        const shX = 4 + liftPx * 0.55;
        const shY = 7 + liftPx * 0.65;
        nbPenShadow.style.transform = `translate3d(${shX.toFixed(1)}px, ${shY.toFixed(1)}px, 0)`;
        nbPenShadow.style.opacity = Math.max(0.25, 0.85 - liftPx * 0.025).toFixed(3);
      }
    }

    function render(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      curP = lerp(curP, tgtP, 1 - Math.exp(-12 * dt));

      // Remap Stages 1–3 cleanly onto [0, 0.59] of the 1550vh track to preserve exact original pacing
      const sP = Math.min(1.0, curP / 0.59);

      if (scrollCue && introDone) {
        scrollCue.style.opacity = Math.max(0, 1 - sP * 20).toFixed(3);
      }

      // ---- STAGE 1 (sP 0.00 -> 0.16): SHATTER ----
      if (introDone && shards.length > 0 && sP <= 0.20) {
        const shatterP = clamp01((sP - 0.01) / 0.15);
        for (let i = 0; i < shards.length; i++) {
          const item = shards[i];
          const tx = item.forceX * shatterP;
          const ty = Math.pow(shatterP, 1.85) * item.forceY;
          const op = Math.max(0, 1 - shatterP * 1.25);
          item.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${(item.rotX * shatterP).toFixed(1)}deg) rotateY(${(item.rotY * shatterP).toFixed(1)}deg) rotateZ(${(item.rotZ * shatterP).toFixed(1)}deg)`;
          item.el.style.opacity = op.toFixed(3);
        }
      }
      if (heroStage) heroStage.style.opacity = sP > 0.16 ? '0' : '1';

      // ---- STAGE 2 (sP 0.13 -> 0.68): CLOCK + SYNCED TYPING + HOLD + RIGHT->LEFT WIND ----
      const clockActive = sP >= 0.11 && sP <= 0.72;
      const wind2P = clamp01((sP - 0.56) / 0.12);
      if (clockStage) clockStage.style.opacity = sP >= 0.69 ? '0' : easeOutCubic(clamp01((sP - 0.13) / 0.08)).toFixed(3);

      if (clockActive) {
        const clockEnter = easeOutCubic(clamp01((sP - 0.13) / 0.08));
        const clockSweep = clamp01((sP - 0.17) / 0.13);
        const moveLeftP = easeOutCubic(clamp01((sP - 0.30) / 0.05));

        if (clockWrap) {
          const baseScale = isMobile ? 0.95 : 1 - moveLeftP * 0.13;
          const cScale = (0.82 + 0.18 * clockEnter) * baseScale;
          const rightNudge = isMobile ? 0 : moveLeftP * Math.min(48, vw * 0.032);
          const clockWind = easeInCubic(clamp01((wind2P - 0.28) / 0.72));
          const cX = clockCenterDx * (1 - moveLeftP) + rightNudge - clockWind * vw * 1.15;
          const cY = (1 - clockEnter) * 32 + Math.sin(clockWind * Math.PI * 1.5) * -28 * clockWind;
          clockWrap.style.transform = `translate3d(${cX.toFixed(1)}px, ${cY.toFixed(1)}px, 0) scale(${cScale.toFixed(3)}) rotateZ(${(-clockWind * 22).toFixed(1)}deg)`;
          clockWrap.style.opacity = Math.max(0, 1 - clockWind * 1.15).toFixed(3);
        }

        const deg = clockSweep * 90;
        const rad = (deg * Math.PI) / 180;
        if (plunger) plunger.setAttribute('transform', `translate(0 ${clockSweep > 0.01 ? 4 : 0})`);
        if (minuteHand) minuteHand.setAttribute('transform', `rotate(${deg.toFixed(2)} 130 156)`);
        if (hourHand) hourHand.setAttribute('transform', `rotate(${(clockSweep * 7.5).toFixed(2)} 130 156)`);
        if (clockArc) clockArc.setAttribute('stroke-dashoffset', (ARC_CIRCUMFERENCE - (deg / 360) * ARC_CIRCUMFERENCE).toFixed(2));
        if (clockSector) {
          if (deg <= 0.1) {
            clockSector.setAttribute('d', 'M 130 156 L 130 62 A 94 94 0 0 1 130 62 Z');
          } else {
            clockSector.setAttribute('d', `M 130 156 L 130 62 A 94 94 0 0 1 ${(130 + 94 * Math.sin(rad)).toFixed(2)} ${(156 - 94 * Math.cos(rad)).toFixed(2)} Z`);
          }
        }

        // Exact caret sync: untyped spans use display:none so caret hugs the last typed letter!
        const typeP = clamp01((sP - 0.35) / 0.08);
        const charCount = Math.floor(typeP * ONLY_TEXT.length);
        if (onlyCaret) {
          const showOnlyCaret = sP >= 0.35 && charCount < ONLY_TEXT.length && wind2P <= 0.001;
          onlyCaret.classList.toggle('is-active', showOnlyCaret);
          onlyCaret.classList.toggle('is-hidden', !showOnlyCaret);
        }

        for (let i = 0; i < onlyWindChars.length; i++) {
          const c = onlyWindChars[i];
          if (i >= charCount) {
            c.el.style.display = 'none';
            continue;
          }
          c.el.style.display = 'inline-block';
          const orderFromRight = (c.len - 1 - i) / Math.max(1, c.len - 1);
          const lp = easeInCubic(clamp01((wind2P - orderFromRight * 0.42) / 0.56));
          if (lp <= 0.001) {
            c.el.style.opacity = '1';
            c.el.style.transform = 'translate3d(0, 0, 0)';
          } else {
            const tx = -lp * c.driftVW;
            const ty = Math.sin(lp * Math.PI * 1.4 + c.wavePhase) * c.waveAmp * c.waveDir * lp;
            c.el.style.transform = `translate3d(${tx.toFixed(2)}vw, ${ty.toFixed(1)}px, 0) rotateZ(${(-lp * c.rotDeg).toFixed(1)}deg) skewX(${(lp * c.skewDeg).toFixed(1)}deg)`;
            c.el.style.opacity = Math.max(0, 1 - lp * 1.12).toFixed(3);
          }
        }

        const everyPopRaw = clamp01((sP - 0.43) / 0.05);
        const everyPopEase = easeOutBack(everyPopRaw);
        if (everydayLine) {
          if (everyPopRaw <= 0.001) {
            everydayLine.style.opacity = '0';
            everydayLine.style.transform = 'translate3d(0, 28px, 0) scale(0.76) rotate(-3deg)';
          } else {
            everydayLine.style.opacity = Math.min(1, everyPopRaw * 1.4).toFixed(3);
            everydayLine.style.transform = `translate3d(0, ${((1 - everyPopEase) * 28).toFixed(1)}px, 0) scale(${(0.76 + 0.24 * everyPopEase).toFixed(3)}) rotate(${((1 - everyPopEase) * -3).toFixed(2)}deg)`;
          }
        }

        for (let i = 0; i < everyWindChars.length; i++) {
          const c = everyWindChars[i];
          const orderFromRight = (c.len - 1 - i) / Math.max(1, c.len - 1);
          const lp = easeInCubic(clamp01((wind2P - orderFromRight * 0.40) / 0.56));
          if (lp <= 0.001) {
            c.el.style.opacity = '1';
            c.el.style.transform = 'translate3d(0, 0, 0)';
          } else {
            const tx = -lp * (c.driftVW + 6);
            const ty = Math.sin(lp * Math.PI * 1.6 + c.wavePhase) * (c.waveAmp + 6) * c.waveDir * lp;
            c.el.style.transform = `translate3d(${tx.toFixed(2)}vw, ${ty.toFixed(1)}px, 0) rotateZ(${(-lp * c.rotDeg).toFixed(1)}deg) skewX(${(lp * c.skewDeg).toFixed(1)}deg)`;
            c.el.style.opacity = Math.max(0, 1 - lp * 1.15).toFixed(3);
          }
        }
      }

      // ---- STAGE 3 (sP 0.66 -> 1.00): KoshAI PARTICLES + LARGE AVATAR + BOTTOM CAPTION + LEFT->RIGHT EXIT ----
      const koshZoom = easeOutCubic(clamp01((sP - 0.66) / 0.10));
      const koshLift = easeOutCubic(clamp01((sP - 0.76) / 0.04));
      const wind3P = clamp01((sP - 0.87) / 0.13);
      const koshStageOp = (sP < 0.655 || curP > 0.62) ? 0 : koshZoom * (1 - clamp01((curP - 0.57) / 0.04));
      const stage3Visible = koshStageOp > 0.005 && wind3P < 0.995;

      if (koshStage) koshStage.style.opacity = koshStageOp.toFixed(3);
      particleField.setActive(stage3Visible);

      if (koshCanvas) {
        particleField.setWind(wind3P);
        koshCanvas.style.opacity = koshZoom.toFixed(3);
        koshCanvas.style.transform = `scale(${(0.92 + 0.08 * koshZoom).toFixed(3)})`;
      }

      if (koshVideo) {
        if (stage3Visible && !koshVideoPlaying) {
          koshVideoPlaying = true;
          koshVideo.play().catch(() => {});
        } else if (!stage3Visible && koshVideoPlaying) {
          koshVideoPlaying = false;
          koshVideo.pause();
        }
      }

      if (koshStageOp > 0.002) {
        if (koshAvatarWrap) {
          const zoomScale = 0.15 + 0.85 * koshZoom;
          const liftScale = 1 - 0.06 * koshLift;
          const liftY = koshLift * (isMobile ? -20 : -26);
          const avatarWind = easeInCubic(clamp01((wind3P - 0.14) / 0.86));
          const wx = avatarWind * 115;
          const wy = Math.sin(avatarWind * Math.PI * 1.3) * -28 * avatarWind;
          koshAvatarWrap.style.transform = `translate3d(${wx.toFixed(2)}vw, ${(liftY + wy).toFixed(1)}px, 0) scale(${(zoomScale * liftScale).toFixed(3)}) rotateZ(${(avatarWind * 18).toFixed(1)}deg)`;
          koshAvatarWrap.style.opacity = (koshZoom * Math.max(0, 1 - avatarWind * 1.12)).toFixed(3);
        }

        if (koshCaption) {
          koshCaption.style.opacity = koshLift.toFixed(3);
          koshCaption.style.transform = `translate3d(-50%, ${((1 - koshLift) * 20).toFixed(1)}px, 0)`;
        }

        for (let i = 0; i < koshWindChars.length; i++) {
          const c = koshWindChars[i];
          const orderFromLeft = i / Math.max(1, c.len - 1);
          const lp = easeInCubic(clamp01((wind3P - orderFromLeft * 0.42) / 0.56));
          if (lp <= 0.001) {
            c.el.style.opacity = '1';
            c.el.style.transform = 'translate3d(0, 0, 0)';
          } else {
            const tx = lp * c.driftVW;
            const ty = Math.sin(lp * Math.PI * 1.5 + c.wavePhase) * c.waveAmp * c.waveDir * lp;
            c.el.style.transform = `translate3d(${tx.toFixed(2)}vw, ${ty.toFixed(1)}px, 0) rotateZ(${(lp * c.rotDeg).toFixed(1)}deg) skewX(${(-lp * c.skewDeg).toFixed(1)}deg)`;
            c.el.style.opacity = Math.max(0, 1 - lp * 1.12).toFixed(3);
          }
        }
      }

      if (wind2P > 0.002 && wind2P < 0.998) {
        applyWindStreaks(wind2P, -1);
      } else if (wind3P > 0.002 && wind3P < 0.998) {
        applyWindStreaks(wind3P, 1);
      } else if (windStreaksWrap) {
        windStreaksWrap.style.opacity = '0';
      }

      // ---- STAGE 4 (curP 0.58 -> 1.00): OPEN NOTEBOOK + PEN + BENDING PAGE TURNS ----
      const nbP = clamp01((curP - 0.58) / 0.42);
      const nbEnter = easeOutCubic(clamp01(nbP / 0.14));

      if (nbStage) {
        nbStage.style.opacity = nbP <= 0.001 ? '0' : nbEnter.toFixed(3);
      }

      if (nbScene && nbP > 0.001) {
        const entryY = (1 - nbEnter) * 68;
        const entryScale = 0.86 + 0.14 * nbEnter;
        const entryRotX = 18 - 12 * nbEnter;
        nbScene.style.transform = `translate3d(0, ${entryY.toFixed(1)}px, 0) scale(${entryScale.toFixed(3)}) rotateX(${entryRotX.toFixed(2)}deg)`;
      }

      // Beat 4B: Write Page 1 (0.14 -> 0.34), Hold (0.34 -> 0.42)
      const write1P = clamp01((nbP - 0.14) / 0.20);
      // Beat 4C: Turn Sheet 1 (0.42 -> 0.55)
      const turn1P = clamp01((nbP - 0.42) / 0.13);
      // Beat 4D: Write Page 2 FASTER (0.55 -> 0.72), Hold (0.72 -> 0.80)
      const write2P = clamp01((nbP - 0.55) / 0.17);
      // Beat 4E: Turn Sheet 2 (0.80 -> 0.94), leaving blank Page 3 open (0.94 -> 1.00)
      const turn2P = clamp01((nbP - 0.80) / 0.14);

      const p1Nib = updatePageWriting(nb1Lines, write1P);
      const p2Nib = updatePageWriting(nb2Lines, write2P);

      // Apply 3D bending page turns (SVG handwriting bends WITH each sheet!)
      applySheetTurn(nbSheet1, nbShadow1, nbBackShadow1, turn1P);
      applySheetTurn(nbSheet2, nbShadow2, nbBackShadow2, turn2P);

      // Dynamic sheet stacking so turned pages stack naturally on the left side
      if (nbSheet1) nbSheet1.style.zIndex = turn1P > 0.5 ? '2' : '4';
      if (nbSheet2) nbSheet2.style.zIndex = turn2P > 0.5 ? '3' : '3';

      // Pen tracking & smooth lift-offs during page turns
      if (nbPen && nbP > 0.001) {
        if (nbP < 0.11) {
          positionPen(p1Nib.x, p1Nib.y, 0, 26, 0);
        } else if (nbP < 0.34) {
          const dropIn = easeOutCubic(clamp01((nbP - 0.11) / 0.03));
          const tiltOsc = p1Nib.writing ? Math.sin(write1P * 48) * 2.4 : 0;
          positionPen(p1Nib.x, p1Nib.y, dropIn, (1 - dropIn) * 22 + p1Nib.liftOffset, tiltOsc);
        } else if (nbP < 0.42) {
          const lift = easeOutCubic(clamp01((nbP - 0.34) / 0.05));
          positionPen(p1Nib.x + lift * 26, p1Nib.y - lift * 14, 1 - lift * 0.15, 6 + lift * 18, lift * 6);
        } else if (nbP < 0.55) {
          const away = Math.sin(turn1P * Math.PI);
          const bx = lerp(p1Nib.x + 26, p2Nib.x, turn1P);
          const by = lerp(p1Nib.y - 14, p2Nib.y, turn1P);
          positionPen(bx + away * 54, by - away * 26, Math.max(0.18, 0.85 - away * 0.65), 24 + away * 18, 6 + away * 8);
        } else if (nbP < 0.72) {
          const dropIn = easeOutCubic(clamp01((nbP - 0.55) / 0.025));
          const tiltOsc = p2Nib.writing ? Math.sin(write2P * 68) * 2.6 : 0;
          positionPen(p2Nib.x, p2Nib.y, lerp(0.85, 1, dropIn), (1 - dropIn) * 16 + p2Nib.liftOffset, tiltOsc);
        } else if (nbP < 0.80) {
          const lift = easeOutCubic(clamp01((nbP - 0.72) / 0.05));
          positionPen(p2Nib.x + lift * 30, p2Nib.y - lift * 16, 1 - lift * 0.18, 6 + lift * 18, lift * 6);
        } else {
          const exit = easeOutCubic(clamp01((nbP - 0.80) / 0.10));
          positionPen(p2Nib.x + 30 + exit * 80, p2Nib.y - 16 - exit * 20, Math.max(0, 0.82 * (1 - exit)), 24 + exit * 24, 6 + exit * 10);
        }
      }

      if (Math.abs(tgtP - curP) > 0.0005) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = null;
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateMetrics, { passive: true });
  }

  buildClockTicks();
  initScrollStory();
  runOpening();
})();
