(() => {
  'use strict';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = (t) => {
    t = clamp01(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  function interpolateWaypoints(waypoints, p) {
    const segments = waypoints.length - 1;
    const scaled = clamp01(p) * segments;
    const idx = Math.min(segments - 1, Math.floor(scaled));
    const localT = easeInOutCubic(scaled - idx);
    return {
      x: lerp(waypoints[idx].x, waypoints[idx + 1].x, localT),
      y: lerp(waypoints[idx].y, waypoints[idx + 1].y, localT),
    };
  }

  async function runIntro() {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    } catch (_) {}

    const lockup = document.querySelector('.logo-lockup');
    const wordmark = document.querySelector('.wordmark');
    const chestWrap = document.querySelector('.chest-wrap');
    const bgLayer = document.querySelector('.bg-layer');
    const bgFrame = document.querySelector('.bg-frame');
    const orbs = document.querySelectorAll('.bg-orb');

    const boxHeadline = document.getElementById('box-headline');
    const boxBody = document.getElementById('box-body');
    const boxStats = document.getElementById('box-stats');
    const boxLogin = document.getElementById('box-login');

    const cLogo = document.getElementById('cursor-logo');
    const cHeadline = document.getElementById('cursor-headline');
    const cBody = document.getElementById('cursor-body');
    const cStats = document.getElementById('cursor-stats');
    const cBg = document.getElementById('cursor-bg');
    const cLogin = document.getElementById('cursor-login');

    // Center wordmark vertically for Kf -> Koshify intro
    const wmRect = wordmark.getBoundingClientRect();
    const wmCenterY = wmRect.top + wmRect.height / 2;
    const centerOffset = window.innerHeight / 2 - wmCenterY;
    lockup.style.setProperty('--intro-offset-y', `${centerOffset}px`);
    void lockup.offsetHeight;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 34;

    // Helper to finalize everything cleanly (used both at T_DONE and as a failsafe)
    let finished = false;
    function finishIntro() {
      if (finished) return;
      finished = true;

      wordmark.classList.add('is-visible', 'is-expanded');
      lockup.classList.add('is-settled');
      chestWrap.classList.add('is-building');
      bgLayer.classList.add('is-visible');
      bgFrame.classList.add('is-visible');
      orbs.forEach((o) => o.classList.add('is-visible'));

      [boxHeadline, boxBody, boxStats, boxLogin].forEach((box) => {
        if (!box) return;
        box.querySelector('.selection-frame')?.classList.add('is-drawing', 'is-done');
        box.querySelector('.box-inner')?.classList.add('is-revealed');
      });

      [cLogo, cHeadline, cBody, cStats, cBg, cLogin].forEach((c) => c?.classList.remove('is-active'));

      if (window.KoshifyLiquid) {
        window.KoshifyLiquid.start();
      }
      document.body.classList.remove('is-building');
      document.body.classList.add('is-ready');
      if (window.KoshifySpiral3D) {
        window.KoshifySpiral3D.init();
      }
    }

    // Hard failsafe so the page never stays stuck even if tab is backgrounded
    const TOTAL_DURATION = 4450;
    const failsafeTimer = setTimeout(finishIntro, TOTAL_DURATION + 350);

    // Pre-compute box rects once settled target is known (temporarily read final rects)
    lockup.style.transition = 'none';
    lockup.classList.add('is-settled');
    void lockup.offsetHeight;
    const chestRect = chestWrap.getBoundingClientRect();
    const h1Rect = boxHeadline.getBoundingClientRect();
    const bodyRect = boxBody.getBoundingClientRect();
    const statsRect = boxStats.getBoundingClientRect();
    const loginRect = boxLogin ? boxLogin.getBoundingClientRect() : null;
    lockup.classList.remove('is-settled');
    void lockup.offsetHeight;
    lockup.style.transition = '';

    const chestCx = chestRect.left + chestRect.width / 2;
    const chestCy = chestRect.top + chestRect.height / 2;

    const logoPath = [
      { x: chestCx - 160, y: -40 },
      { x: chestRect.left + 12, y: chestRect.top + 28 },
      { x: chestRect.right - 10, y: chestRect.top + 32 },
      { x: chestRect.right - 14, y: chestRect.bottom - 12 },
      { x: chestCx, y: chestCy },
      { x: chestCx + 22, y: chestRect.top + 6 },
      { x: vw + 80, y: -50 },
    ];

    const bgPath = [
      { x: -60, y: 100 },
      { x: pad, y: pad },
      { x: vw - pad, y: pad },
      { x: vw - pad, y: vh - pad },
      { x: pad, y: vh - pad },
      { x: -80, y: vh - 60 },
    ];

    function updateBoxCursor(cursorEl, boxEl, rect, elapsed, tStart, startPt, exitPt) {
      const tMoveEnd = tStart + 280;
      const tDragEnd = tMoveEnd + 460;
      const tExitStart = tDragEnd + 160;
      const tExitEnd = tExitStart + 320;

      const frame = boxEl.querySelector('.selection-frame');
      const inner = boxEl.querySelector('.box-inner');

      if (elapsed < tStart) return;

      if (elapsed < tMoveEnd) {
        const pos = interpolateWaypoints([startPt, { x: rect.left, y: rect.top }], (elapsed - tStart) / 280);
        cursorEl.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
        cursorEl.classList.add('is-active');
      } else if (elapsed < tDragEnd) {
        frame.classList.add('is-drawing');
        const pos = interpolateWaypoints(
          [{ x: rect.left, y: rect.top }, { x: rect.right, y: rect.bottom }],
          (elapsed - tMoveEnd) / 460
        );
        cursorEl.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
        cursorEl.classList.add('is-active');
      } else if (elapsed < tExitStart) {
        frame.classList.add('is-drawing');
        inner.classList.add('is-revealed');
        cursorEl.style.transform = `translate3d(${rect.right}px, ${rect.bottom}px, 0)`;
      } else if (elapsed < tExitEnd) {
        frame.classList.add('is-drawing', 'is-done');
        inner.classList.add('is-revealed');
        const pos = interpolateWaypoints([{ x: rect.right, y: rect.bottom }, exitPt], (elapsed - tExitStart) / 320);
        cursorEl.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      } else {
        frame.classList.add('is-drawing', 'is-done');
        inner.classList.add('is-revealed');
        cursorEl.classList.remove('is-active');
      }
    }

    const startTime = performance.now();

    function tick(now) {
      if (finished) return;
      const elapsed = now - startTime;

      // Phase 1: Kf initials appear (60ms)
      if (elapsed >= 60) {
        wordmark.classList.add('is-visible');
      }

      // Phase 2: Kf expands to Koshify (600ms)
      if (elapsed >= 600) {
        wordmark.classList.add('is-expanded');
      }

      // Phase 3: Settle logo & start chest + background + cursors (1450ms)
      if (elapsed >= 1450) {
        lockup.classList.add('is-settled');
        bgLayer.classList.add('is-visible');
      }

      if (elapsed >= 1850) {
        chestWrap.classList.add('is-building');
        bgFrame.classList.add('is-visible');
        orbs.forEach((o) => o.classList.add('is-visible'));

        // Primary logo cursor
        const logoP = (elapsed - 1850) / 1850;
        if (logoP < 1) {
          const pos = interpolateWaypoints(logoPath, logoP);
          cLogo.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
          cLogo.classList.add('is-active');
        } else {
          cLogo.classList.remove('is-active');
        }

        // Background cursor
        const bgP = (elapsed - 1900) / 1850;
        if (bgP >= 0 && bgP < 1) {
          const pos = interpolateWaypoints(bgPath, bgP);
          cBg.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
          cBg.classList.add('is-active');
        } else if (bgP >= 1) {
          cBg.classList.remove('is-active');
        }
      }

      // Phase 4: Sequential text-box cursors (Headline -> Body -> Metrics)
      updateBoxCursor(
        cHeadline,
        boxHeadline,
        h1Rect,
        elapsed,
        1950,
        { x: -60, y: vh * 0.45 },
        { x: vw + 80, y: vh * 0.42 }
      );

      updateBoxCursor(
        cBody,
        boxBody,
        bodyRect,
        elapsed,
        2250,
        { x: vw + 60, y: vh * 0.62 },
        { x: vw + 80, y: vh * 0.68 }
      );

      updateBoxCursor(
        cStats,
        boxStats,
        statsRect,
        elapsed,
        2550,
        { x: vw * 0.3, y: vh + 60 },
        { x: vw + 80, y: vh + 60 }
      );

      if (cLogin && boxLogin && loginRect) {
        updateBoxCursor(
          cLogin,
          boxLogin,
          loginRect,
          elapsed,
          2350,
          { x: vw + 60, y: -40 },
          { x: vw + 80, y: loginRect.bottom + 20 }
        );
      }

      if (elapsed < TOTAL_DURATION) {
        requestAnimationFrame(tick);
      } else {
        clearTimeout(failsafeTimer);
        finishIntro();
      }
    }

    requestAnimationFrame(tick);
  }

  runIntro();
})();
