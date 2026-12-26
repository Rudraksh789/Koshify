(() => {
  'use strict';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
  const easeInCubic = (t) => Math.pow(clamp01(t), 3);
  const easeInOutCubic = (t) => {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };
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
  const TAGLINE_WORDS = [
    { text: 'Accessible', accent: false },
    { text: 'from', accent: false },
    { text: 'anywhere,', accent: true },
    { text: 'anytime.', accent: true }
  ];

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
      return { resize() {}, setActive() {}, setPointer() {}, clearPointer() {}, setMorph() {} };
    }

    const PARTICLE_COUNT = 18000;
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
      attribute vec3 aTarget;
      attribute vec3 aSeed;
      attribute vec3 aColor;
      attribute float aSize;

      uniform float uTime;
      uniform float uAttract;
      uniform float uMorph;
      uniform vec2 uMouse;
      uniform float uAspect;
      uniform float uDpr;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // Gentle floating dust micro-drift on the flat 2D letters
        float driftPhase = aSeed.x * 6.28318 + aSeed.y * 12.56637;
        vec2 p = aHome.xy;
        p.x += sin(uTime * 0.9 + driftPhase) * 0.0020;
        p.y += cos(uTime * 0.75 + driftPhase * 1.3) * 0.0024;

        // Localized cursor deformation yields smoothly as morph begins
        vec2 cursorWorld = vec2(uMouse.x * uAspect, uMouse.y);
        vec2 toCursor = cursorWorld - p;
        float dist = length(toCursor);
        float deformRadius = 0.88;
        float morphYield = 1.0 - smoothstep(0.0, 0.25, uMorph);
        float influence = (1.0 - smoothstep(0.0, deformRadius, dist)) * uAttract * morphYield;

        float swirlSpeed = 1.6 + aSeed.z * 2.2;
        float angle = aSeed.y * 6.28318 + uTime * swirlSpeed;
        float jitterR = (0.015 + aSeed.z * 0.060) * influence;
        vec2 dir = dist > 0.0001 ? toCursor / dist : vec2(0.0);
        vec2 perp = vec2(-dir.y, dir.x);

        float pull = influence * influence * 0.72;
        p += dir * dist * pull + perp * sin(angle) * jitterR * 1.4;
        p.x += cos(angle) * jitterR * 0.6;
        p.y += sin(angle * 1.15) * jitterR * 0.6;

        // Smooth staggered morph from "KoshAI" text into the tight closed silver laptop silhouette
        float delay = aSeed.x * 0.22;
        float localMorph = clamp((uMorph - delay) / (1.0 - delay), 0.0, 1.0);
        float m = localMorph * localMorph * (3.0 - 2.0 * localMorph);
        vec2 morphed = mix(p, aTarget.xy, m);

        // Organic mid-flight arc & gentle swirl so particles flow smoothly instead of sliding straight
        float arc = sin(m * 3.14159265);
        float swirlAngle = aSeed.y * 6.28318 + uMorph * 3.0;
        morphed.x += cos(swirlAngle) * arc * (0.08 + aSeed.z * 0.14);
        morphed.y += sin(swirlAngle) * arc * (0.06 + aSeed.z * 0.12);

        gl_Position = vec4(morphed.x / uAspect, morphed.y, 0.0, 1.0);

        gl_PointSize = clamp((aSize * 1.32 * (1.0 + influence * 0.16 + arc * 0.18)) * uDpr, 2.0, 4.2);

        // Shift particle hues smoothly toward brushed cool silver-white as they form the closed laptop
        vec3 silverTone = mix(vec3(0.84, 0.88, 0.90), vec3(0.95, 0.97, 0.98), aSeed.z);
        vec3 activeCol = mix(aColor, vec3(1.0, 0.94, 0.76), influence * 0.25 + arc * 0.22);
        vColor = mix(activeCol, silverTone, m * 0.88);
        vAlpha = mix(0.64, 0.88, max(influence * 0.45, max(arc * 0.45, m * 0.65)));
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
        // Fast full-bodied soft glow so letters read crisply at low GPU cost
        float strength = smoothstep(0.25, 0.03, d2);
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
    const aTargetLoc = gl.getAttribLocation(program, 'aTarget');
    const aSeedLoc = gl.getAttribLocation(program, 'aSeed');
    const aColorLoc = gl.getAttribLocation(program, 'aColor');
    const aSizeLoc = gl.getAttribLocation(program, 'aSize');

    const uTimeLoc = gl.getUniformLocation(program, 'uTime');
    const uAttractLoc = gl.getUniformLocation(program, 'uAttract');
    const uMorphLoc = gl.getUniformLocation(program, 'uMorph');
    const uMouseLoc = gl.getUniformLocation(program, 'uMouse');
    const uAspectLoc = gl.getUniformLocation(program, 'uAspect');
    const uDprLoc = gl.getUniformLocation(program, 'uDpr');

    const homeBuf = gl.createBuffer();
    const targetBuf = gl.createBuffer();
    const seedBuf = gl.createBuffer();
    const colorBuf = gl.createBuffer();
    const sizeBuf = gl.createBuffer();

    // Balanced high-contrast luminous palette against dark emerald (#07110F)
    const FACE_COLORS = [
      [0.36, 0.88, 0.69], // soft mint-emerald
      [0.95, 0.76, 0.34], // warm brand gold
      [0.96, 0.94, 0.88], // warm parchment cream
      [0.24, 0.74, 0.64]  // crisp teal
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
    let morphAmount = 0;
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

      // Rasterize tight CLOSED SILVER LAPTOP target aligned EXACTLY to frame 0.0s of laptop-open.mp4!
      // Frame 0.0s geometry inside the centered 16:9 video box (width: min(94vw, 1200px)):
      // top edge ~40.5% width at y=33.0%, bottom front edge ~45.2% width at y=63.5%
      const vidW = w <= 820 ? w * 0.98 : Math.min(w * 0.94, 1200);
      const vidH = vidW * (9 / 16);
      const vidLeft = (w - vidW) / 2;
      const vidTop = (h - vidH) / 2;

      const v2s = (vx, vy) => [vidLeft + vx * vidW, vidTop + vy * vidH];
      const topHalfW = 0.203;   // ~40.6% total width
      const botHalfW = 0.226;   // ~45.2% total width
      const topY = 0.332;
      const lipTopY = 0.606;
      const lipBotY = 0.634;

      const edgePts = [];
      const fillPts = [];

      // Sample pixel points along the closed laptop silhouette in viewport space
      const pushSeg = (ax, ay, bx, by, steps, bucket) => {
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const [sx, sy] = v2s(lerp(ax, bx, u), lerp(ay, by, u));
          bucket.push(sx, sy);
        }
      };

      // Top lid edge (rounded subtle corners)
      pushSeg(0.5 - topHalfW + 0.012, topY, 0.5 + topHalfW - 0.012, topY, 160, edgePts);
      // Left slanted lid edge
      pushSeg(0.5 - topHalfW, topY + 0.016, 0.5 - botHalfW, lipTopY - 0.008, 120, edgePts);
      // Right slanted lid edge
      pushSeg(0.5 + topHalfW, topY + 0.016, 0.5 + botHalfW, lipTopY - 0.008, 120, edgePts);
      // Corner arcs
      pushSeg(0.5 - topHalfW + 0.012, topY, 0.5 - topHalfW, topY + 0.016, 20, edgePts);
      pushSeg(0.5 + topHalfW - 0.012, topY, 0.5 + topHalfW, topY + 0.016, 20, edgePts);
      // Front metallic lip (double-thick crisp horizontal band + centered thumb notch!)
      const notchHalfW = 0.032;
      pushSeg(0.5 - botHalfW, lipTopY, 0.5 + botHalfW, lipTopY, 200, edgePts);
      pushSeg(0.5 - botHalfW + 0.004, (lipTopY + lipBotY) * 0.5, 0.5 - notchHalfW, (lipTopY + lipBotY) * 0.5, 80, edgePts);
      pushSeg(0.5 + notchHalfW, (lipTopY + lipBotY) * 0.5, 0.5 + botHalfW - 0.004, (lipTopY + lipBotY) * 0.5, 80, edgePts);
      // Thumb notch indent
      pushSeg(0.5 - notchHalfW, lipTopY + 0.008, 0.5 + notchHalfW, lipTopY + 0.008, 40, edgePts);
      pushSeg(0.5 - botHalfW + 0.004, lipBotY, 0.5 + botHalfW - 0.004, lipBotY, 200, edgePts);
      // Side lip verticals
      pushSeg(0.5 - botHalfW, lipTopY, 0.5 - botHalfW + 0.004, lipBotY, 18, edgePts);
      pushSeg(0.5 + botHalfW, lipTopY, 0.5 + botHalfW - 0.004, lipBotY, 18, edgePts);

      // Soft brushed silver lid surface fill (trapezoid interior)
      const fillCount = 6500;
      for (let i = 0; i < fillCount; i++) {
        const rv = Math.random();
        const halfWAtV = lerp(topHalfW, botHalfW, rv) - 0.006;
        const vx = 0.5 + (Math.random() * 2 - 1) * halfWAtV;
        const vy = lerp(topY + 0.006, lipTopY - 0.004, rv);
        const [sx, sy] = v2s(vx, vy);
        fillPts.push(sx, sy);
      }

      const edgeCount = edgePts.length >> 1;
      const fillLen = fillPts.length >> 1;

      actualCount = PARTICLE_COUNT;
      const homes = new Float32Array(actualCount * 3);
      const targets = new Float32Array(actualCount * 3);
      const seeds = new Float32Array(actualCount * 3);
      const colors = new Float32Array(actualCount * 3);
      const sizes = new Float32Array(actualCount);

      const scaleX = aspect * 0.96;
      const scaleY = 0.96;
      // 65% outer rim/edges/front lip -> razor-sharp silhouette; 35% soft brushed lid fill
      const edgeCutoff = Math.floor(actualCount * 0.65);

      for (let i = 0; i < actualCount; i++) {
        const o3 = i * 3;
        const pick = Math.floor(Math.random() * totalPts) * 2;
        const px = allPts[pick] + (Math.random() - 0.5) * 1.4;
        const py = allPts[pick + 1] + (Math.random() - 0.5) * 1.4;
        const col = FACE_COLORS[i % FACE_COLORS.length];

        homes[o3] = ((px / offW) * 2 - 1) * scaleX;
        homes[o3 + 1] = (1 - (py / offH) * 2) * scaleY;
        homes[o3 + 2] = 0;

        if (i < edgeCutoff && edgeCount > 0) {
          const ePick = Math.floor(Math.random() * edgeCount) * 2;
          const sx = edgePts[ePick] + (Math.random() - 0.5) * 2.4;
          const sy = edgePts[ePick + 1] + (Math.random() - 0.5) * 2.4;
          targets[o3] = ((sx / w) * 2 - 1) * aspect;
          targets[o3 + 1] = 1 - (sy / h) * 2;
          targets[o3 + 2] = 0;
        } else if (fillLen > 0) {
          const fPick = Math.floor(Math.random() * fillLen) * 2;
          const sx = fillPts[fPick];
          const sy = fillPts[fPick + 1];
          targets[o3] = ((sx / w) * 2 - 1) * aspect;
          targets[o3 + 1] = 1 - (sy / h) * 2;
          targets[o3 + 2] = 0;
        } else {
          targets[o3] = homes[o3];
          targets[o3 + 1] = homes[o3 + 1];
          targets[o3 + 2] = 0;
        }

        seeds[o3] = Math.random();
        seeds[o3 + 1] = Math.random();
        seeds[o3 + 2] = Math.random();

        colors[o3] = col[0];
        colors[o3 + 1] = col[1];
        colors[o3 + 2] = col[2];

        sizes[i] = 1.95 + Math.random() * 1.85;
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, homeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, homes, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aHomeLoc);
      gl.vertexAttribPointer(aHomeLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, targetBuf);
      gl.bufferData(gl.ARRAY_BUFFER, targets, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aTargetLoc);
      gl.vertexAttribPointer(aTargetLoc, 3, gl.FLOAT, false, 0, 0);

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
      // Normal alpha blend eliminates both invisible single dots AND blinding white additive blowouts
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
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

      gl.uniform1f(uTimeLoc, elapsedTime);
      gl.uniform1f(uAttractLoc, attract);
      gl.uniform1f(uMorphLoc, morphAmount);
      gl.uniform2f(uMouseLoc, smoothMouseX, smoothMouseY);
      gl.uniform1f(uAspectLoc, aspect);
      gl.uniform1f(uDprLoc, dpr);

      gl.drawArrays(gl.POINTS, 0, actualCount);
    }

    let lastDrawTime = 0;

    function tick(now) {
      if (!fieldActive) {
        loopRaf = null;
        return;
      }
      const isIdle = attract < 0.01 && morphAmount < 0.001 && !(pointerActive && (now - lastMoveTime) < 1050);
      // Full 60 FPS during cursor interaction or morph; calm ~20 FPS while idle
      if (!isIdle || (now - lastDrawTime) >= 48) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) * 0.001));
        lastFrameTime = now;
        lastDrawTime = now;
        renderFrame(dt);
      }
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
      setMorph(p) {
        morphAmount = clamp01(p);
      }
    };
  }

  // Lightweight 2D fallback only if WebGL is unavailable on very old browsers
  function createFallback2DField(canvas) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return { resize() {}, setActive() {}, setPointer() {}, clearPointer() {}, setMorph() {} };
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
    return { resize: draw, setActive() {}, setPointer() {}, clearPointer() {}, setMorph() {} };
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

  // ================= 2. 60FPS SCROLL ENGINE (1000vh, FULLY REVERSIBLE) =================
  function initScrollStory() {
    const track = document.getElementById('choose-track');
    const chooseBgEl = document.querySelector('.choose-bg');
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

    const laptopBgMatch = document.getElementById('laptop-bg-match');
    const laptopStage = document.getElementById('laptop-stage');
    const laptopVideoWrap = document.getElementById('laptop-video-wrap');
    const dashBgFill = document.getElementById('dash-bg-fill');
    const dashLiveFrame = document.getElementById('dash-live-frame');
    const dashLiveCanvas = document.getElementById('dash-live-canvas');
    const dashLiveCtx = dashLiveCanvas ? dashLiveCanvas.getContext('2d', { alpha: false }) : null;
    const portalDim = document.getElementById('portal-dim');
    const portalCenterWash = document.getElementById('portal-center-wash');
    const portalHeroTitle = document.getElementById('portal-hero-title');
    const portalBriefEls = [
      document.getElementById('portal-brief-0'),
      document.getElementById('portal-brief-1'),
      document.getElementById('portal-brief-2'),
      document.getElementById('portal-brief-3')
    ];
    const laptopZoomVignette = document.getElementById('laptop-zoom-vignette');
    const laptopCanvas = document.getElementById('laptop-canvas');
    const laptopCtx = laptopCanvas ? laptopCanvas.getContext('2d', { alpha: false }) : null;
    const devicesTagline = document.getElementById('devices-tagline');
    const devicesTaglineText = document.getElementById('devices-tagline-text');
    const devicesTaglineBar = document.getElementById('devices-tagline-bar');

    // Build persistent word spans for the bottom one-line tagline (zero layout thrash in render)
    const taglineWordEls = [];
    if (devicesTaglineText) {
      const frag = document.createDocumentFragment();
      TAGLINE_WORDS.forEach((item) => {
        const span = document.createElement('span');
        span.className = item.accent ? 'tagline-word is-accent' : 'tagline-word';
        span.textContent = item.text;
        frag.appendChild(span);
        taglineWordEls.push(span);
      });
      devicesTaglineText.textContent = '';
      devicesTaglineText.appendChild(frag);
    }

    // Apple Keynote-style 73-frame JPEG sequence (876KB total, ZERO H.264 decoder lag -> locked 60 FPS!)
    const LAPTOP_FRAME_COUNT = 73;
    const laptopFrames = new Array(LAPTOP_FRAME_COUNT);
    let laptopFramesPreloaded = false;
    let lastDrawnFrame = -1;

    function drawLaptopFrame(idx) {
      if (!laptopCtx || !laptopCanvas) return;
      const clampedIdx = Math.max(0, Math.min(LAPTOP_FRAME_COUNT - 1, idx));
      if (clampedIdx === lastDrawnFrame) return;
      const img = laptopFrames[clampedIdx];
      if (img && img.complete && img.naturalWidth > 0) {
        laptopCtx.drawImage(img, 0, 0, laptopCanvas.width, laptopCanvas.height);
        lastDrawnFrame = clampedIdx;
        return;
      }
      // Fallback to nearest loaded frame while progressive preload finishes
      for (let off = 1; off < LAPTOP_FRAME_COUNT; off++) {
        const prev = laptopFrames[clampedIdx - off];
        if (prev && prev.complete && prev.naturalWidth > 0) {
          laptopCtx.drawImage(prev, 0, 0, laptopCanvas.width, laptopCanvas.height);
          return;
        }
        const next = laptopFrames[clampedIdx + off];
        if (next && next.complete && next.naturalWidth > 0) {
          laptopCtx.drawImage(next, 0, 0, laptopCanvas.width, laptopCanvas.height);
          return;
        }
      }
    }

    function preloadLaptopFrames() {
      if (laptopFramesPreloaded) return;
      laptopFramesPreloaded = true;
      // Load frame 0 and final frame first for instant readiness, then fill sequentially
      const loadOne = (i) => {
        if (laptopFrames[i]) return;
        const img = new Image();
        img.decoding = 'async';
        img.src = `Assets/Graphics/laptop-frames/f_${String(i + 1).padStart(3, '0')}.jpg`;
        if (i === 0) {
          img.onload = () => { if (lastDrawnFrame < 0) drawLaptopFrame(0); };
        }
        if (prefersReducedMotion && i === LAPTOP_FRAME_COUNT - 1) {
          img.onload = () => drawLaptopFrame(LAPTOP_FRAME_COUNT - 1);
        }
        laptopFrames[i] = img;
      };
      loadOne(0);
      loadOne(LAPTOP_FRAME_COUNT - 1);
      for (let i = 1; i < LAPTOP_FRAME_COUNT - 1; i++) loadOne(i);
    }

    // Start lazy preloading as soon as page settles (or immediately on reduced motion)
    if (prefersReducedMotion) {
      preloadLaptopFrames();
    } else if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(preloadLaptopFrames, { timeout: 1500 });
    } else {
      setTimeout(preloadLaptopFrames, 400);
    }

    // 157-frame silky 8 fps Student Portal showcase (1120x630 exact 16:9, 5.9 MB total!)
    // Exact verified boundaries from updated student dashboard.mp4 (19.67s):
    //   Dashboard: 1..45 | Trans: 45..49 | Curriculum: 49..85 | Trans: 85..88
    //   Kosh AI stack+chat: 88..105, hold: 105..128 | Trans: 128..133 | Profile: 133..157
    const DASH_FRAME_COUNT = 157;
    const dashFrames = new Array(DASH_FRAME_COUNT);
    let dashFramesPreloaded = false;
    let lastDrawnDashFrame = -1;

    function drawDashFrame(idx) {
      if (!dashLiveCtx || !dashLiveCanvas) return;
      const clampedIdx = Math.max(0, Math.min(DASH_FRAME_COUNT - 1, idx));
      if (clampedIdx === lastDrawnDashFrame) return;
      const img = dashFrames[clampedIdx];
      if (img && img.complete && img.naturalWidth > 0) {
        dashLiveCtx.drawImage(img, 0, 0, dashLiveCanvas.width, dashLiveCanvas.height);
        lastDrawnDashFrame = clampedIdx;
        return;
      }
      for (let off = 1; off < DASH_FRAME_COUNT; off++) {
        const prev = dashFrames[clampedIdx - off];
        if (prev && prev.complete && prev.naturalWidth > 0) {
          dashLiveCtx.drawImage(prev, 0, 0, dashLiveCanvas.width, dashLiveCanvas.height);
          return;
        }
        const next = dashFrames[clampedIdx + off];
        if (next && next.complete && next.naturalWidth > 0) {
          dashLiveCtx.drawImage(next, 0, 0, dashLiveCanvas.width, dashLiveCanvas.height);
          return;
        }
      }
    }

    function preloadDashFrames() {
      if (dashFramesPreloaded) return;
      dashFramesPreloaded = true;
      const loadOne = (i) => {
        if (dashFrames[i]) return;
        const img = new Image();
        img.decoding = 'async';
        img.src = `Assets/Graphics/dashboard-frames/d_${String(i + 1).padStart(3, '0')}.jpg?v=4`;
        if (i === 0) {
          img.onload = () => { if (lastDrawnDashFrame < 0) drawDashFrame(0); };
        }
        dashFrames[i] = img;
      };
      // Prioritize hero frame 1 and key section entry frames first
      [0, 48, 87, 104, 132, 156].forEach(loadOne);
      for (let i = 0; i < DASH_FRAME_COUNT; i++) loadOne(i);
    }
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(preloadDashFrames, { timeout: 1200 });
    } else {
      setTimeout(preloadDashFrames, 300);
    }

    onlyWindChars = buildPersistentWindChars(onlyTyped, ONLY_TEXT, 'wind-char');
    everyWindChars = buildPersistentWindChars(everydayLine, EVERY_TEXT, 'wind-char');
    koshWindChars = buildPersistentWindChars(koshCaption, KOSH_TEXT, 'kosh-wind-char', [KOSH_ACCENT_START, KOSH_ACCENT_END]);

    const particleField = createKoshParticleField(koshCanvas);

    window.addEventListener('pointermove', (e) => {
      particleField.setPointer(e.clientX, e.clientY);
    }, { passive: true });
    document.addEventListener('pointerleave', () => {
      particleField.clearPointer();
    }, { passive: true });
    window.addEventListener('blur', () => {
      particleField.clearPointer();
    }, { passive: true });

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
    let wrapW = Math.min(vw * 0.94, 1200);
    let wrapH = wrapW * (9 / 16);
    let targetZoomScale = 3.2;
    let zoomShiftX = 0;
    let zoomShiftY = 0;

    function computeLaptopZoomMetrics() {
      wrapW = isMobile ? vw : Math.min(vw * 0.94, 1200);
      wrapH = wrapW * (9 / 16);
      // Exact inner white screen rect of f_073.jpg: x=[347..773] w=427 (38.125%), y=[149..427] h=279 (44.286%), center=(50%, 45.714%)
      const scrW0 = wrapW * (427 / 1120);
      const scrH0 = wrapH * (279 / 630);
      // Leave clean vertical clearance for the split navbar so the entire portal fits unobstructed on screen
      const maxFinalW = vw * (isMobile ? 0.96 : 0.94);
      const maxFinalH = vh - (isMobile ? 96 : 112);
      const fitScale = Math.min(maxFinalW / Math.max(1, scrW0), maxFinalH / Math.max(1, scrH0));
      targetZoomScale = Math.max(1.4, fitScale);
      zoomShiftX = 0;
      zoomShiftY = (0.5 - 0.45714) * wrapH;
      // Set dash-live-frame's base CSS box to its FINAL full-fit size so the GPU ALWAYS downsamples (ZERO blur!)
      if (dashLiveFrame) {
        const finalW = Math.round(scrW0 * targetZoomScale);
        const finalH = Math.round(scrH0 * targetZoomScale);
        dashLiveFrame.style.width = `${finalW}px`;
        dashLiveFrame.style.height = `${finalH}px`;
      }
    }
    computeLaptopZoomMetrics();

    let tgtP = 0;
    let curP = 0;
    let rafId = null;
    let lastTime = 0;
    let koshVideoPlaying = false;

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
      computeLaptopZoomMetrics();
      particleField.resize();
      onScroll();
    }
    computeClockCenterOffset();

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

    function render(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      curP = lerp(curP, tgtP, 1 - Math.exp(-12 * dt));

      // Map 3320vh track seamlessly:
      //   0.000 -> 0.5783 (first 1920vh): Stages 1-4E mapped 1:1 to exact previous timing
      //   0.5783 -> 1.000 (next 1400vh): Apple-style Student Portal showcase (Title -> Dashboard -> Curriculum -> Kosh AI -> Profile)
      const rawP = curP;
      const zoomPhaseP = clamp01(rawP * (3320 / 1920));
      const stageP = clamp01(rawP * (3320 / 1500));
      const portalP = clamp01((rawP - (1920 / 3320)) / (1400 / 3320));

      if (scrollCue && introDone) {
        scrollCue.style.opacity = Math.max(0, 1 - stageP * 20).toFixed(3);
      }

      // ---- STAGE 1 (0.00 -> 0.15): SHATTER ----
      if (introDone && shards.length > 0 && stageP <= 0.18) {
        const shatterP = clamp01((stageP - 0.01) / 0.14);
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
        const heroHidden = stageP > 0.15;
        heroStage.style.opacity = heroHidden ? '0' : '1';
        heroStage.style.visibility = heroHidden ? 'hidden' : 'visible';
      }

      // ---- STAGE 2 (0.12 -> 0.62): CLOCK + SYNCED TYPING + HOLD + RIGHT->LEFT WIND ----
      // Cleanly reaches opacity:0 & visibility:hidden at stageP = 0.62!
      const wind2P = clamp01((stageP - 0.51) / 0.105);
      const clockFadeOut = stageP >= 0.62 ? 0 : (1 - clamp01((stageP - 0.595) / 0.025));
      const clockOp = stageP >= 0.62 ? 0 : easeOutCubic(clamp01((stageP - 0.12) / 0.08)) * clockFadeOut;
      const clockVisible = clockOp > 0.001 && stageP < 0.62;

      if (clockStage) {
        clockStage.style.opacity = clockVisible ? clockOp.toFixed(3) : '0';
        clockStage.style.visibility = clockVisible ? 'visible' : 'hidden';
      }

      if (clockVisible) {
        const clockEnter = easeOutCubic(clamp01((stageP - 0.12) / 0.08));
        const clockSweep = clamp01((stageP - 0.16) / 0.12);
        const moveLeftP = easeOutCubic(clamp01((stageP - 0.28) / 0.05));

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

        const typeP = clamp01((stageP - 0.33) / 0.07);
        const charCount = Math.floor(typeP * ONLY_TEXT.length);
        if (onlyCaret) {
          const showOnlyCaret = stageP >= 0.33 && charCount < ONLY_TEXT.length && wind2P <= 0.001;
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

        const everyPopRaw = clamp01((stageP - 0.40) / 0.05);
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

      // ---- CLEAN EMPTY BREATHING GAP (stageP 0.62 -> 0.67 = ~5% / ~45-50vh) ----
      // Both Stage 2 and Stage 3 stay opacity:0 & visibility:hidden so transitions never overlap!

      // ---- STAGE 3 (0.67 -> 0.83) + MORPH (0.81 -> 0.87) + CROSS-FADE (0.86 -> 0.89) + VIDEO SCRUB (0.89 -> 1.00) ----
      const koshZoom = easeOutCubic(clamp01((stageP - 0.67) / 0.07));
      const koshLift = easeOutCubic(clamp01((stageP - 0.74) / 0.03));
      const fadeOutP = clamp01((stageP - 0.80) / 0.03); // avatar & caption fade out cleanly
      const morphP = clamp01((stageP - 0.81) / 0.06);   // 18k particles morph KoshAI -> closed silver laptop
      const crossFadeP = prefersReducedMotion
        ? (stageP >= 0.80 ? 1 : 0)
        : clamp01((stageP - 0.86) / 0.03);              // cross-fade particle laptop -> laptop-open.mp4 frame 0.0s
      const scrubP = clamp01((stageP - 0.89) / 0.11);   // scroll-scrub laptop-open.mp4 (0.0s -> duration)

      const particlesActive = !prefersReducedMotion && stageP >= 0.67 && stageP < 0.89;
      const avatarOp = stageP < 0.67 ? 0 : koshZoom * (1 - fadeOutP);
      const avatarVisible = avatarOp > 0.01;
      const laptopVisible = crossFadeP > 0.002;

      if (koshStage) {
        const koshStageOp = stageP < 0.67 ? 0 : Math.max(avatarOp, koshZoom * (1 - crossFadeP));
        koshStage.style.opacity = particlesActive || avatarVisible ? koshStageOp.toFixed(3) : '0';
        koshStage.style.visibility = particlesActive || avatarVisible ? 'visible' : 'hidden';
      }

      // Stop WebGL loop completely outside [0.67, 0.89) to free GPU
      particleField.setActive(particlesActive);
      particleField.setMorph(morphP);

      // Pause ambient background orbs while Stage 3 WebGL or Stage 4 video is active
      if (chooseBgEl) {
        chooseBgEl.classList.toggle('is-paused', particlesActive || laptopVisible);
      }

      if (koshCanvas) {
        koshCanvas.style.opacity = (koshZoom * (1 - crossFadeP)).toFixed(3);
        koshCanvas.style.transform = `scale(${(0.92 + 0.08 * koshZoom).toFixed(3)})`;
      }

      // Pause avatar video whenever hidden
      if (koshVideo) {
        if (avatarVisible && !koshVideoPlaying) {
          koshVideoPlaying = true;
          koshVideo.play().catch(() => {});
        } else if (!avatarVisible && koshVideoPlaying) {
          koshVideoPlaying = false;
          koshVideo.pause();
        }
      }

      if (particlesActive || avatarVisible) {
        if (koshAvatarWrap) {
          const zoomScale = 0.15 + 0.85 * koshZoom;
          const liftScale = 1 - 0.06 * koshLift;
          const fadeScale = 1 - 0.08 * fadeOutP;
          const liftY = koshLift * (isMobile ? -20 : -26) - fadeOutP * 16;
          koshAvatarWrap.style.transform = `translate3d(0, ${liftY.toFixed(1)}px, 0) scale(${(zoomScale * liftScale * fadeScale).toFixed(3)})`;
          koshAvatarWrap.style.opacity = avatarOp.toFixed(3);
        }

        if (koshCaption) {
          const capOp = koshLift * (1 - fadeOutP);
          const capY = (1 - koshLift) * 20 + fadeOutP * 12;
          koshCaption.style.opacity = capOp.toFixed(3);
          koshCaption.style.transform = `translate3d(-50%, ${capY.toFixed(1)}px, 0)`;
        }
      }

      // ---- STAGE 4: SEAMLESS FULL-SCREEN STUDIO BACKDROP + SCROLL-SCRUBBED laptop-open.mp4 ----
      // Full-screen studio dark backdrop fades in right as particles finish morphing (0.83 -> 0.89)
      const bgMatchP = prefersReducedMotion
        ? (stageP >= 0.80 ? 1 : 0)
        : easeOutCubic(clamp01((stageP - 0.83) / 0.06));
      if (laptopBgMatch) {
        const bgShow = bgMatchP > 0.002;
        laptopBgMatch.style.opacity = bgShow ? bgMatchP.toFixed(3) : '0';
        laptopBgMatch.style.visibility = bgShow ? 'visible' : 'hidden';
      }

      if (stageP >= 0.55) preloadLaptopFrames();

      // ---- STAGE 4B/4C/4D (zoomPhaseP 0.782 -> 0.915): BOTTOM TAGLINE ENTER -> HOLD -> EXIT DOWN ----
      const taglineInRaw = prefersReducedMotion
        ? (zoomPhaseP >= 0.782 ? 1 : 0)
        : clamp01((zoomPhaseP - 0.782) / 0.048);
      const taglineOutRaw = prefersReducedMotion
        ? 0
        : clamp01((zoomPhaseP - 0.875) / 0.040);

      // ---- STAGE 4E (zoomPhaseP 0.892 -> 0.984): ZOOM INTO LAPTOP SCREEN ----
      const zoomRaw = prefersReducedMotion
        ? 0
        : clamp01((zoomPhaseP - 0.892) / 0.092);
      const zEase = easeInOutCubic(zoomRaw);

      if (laptopStage) {
        laptopStage.style.opacity = laptopVisible ? easeOutCubic(crossFadeP).toFixed(3) : '0';
        laptopStage.style.visibility = laptopVisible ? 'visible' : 'hidden';
      }
      const finalOffsetY = isMobile ? 20 : 28;
      if (laptopVideoWrap) {
        laptopVideoWrap.style.opacity = laptopVisible ? '1' : '0';
        if (zEase <= 0.0005) {
          laptopVideoWrap.style.transform = 'translate3d(0, 0, 0) scale(1)';
        } else {
          const s = lerp(1, targetZoomScale, zEase);
          const dx = zoomShiftX * zEase;
          const dy = (zoomShiftY + finalOffsetY) * zEase;
          laptopVideoWrap.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
        }
      }

      if (dashBgFill) {
        // Softly dissolve dark bezels into #F8F7F5 parchment background near the end of the zoom
        const bgFade = prefersReducedMotion
          ? 0
          : easeInOutCubic(clamp01((zoomRaw - 0.68) / 0.30));
        const showBg = laptopVisible && bgFade > 0.002;
        dashBgFill.style.opacity = showBg ? bgFade.toFixed(3) : '0';
        dashBgFill.style.visibility = showBg ? 'visible' : 'hidden';
      }

      if (dashLiveFrame) {
        // Pixel-locked to the exact laptop inner screen rect (s / targetZoomScale <= 1.0 ALWAYS -> razor sharp on every frame!)
        const dashFade = easeInOutCubic(clamp01((zoomRaw - 0.04) / 0.24));
        const showDash = laptopVisible && dashFade > 0.002;
        dashLiveFrame.style.opacity = showDash ? dashFade.toFixed(3) : '0';
        dashLiveFrame.style.visibility = showDash ? 'visible' : 'hidden';
        if (showDash) {
          const s = lerp(1, targetZoomScale, zEase);
          const relScale = s / Math.max(0.001, targetZoomScale);
          // Matches laptopVideoWrap's exact live screen center (0px drift at every frame!)
          const centerY = lerp(-zoomShiftY, finalOffsetY, zEase);
          dashLiveFrame.style.transform = `translate3d(-50%, calc(-50% + ${centerY.toFixed(2)}px), 0) scale(${relScale.toFixed(4)})`;
        }
      }

      // ---- STAGE 5 (portalP 0.00 -> 1.00 = 1400vh): APPLE-STYLE STUDENT PORTAL TOUR ----
      // Silky 8 fps playback (157 frames) synced strictly to the updated video's verified boundaries
      if (stageP >= 0.55) preloadDashFrames();
      if (laptopVisible) {
        let targetDashIdx = 0; // Frame 1 (index 0) during zoom & "The Student Portal." title
        if (portalP >= 0.17 && portalP < 0.34) {
          // Dashboard: frames 1 -> 45 (indices 0 -> 44)
          targetDashIdx = Math.round(lerp(0, 44, (portalP - 0.17) / 0.17));
        } else if (portalP >= 0.34 && portalP < 0.39) {
          // Smooth fade transition into Curriculum: frames 45 -> 49 (indices 44 -> 48)
          targetDashIdx = Math.round(lerp(44, 48, (portalP - 0.34) / 0.05));
        } else if (portalP >= 0.39 && portalP < 0.56) {
          // Curriculum: frames 49 -> 85 (indices 48 -> 84)
          targetDashIdx = Math.round(lerp(48, 84, (portalP - 0.39) / 0.17));
        } else if (portalP >= 0.56 && portalP < 0.61) {
          // Click transition into Kosh AI: frames 85 -> 88 (indices 84 -> 87)
          targetDashIdx = Math.round(lerp(84, 87, (portalP - 0.56) / 0.05));
        } else if (portalP >= 0.61 && portalP < 0.79) {
          // Kosh AI: smooth card stack & chat slide-in 88 -> 105 (87 -> 104), calm hold 105 -> 128 (104 -> 127)
          const kp = (portalP - 0.61) / 0.18;
          targetDashIdx = kp < 0.52
            ? Math.round(lerp(87, 104, kp / 0.52))
            : Math.round(lerp(104, 127, (kp - 0.52) / 0.48));
        } else if (portalP >= 0.79 && portalP < 0.83) {
          // Fade transition into Student Profile: frames 128 -> 133 (indices 127 -> 132)
          targetDashIdx = Math.round(lerp(127, 132, (portalP - 0.79) / 0.04));
        } else if (portalP >= 0.83) {
          // Student Profile: frames 133 -> 157 (indices 132 -> 156)
          targetDashIdx = Math.round(lerp(132, 156, clamp01((portalP - 0.83) / 0.15)));
        }
        drawDashFrame(targetDashIdx);
      }

      if (portalDim) {
        const dimP = easeOutCubic(clamp01(portalP / 0.06));
        const showDim = laptopVisible && dimP > 0.002;
        portalDim.style.opacity = showDim ? dimP.toFixed(3) : '0';
        portalDim.style.visibility = showDim ? 'visible' : 'hidden';
      }

      if (portalCenterWash) {
        // Soft center dim strictly during "The Student Portal" center hero title
        const washIn = easeOutCubic(clamp01((portalP - 0.01) / 0.05));
        const washOut = easeInCubic(clamp01((portalP - 0.12) / 0.05));
        const washOp = washIn * (1 - washOut);
        const showWash = laptopVisible && washOp > 0.002;
        portalCenterWash.style.opacity = showWash ? washOp.toFixed(3) : '0';
        portalCenterWash.style.visibility = showWash ? 'visible' : 'hidden';
      }

      if (portalHeroTitle) {
        const tIn = easeOutCubic(clamp01((portalP - 0.025) / 0.05));
        const tOut = easeInCubic(clamp01((portalP - 0.125) / 0.04));
        const tOp = tIn * (1 - tOut);
        const showT = laptopVisible && tOp > 0.002;
        portalHeroTitle.style.opacity = showT ? tOp.toFixed(3) : '0';
        portalHeroTitle.style.visibility = showT ? 'visible' : 'hidden';
        if (showT) {
          const yOff = (1 - tIn) * 32 - tOut * 28;
          const sc = (0.93 + 0.07 * tIn) * (1 - 0.04 * tOut);
          portalHeroTitle.style.transform = `translate3d(-50%, calc(-50% + ${yOff.toFixed(1)}px), 0) scale(${sc.toFixed(3)})`;
        }
      }

      // 4 Apple-style bottom briefs: [inStart, inEnd, outStart, outEnd]
      const briefWindows = [
        [0.17, 0.215, 0.305, 0.34], // Dashboard
        [0.39, 0.435, 0.525, 0.56], // Curriculum
        [0.61, 0.655, 0.750, 0.79], // Kosh AI
        [0.83, 0.875, 1.050, 1.10]  // Student Profile (stays crisp at end)
      ];
      for (let i = 0; i < portalBriefEls.length; i++) {
        const el = portalBriefEls[i];
        if (!el) continue;
        const [sIn, eIn, sOut, eOut] = briefWindows[i];
        const bIn = easeOutCubic(clamp01((portalP - sIn) / Math.max(0.001, eIn - sIn)));
        const bOut = sOut <= 1 ? easeInCubic(clamp01((portalP - sOut) / Math.max(0.001, eOut - sOut))) : 0;
        const bOp = bIn * (1 - bOut);
        const showB = laptopVisible && bOp > 0.002;
        el.style.opacity = showB ? bOp.toFixed(3) : '0';
        el.style.visibility = showB ? 'visible' : 'hidden';
        if (showB) {
          const yOff = (1 - bIn) * 26 + bOut * 20;
          const sc = (0.96 + 0.04 * bIn) * (1 - 0.02 * bOut);
          el.style.transform = `translate3d(-50%, ${yOff.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
        }
      }

      if (laptopZoomVignette) {
        laptopZoomVignette.style.opacity = '0';
      }

      if (devicesTagline) {
        const tagVisible = laptopVisible && taglineInRaw > 0.002 && taglineOutRaw < 0.998;
        devicesTagline.style.opacity = tagVisible ? '1' : '0';
        devicesTagline.style.visibility = tagVisible ? 'visible' : 'hidden';
        if (tagVisible) {
          const outEase = easeInCubic(taglineOutRaw);
          devicesTagline.style.transform = `translate3d(-50%, ${(outEase * 36).toFixed(1)}px, 0)`;

          const n = taglineWordEls.length;
          for (let i = 0; i < n; i++) {
            const el = taglineWordEls[i];
            const inStart = (i / Math.max(1, n)) * 0.42;
            const localIn = easeOutCubic(clamp01((taglineInRaw - inStart) / 0.58));
            const outStart = ((n - 1 - i) / Math.max(1, n)) * 0.28;
            const localOut = easeInCubic(clamp01((taglineOutRaw - outStart) / 0.72));
            const wOp = localIn * (1 - localOut);
            const wY = (1 - localIn) * 26 + localOut * 22;
            const wScale = (0.92 + 0.08 * localIn) * (1 - 0.04 * localOut);
            el.style.opacity = wOp.toFixed(3);
            el.style.transform = `translate3d(0, ${wY.toFixed(1)}px, 0) scale(${wScale.toFixed(3)})`;
          }

          if (devicesTaglineBar) {
            const barIn = easeOutCubic(clamp01((taglineInRaw - 0.28) / 0.65));
            const barOut = easeInCubic(clamp01(taglineOutRaw / 0.55));
            const barScale = barIn * (1 - barOut);
            devicesTaglineBar.style.opacity = (barIn * (1 - barOut)).toFixed(3);
            devicesTaglineBar.style.transform = `scaleX(${barScale.toFixed(3)})`;
          }
        }
      }

      if (laptopVisible) {
        const targetIdx = prefersReducedMotion
          ? LAPTOP_FRAME_COUNT - 1
          : Math.round(scrubP * (LAPTOP_FRAME_COUNT - 1));
        drawLaptopFrame(targetIdx);
      }

      // Wind streaks strictly for Stage 2 right->left exit
      if (wind2P > 0.002 && wind2P < 0.998) {
        applyWindStreaks(wind2P, -1);
      } else if (windStreaksWrap) {
        windStreaksWrap.style.opacity = '0';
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
