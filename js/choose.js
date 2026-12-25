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

  // ================= 2D WEBGL 22,000-PARTICLE "KoshAI" DUST ENGINE =================
  // Zero-dependency GPU WebGL point cloud (tuned for locked 60 FPS & low GPU load):
  // - 22,000 bright flat 2D particles forming edge-to-edge "KoshAI"
  // - DPR capped at 1.0 + fast algebraic glow falloff (no exp() per pixel)
  // - Fixed orientation (never tilts with cursor)
  // - Smooth localized cursor deformation with a generous radius
  function createKoshParticleField(canvas) {
    if (!canvas || prefersReducedMotion) {
      return { resize() {}, setActive() {}, setPointer() {}, clearPointer() {}, setWind() {} };
    }

    const PARTICLE_COUNT = 22000;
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

        gl_PointSize = clamp((aSize * 1.24 * (1.0 + influence * 0.22 + windEase * 0.30)) * uDpr, 1.5, 5.0);

        vColor = aColor * (1.12 + influence * 0.26 + windEase * 0.20);
        float baseAlpha = mix(0.78, 0.64, influence * 0.45);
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
        // Fast algebraic soft dust glow (replaces expensive per-pixel exp())
        float t = 1.0 - d2 * 4.0;
        float strength = t * t * (0.55 + 0.45 * t);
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
      dpr = 1.0; // Cap particle canvas at 1x DPR -> 4x fewer pixels shaded, identical soft dust look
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

    // Stage 4: Large 3D Open Notebook + True Stroke Handwriting + 24-Strip Smooth Curl
    const nbStage = document.getElementById('notebook-stage');
    const nbScene = document.getElementById('nb-scene');
    const nbBook = document.getElementById('nb-book');
    const nbLeft1 = document.getElementById('nb-left-1');
    const nbSpread2Bg = document.getElementById('nb-spread-2-bg');
    const nbHw1 = document.getElementById('nb-hw-1');
    const nbHw2 = document.getElementById('nb-hw-2');
    const nbMesh1El = document.getElementById('nb-mesh-1');
    const nbMesh2El = document.getElementById('nb-mesh-2');
    const nbUnderShadow = document.getElementById('nb-under-shadow');
    const nbPen = document.getElementById('nb-pen');
    const nbPenImg = document.getElementById('nb-pen-img');

    const STRIP_COUNT = 12;
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const NB_VB_W = 1000;
    const NB_VB_H = 660;

    // Natural everyday non-cursive PRINT handwriting glyphs (normalized box: height 28, baseline y=28)
    // Every character is ordered strictly in natural human left-to-right stroke sequence.
    const PRINT_GLYPHS = {
      'N': { w: 18, d: ['M2 28 L2 2', 'M2 2 L16 28', 'M16 28 L16 2'] },
      'K': { w: 17, d: ['M2 2 L2 28', 'M15 3 L3 15', 'M5 14 L16 28'] },
      'o': { w: 15, d: ['M7.5 11 C2.5 11 1.5 28 7.5 28 C13.5 28 13.5 11 7.5 11'] },
      's': { w: 14, d: ['M12 13 C9 10 3 11 3 15 C3 19 12 18.5 12 23.5 C12 28 4.5 29 2 26'] },
      't': { w: 12, d: ['M6 4 L6 26 C6 28 9 28.5 10.5 27', 'M2 12 L10.5 12'] },
      'r': { w: 11, d: ['M2.5 12 L2.5 28', 'M2.5 16 C4 11.5 8 11 10 12.5'] },
      'e': { w: 14.5, d: ['M2.5 19.5 L12.5 19.5 C12.5 11.5 2.5 10 2.2 19.5 C2 27.5 9.5 29.5 13 25.5'] },
      'f': { w: 11, d: ['M10 3 C6 2 5 6 5 10 L5 28', 'M1.5 12 L9.5 12'] },
      'u': { w: 15, d: ['M2.5 12 L2.5 22 C2.5 28 10 29 12.5 22', 'M12.5 12 L12.5 28'] },
      'l': { w: 7, d: ['M3.5 2 L3.5 26.5 C3.5 28 4.8 28.5 6 27.5'] },
      'x': { w: 14, d: ['M2 12 L12.5 28', 'M12.5 12 L2 28'] },
      'a': { w: 15, d: ['M12 15 C9 10 2 11.5 2 20 C2 28 9.5 29.5 12 23', 'M12 12 L12.5 28'] },
      'm': { w: 23, d: ['M2 12 L2 28', 'M2 16 C4 10.5 10.5 11 11 17 L11 28', 'M11 16 C13 10.5 19.5 11 20 17 L20 28'] },
      'h': { w: 15, d: ['M2.5 2 L2.5 28', 'M2.5 16.5 C4.5 10.5 12 11 12.5 17.5 L12.5 28'] },
      'i': { w: 7.5, d: ['M3.8 12 L3.8 28', 'M3.8 6.5 L4.1 6.8'] },
      'y': { w: 15, d: ['M2 12 L7.5 26.5', 'M13 12 L5.5 34 C4.5 36.5 2.5 37 1.5 36'] },
      'd': { w: 15.5, d: ['M12.5 15 C9.5 10 2 11.5 2 20 C2 28 9.5 29.5 12.5 23', 'M12.5 2 L12.5 28'] },
      'n': { w: 15, d: ['M2.5 12 L2.5 28', 'M2.5 16.5 C4.5 10.5 12 11 12.5 17.5 L12.5 28'] },
      'k': { w: 14, d: ['M2.5 2 L2.5 28', 'M11.5 12.5 L3 20.5', 'M4.5 19.5 L12 28'] },
      'c': { w: 13.5, d: ['M11.5 14 C8.5 10 2 12 2 19.5 C2 27.5 8.5 29.5 12 25.5'] },
      'b': { w: 15.5, d: ['M2.5 2 L2.5 28', 'M2.5 16 C5.5 10.5 13 11.5 13 20 C13 28 5.5 29 2.5 25'] },
      'j': { w: 8.5, d: ['M5 12 L5 31 C5 35.5 2.5 37 0.5 35.5', 'M5 6.5 L5.3 6.8'] },
      'g': { w: 15.5, d: ['M12.5 15 C9.5 10 2 11.5 2 20 C2 28 9.5 29.5 12.5 23', 'M12.5 12 L12.5 31 C12.5 36.5 5 38 2 34.5'] },
      '.': { w: 7, d: ['M3 26.8 L3.4 27.1'] },
      '—': { w: 22, d: ['M2 18 L20 18'] },
      '-': { w: 12, d: ['M2 18 L10 18'] },
      ' ': { w: 11, d: [] }
    };

    // Shift raw SVG path coordinates by (tx, ty) and scale cleanly
    function transformPath(dStr, scale, tx, ty) {
      return dStr.replace(/([MLC])\s*([-\d.]+)\s+([-\d.]+)(?:\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+))?/g, (m, cmd, x1, y1, x2, y2, x3, y3) => {
        if (cmd === 'C') {
          return `C${(x1 * scale + tx).toFixed(2)} ${(y1 * scale + ty).toFixed(2)} ${(x2 * scale + tx).toFixed(2)} ${(y2 * scale + ty).toFixed(2)} ${(x3 * scale + tx).toFixed(2)} ${(y3 * scale + ty).toFixed(2)}`;
        }
        return `${cmd}${(x1 * scale + tx).toFixed(2)} ${(y1 * scale + ty).toFixed(2)}`;
      });
    }

    // Build sequential SVG <path> strokes for a spread and dead-center each line mathematically at x = 500
    function buildSpreadStrokes(svgEl, linesSpec) {
      if (!svgEl) return { lines: [], allRawPaths: [] };
      svgEl.textContent = '';
      const lines = [];
      const allRawPaths = [];

      linesSpec.forEach((spec, lineIdx) => {
        const g = document.createElementNS(SVG_NS, 'g');
        const scale = spec.scale || 1;
        const tracking = spec.tracking || 2.2;
        let cursorX = 0;

        const linePaths = [];
        for (let ci = 0; ci < spec.text.length; ci++) {
          const ch = spec.text[ci];
          const glyph = PRINT_GLYPHS[ch];
          if (!glyph) {
            cursorX += 11 * scale;
            continue;
          }
          // Tiny organic vertical wobble for natural human handwriting feel
          const jitterY = Math.sin(ci * 2.1 + lineIdx * 4.3) * 0.85 * scale;
          const baseY = spec.y - 28 * scale + jitterY;
          for (let si = 0; si < glyph.d.length; si++) {
            const pEl = document.createElementNS(SVG_NS, 'path');
            const dAbs = transformPath(glyph.d[si], scale, cursorX, baseY);
            pEl.setAttribute('d', dAbs);
            pEl.setAttribute('class', spec.accent ? 'nb-stroke-path nb-stroke-path--accent' : 'nb-stroke-path');
            if (spec.strokeWidth) pEl.setAttribute('stroke-width', String(spec.strokeWidth));
            g.appendChild(pEl);
            linePaths.push(pEl);
          }
          cursorX += (glyph.w + tracking) * scale;
        }

        svgEl.appendChild(g);

        // Dead-center mathematically around x = 500 using getBBox() ONCE at init!
        const bbox = g.getBBox();
        const dx = 500 - (bbox.x + bbox.width / 2);
        const dy = spec.y - (bbox.y + bbox.height * 0.86);
        g.setAttribute('transform', `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`);

        // Measure stroke lengths & horizontal X bounds ONCE on load (zero layout reads in render!)
        const strokeData = linePaths.map((el) => {
          const len = Math.max(0.5, el.getTotalLength());
          const pBox = el.getBBox();
          el.style.strokeDasharray = `${len.toFixed(2)}`;
          el.style.strokeDashoffset = `${len.toFixed(2)}`;
          el.style.opacity = '0';
          allRawPaths.push({
            el,
            d: el.getAttribute('d'),
            len,
            dx,
            dy,
            minX: pBox.x + dx - 8,
            maxX: pBox.x + pBox.width + dx + 8,
            accent: Boolean(spec.accent),
            strokeWidth: spec.strokeWidth || 3.4
          });
          return { el, len, dx, dy };
        });

        const totalLen = strokeData.reduce((sum, s) => sum + s.len, 0) || 1;
        const firstEl = strokeData[0]?.el;
        const lastEl = strokeData[strokeData.length - 1]?.el;
        const startLocal = firstEl ? firstEl.getPointAtLength(0) : { x: 500, y: spec.y };
        const endLocal = lastEl ? lastEl.getPointAtLength(lastEl.getTotalLength()) : { x: 500, y: spec.y };

        lines.push({
          strokeData,
          totalLen,
          startPt: { x: startLocal.x + dx, y: startLocal.y + dy },
          endPt: { x: endLocal.x + dx, y: endLocal.y + dy }
        });
      });

      return { lines, allRawPaths };
    }

    const spread1Data = buildSpreadStrokes(nbHw1, [
      { text: 'No stressful exams.', y: 285, scale: 1.56, tracking: 2.8, strokeWidth: 3.6 },
      { text: 'No extra stress.', y: 375, scale: 1.56, tracking: 2.8, strokeWidth: 3.6, accent: true }
    ]);

    const spread2Data = buildSpreadStrokes(nbHw2, [
      { text: 'Koshify does not make financial literacy a subject—', y: 285, scale: 0.94, tracking: 1.9, strokeWidth: 2.9 },
      { text: 'it makes it interesting.', y: 375, scale: 1.24, tracking: 2.4, strokeWidth: 3.2, accent: true }
    ]);

    // Build smooth 12-strip nested cylindrical 3D curl mesh with X-band SVG culling
    // Only duplicates a stroke <path> into strips it actually overlaps (~90% fewer DOM nodes, identical visual!)
    function buildCurlMesh(container, rawPaths) {
      if (!container) return { strips: [], shadesFront: [], shadesBack: [], mirrorPathGroups: [] };
      const strips = [];
      const shadesFront = [];
      const shadesBack = [];
      const mirrorPathGroups = rawPaths.map(() => []);
      const rightPageW = 500;
      const stripVbW = rightPageW / STRIP_COUNT;

      let parentEl = container;
      for (let i = 0; i < STRIP_COUNT; i++) {
        const strip = document.createElement('div');
        strip.className = `nb-strip ${i === 0 ? 'nb-strip--root' : 'nb-strip--child'}`;
        const offsetPct = -i * 100;

        // Include ONLY strokes whose X-range overlaps this strip's band inside the right page [500..1000]
        const bandL = 500 + i * stripVbW - 6;
        const bandR = 500 + (i + 1) * stripVbW + 6;
        const bandEntries = [];
        for (let k = 0; k < rawPaths.length; k++) {
          const p = rawPaths[k];
          if (p.maxX >= bandL && p.minX <= bandR) {
            bandEntries.push({ p, k });
          }
        }
        const pathsMarkup = bandEntries.map(({ p, k }) => {
          const cls = p.accent ? 'nb-stroke-path nb-stroke-path--accent' : 'nb-stroke-path';
          return `<g transform="translate(${p.dx.toFixed(2)}, ${p.dy.toFixed(2)})"><path data-pk="${k}" class="${cls}" d="${p.d}" stroke-width="${p.strokeWidth}" style="stroke-dasharray:${p.len.toFixed(2)};stroke-dashoffset:${p.len.toFixed(2)};opacity:0;" /></g>`;
        }).join('');

        strip.innerHTML = `
          <div class="nb-strip-face nb-strip-face--front">
            <div class="nb-strip-content" style="left:${offsetPct}%;">
              <div class="nb-paper-grain"></div>
              <div class="nb-paper-lines"></div>
              <div class="nb-margin-line"></div>
              ${pathsMarkup ? `<svg class="nb-strip-svg" viewBox="0 0 1000 660" preserveAspectRatio="none">${pathsMarkup}</svg>` : ''}
              <div class="nb-spine-gutter nb-spine-gutter--right"></div>
            </div>
            <div class="nb-strip-shade nb-strip-shade--front"></div>
          </div>
          <div class="nb-strip-face nb-strip-face--back">
            <div class="nb-strip-content" style="left:${offsetPct}%;">
              <div class="nb-paper-grain"></div>
              <div class="nb-paper-lines" style="opacity:0.42;"></div>
              <div class="nb-margin-line nb-margin-line--left" style="opacity:0.32;"></div>
              <div class="nb-spine-gutter nb-spine-gutter--left"></div>
            </div>
            <div class="nb-strip-shade nb-strip-shade--back"></div>
          </div>
        `;

        parentEl.appendChild(strip);
        strips.push(strip);
        shadesFront.push(strip.querySelector('.nb-strip-shade--front'));
        shadesBack.push(strip.querySelector('.nb-strip-shade--back'));

        const stripPaths = strip.querySelectorAll('.nb-strip-svg path');
        for (let m = 0; m < stripPaths.length; m++) {
          const pk = Number(stripPaths[m].getAttribute('data-pk'));
          if (!Number.isNaN(pk) && mirrorPathGroups[pk]) {
            mirrorPathGroups[pk].push(stripPaths[m]);
          }
        }
        parentEl = strip;
      }

      return { strips, shadesFront, shadesBack, mirrorPathGroups };
    }

    const mesh1 = buildCurlMesh(nbMesh1El, spread1Data.allRawPaths);
    const mesh2 = buildCurlMesh(nbMesh2El, spread2Data.allRawPaths);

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
    let nbWidth = 980;
    let nbHeight = 644;

    let tgtP = 0;
    let curP = 0;
    let rafId = null;
    let lastTime = 0;
    let koshVideoPlaying = false;

    function measureNotebook() {
      if (!nbBook) return;
      nbWidth = nbBook.offsetWidth || 980;
      nbHeight = nbBook.offsetHeight || 644;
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

    // Sequential stroke-by-stroke drawing synced to BOTH main spread SVG AND 24-strip curl mesh
    function drawSpreadStrokes(spreadData, mirrorGroups, progress, syncMirror) {
      const lines = spreadData.lines;
      if (!lines || lines.length === 0) return { x: 500, y: 285, writing: false, lift: 0, localP: 0 };

      const w0 = lines[0].totalLen;
      const w1 = lines[1] ? lines[1].totalLen : 0;
      const sumW = w0 + w1 || 1;
      const splitT = w0 / sumW;

      let activePt = lines[0].startPt;
      let writing = false;
      let lift = 0;
      let localP = 0;
      let globalPathIdx = 0;

      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        const t0 = li === 0 ? 0 : splitT + 0.04;
        const t1 = li === 0 ? splitT - 0.04 : 1;
        const lineP = clamp01((progress - t0) / Math.max(0.0001, t1 - t0));
        const targetDist = lineP * line.totalLen;
        let acc = 0;

        for (let si = 0; si < line.strokeData.length; si++) {
          const s = line.strokeData[si];
          let dashVal;
          let opVal;
          if (targetDist >= acc + s.len) {
            dashVal = '0';
            opVal = '1';
          } else if (targetDist <= acc + 0.001) {
            dashVal = s.len.toFixed(2);
            opVal = '0';
          } else {
            const localLen = targetDist - acc;
            dashVal = (s.len - localLen).toFixed(2);
            opVal = localLen > 0.001 ? '1' : '0';
            const pt = s.el.getPointAtLength(localLen);
            activePt = { x: pt.x + s.dx, y: pt.y + s.dy };
            writing = true;
            localP = localLen / s.len;
          }
          s.el.style.strokeDashoffset = dashVal;
          s.el.style.opacity = opVal;
          if (syncMirror && mirrorGroups[globalPathIdx]) {
            const mirrors = mirrorGroups[globalPathIdx];
            for (let m = 0; m < mirrors.length; m++) {
              mirrors[m].style.strokeDashoffset = dashVal;
              mirrors[m].style.opacity = opVal;
            }
          }
          acc += s.len;
          globalPathIdx++;
        }

        // Smooth lifted travel between end of Line 1 and start of Line 2
        if (li === 0 && progress > t1 && progress < splitT + 0.04 && lines[1]) {
          const hop = (progress - t1) / 0.08;
          activePt = {
            x: lerp(line.endPt.x, lines[1].startPt.x, hop),
            y: lerp(line.endPt.y, lines[1].startPt.y, hop)
          };
          lift = Math.sin(hop * Math.PI) * 14;
        }
      }

      if (!writing && lift === 0) {
        activePt = progress <= 0.001 ? lines[0].startPt : lines[lines.length - 1].endPt;
      }

      return { x: activePt.x, y: activePt.y, writing, lift, localP };
    }

    // Smooth 24-strip cylindrical C-curve bend — ZERO accordion lines & 100% FLAT at rest!
    function applyCurlMesh(mesh, turnP) {
      const { strips, shadesFront, shadesBack } = mesh;
      if (!strips || strips.length === 0) return;

      const t = clamp01(turnP);
      const isFlat = t <= 0.002 || t >= 0.998;
      if (isFlat) {
        const restAngle = t >= 0.998 ? -180 : 0;
        strips[0].style.transform = `rotateY(${restAngle}deg)`;
        if (shadesFront[0]) shadesFront[0].style.opacity = '0';
        if (shadesBack[0]) shadesBack[0].style.opacity = '0';
        for (let i = 1; i < STRIP_COUNT; i++) {
          strips[i].style.transform = 'rotateY(0deg)';
          if (shadesFront[i]) shadesFront[i].style.opacity = '0';
          if (shadesBack[i]) shadesBack[i].style.opacity = '0';
        }
        return;
      }

      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const turnArc = Math.sin(t * Math.PI);
      const baseAngle = -180 * eased + turnArc * 26;
      let cumAngle = 0;

      for (let i = 0; i < STRIP_COUNT; i++) {
        const u = i / (STRIP_COUNT - 1);
        const curve = Math.sin(u * Math.PI);
        const localDeg = i === 0 ? baseAngle : -turnArc * curve * 8.4; // scaled for 12 strips = identical C-curve arc
        cumAngle += localDeg;

        strips[i].style.transform = `rotateY(${localDeg.toFixed(2)}deg)`;

        // Smooth continuous lighting intensity from cumulative facing angle (NO striped ridges!)
        const rad = (cumAngle * Math.PI) / 180;
        const shadeOpacity = Math.max(0, Math.min(0.18, Math.abs(Math.sin(rad)) * turnArc * 0.19));
        if (shadesFront[i]) shadesFront[i].style.opacity = shadeOpacity.toFixed(3);
        if (shadesBack[i]) shadesBack[i].style.opacity = (shadeOpacity * 0.85).toFixed(3);
      }
    }

    // Exact nib tracking: (0,0) of #nb-pen sits dead-on (svgX, svgY) with zero gap!
    function positionPen(svgX, svgY, opacity, liftPx, tiltDeg) {
      if (!nbPen) return;
      const scaleX = nbWidth / NB_VB_W;
      const scaleY = nbHeight / NB_VB_H;
      const px = svgX * scaleX;
      const py = svgY * scaleY - liftPx;
      const sc = 1 + (liftPx / 12) * 0.04;
      nbPen.style.opacity = clamp01(opacity).toFixed(3);
      nbPen.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotateZ(${tiltDeg.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      if (nbPenImg) {
        if (liftPx > 3) {
          nbPenImg.style.filter = 'drop-shadow(8px 16px 10px rgba(10, 20, 18, 0.18))';
        } else {
          nbPenImg.style.filter = 'drop-shadow(2px 4px 3px rgba(10, 20, 18, 0.28))';
        }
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
      if (heroStage) {
        const heroHidden = sP > 0.16;
        heroStage.style.opacity = heroHidden ? '0' : '1';
        heroStage.style.visibility = heroHidden ? 'hidden' : 'visible';
      }

      // ---- STAGE 2 (sP 0.13 -> 0.68): CLOCK + SYNCED TYPING + HOLD + RIGHT->LEFT WIND ----
      const clockActive = sP >= 0.11 && sP <= 0.72;
      const wind2P = clamp01((sP - 0.56) / 0.12);
      if (clockStage) {
        const clockOp = sP >= 0.69 ? 0 : easeOutCubic(clamp01((sP - 0.13) / 0.08));
        clockStage.style.opacity = clockOp.toFixed(3);
        clockStage.style.visibility = clockOp <= 0.001 ? 'hidden' : 'visible';
      }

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

      if (koshStage) {
        koshStage.style.opacity = koshStageOp.toFixed(3);
        koshStage.style.visibility = koshStageOp <= 0.001 ? 'hidden' : 'visible';
      }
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

      // ---- STAGE 4 (curP 0.58 -> 1.00): LARGE 3D NOTEBOOK + TRUE STROKES + 12-STRIP CURL ----
      const nbP = clamp01((curP - 0.58) / 0.42);
      const nbVisible = nbP > 0.001;
      const nbEnter = easeOutCubic(clamp01(nbP / 0.14));

      if (nbStage) {
        nbStage.style.opacity = nbVisible ? nbEnter.toFixed(3) : '0';
        nbStage.style.visibility = nbVisible ? 'visible' : 'hidden';
      }

      if (nbVisible) {
        if (nbScene) {
          const entryY = (1 - nbEnter) * 72;
          const entryScale = 0.86 + 0.14 * nbEnter;
          const entryRotX = 22 - 12 * nbEnter; // settles grounded at rotateX(10deg)
          nbScene.style.transform = `translate3d(0, ${entryY.toFixed(1)}px, 0) scale(${entryScale.toFixed(3)}) rotateX(${entryRotX.toFixed(2)}deg) translateZ(0)`;
        }

        // Beat 4B: Write Spread 1 (0.14 -> 0.34), Hold (0.34 -> 0.42)
        const write1P = clamp01((nbP - 0.14) / 0.20);
        // Beat 4C: Curl turn Sheet 1 (0.42 -> 0.55)
        const turn1P = clamp01((nbP - 0.42) / 0.13);
        // Beat 4D: Write Spread 2 FASTER (0.55 -> 0.72), Hold (0.72 -> 0.80)
        const write2P = clamp01((nbP - 0.55) / 0.17);
        // Beat 4E: Curl turn Sheet 2 (0.80 -> 0.94), leaving blank Spread 3 open (0.94 -> 1.00)
        const turn2P = clamp01((nbP - 0.80) / 0.14);

        const syncMirror1 = turn1P > 0.001 && turn1P < 0.999;
        const syncMirror2 = turn2P > 0.001 && turn2P < 0.999;
        // Sync curl-mesh mirrors when turning OR just before turn starts (ensures full strokes match!)
        const p1Nib = drawSpreadStrokes(spread1Data, mesh1.mirrorPathGroups, write1P, nbP >= 0.32 && nbP <= 0.56);
        const p2Nib = drawSpreadStrokes(spread2Data, mesh2.mirrorPathGroups, write2P, nbP >= 0.70 && nbP <= 0.95);

        // Smooth 12-strip curl meshes (100% flat at start & finish, pixel-flush inside cover!)
        applyCurlMesh(mesh1, turn1P);
        applyCurlMesh(mesh2, turn2P);

        // EXACT Z-INDEX & CLIP STATE MACHINE:
        // Keep LEFT half of text visible flat until the flipping right page physically covers it!
        if (nbLeft1) nbLeft1.style.opacity = turn1P >= 0.72 ? '0' : '1';
        if (nbHw1) {
          if (turn1P <= 0.002) {
            nbHw1.style.opacity = '1';
            nbHw1.style.clipPath = 'none';
          } else if (turn1P < 0.72) {
            nbHw1.style.opacity = '1';
            nbHw1.style.clipPath = 'inset(0 50% 0 0)';
          } else {
            nbHw1.style.opacity = '0';
          }
        }

        if (nbMesh1El) {
          nbMesh1El.style.zIndex = turn1P > 0.5 ? '25' : '40';
          nbMesh1El.style.opacity = turn1P >= 0.998 ? '0' : '1';
          nbMesh1El.style.overflow = (turn1P <= 0.002 || turn1P >= 0.998) ? 'hidden' : 'visible';
        }

        if (nbSpread2Bg) nbSpread2Bg.style.opacity = turn2P >= 0.72 ? '0' : '1';
        if (nbHw2) {
          if (turn1P <= 0.78) {
            nbHw2.style.opacity = '0';
          } else if (turn2P <= 0.002) {
            nbHw2.style.opacity = '1';
            nbHw2.style.clipPath = 'none';
          } else if (turn2P < 0.72) {
            nbHw2.style.opacity = '1';
            nbHw2.style.clipPath = 'inset(0 50% 0 0)';
          } else {
            nbHw2.style.opacity = '0';
          }
        }

        if (nbMesh2El) {
          const showM2 = turn1P > 0.01 && turn2P < 0.998;
          nbMesh2El.style.opacity = showM2 ? '1' : '0';
          nbMesh2El.style.zIndex = turn2P > 0.002 ? '45' : '34';
          nbMesh2El.style.overflow = (turn2P <= 0.002 || turn2P >= 0.998) ? 'hidden' : 'visible';
        }

        // Soft traveling cast shadow underneath curling page
        if (nbUnderShadow) {
          const sh1 = syncMirror1 ? Math.sin(turn1P * Math.PI) : 0;
          const sh2 = syncMirror2 ? Math.sin(turn2P * Math.PI) : 0;
          nbUnderShadow.style.opacity = (Math.max(sh1, sh2) * 0.72).toFixed(3);
        }

        // Pen tracking: exact gold nib tip on active ink point; glides crisply off right edge during page turns!
        if (nbPen) {
          if (nbP < 0.11) {
            positionPen(p1Nib.x, p1Nib.y, 0, 20, 0);
          } else if (nbP < 0.34) {
            const dropIn = easeOutCubic(clamp01((nbP - 0.11) / 0.03));
            const tilt = p1Nib.writing ? Math.sin(p1Nib.localP * Math.PI * 2) * 1.4 : 0;
            positionPen(p1Nib.x, p1Nib.y, dropIn, (1 - dropIn) * 18 + p1Nib.lift, tilt);
          } else if (nbP < 0.42) {
            const park = easeOutCubic(clamp01((nbP - 0.34) / 0.08));
            positionPen(
              lerp(p1Nib.x, NB_VB_W * 1.07, park),
              lerp(p1Nib.y, NB_VB_H * 0.24, park),
              lerp(1, 0.95, park),
              park * 12,
              park * 4
            );
          } else if (nbP < 0.55) {
            positionPen(NB_VB_W * 1.07, NB_VB_H * 0.24, 0.95, 12, 4);
          } else if (nbP < 0.72) {
            const dropIn = easeOutCubic(clamp01((nbP - 0.55) / 0.025));
            const tilt = p2Nib.writing ? Math.sin(p2Nib.localP * Math.PI * 2) * 1.4 : 0;
            positionPen(
              lerp(NB_VB_W * 1.07, p2Nib.x, dropIn),
              lerp(NB_VB_H * 0.24, p2Nib.y, dropIn),
              lerp(0.95, 1, dropIn),
              (1 - dropIn) * 12 + p2Nib.lift,
              tilt
            );
          } else if (nbP < 0.80) {
            const park = easeOutCubic(clamp01((nbP - 0.72) / 0.08));
            positionPen(
              lerp(p2Nib.x, NB_VB_W * 1.07, park),
              lerp(p2Nib.y, NB_VB_H * 0.24, park),
              lerp(1, 0.95, park),
              park * 12,
              park * 4
            );
          } else {
            const exit = easeOutCubic(clamp01((nbP - 0.80) / 0.10));
            positionPen(NB_VB_W * 1.07 + exit * 60, NB_VB_H * 0.24, Math.max(0, 0.95 * (1 - exit)), 12 + exit * 10, 4);
          }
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
