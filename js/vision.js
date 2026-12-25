(() => {
  'use strict';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
  const easeInOutCubic = (t) => {
    t = clamp01(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  // ================= 1. VIDEO-LIKE DARK GLSL BACKGROUND =================
  function initDarkBg() {
    const canvas = document.getElementById('vision-bg-canvas');
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) return;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 0.45);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    window.addEventListener('resize', resize);

    const vertSrc = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        v_uv = a_pos * 0.5 + 0.5;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;
    const fragSrc = `
      precision mediump float;
      varying vec2 v_uv;
      uniform float u_time;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = v_uv;
        float t = u_time * 0.09;
        float n1 = fbm(uv * 2.4 + vec2(t, -t * 0.55));
        float n2 = fbm(uv * 3.6 - vec2(t * 0.65, t * 0.45) + n1 * 0.75);

        vec3 base = vec3(0.024, 0.058, 0.052);
        vec3 ink = vec3(0.075, 0.115, 0.185);
        vec3 em = vec3(0.086, 0.396, 0.322);
        vec3 gold = vec3(0.76, 0.53, 0.17);

        vec3 col = mix(base, ink, smoothstep(0.0, 1.0, (1.0 - uv.y) * 0.75 + uv.x * 0.25));
        col += em * smoothstep(0.30, 0.84, n1) * 0.42;
        col += gold * smoothstep(0.56, 0.94, n2) * 0.16;

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vertSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const start = performance.now();
    let bgRaf = 0;
    let lastBgDraw = 0;
    function render(now) {
      if (document.hidden || window.__visionBgHidden) {
        bgRaf = 0;
        return;
      }
      // Smooth ~30 FPS for slow drifting fog cuts GPU usage in half with zero visible difference
      if (now - lastBgDraw >= 32) {
        lastBgDraw = now;
        gl.uniform1f(uTime, (now - start) * 0.001);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      bgRaf = requestAnimationFrame(render);
    }
    window.__wakeVisionBg = () => {
      if (!bgRaf && !document.hidden && !window.__visionBgHidden) {
        bgRaf = requestAnimationFrame(render);
      }
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) window.__wakeVisionBg();
    });
    bgRaf = requestAnimationFrame(render);
  }

  // ================= 2. OPENING TYPING HERO (LOCKED -> UNLOCKED) =================
  function runHeroTyping() {
    const typedEl = document.getElementById('hero-typed');
    const caretEl = document.getElementById('hero-caret');
    const subEl = document.getElementById('hero-sub');
    const hintEl = document.getElementById('hero-scroll-hint');
    const splitNav = document.getElementById('split-nav');
    const text = "Empowering India's Cashless Generation";
    let idx = 0;

    function unlock() {
      if (splitNav) splitNav.classList.add('is-active');
      if (subEl) subEl.classList.add('is-visible');
      if (hintEl) hintEl.classList.add('is-blinking');
      document.body.classList.remove('is-locked');
      document.body.classList.add('is-unlocked');
    }

    function typeNext() {
      idx++;
      if (typedEl) typedEl.textContent = text.slice(0, idx);
      if (idx < text.length) {
        setTimeout(typeNext, 42);
      } else {
        if (caretEl) setTimeout(() => caretEl.classList.add('is-hidden'), 450);
        setTimeout(unlock, 320);
      }
    }

    setTimeout(typeNext, 280);
    // Hard safety unlock
    setTimeout(unlock, 2800);
  }

  // ================= 3. SCROLL CHOREOGRAPHY =================
  function initScrollStory() {
    const parchmentWash = document.getElementById('parchment-wash');

    const trackChallenge = document.getElementById('track-challenge');
    const challengeText = document.getElementById('challenge-text');
    const cbox1 = document.getElementById('cbox-1');
    const cbox2 = document.getElementById('cbox-2');
    const cbox3 = document.getElementById('cbox-3');

    const trackDpdp = document.getElementById('track-dpdp');
    const dpdpHeader = document.getElementById('dpdp-header');
    const dpdpPill = document.getElementById('dpdp-pill');
    const dpdpTyped = document.getElementById('dpdp-typed');
    const dpdpCaret = document.getElementById('dpdp-caret');
    const dpdpSub = document.getElementById('dpdp-sub');
    const dpdpCards = [
      document.getElementById('dpdp-card-1'),
      document.getElementById('dpdp-card-2'),
      document.getElementById('dpdp-card-3'),
      document.getElementById('dpdp-card-4'),
    ];
    const dpdpHeadingText = 'Built for Complete Child Safety & DPDP Compliance';

    const finaleTrack = document.getElementById('finale-track');
    const treasureWrap = document.getElementById('finale-treasure-wrap');
    const frostedFooter = document.getElementById('frosted-footer');
    const splitNav = document.getElementById('split-nav');

    let curC = 0, tgtC = 0;
    let curD = 0, tgtD = 0;
    let curF = 0, tgtF = 0;
    let rafId = null;
    let cTop = 0, cSpan = 1;
    let dTop = 0, dSpan = 1;
    let fTop = 0, fSpan = 1;

    function getDocTop(el) {
      let top = 0;
      let cur = el;
      while (cur) {
        top += cur.offsetTop;
        cur = cur.offsetParent;
      }
      return top;
    }

    function cacheSectionMetrics() {
      const vh = window.innerHeight;
      if (trackChallenge) {
        cTop = getDocTop(trackChallenge);
        cSpan = Math.max(1, trackChallenge.offsetHeight - vh);
      }
      if (trackDpdp) {
        dTop = getDocTop(trackDpdp);
        dSpan = Math.max(1, trackDpdp.offsetHeight - vh);
      }
      if (finaleTrack) {
        fTop = getDocTop(finaleTrack);
        fSpan = Math.max(1, finaleTrack.offsetHeight - vh);
      }
    }
    cacheSectionMetrics();
    window.addEventListener('resize', cacheSectionMetrics, { passive: true });

    function updateTargets() {
      const sy = window.scrollY || window.pageYOffset || 0;
      if (trackChallenge) tgtC = clamp01((sy - cTop) / cSpan);
      if (trackDpdp) tgtD = clamp01((sy - dTop) / dSpan);
      if (finaleTrack) tgtF = clamp01((sy - fTop) / fSpan);

      if (!rafId) rafId = requestAnimationFrame(render);
    }

    function applyBoxState(el, enterAt, glowDuration, p) {
      if (!el) return;
      if (p < enterAt) {
        el.classList.remove('is-glowing', 'is-frosted');
      } else if (p < enterAt + glowDuration) {
        el.classList.add('is-glowing');
        el.classList.remove('is-frosted');
      } else {
        el.classList.remove('is-glowing');
        el.classList.add('is-frosted');
      }
    }

    function render() {
      curC = lerp(curC, tgtC, 0.085);
      curD = lerp(curD, tgtD, 0.085);
      curF = lerp(curF, tgtF, 0.10);

      const isMobile = window.innerWidth <= 900;

      // ---- CHAPTER 1: CHALLENGE ----
      if (challengeText) {
        // Enters center (0..0.14), moves right (0.16..0.32), fades out at end (0.90..1.0)
        const enterP = easeOutCubic(clamp01(curC / 0.14));
        const moveRightP = easeInOutCubic(clamp01((curC - 0.16) / 0.16));
        const exitP = clamp01((curC - 0.90) / 0.10);

        const shiftX = isMobile ? 0 : moveRightP * Math.min(280, window.innerWidth * 0.23);
        const shiftY = (1 - enterP) * 32 - exitP * 40;
        const opacity = enterP * (1 - exitP);

        challengeText.style.opacity = opacity.toFixed(3);
        challengeText.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;
        challengeText.style.textAlign = !isMobile && moveRightP > 0.5 ? 'left' : 'center';

        // 3 boxes on left (well-spaced across 520vh)
        applyBoxState(cbox1, 0.34, 0.14, curC);
        applyBoxState(cbox2, 0.52, 0.14, curC);
        if (cbox3) {
          cbox3.classList.toggle('is-popped', curC >= 0.70);
        }

        const boxesWrap = document.getElementById('challenge-boxes');
        if (boxesWrap) {
          boxesWrap.style.opacity = (1 - exitP).toFixed(3);
          boxesWrap.style.transform = `translate3d(0, ${(-exitP * 40).toFixed(1)}px, 0)`;
        }
      }

      // ---- CHAPTER 2: DPDP SAFETY & PRIVACY ----
      if (dpdpHeader) {
        const pillIn = easeOutCubic(clamp01(curD / 0.08));
        const exitP = clamp01((curD - 0.91) / 0.09);
        const moveTopP = isMobile ? 0 : easeInOutCubic(clamp01((curD - 0.30) / 0.12));

        if (dpdpPill) dpdpPill.style.opacity = pillIn.toFixed(3);

        const typeP = clamp01((curD - 0.07) / 0.17);
        const charCount = Math.round(typeP * dpdpHeadingText.length);
        if (dpdpTyped) dpdpTyped.textContent = dpdpHeadingText.slice(0, charCount);
        if (dpdpCaret) {
          dpdpCaret.classList.toggle('is-hidden', curD < 0.05 || curD > 0.29);
        }
        if (dpdpSub) {
          dpdpSub.classList.toggle('is-visible', curD >= 0.22);
        }

        const moveY = -moveTopP * Math.min(185, window.innerHeight * 0.22) - exitP * 40;
        dpdpHeader.style.opacity = (pillIn * (1 - exitP)).toFixed(3);
        dpdpHeader.style.transform = `translate3d(0, ${moveY.toFixed(1)}px, 0)`;

        // 4 cards pop -> glow -> frosted (well-spaced across 560vh)
        const thresholds = [0.42, 0.54, 0.66, 0.78];
        dpdpCards.forEach((card, idx) => {
          applyBoxState(card, thresholds[idx], 0.10, curD);
          if (card && exitP > 0.01) {
            card.style.opacity = (1 - exitP).toFixed(3);
          } else if (card) {
            card.style.opacity = '';
          }
        });
      }

      // ---- FINALE: PARCHMENT GRADIENT CHANGE + GIANT TREASURE BOX + RISING FROSTED FOOTER ----
      if (finaleTrack && parchmentWash && treasureWrap && frostedFooter) {
        const bgWashP = easeInOutCubic(clamp01(curF / 0.24));
        parchmentWash.style.opacity = bgWashP.toFixed(3);
        const hiddenNow = bgWashP >= 0.99;
        if (window.__visionBgHidden !== hiddenNow) {
          window.__visionBgHidden = hiddenNow;
          if (!hiddenNow && window.__wakeVisionBg) window.__wakeVisionBg();
        }

        const tEnter = easeOutCubic(clamp01((curF - 0.08) / 0.24));
        const riseP = easeOutCubic(clamp01((curF - 0.36) / 0.58));

        const tScale = lerp(0.84, 1.0, tEnter) - riseP * 0.10;
        const tShiftY = -riseP * 34;
        treasureWrap.style.opacity = tEnter.toFixed(3);
        treasureWrap.style.transform = `translate3d(0, ${tShiftY.toFixed(1)}px, 0) scale(${tScale.toFixed(3)})`;

        const footerY = (1 - riseP) * 105;
        frostedFooter.style.transform = `translate3d(0, ${footerY.toFixed(2)}%, 0)`;

        // Hide navbar in reverse when footer starts appearing; restore when scrolling back up
        if (splitNav && document.body.classList.contains('is-unlocked')) {
          splitNav.classList.toggle('is-active', curF < 0.34);
        }
      }

      if (
        Math.abs(tgtC - curC) > 0.0004 ||
        Math.abs(tgtD - curD) > 0.0004 ||
        Math.abs(tgtF - curF) > 0.0004
      ) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = null;
      }
    }

    window.addEventListener('scroll', updateTargets, { passive: true });
    window.addEventListener('resize', updateTargets, { passive: true });
    updateTargets();
  }

  initDarkBg();
  runHeroTyping();
  initScrollStory();
})();
