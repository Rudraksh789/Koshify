/**
 * Koshify Animation Presets Library
 * Reusable GSAP presets (with lightweight fallbacks) for video-like scene playback.
 * Zero story text or class-specific logic allowed here.
 */
(function (global) {
  function hasGsap() {
    return typeof global.gsap !== 'undefined';
  }

  /* ===== Camera & Stage ===== */
  function kenBurnsSlow(el, durationSec = 10) {
    if (!el || !hasGsap()) return;
    global.gsap.killTweensOf(el);
    global.gsap.fromTo(
      el,
      { scale: 1.16, x: '0%', y: '0%', opacity: 1 },
      { scale: 1.24, x: '-2%', y: '-1.5%', duration: durationSec, ease: 'none' }
    );
  }

  function cameraPanLeft(el, durationSec = 10) {
    if (!el || !hasGsap()) return;
    global.gsap.killTweensOf(el);
    global.gsap.fromTo(el, { scale: 1.18, x: '0%', opacity: 1 }, { scale: 1.18, x: '-3.5%', duration: durationSec, ease: 'sine.inOut' });
  }

  function cameraPanRight(el, durationSec = 10) {
    if (!el || !hasGsap()) return;
    global.gsap.killTweensOf(el);
    global.gsap.fromTo(el, { scale: 1.18, x: '-3.5%', opacity: 1 }, { scale: 1.18, x: '0%', duration: durationSec, ease: 'sine.inOut' });
  }

  function screenShake(el) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(
      el,
      { x: 0 },
      { x: 9, duration: 0.06, repeat: 7, yoyo: true, ease: 'power1.inOut', clearProps: 'x' }
    );
  }

  function splitScreenWipe(el, delay = 0) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { clipPath: 'inset(0 50% 0 50%)', opacity: 0 }, { clipPath: 'inset(0 0% 0 0%)', opacity: 1, duration: 0.65, delay, ease: 'power3.out' });
  }

  function fadeCross(el, delay = 0) {
    if (!el || !hasGsap()) return;
    global.gsap.killTweensOf(el);
    global.gsap.fromTo(el, { opacity: 0.45, scale: 1.16 }, { opacity: 1, scale: 1.16, duration: 0.5, delay, ease: 'power2.out' });
  }

  function irisZoomOut(el, durationSec = 8) {
    if (!el || !hasGsap()) return;
    global.gsap.killTweensOf(el);
    // Keep opacity at 1 and stay >= 1.16x overscan so the background never flashes blue or reveals watermarks
    global.gsap.fromTo(
      el,
      { scale: 1.26, x: '-1%', y: '-1%', opacity: 1 },
      { scale: 1.16, x: '0%', y: '0%', opacity: 1, duration: Math.min(4, durationSec * 0.6), ease: 'power2.out' }
    );
  }

  /* ===== Atmospheric FX ===== */
  function clearFx(fxEl) {
    if (fxEl) fxEl.innerHTML = '';
  }

  function monsoonRain(fxEl) {
    if (!fxEl) return;
    const node = document.createElement('div');
    node.className = 'k-fx-rain';
    fxEl.appendChild(node);
  }

  function lightningCrack(fxEl) {
    if (!fxEl) return;
    const flash = document.createElement('div');
    flash.className = 'k-fx-lightning';
    fxEl.appendChild(flash);
    if (hasGsap()) {
      global.gsap.timeline({ repeat: 2, repeatDelay: 2.2 })
        .to(flash, { opacity: 0.85, duration: 0.07 })
        .to(flash, { opacity: 0, duration: 0.14 })
        .to(flash, { opacity: 0.55, duration: 0.05 })
        .to(flash, { opacity: 0, duration: 0.25 });
    }
  }

  function frostFreeze(fxEl) {
    if (!fxEl) return;
    const frost = document.createElement('div');
    frost.className = 'k-fx-frost';
    fxEl.appendChild(frost);
    if (hasGsap()) global.gsap.fromTo(frost, { opacity: 0 }, { opacity: 1, duration: 0.7, ease: 'power2.out' });
  }

  function sparkleBurst(fxEl) {
    if (!fxEl) return;
    const wrap = document.createElement('div');
    wrap.className = 'k-fx-sparkles';
    for (let i = 0; i < 14; i += 1) {
      const s = document.createElement('span');
      s.style.left = `${12 + Math.random() * 76}%`;
      s.style.top = `${16 + Math.random() * 62}%`;
      wrap.appendChild(s);
      if (hasGsap()) {
        global.gsap.fromTo(
          s,
          { scale: 0, opacity: 0 },
          { scale: 1.3, opacity: 1, duration: 0.45, delay: i * 0.08, yoyo: true, repeat: 2, ease: 'sine.inOut' }
        );
      }
    }
    fxEl.appendChild(wrap);
  }

  function neonGridPulse(fxEl) {
    if (!fxEl) return;
    const grid = document.createElement('div');
    grid.className = 'k-fx-grid';
    fxEl.appendChild(grid);
  }

  function alertRingPulse(fxEl) {
    if (!fxEl) return;
    const ring = document.createElement('div');
    ring.className = 'k-fx-ring';
    fxEl.appendChild(ring);
  }

  /* ===== Props, UI & Character Motion ===== */
  function coinDrop(el, delay = 0) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { y: -80, opacity: 0, scale: 0.85 }, { y: 0, opacity: 1, scale: 1, duration: 0.65, delay, ease: 'bounce.out' });
  }

  function noteFlutter(el, delay = 0.2) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { y: -15, rotation: -6, opacity: 0 }, { y: 12, rotation: 8, opacity: 1, duration: 1.2, delay, yoyo: true, repeat: 2, ease: 'sine.inOut' });
  }

  function biteMarkSnap(el, delay = 0.3) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { scale: 1.15, rotation: 10, opacity: 0 }, { scale: 1, rotation: -4, opacity: 1, duration: 0.42, delay, ease: 'back.out(2)' });
  }

  function cardFlipIn(el, delay = 0) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { rotationY: 90, opacity: 0, scale: 0.9 }, { rotationY: 0, opacity: 1, scale: 1, duration: 0.55, delay, ease: 'back.out(1.4)' });
  }

  function stampSlam(el, delay = 0.6) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { scale: 2.6, opacity: 0, rotation: -18 }, { scale: 1, opacity: 1, rotation: -8, duration: 0.36, delay, ease: 'power4.out' });
  }

  function toggleSlideFreeze(el, delay = 0.25) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { x: -30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, delay, ease: 'power3.out' });
  }

  function laserZipAcross(el, delay = 0.1) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { width: '0%' }, { width: '100%', duration: 0.85, delay, ease: 'power3.out' });
  }

  function ledgerRowTypeIn(el, delay = 0) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.42, delay, ease: 'power2.out' });
  }

  function progressBarFill(el, targetWidth = '65%', delay = 0.2) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { width: '0%' }, { width: targetWidth, duration: 1.0, delay, ease: 'power2.out' });
  }

  function shieldLockIn(el, delay = 0.15) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.52, delay, ease: 'back.out(1.7)' });
  }

  function slideCharIn(el, direction = 'left', delay = 0) {
    if (!el || !hasGsap()) return;
    const fromX = direction === 'right' ? 70 : -70;
    global.gsap.fromTo(el, { x: fromX, opacity: 0 }, { x: 0, opacity: 1, duration: 0.58, delay, ease: 'back.out(1.25)' });
  }

  function bobIdle(el) {
    if (!el || !hasGsap()) return;
    global.gsap.to(el, { y: -6, duration: 1.8, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  }

  function popBubble(el, delay = 0.1) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { scale: 0.86, y: 14, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.42, delay, ease: 'back.out(1.6)' });
  }

  function bounceAlert(el) {
    if (!el || !hasGsap()) return;
    global.gsap.fromTo(el, { y: 0 }, { y: -12, duration: 0.28, yoyo: true, repeat: 3, ease: 'power1.inOut' });
  }

  function fadeOutChar(el) {
    if (!el || !hasGsap()) return;
    global.gsap.to(el, { opacity: 0, y: 18, duration: 0.35, ease: 'power2.in' });
  }

  const CAMERA_MAP = { kenBurnsSlow, cameraPanLeft, cameraPanRight, screenShake: kenBurnsSlow, fadeCross, irisZoomOut };
  const FX_MAP = { monsoonRain, lightningCrack, frostFreeze, sparkleBurst, neonGridPulse, alertRingPulse };
  const PROP_MAP = {
    coinDrop, noteFlutter, biteMarkSnap, cardFlipIn, stampSlam,
    toggleSlideFreeze, laserZipAcross, ledgerRowTypeIn, progressBarFill,
    shieldLockIn, slideCharIn, popBubble, bounceAlert, splitScreenWipe, fadeCross, irisZoomOut
  };

  function runCamera(name, el, durationSec) {
    const fn = CAMERA_MAP[name] || kenBurnsSlow;
    fn(el, durationSec);
  }

  function runFx(names, fxEl) {
    clearFx(fxEl);
    const list = Array.isArray(names) ? names : (names ? [names] : []);
    list.forEach((n) => { if (FX_MAP[n]) FX_MAP[n](fxEl); });
  }

  function runProp(name, el, delay = 0) {
    const fn = PROP_MAP[name] || popBubble;
    fn(el, delay);
  }

  global.KoshifyAnimations = {
    kenBurnsSlow, cameraPanLeft, cameraPanRight, screenShake, splitScreenWipe, fadeCross, irisZoomOut,
    monsoonRain, lightningCrack, frostFreeze, sparkleBurst, neonGridPulse, alertRingPulse,
    coinDrop, noteFlutter, biteMarkSnap, cardFlipIn, stampSlam, toggleSlideFreeze, laserZipAcross,
    ledgerRowTypeIn, progressBarFill, shieldLockIn, slideCharIn, bobIdle, popBubble, bounceAlert, fadeOutChar,
    runCamera, runFx, runProp, clearFx
  };
})(window);
