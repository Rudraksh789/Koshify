(() => {
  'use strict';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ================= 1. OPENING INTRO (Full-page "Need Help?" -> Left line -> cursive "contact us" -> Right line -> Scroll Unlock) =================
  async function runOpening() {
    const needHelp = document.getElementById('need-help-display');
    const lineLeft = document.getElementById('hw-line-left');
    const contactTitle = document.getElementById('contact-us-title');
    const lineRight = document.getElementById('hw-line-right');
    const scrollCue = document.getElementById('scroll-cue');
    const splitNav = document.getElementById('split-nav');

    let finished = false;
    function unlock() {
      if (finished) return;
      finished = true;
      needHelp?.classList.add('is-in', 'is-top');
      lineLeft?.classList.add('is-drawn');
      contactTitle?.classList.add('is-written');
      lineRight?.classList.add('is-drawn');
      scrollCue?.classList.add('is-visible');
      splitNav?.classList.add('is-active');
      document.body.classList.remove('is-locked');
      document.body.classList.add('is-unlocked');
    }

    const failsafe = setTimeout(unlock, 5000);

    try {
      await Promise.race([document.fonts.ready, wait(1000)]);
    } catch (_) {}

    // 1. Huge full-page "Need Help?" appears
    await wait(100);
    needHelp?.classList.add('is-in');
    await wait(700);

    // 2. Soften "Need Help?" slightly more while line enters slowly from the utmost left
    needHelp?.classList.add('is-top');
    lineLeft?.classList.add('is-drawn');
    await wait(780);

    // 3. Handwriting cursive "contact us" writes out smoothly from left to right in the center
    contactTitle?.classList.add('is-written');
    await wait(1280);

    // 4. Line continues from "contact us" all the way to the utmost right
    lineRight?.classList.add('is-drawn');
    await wait(850);

    // 5. Scroll cue appears at bottom, navbar enters, and scroll unlocks
    clearTimeout(failsafe);
    unlock();
  }

  // ================= 2. BI-DIRECTIONAL OVERLAPPING SCROLL ENGINE =================
  function initScrollAnimations() {
    const sheetHero = document.getElementById('sheet-hero');
    const heroStack = document.getElementById('hero-stack');
    const sheetSocials = document.getElementById('sheet-socials');
    const socialsInner = sheetSocials?.querySelector('.sheet-inner');
    const socialsHead = document.getElementById('socials-head');
    const longCards = Array.from(document.querySelectorAll('.long-card'));

    const sheetFeedback = document.getElementById('sheet-feedback');
    const feedbackHead = document.getElementById('feedback-head');
    const feedbackCard = document.getElementById('feedback-form');

    const finaleTrack = document.getElementById('finale-track');
    const treasureWrap = document.getElementById('finale-treasure-wrap');
    const frostedFooter = document.getElementById('frosted-footer');
    const splitNav = document.getElementById('split-nav');

    // Cursor spotlight on long social cards (rAF-throttled)
    longCards.forEach((card) => {
      let spotRaf = 0;
      let lastE = null;
      card.addEventListener(
        'mousemove',
        (e) => {
          lastE = e;
          if (spotRaf) return;
          spotRaf = requestAnimationFrame(() => {
            spotRaf = 0;
            if (!lastE) return;
            const r = card.getBoundingClientRect();
            const mx = (((lastE.clientX - r.left) / Math.max(1, r.width)) * 100).toFixed(1);
            const my = (((lastE.clientY - r.top) / Math.max(1, r.height)) * 100).toFixed(1);
            card.style.setProperty('--mx', `${mx}%`);
            card.style.setProperty('--my', `${my}%`);
          });
        },
        { passive: true }
      );
    });

    let rafId = null;
    let lastTime = 0;
    let vh = window.innerHeight;
    let finScrollable = finaleTrack ? Math.max(1, finaleTrack.offsetHeight - vh) : 1;

    let curHeroOverlap = 0;
    let curSocialsOverlap = 0;
    let curSocRad = 44;
    let curFbRad = 44;
    let curFinaleP = 0;
    let lastSocRad = '';
    let lastFbRad = '';
    let lastHeroVal = -1;
    let lastSocVal = -1;
    let lastFinVal = -1;
    let lastHeadP = -1;
    let lastCardsP = -1;
    let lastFbHeadP = -1;
    let lastFbCardP = -1;

    let srOffTop = vh;
    let frOffTop = vh;
    let fbHeadOffTop = vh;
    let fbCardOffTop = vh;
    let finOffTop = vh;

    function getDocTop(el, fallback) {
      if (!el) return fallback;
      // Walk offsetParent chain (immune to nested parents AND sticky pinning on mid-page reload/resize!)
      let top = 0;
      let cur = el;
      while (cur) {
        top += cur.offsetTop;
        cur = cur.offsetParent;
      }
      return top;
    }

    function updateMetrics() {
      vh = window.innerHeight;
      finScrollable = finaleTrack ? Math.max(1, finaleTrack.offsetHeight - vh) : 1;
      // True document-relative tops (fixes nested offsetParent bug that dimmed sections!)
      srOffTop = getDocTop(sheetSocials, vh);
      frOffTop = getDocTop(sheetFeedback, vh * 2);
      fbHeadOffTop = getDocTop(feedbackHead, vh * 2);
      fbCardOffTop = getDocTop(feedbackCard, vh * 2);
      finOffTop = getDocTop(finaleTrack, vh * 3);
      requestTick();
    }

    function requestTick() {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(render);
      }
    }

    function render(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const alpha = 1 - Math.exp(-14 * dt);
      let needsMore = false;

      // ---- PHASE A: ZERO-REFLOW CACHED OFFSET MATH ----
      const sy = window.scrollY || window.pageYOffset || 0;
      const srTop = srOffTop - sy;
      const frTop = frOffTop - sy;
      const fbHeadTop = fbHeadOffTop - sy;
      const fbCardTop = fbCardOffTop - sy;
      const finTop = finOffTop - sy;

      // ---- PHASE B: BATCH ALL DOM WRITES ----
      // 1. Sheet 1 scales down & dims as Sheet 2 overlaps it (reverses backwards on scroll up!)
      if (sheetSocials && sheetHero && heroStack) {
        const tgtOverlap = clamp01((vh - srTop) / vh);
        curHeroOverlap = lerp(curHeroOverlap, tgtOverlap, alpha);
        if (Math.abs(curHeroOverlap - lastHeroVal) > 0.0004) {
          lastHeroVal = curHeroOverlap;
          const hScale = 1 - curHeroOverlap * 0.08;
          const hOpacity = 1 - curHeroOverlap * 0.72;
          heroStack.style.transform = `translate3d(0, ${(-curHeroOverlap * 48).toFixed(1)}px, 0) scale(${hScale.toFixed(3)})`;
          heroStack.style.opacity = hOpacity.toFixed(3);
        }
        if (Math.abs(tgtOverlap - curHeroOverlap) > 0.001) needsMore = true;
      }

      // 2. Smoothly flatten rounded top corners across top 55% of viewport as sheet docks
      if (sheetSocials) {
        const tgtSocRad = easeOutCubic(clamp01(srTop / (vh * 0.55))) * 44;
        curSocRad = lerp(curSocRad, tgtSocRad, alpha);
        const snapped = Math.round(curSocRad * 2) / 2;
        const rad = `${snapped}px`;
        if (rad !== lastSocRad) {
          lastSocRad = rad;
          sheetSocials.style.borderTopLeftRadius = rad;
          sheetSocials.style.borderTopRightRadius = rad;
        }
        if (Math.abs(tgtSocRad - curSocRad) > 0.05) needsMore = true;
      }

      // 2b. Socials header + 5 long cards cascade smoothly & settle 100% straight when sheet docks
      if (socialsHead && sheetSocials) {
        const headP = easeOutCubic(clamp01((vh * 0.92 - srTop) / (vh * 0.42)));
        if (Math.abs(headP - lastHeadP) > 0.0005) {
          lastHeadP = headP;
          socialsHead.style.opacity = headP.toFixed(3);
          socialsHead.style.transform = `translate3d(0, ${((1 - headP) * 34).toFixed(1)}px, 0) scale(${(0.95 + 0.05 * headP).toFixed(3)})`;
        }

        const baseP = clamp01((vh * 0.95 - srTop) / (vh * 0.72));
        if (Math.abs(baseP - lastCardsP) > 0.0005) {
          lastCardsP = baseP;
          for (let idx = 0; idx < longCards.length; idx++) {
            const card = longCards[idx];
            const stagger = idx * 0.08;
            const p = easeOutCubic(clamp01((baseP - stagger) / (1 - stagger)));
            const dir = card.dataset.dir === 'right' ? 1 : -1;
            const tx = (1 - p) * 52 * dir;
            const ty = (1 - p) * 26;
            const rot = (1 - p) * 2 * dir;
            card.style.opacity = p.toFixed(3);
            card.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(0.93 + 0.07 * p).toFixed(3)})`;
          }
        }
      }

      // 3. Feedback sheet overlaps sticky Join the Community sheet & flattens corners across top 55% of viewport
      if (sheetFeedback && sheetSocials && socialsInner) {
        const tgtFbRad = easeOutCubic(clamp01(frTop / (vh * 0.55))) * 44;
        curFbRad = lerp(curFbRad, tgtFbRad, alpha);
        const snappedFb = Math.round(curFbRad * 2) / 2;
        const fbRad = `${snappedFb}px`;
        if (fbRad !== lastFbRad) {
          lastFbRad = fbRad;
          sheetFeedback.style.borderTopLeftRadius = fbRad;
          sheetFeedback.style.borderTopRightRadius = fbRad;
        }
        if (Math.abs(tgtFbRad - curFbRad) > 0.05) needsMore = true;

        const tgtSocialsOverlap = clamp01((vh - frTop) / vh);
        curSocialsOverlap = lerp(curSocialsOverlap, tgtSocialsOverlap, alpha);
        if (Math.abs(curSocialsOverlap - lastSocVal) > 0.0004) {
          lastSocVal = curSocialsOverlap;
          const sScale = 1 - curSocialsOverlap * 0.08;
          const sOpacity = 1 - curSocialsOverlap * 0.74;
          socialsInner.style.transform = `translate3d(0, ${(-curSocialsOverlap * 44).toFixed(1)}px, 0) scale(${sScale.toFixed(3)})`;
          socialsInner.style.opacity = sOpacity.toFixed(3);
        }
        if (Math.abs(tgtSocialsOverlap - curSocialsOverlap) > 0.001) needsMore = true;
      }

      if (feedbackHead) {
        const p = easeOutCubic(clamp01((vh * 0.92 - fbHeadTop) / (vh * 0.40)));
        if (Math.abs(p - lastFbHeadP) > 0.0005) {
          lastFbHeadP = p;
          feedbackHead.style.opacity = p.toFixed(3);
          feedbackHead.style.transform = `translate3d(0, ${((1 - p) * 34).toFixed(1)}px, 0)`;
        }
      }

      if (feedbackCard) {
        const p = easeOutCubic(clamp01((vh * 0.94 - fbCardTop) / (vh * 0.42)));
        if (Math.abs(p - lastFbCardP) > 0.0005) {
          lastFbCardP = p;
          feedbackCard.style.opacity = p.toFixed(3);
          feedbackCard.style.transform = `translate3d(0, ${((1 - p) * 44).toFixed(1)}px, 0) scale(${(0.93 + 0.07 * p).toFixed(3)})`;
        }
      }

      // 4. Finale: Giant Treasure Box + Rising Frosted Footer + Reverse Navbar (below Feedback, non-overlapping)
      if (finaleTrack && treasureWrap && frostedFooter) {
        const tgtF = clamp01(-finTop / finScrollable);
        curFinaleP = lerp(curFinaleP, tgtF, alpha);

        if (Math.abs(curFinaleP - lastFinVal) > 0.0003) {
          lastFinVal = curFinaleP;
          const riseP = easeOutCubic(clamp01((curFinaleP - 0.14) / 0.80));
          frostedFooter.style.transform = `translate3d(0, ${((1 - riseP) * 105).toFixed(2)}%, 0)`;

          const tScale = 1 - riseP * 0.12;
          const tShiftY = -riseP * 34;
          treasureWrap.style.transform = `translate3d(0, ${tShiftY.toFixed(1)}px, 0) scale(${tScale.toFixed(3)})`;

          if (splitNav && document.body.classList.contains('is-unlocked')) {
            const shouldShow = curFinaleP < 0.16;
            if (splitNav.classList.contains('is-active') !== shouldShow) {
              splitNav.classList.toggle('is-active', shouldShow);
            }
          }
        }

        if (Math.abs(tgtF - curFinaleP) > 0.0005) needsMore = true;
      }

      if (needsMore) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = null;
      }
    }

    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', updateMetrics, { passive: true });
    updateMetrics();
    requestTick();
  }

  // ================= 3. FEEDBACK FORM INTERACTION =================
  function initFeedbackForm() {
    const rolesWrap = document.getElementById('fb-roles');
    const form = document.getElementById('feedback-form');
    const status = document.getElementById('fb-status');
    let selectedRole = 'Parent';

    rolesWrap?.querySelectorAll('.fb-role').forEach((btn) => {
      btn.addEventListener('click', () => {
        rolesWrap.querySelectorAll('.fb-role').forEach((b) => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        selectedRole = btn.dataset.role || 'Parent';
      });
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('fb-name')?.value.trim();
      const email = document.getElementById('fb-email')?.value.trim();
      const msg = document.getElementById('fb-message')?.value.trim();

      if (!name || !email || !msg) {
        if (status) {
          status.textContent = 'Please fill in your name, email, and feedback message.';
          status.hidden = false;
        }
        return;
      }

      if (status) {
        status.textContent = `Thank you, ${name}! Your ${selectedRole.toLowerCase()} feedback has been noted.`;
        status.hidden = false;
      }
      form.reset();
    });
  }

  runOpening();
  initScrollAnimations();
  initFeedbackForm();
})();
