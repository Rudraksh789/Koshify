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

  // Deterministic pseudo-random helper for consistent trajectories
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
        const forceX = dir * (isWhy ? 140 + r2 * 260 : 80 + r2 * 220);
        const forceY = (isWhy ? 380 : 320) + r3 * 420;
        const rotX = (r2 - 0.5) * 180;
        const rotY = (r3 - 0.5) * 200;
        const rotZ = (r4 - 0.5) * 240;

        shards.push({ el: span, forceX, forceY, rotX, rotY, rotZ });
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

    try {
      await Promise.race([document.fonts.ready, wait(1000)]);
    } catch (_) {}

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

  // ================= 2. 60FPS SCROLL ENGINE (950vh, FULLY REVERSIBLE) =================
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
    const koshAvatarWrap = document.getElementById('kosh-avatar-wrap');
    const koshVideo = document.getElementById('kosh-avatar-video');
    const koshCaption = document.getElementById('kosh-caption');

    // Build persistent wind-char spans ONCE via DocumentFragment
    onlyWindChars = buildPersistentWindChars(onlyTyped, ONLY_TEXT, 'wind-char');
    everyWindChars = buildPersistentWindChars(everydayLine, EVERY_TEXT, 'wind-char');
    koshWindChars = buildPersistentWindChars(koshCaption, KOSH_TEXT, 'kosh-wind-char', [KOSH_ACCENT_START, KOSH_ACCENT_END]);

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
    let lastOnlyCount = -1;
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
      const fade = Math.sin(progress * Math.PI);
      windStreaksWrap.style.opacity = fade.toFixed(3);
      for (let i = 0; i < windStreakEls.length; i++) {
        const el = windStreakEls[i];
        const delay = i * 0.08;
        const local = clamp01((progress - delay) / (1 - delay * 0.7));
        const xVW = dir < 0
          ? lerp(110, -65, local)
          : lerp(-65, 110, local);
        el.style.transform = `translate3d(${xVW.toFixed(1)}vw, 0, 0)`;
        el.style.opacity = String(Math.sin(local * Math.PI).toFixed(3));
      }
    }

    function render(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const alpha = 1 - Math.exp(-12 * dt);
      curP = lerp(curP, tgtP, alpha);

      if (scrollCue && introDone) {
        scrollCue.style.opacity = String(Math.max(0, 1 - curP * 20).toFixed(3));
      }

      // ---- STAGE 1 (0.00 -> 0.16): SHATTER "WHY choose Koshify?" ----
      if (introDone && shards.length > 0) {
        const shatterP = clamp01((curP - 0.01) / 0.15);
        for (let i = 0; i < shards.length; i++) {
          const item = shards[i];
          const tx = item.forceX * shatterP;
          const ty = Math.pow(shatterP, 1.85) * item.forceY;
          const rx = item.rotX * shatterP;
          const ry = item.rotY * shatterP;
          const rz = item.rotZ * shatterP;
          const op = Math.max(0, 1 - shatterP * 1.25);
          item.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg)`;
          item.el.style.opacity = op.toFixed(3);
        }
        if (heroStage) {
          heroStage.style.opacity = curP > 0.16 ? '0' : '1';
        }
      }

      // ---- STAGE 2 (0.13 -> 0.68): CLOCK + TEXT + STALL + RIGHT->LEFT WIND BLOWAWAY ----
      const clockEnter = easeOutCubic(clamp01((curP - 0.13) / 0.08));
      const clockSweep = clamp01((curP - 0.17) / 0.13); // 0 -> 15 min
      const moveLeftP = easeOutCubic(clamp01((curP - 0.30) / 0.05));
      const wind2P = clamp01((curP - 0.56) / 0.12); // Right -> Left gust

      if (clockStage) {
        clockStage.style.opacity = curP >= 0.69 ? '0' : clockEnter.toFixed(3);
      }

      // Stopwatch: enters, slides left, holds (0.48->0.56), blows left LAST
      if (clockWrap) {
        const baseScale = isMobile ? 0.95 : 1 - moveLeftP * 0.13;
        const cScale = (0.82 + 0.18 * clockEnter) * baseScale;
        const rightNudge = isMobile ? 0 : moveLeftP * Math.min(48, vw * 0.032);
        const clockWind = easeInCubic(clamp01((wind2P - 0.28) / 0.72));
        const windX = -clockWind * vw * 1.15;
        const windY = Math.sin(clockWind * Math.PI * 1.5) * -28 * clockWind;
        const windRot = -clockWind * 22;
        const cX = clockCenterDx * (1 - moveLeftP) + rightNudge + windX;
        const cY = (1 - clockEnter) * 32 + windY;
        const op = Math.max(0, 1 - clockWind * 1.15);
        clockWrap.style.transform = `translate3d(${cX.toFixed(1)}px, ${cY.toFixed(1)}px, 0) scale(${cScale.toFixed(3)}) rotateZ(${windRot.toFixed(1)}deg)`;
        clockWrap.style.opacity = op.toFixed(3);
        clockWrap.style.filter = op > 0.02 && clockWind > 0.01 ? `blur(${(clockWind * 4).toFixed(2)}px)` : 'none';
      }

      const deg = clockSweep * 90;
      const rad = (deg * Math.PI) / 180;
      if (plunger) plunger.setAttribute('transform', `translate(0 ${clockSweep > 0.01 ? 4 : 0})`);
      if (minuteHand) minuteHand.setAttribute('transform', `rotate(${deg.toFixed(2)} 130 156)`);
      if (hourHand) hourHand.setAttribute('transform', `rotate(${(clockSweep * 7.5).toFixed(2)} 130 156)`);
      if (clockArc) {
        clockArc.setAttribute('stroke-dashoffset', (ARC_CIRCUMFERENCE - (deg / 360) * ARC_CIRCUMFERENCE).toFixed(2));
      }
      if (clockSector) {
        if (deg <= 0.1) {
          clockSector.setAttribute('d', 'M 130 156 L 130 62 A 94 94 0 0 1 130 62 Z');
        } else {
          const ex = (130 + 94 * Math.sin(rad)).toFixed(2);
          const ey = (156 - 94 * Math.cos(rad)).toFixed(2);
          clockSector.setAttribute('d', `M 130 156 L 130 62 A 94 94 0 0 1 ${ex} ${ey} Z`);
        }
      }

      // "Only 15 minutes" types in (0.35 -> 0.43), holds, blows right->left (0.56 -> 0.68)
      const typeP = clamp01((curP - 0.35) / 0.08);
      const charCount = Math.floor(typeP * ONLY_TEXT.length);
      if (onlyCaret) {
        const showOnlyCaret = curP >= 0.35 && charCount < ONLY_TEXT.length && wind2P <= 0.001;
        onlyCaret.classList.toggle('is-active', showOnlyCaret);
        onlyCaret.classList.toggle('is-hidden', !showOnlyCaret);
      }
      lastOnlyCount = charCount;

      for (let i = 0; i < onlyWindChars.length; i++) {
        const c = onlyWindChars[i];
        const isTyped = i < charCount;
        if (!isTyped) {
          c.el.style.opacity = '0';
          c.el.style.transform = 'none';
          c.el.style.filter = 'none';
          continue;
        }
        // Rightmost letter catches gust FIRST
        const orderFromRight = (c.len - 1 - i) / Math.max(1, c.len - 1);
        const start = orderFromRight * 0.42;
        const lp = easeInCubic(clamp01((wind2P - start) / 0.56));
        if (lp <= 0.001) {
          c.el.style.opacity = '1';
          c.el.style.transform = 'translate3d(0, 0, 0)';
          c.el.style.filter = 'none';
        } else {
          const tx = -lp * c.driftVW;
          const ty = Math.sin(lp * Math.PI * 1.4 + c.wavePhase) * c.waveAmp * c.waveDir * lp;
          const rot = -lp * c.rotDeg;
          const skew = lp * c.skewDeg;
          const op = Math.max(0, 1 - lp * 1.12);
          c.el.style.transform = `translate3d(${tx.toFixed(2)}vw, ${ty.toFixed(1)}px, 0) rotateZ(${rot.toFixed(1)}deg) skewX(${skew.toFixed(1)}deg)`;
          c.el.style.opacity = op.toFixed(3);
          c.el.style.filter = op > 0.02 ? `blur(${(lp * 4).toFixed(2)}px)` : 'none';
        }
      }

      // "every day" elastic pop-in (0.43 -> 0.48), holds, blows right->left (0.56 -> 0.68)
      const everyPopRaw = clamp01((curP - 0.43) / 0.05);
      const everyPopEase = easeOutBack(everyPopRaw);
      if (everydayLine) {
        if (everyPopRaw <= 0.001) {
          everydayLine.style.opacity = '0';
          everydayLine.style.transform = 'translate3d(0, 28px, 0) scale(0.76) rotate(-3deg)';
        } else {
          const yPop = (1 - everyPopEase) * 28;
          const scPop = 0.76 + 0.24 * everyPopEase;
          const rotPop = (1 - everyPopEase) * -3;
          everydayLine.style.opacity = Math.min(1, everyPopRaw * 1.4).toFixed(3);
          everydayLine.style.transform = `translate3d(0, ${yPop.toFixed(1)}px, 0) scale(${scPop.toFixed(3)}) rotate(${rotPop.toFixed(2)}deg)`;
        }
      }

      for (let i = 0; i < everyWindChars.length; i++) {
        const c = everyWindChars[i];
        const orderFromRight = (c.len - 1 - i) / Math.max(1, c.len - 1);
        const start = orderFromRight * 0.40;
        const lp = easeInCubic(clamp01((wind2P - start) / 0.56));
        if (lp <= 0.001) {
          c.el.style.opacity = '1';
          c.el.style.transform = 'translate3d(0, 0, 0)';
          c.el.style.filter = 'none';
        } else {
          const tx = -lp * (c.driftVW + 6);
          const ty = Math.sin(lp * Math.PI * 1.6 + c.wavePhase) * (c.waveAmp + 6) * c.waveDir * lp;
          const rot = -lp * c.rotDeg;
          const skew = lp * c.skewDeg;
          const op = Math.max(0, 1 - lp * 1.15);
          c.el.style.transform = `translate3d(${tx.toFixed(2)}vw, ${ty.toFixed(1)}px, 0) rotateZ(${rot.toFixed(1)}deg) skewX(${skew.toFixed(1)}deg)`;
          c.el.style.opacity = op.toFixed(3);
          c.el.style.filter = op > 0.02 ? `blur(${(lp * 4).toFixed(2)}px)` : 'none';
        }
      }

      // ---- STAGE 3 (0.66 -> 1.00): KOSH AI AVATAR ZOOM -> LIFT + CAPTION -> LEFT->RIGHT WIND EXIT ----
      const koshZoom = easeOutCubic(clamp01((curP - 0.66) / 0.10));
      const koshLift = easeOutCubic(clamp01((curP - 0.76) / 0.04));
      const wind3P = clamp01((curP - 0.87) / 0.13); // Left -> Right gust

      const koshStageOp = curP < 0.655 ? 0 : koshZoom;
      if (koshStage) {
        koshStage.style.opacity = koshStageOp.toFixed(3);
      }

      // Pause/resume avatar <video> cleanly based on Stage 3 visibility
      if (koshVideo) {
        if (koshStageOp > 0.005 && !koshVideoPlaying) {
          koshVideoPlaying = true;
          koshVideo.play().catch(() => {});
        } else if (koshStageOp <= 0.005 && koshVideoPlaying) {
          koshVideoPlaying = false;
          koshVideo.pause();
        }
      }

      if (koshAvatarWrap) {
        const zoomScale = 0.15 + 0.85 * koshZoom;
        const liftScale = 1 - 0.08 * koshLift;
        const liftY = koshLift * (isMobile ? -32 : -44);

        const avatarWind = easeInCubic(clamp01((wind3P - 0.14) / 0.86));
        const wx = avatarWind * 115; // +115vw to the RIGHT
        const wy = Math.sin(avatarWind * Math.PI * 1.3) * -28 * avatarWind;
        const wRot = avatarWind * 18;
        const wOp = Math.max(0, 1 - avatarWind * 1.12);

        const finalOp = koshZoom * wOp;
        koshAvatarWrap.style.transform = `translate3d(${wx.toFixed(2)}vw, ${(liftY + wy).toFixed(1)}px, 0) scale(${(zoomScale * liftScale).toFixed(3)}) rotateZ(${wRot.toFixed(1)}deg)`;
        koshAvatarWrap.style.opacity = finalOp.toFixed(3);
        const blurIn = (1 - koshZoom) * 4;
        const blurOut = avatarWind * 4;
        const totalBlur = Math.min(4, blurIn + blurOut);
        koshAvatarWrap.style.filter = finalOp > 0.02 && totalBlur > 0.05 ? `blur(${totalBlur.toFixed(2)}px)` : 'none';
      }

      // 1-line caption fades up (0.76 -> 0.80), holds (0.80 -> 0.87), blows LEFT -> RIGHT (0.87 -> 1.00)
      if (koshCaption) {
        const capY = (1 - koshLift) * 24;
        koshCaption.style.opacity = koshLift.toFixed(3);
        koshCaption.style.transform = `translate3d(0, ${capY.toFixed(1)}px, 0)`;
      }

      for (let i = 0; i < koshWindChars.length; i++) {
        const c = koshWindChars[i];
        // Leftmost letter catches gust FIRST (opposite direction!)
        const orderFromLeft = i / Math.max(1, c.len - 1);
        const start = orderFromLeft * 0.42;
        const lp = easeInCubic(clamp01((wind3P - start) / 0.56));
        if (lp <= 0.001) {
          c.el.style.opacity = '1';
          c.el.style.transform = 'translate3d(0, 0, 0)';
          c.el.style.filter = 'none';
        } else {
          const tx = lp * c.driftVW; // positive -> RIGHT
          const ty = Math.sin(lp * Math.PI * 1.5 + c.wavePhase) * c.waveAmp * c.waveDir * lp;
          const rot = lp * c.rotDeg;
          const skew = -lp * c.skewDeg;
          const op = Math.max(0, 1 - lp * 1.12);
          c.el.style.transform = `translate3d(${tx.toFixed(2)}vw, ${ty.toFixed(1)}px, 0) rotateZ(${rot.toFixed(1)}deg) skewX(${skew.toFixed(1)}deg)`;
          c.el.style.opacity = op.toFixed(3);
          c.el.style.filter = op > 0.02 ? `blur(${(lp * 4).toFixed(2)}px)` : 'none';
        }
      }

      // Wind streaks: right->left during Stage 2 exit, left->right during Stage 3 exit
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
