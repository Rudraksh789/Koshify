(() => {
  'use strict';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const SUB_TEXT = 'choose Koshify?';
  const ONLY_TEXT = 'Only 15 minutes';

  let shards = [];
  let introDone = false;

  // Deterministic pseudo-random helper so shatter trajectories are crisp & consistent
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
      el.innerHTML = '';
      for (const ch of text) {
        const span = document.createElement('span');
        span.className = 'shatter-shard';
        span.textContent = ch === ' ' ? '\u00A0' : ch;
        el.appendChild(span);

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
    }

    splitIntoShards(whyWord, 'WHY', true);
    splitIntoShards(typedEl, SUB_TEXT, false);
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

    // 1. Big bold "WHY" pops into center
    await wait(120);
    whyWord?.classList.add('is-in');
    await wait(680);

    // 2. "WHY" lifts up to make space below
    whyWrap?.classList.add('is-lifted');
    await wait(440);

    // 3. Cursor fades in, then "choose Koshify?" types in smoothly below WHY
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

  // ================= 2. 60FPS SCROLL ENGINE (SHATTER -> 15 MIN CLOCK -> TEXT) =================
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

    const onlyTyped = document.getElementById('only-typed');
    const onlyCaret = document.getElementById('only-caret');
    const everydayLine = document.getElementById('everyday-line');

    const ARC_CIRCUMFERENCE = 590.62; // 2 * pi * 94
    const plunger = document.getElementById('stopwatch-plunger');
    let vh = window.innerHeight;
    let trackScrollable = track ? Math.max(1, track.offsetHeight - vh) : 1;
    let clockCenterDx = 0;

    let tgtP = 0;
    let curP = 0;
    let rafId = null;
    let lastTime = 0;
    let lastOnlyCount = -1;

    function computeClockCenterOffset() {
      if (!clockWrap) return;
      if (window.innerWidth <= 820) {
        clockCenterDx = 0;
        return;
      }
      const prev = clockWrap.style.transform;
      clockWrap.style.transform = 'none';
      const r = clockWrap.getBoundingClientRect();
      clockCenterDx = window.innerWidth / 2 - (r.left + r.width / 2);
      clockWrap.style.transform = prev;
    }

    function updateMetrics() {
      vh = window.innerHeight;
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

    function render(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const alpha = 1 - Math.exp(-12 * dt);
      curP = lerp(curP, tgtP, alpha);

      // Scroll cue fades out immediately on scroll
      if (scrollCue && introDone) {
        scrollCue.style.opacity = String(Math.max(0, 1 - curP * 14).toFixed(3));
      }

      // ---- PHASE A (0.00 -> 0.34): SHATTER "WHY choose Koshify?" ----
      if (introDone && shards.length > 0) {
        const shatterP = clamp01((curP - 0.02) / 0.28);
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
          heroStage.style.opacity = curP > 0.32 ? '0' : '1';
        }
      }

      // ---- PHASE B (0.26 -> 0.60): CLOCK ENTERS DEAD-CENTER & 15 MINUTES ELAPSE (0 -> 90 deg) ----
      const clockEnter = easeOutCubic(clamp01((curP - 0.26) / 0.12));
      // Short delay (0.60 -> 0.64), then smoothly slides left (0.64 -> 0.74)
      const moveLeftP = easeOutCubic(clamp01((curP - 0.64) / 0.10));

      if (clockStage) {
        clockStage.style.opacity = clockEnter.toFixed(3);
      }
      if (clockWrap) {
        const isMobile = window.innerWidth <= 820;
        const baseScale = isMobile ? 0.95 : 1 - moveLeftP * 0.13;
        const cScale = (0.82 + 0.18 * clockEnter) * baseScale;
        const rightNudge = isMobile ? 0 : moveLeftP * Math.min(48, window.innerWidth * 0.032);
        const cX = clockCenterDx * (1 - moveLeftP) + rightNudge;
        const cY = (1 - clockEnter) * 32;
        clockWrap.style.transform = `translate3d(${cX.toFixed(1)}px, ${cY.toFixed(1)}px, 0) scale(${cScale.toFixed(3)})`;
      }

      const clockSweep = clamp01((curP - 0.34) / 0.26); // 0 -> 1 = 0 -> 15 mins
      const deg = clockSweep * 90;
      const rad = (deg * Math.PI) / 180;

      if (plunger) {
        const press = clockSweep > 0.01 ? 4 : 0;
        plunger.setAttribute('transform', `translate(0 ${press})`);
      }
      if (minuteHand) {
        minuteHand.setAttribute('transform', `rotate(${deg.toFixed(2)} 130 156)`);
      }
      if (hourHand) {
        hourHand.setAttribute('transform', `rotate(${(clockSweep * 7.5).toFixed(2)} 130 156)`);
      }
      if (clockArc) {
        const arcLen = (deg / 360) * ARC_CIRCUMFERENCE;
        clockArc.setAttribute('stroke-dashoffset', (ARC_CIRCUMFERENCE - arcLen).toFixed(2));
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

      // ---- PHASE C (0.74 -> 0.87): "Only 15 minutes" TYPES IN ON THE RIGHT ----
      const typeP = clamp01((curP - 0.74) / 0.13);
      const charCount = Math.floor(typeP * ONLY_TEXT.length);
      if (charCount !== lastOnlyCount) {
        lastOnlyCount = charCount;
        if (onlyTyped) onlyTyped.textContent = ONLY_TEXT.slice(0, charCount);
      }
      if (onlyCaret) {
        const showOnlyCaret = curP >= 0.74 && charCount < ONLY_TEXT.length;
        onlyCaret.classList.toggle('is-active', showOnlyCaret);
        onlyCaret.classList.toggle('is-hidden', !showOnlyCaret);
      }

      // ---- PHASE D (0.89 -> 1.00): "every day" POPS IN EVEN LARGER BELOW ----
      if (everydayLine) {
        everydayLine.classList.toggle('is-popped', curP >= 0.89);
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
