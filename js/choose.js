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

        // Smooth staggered morph from "KoshAI" text into the centered open laptop silhouette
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

        // Subtle mid-flight glow lift with normal alpha blending (never blows out white)
        vColor = mix(aColor, vec3(1.0, 0.94, 0.76), influence * 0.25 + arc * 0.25);
        vAlpha = mix(0.64, 0.86, max(influence * 0.5, arc * 0.45));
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

      // Rasterize crisp centered open LAPTOP target silhouette matching #laptop-stage dimensions
      const lapCanvas = document.createElement('canvas');
      lapCanvas.width = offW;
      lapCanvas.height = offH;
      const lctx = lapCanvas.getContext('2d');
      lctx.clearRect(0, 0, offW, offH);

      const lidTargetPx = w <= 820 ? w * 0.88 : Math.min(w * 0.76, 760);
      const lidW = Math.min(offW * 0.88, offW * (lidTargetPx / Math.max(1, w)) * 0.96);
      const lidH = lidW * (10 / 16);
      const hingeH = Math.max(4, offH * 0.014);
      const baseH = lidH * 0.22;
      const totalH = lidH + hingeH + baseH;
      const lidX = (offW - lidW) / 2;
      const lidY = (offH - totalH) / 2 + offH * 0.02;

      // Outer screen lid bezel (bright stroke + subtle fill so frame reads crisply)
      lctx.strokeStyle = '#FFFFFF';
      lctx.lineWidth = Math.max(4, lidW * 0.018);
      lctx.beginPath();
      if (lctx.roundRect) {
        lctx.roundRect(lidX, lidY, lidW, lidH, [10, 10, 3, 3]);
      } else {
        lctx.rect(lidX, lidY, lidW, lidH);
      }
      lctx.stroke();

      // Subtle inner display bezel & center logo dot highlight
      lctx.strokeStyle = 'rgba(255,255,255,0.65)';
      lctx.lineWidth = Math.max(2, lidW * 0.006);
      lctx.strokeRect(lidX + lidW * 0.032, lidY + lidH * 0.055, lidW * 0.936, lidH * 0.875);

      // Subtle sparse display fill & center glow ring
      lctx.fillStyle = 'rgba(255,255,255,0.20)';
      lctx.fillRect(lidX + lidW * 0.04, lidY + lidH * 0.07, lidW * 0.92, lidH * 0.85);
      lctx.strokeStyle = 'rgba(255,255,255,0.75)';
      lctx.lineWidth = Math.max(2, lidW * 0.012);
      lctx.beginPath();
      lctx.arc(offW / 2, lidY + lidH * 0.49, Math.max(12, lidW * 0.065), 0, Math.PI * 2);
      lctx.stroke();

      // Slim horizontal hinge bar
      const hingeY = lidY + lidH + 1;
      lctx.fillStyle = '#FFFFFF';
      lctx.fillRect(lidX + lidW * 0.02, hingeY, lidW * 0.96, hingeH);

      // Trapezoidal wider keyboard base deck
      const baseTopY = hingeY + hingeH + 1;
      const baseBotY = baseTopY + baseH;
      const baseTopW = lidW * 1.01;
      const baseBotW = lidW * 1.13;
      lctx.beginPath();
      lctx.moveTo(offW / 2 - baseTopW / 2, baseTopY);
      lctx.lineTo(offW / 2 + baseTopW / 2, baseTopY);
      lctx.lineTo(offW / 2 + baseBotW / 2, baseBotY);
      lctx.lineTo(offW / 2 - baseBotW / 2, baseBotY);
      lctx.closePath();
      lctx.fillStyle = 'rgba(255,255,255,0.34)';
      lctx.fill();
      lctx.strokeStyle = '#FFFFFF';
      lctx.lineWidth = Math.max(3, lidW * 0.012);
      lctx.stroke();

      // Horizontal keyboard key-row ticks
      lctx.strokeStyle = 'rgba(255,255,255,0.85)';
      lctx.lineWidth = 2;
      for (let r = 0; r < 3; r++) {
        const ry = baseTopY + baseH * (0.20 + r * 0.16);
        const rw = lerp(baseTopW * 0.80, baseBotW * 0.78, (r + 1) / 4);
        lctx.beginPath();
        lctx.moveTo(offW / 2 - rw / 2, ry);
        lctx.lineTo(offW / 2 + rw / 2, ry);
        lctx.stroke();
      }

      // Centered trackpad outline near front edge
      const tpW = lidW * 0.28;
      const tpH = baseH * 0.26;
      lctx.strokeStyle = '#FFFFFF';
      lctx.lineWidth = 2;
      lctx.strokeRect(offW / 2 - tpW / 2, baseTopY + baseH * 0.66, tpW, tpH);

      const lapPixels = lctx.getImageData(0, 0, offW, offH).data;
      const lapPts = [];
      for (let y = 1; y < offH - 1; y++) {
        const row = y * offW;
        for (let x = 1; x < offW - 1; x++) {
          const alpha = lapPixels[(row + x) * 4 + 3];
          if (alpha > 45) {
            lapPts.push(x, y);
            // Weight crisp bezel/edge pixels higher so the laptop frame stands out sharply
            if (alpha > 190) lapPts.push(x, y);
          }
        }
      }
      const totalLapPts = lapPts.length >> 1;

      actualCount = PARTICLE_COUNT;
      const homes = new Float32Array(actualCount * 3);
      const targets = new Float32Array(actualCount * 3);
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

        homes[o3] = ((px / offW) * 2 - 1) * scaleX;
        homes[o3 + 1] = (1 - (py / offH) * 2) * scaleY;
        homes[o3 + 2] = 0;

        if (totalLapPts > 0) {
          const tPick = Math.floor(Math.random() * totalLapPts) * 2;
          const tx = lapPts[tPick] + (Math.random() - 0.5) * 1.1;
          const ty = lapPts[tPick + 1] + (Math.random() - 0.5) * 1.1;
          targets[o3] = ((tx / offW) * 2 - 1) * scaleX;
          targets[o3 + 1] = (1 - (ty / offH) * 2) * scaleY;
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

    const laptopStage = document.getElementById('laptop-stage');
    const laptopUnit = document.getElementById('laptop-unit');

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

      if (scrollCue && introDone) {
        scrollCue.style.opacity = Math.max(0, 1 - curP * 20).toFixed(3);
      }

      // ---- STAGE 1 (0.00 -> 0.15): SHATTER ----
      if (introDone && shards.length > 0 && curP <= 0.18) {
        const shatterP = clamp01((curP - 0.01) / 0.14);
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
        const heroHidden = curP > 0.15;
        heroStage.style.opacity = heroHidden ? '0' : '1';
        heroStage.style.visibility = heroHidden ? 'hidden' : 'visible';
      }

      // ---- STAGE 2 (0.12 -> 0.62): CLOCK + SYNCED TYPING + HOLD + RIGHT->LEFT WIND ----
      // Cleanly reaches opacity:0 & visibility:hidden at curP = 0.62!
      const wind2P = clamp01((curP - 0.51) / 0.105);
      const clockFadeOut = curP >= 0.62 ? 0 : (1 - clamp01((curP - 0.595) / 0.025));
      const clockOp = curP >= 0.62 ? 0 : easeOutCubic(clamp01((curP - 0.12) / 0.08)) * clockFadeOut;
      const clockVisible = clockOp > 0.001 && curP < 0.62;

      if (clockStage) {
        clockStage.style.opacity = clockVisible ? clockOp.toFixed(3) : '0';
        clockStage.style.visibility = clockVisible ? 'visible' : 'hidden';
      }

      if (clockVisible) {
        const clockEnter = easeOutCubic(clamp01((curP - 0.12) / 0.08));
        const clockSweep = clamp01((curP - 0.16) / 0.12);
        const moveLeftP = easeOutCubic(clamp01((curP - 0.28) / 0.05));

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

        const typeP = clamp01((curP - 0.33) / 0.07);
        const charCount = Math.floor(typeP * ONLY_TEXT.length);
        if (onlyCaret) {
          const showOnlyCaret = curP >= 0.33 && charCount < ONLY_TEXT.length && wind2P <= 0.001;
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

        const everyPopRaw = clamp01((curP - 0.40) / 0.05);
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

      // ---- CLEAN EMPTY BREATHING GAP (curP 0.62 -> 0.67 = ~5% / ~45-50vh) ----
      // Both Stage 2 and Stage 3 stay opacity:0 & visibility:hidden so transitions never overlap!

      // ---- STAGE 3 (0.67 -> 0.90) + PARTICLE MORPH (0.87 -> 0.96) + REAL LAPTOP REVEAL (0.95 -> 1.00) ----
      const koshZoom = easeOutCubic(clamp01((curP - 0.67) / 0.10));
      const koshLift = easeOutCubic(clamp01((curP - 0.77) / 0.04));
      const fadeOutP = clamp01((curP - 0.86) / 0.04); // avatar & caption fade out
      const morphP = clamp01((curP - 0.87) / 0.09);   // 18k particles morph KoshAI -> laptop
      const laptopRevealP = prefersReducedMotion
        ? (curP >= 0.86 ? 1 : 0)
        : clamp01((curP - 0.95) / 0.05);              // cross-fade particle laptop -> real CSS laptop

      const canvasFadeOut = 1 - laptopRevealP;
      const stage3Visible = curP >= 0.67 && curP < 0.995;
      const avatarOp = curP < 0.67 ? 0 : koshZoom * (1 - fadeOutP);
      const avatarVisible = avatarOp > 0.01;
      const laptopVisible = laptopRevealP > 0.002;

      if (koshStage) {
        const koshStageOp = curP < 0.67 ? 0 : (koshZoom * canvasFadeOut);
        koshStage.style.opacity = stage3Visible ? Math.max(koshStageOp, avatarOp).toFixed(3) : '0';
        koshStage.style.visibility = stage3Visible ? 'visible' : 'hidden';
      }

      // WebGL loop runs strictly from curP >= 0.67 until curP >= 0.995
      particleField.setActive(stage3Visible);
      particleField.setMorph(morphP);

      // Pause ambient background orbs while Stage 3 WebGL or Stage 4 laptop runs
      if (chooseBgEl) {
        chooseBgEl.classList.toggle('is-paused', stage3Visible || laptopVisible);
      }

      if (koshCanvas) {
        koshCanvas.style.opacity = (koshZoom * canvasFadeOut).toFixed(3);
        koshCanvas.style.transform = `scale(${(0.92 + 0.08 * koshZoom).toFixed(3)})`;
      }

      // Pause video immediately once avatar fades out to save GPU decoding
      if (koshVideo) {
        if (avatarVisible && !koshVideoPlaying) {
          koshVideoPlaying = true;
          koshVideo.play().catch(() => {});
        } else if (!avatarVisible && koshVideoPlaying) {
          koshVideoPlaying = false;
          koshVideo.pause();
        }
      }

      if (stage3Visible) {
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

      // ---- STAGE 4: REAL CSS/SVG LAPTOP CROSS-FADE (0.95 -> 1.00) ----
      if (laptopStage) {
        const lapEase = easeOutCubic(laptopRevealP);
        laptopStage.style.opacity = laptopVisible ? lapEase.toFixed(3) : '0';
        laptopStage.style.visibility = laptopVisible ? 'visible' : 'hidden';
        if (laptopUnit && laptopVisible) {
          laptopUnit.style.transform = `scale(${(0.96 + 0.04 * lapEase).toFixed(3)})`;
        }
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
