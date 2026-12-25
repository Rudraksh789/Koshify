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

  // ================= HIGH-DENSITY 60FPS "KoshAI" DUST PARTICLE ENGINE =================
  // Uses typed Float32Arrays + direct 32-bit Uint32Array ImageData blitting for zero-lag 60fps
  function createKoshParticleField(canvas) {
    if (!canvas || prefersReducedMotion) {
      return { resize() {}, setActive() {}, setPointer() {} };
    }

    const ctx = canvas.getContext('2d', { alpha: true });
    let w = 0;
    let h = 0;
    let count = 0;
    let imgData = null;
    let buf32 = null;

    let homeX = null;
    let homeY = null;
    let px = null;
    let py = null;
    let vx = null;
    let vy = null;
    let pColor = null;

    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = false;
    let lastMoveTime = 0;
    let fieldActive = false;
    let loopRaf = null;

    // Pack RGBA into little-endian ABGR 32-bit int for direct pixel writes
    const COLOR_PALETTE = [
      (135 << 24) | (153 << 16) | (211 << 8) | 52,   // emerald mint rgba(52,211,153,0.53)
      (115 << 24) | (59 << 16)  | (169 << 8) | 229,  // brand gold   rgba(229,169,59,0.45)
      (105 << 24) | (244 << 16) | (247 << 8) | 248,  // parchment    rgba(248,247,244,0.41)
      (125 << 24) | (107 << 16) | (130 << 8) | 36    // teal         rgba(36,130,107,0.49)
    ];

    function buildTextParticles() {
      const dpr = Math.min(1, window.devicePixelRatio > 1 ? 1 : 1);
      w = Math.max(320, Math.round(window.innerWidth * dpr));
      h = Math.max(240, Math.round(window.innerHeight * dpr));
      canvas.width = w;
      canvas.height = h;
      imgData = ctx.createImageData(w, h);
      buf32 = new Uint32Array(imgData.data.buffer);

      // Rasterize giant edge-to-edge "KoshAI" text onto offscreen canvas
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      octx.clearRect(0, 0, w, h);

      let fontSize = Math.round(w * 0.34);
      octx.font = `700 ${fontSize}px "Bebas Neue", "Plus Jakarta Sans", sans-serif`;
      const measured = octx.measureText('KoshAI').width || 1;
      fontSize = Math.floor(fontSize * ((w * 0.94) / measured));
      fontSize = Math.min(fontSize, Math.round(h * 0.78));

      octx.font = `700 ${fontSize}px "Bebas Neue", "Plus Jakarta Sans", sans-serif`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillStyle = '#FFFFFF';
      octx.fillText('KoshAI', w / 2, h / 2 + fontSize * 0.03);

      const pixels = octx.getImageData(0, 0, w, h).data;
      const step = w > 1100 ? 3 : 2;
      const maxParticles = 24000;
      const xs = [];
      const ys = [];

      for (let y = 0; y < h; y += step) {
        const rowOffset = y * w;
        for (let x = 0; x < w; x += step) {
          const alpha = pixels[(rowOffset + x) * 4 + 3];
          if (alpha > 110) {
            // Subtle organic dust jitter
            const jx = (Math.random() - 0.5) * step * 1.1;
            const jy = (Math.random() - 0.5) * step * 1.1;
            xs.push(x + jx);
            ys.push(y + jy);
          }
        }
      }

      // Cap cleanly so frame time stays strictly under 8ms (locked 60fps!)
      const stride = Math.max(1, Math.ceil(xs.length / maxParticles));
      count = Math.floor(xs.length / stride);
      homeX = new Float32Array(count);
      homeY = new Float32Array(count);
      px = new Float32Array(count);
      py = new Float32Array(count);
      vx = new Float32Array(count);
      vy = new Float32Array(count);
      pColor = new Uint32Array(count);

      for (let i = 0; i < count; i++) {
        const src = i * stride;
        const hx = xs[src];
        const hy = ys[src];
        homeX[i] = hx;
        homeY[i] = hy;
        px[i] = hx;
        py[i] = hy;
        pColor[i] = COLOR_PALETTE[i & 3];
      }

      renderFrame();
    }

    function renderFrame() {
      if (!buf32 || !imgData) return;
      buf32.fill(0);

      const now = performance.now();
      const interacting = pointerActive && (now - lastMoveTime) < 1600;
      const radius = Math.min(w, h) * 0.22;
      const radiusSq = radius * radius;
      const spring = 0.065;
      const damping = 0.80;

      for (let i = 0; i < count; i++) {
        let x = px[i];
        let y = py[i];
        let dx = homeX[i] - x;
        let dy = homeY[i] - y;
        let nvx = vx[i] + dx * spring;
        let nvy = vy[i] + dy * spring;

        if (interacting) {
          const mx = pointerX - x;
          const my = pointerY - y;
          const distSq = mx * mx + my * my;
          if (distSq < radiusSq && distSq > 4) {
            const dist = Math.sqrt(distSq);
            const pull = (1 - dist / radius) * 2.4;
            // Gentle magnetic follow + subtle dust swirl
            nvx += (mx / dist) * pull * 1.15 - (my / dist) * pull * 0.45;
            nvy += (my / dist) * pull * 1.15 + (mx / dist) * pull * 0.45;
          }
        }

        nvx *= damping;
        nvy *= damping;
        x += nvx;
        y += nvy;
        px[i] = x;
        py[i] = y;
        vx[i] = nvx;
        vy[i] = nvy;

        const ix = x | 0;
        const iy = y | 0;
        if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
          buf32[iy * w + ix] = pColor[i];
        }
      }

      ctx.putImageData(imgData, 0, 0);
    }

    function tick() {
      if (!fieldActive) {
        loopRaf = null;
        return;
      }
      renderFrame();
      loopRaf = requestAnimationFrame(tick);
    }

    buildTextParticles();

    return {
      resize() {
        buildTextParticles();
      },
      setActive(on) {
        if (fieldActive === on) return;
        fieldActive = on;
        if (on && !loopRaf) {
          loopRaf = requestAnimationFrame(tick);
        }
      },
      setPointer(clientX, clientY) {
        pointerX = clientX;
        pointerY = clientY;
        pointerActive = true;
        lastMoveTime = performance.now();
      }
    };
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

  // ================= 2. 60FPS SCROLL ENGINE (950vh, FULLY REVERSIBLE, ZERO BLUR LAG) =================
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

    onlyWindChars = buildPersistentWindChars(onlyTyped, ONLY_TEXT, 'wind-char');
    everyWindChars = buildPersistentWindChars(everydayLine, EVERY_TEXT, 'wind-char');
    koshWindChars = buildPersistentWindChars(koshCaption, KOSH_TEXT, 'kosh-wind-char', [KOSH_ACCENT_START, KOSH_ACCENT_END]);

    const particleField = createKoshParticleField(koshCanvas);

    // Track mouse smoothly on window so dust particles react anywhere in Stage 3
    window.addEventListener('pointermove', (e) => {
      particleField.setPointer(e.clientX, e.clientY);
    }, { passive: true });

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

      // ---- STAGE 1 (0.00 -> 0.16): SHATTER ----
      if (introDone && shards.length > 0 && curP <= 0.20) {
        const shatterP = clamp01((curP - 0.01) / 0.15);
        for (let i = 0; i < shards.length; i++) {
          const item = shards[i];
          const tx = item.forceX * shatterP;
          const ty = Math.pow(shatterP, 1.85) * item.forceY;
          const op = Math.max(0, 1 - shatterP * 1.25);
          item.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${(item.rotX * shatterP).toFixed(1)}deg) rotateY(${(item.rotY * shatterP).toFixed(1)}deg) rotateZ(${(item.rotZ * shatterP).toFixed(1)}deg)`;
          item.el.style.opacity = op.toFixed(3);
        }
      }
      if (heroStage) heroStage.style.opacity = curP > 0.16 ? '0' : '1';

      // ---- STAGE 2 (0.13 -> 0.68): CLOCK + SYNCED TYPING + HOLD + RIGHT->LEFT WIND ----
      const clockActive = curP >= 0.11 && curP <= 0.72;
      const wind2P = clamp01((curP - 0.56) / 0.12);
      if (clockStage) clockStage.style.opacity = curP >= 0.69 ? '0' : easeOutCubic(clamp01((curP - 0.13) / 0.08)).toFixed(3);

      if (clockActive) {
        const clockEnter = easeOutCubic(clamp01((curP - 0.13) / 0.08));
        const clockSweep = clamp01((curP - 0.17) / 0.13);
        const moveLeftP = easeOutCubic(clamp01((curP - 0.30) / 0.05));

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
        const typeP = clamp01((curP - 0.35) / 0.08);
        const charCount = Math.floor(typeP * ONLY_TEXT.length);
        if (onlyCaret) {
          const showOnlyCaret = curP >= 0.35 && charCount < ONLY_TEXT.length && wind2P <= 0.001;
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

        const everyPopRaw = clamp01((curP - 0.43) / 0.05);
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

      // ---- STAGE 3 (0.66 -> 1.00): KoshAI PARTICLES + LARGE AVATAR + BOTTOM CAPTION + LEFT->RIGHT EXIT ----
      const koshZoom = easeOutCubic(clamp01((curP - 0.66) / 0.10));
      const koshLift = easeOutCubic(clamp01((curP - 0.76) / 0.04));
      const wind3P = clamp01((curP - 0.87) / 0.13);
      const koshStageOp = curP < 0.655 ? 0 : koshZoom;
      const stage3Visible = koshStageOp > 0.005 && wind3P < 0.995;

      if (koshStage) koshStage.style.opacity = koshStageOp.toFixed(3);
      particleField.setActive(stage3Visible);

      if (koshCanvas) {
        const bgWind = easeInCubic(clamp01((wind3P - 0.10) / 0.90));
        koshCanvas.style.opacity = (koshZoom * Math.max(0, 1 - bgWind * 1.15)).toFixed(3);
        koshCanvas.style.transform = `translate3d(${(bgWind * 36).toFixed(2)}vw, 0, 0) scale(${(0.92 + 0.08 * koshZoom).toFixed(3)})`;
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
