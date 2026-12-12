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

    // Cursor spotlight on long social cards
    longCards.forEach((card) => {
      card.addEventListener(
        'mousemove',
        (e) => {
          const r = card.getBoundingClientRect();
          const mx = (((e.clientX - r.left) / Math.max(1, r.width)) * 100).toFixed(1);
          const my = (((e.clientY - r.top) / Math.max(1, r.height)) * 100).toFixed(1);
          card.style.setProperty('--mx', `${mx}%`);
          card.style.setProperty('--my', `${my}%`);
        },
        { passive: true }
      );
    });

    let rafId = null;
    let curHeroOverlap = 0;
    let curSocialsOverlap = 0;
    let curFinaleP = 0;

    function requestTick() {
      if (!rafId) rafId = requestAnimationFrame(render);
    }

    function render() {
      const vh = window.innerHeight;
      let needsMore = false;

      // 1. Sheet 1 scales down & dims as Sheet 2 overlaps it (reverses backwards on scroll up!)
      if (sheetSocials && sheetHero && heroStack) {
        const sr = sheetSocials.getBoundingClientRect();
        const tgtOverlap = clamp01((vh - sr.top) / vh);
        curHeroOverlap = lerp(curHeroOverlap, tgtOverlap, 0.16);
        const hScale = 1 - curHeroOverlap * 0.08;
        const hOpacity = 1 - curHeroOverlap * 0.72;
        heroStack.style.transform = `translate3d(0, ${(-curHeroOverlap * 48).toFixed(1)}px, 0) scale(${hScale.toFixed(3)})`;
        heroStack.style.opacity = hOpacity.toFixed(3);
        if (Math.abs(tgtOverlap - curHeroOverlap) > 0.001) needsMore = true;
      }

      // 2. Keep 40px rounded top corners while rising, smoothly flatten in final 80px at top: 0
      if (sheetSocials) {
        const srTop = sheetSocials.getBoundingClientRect().top;
        const radP = clamp01(srTop / 80);
        const rad = `${(radP * 40).toFixed(1)}px`;
        sheetSocials.style.borderTopLeftRadius = rad;
        sheetSocials.style.borderTopRightRadius = rad;
      }

      // 2b. Socials header + 5 long cards cascade smoothly & settle 100% straight when sheet docks
      if (socialsHead && sheetSocials) {
        const srTop = sheetSocials.getBoundingClientRect().top;
        const headP = easeOutCubic(clamp01((vh * 0.92 - srTop) / (vh * 0.42)));
        socialsHead.style.opacity = headP.toFixed(3);
        socialsHead.style.transform = `translate3d(0, ${((1 - headP) * 34).toFixed(1)}px, 0) scale(${(0.95 + 0.05 * headP).toFixed(3)})`;

        const baseP = clamp01((vh * 0.95 - srTop) / (vh * 0.72));
        longCards.forEach((card, idx) => {
          const stagger = idx * 0.08;
          const p = easeOutCubic(clamp01((baseP - stagger) / (1 - stagger)));
          const dir = card.dataset.dir === 'right' ? 1 : -1;
          const tx = (1 - p) * 52 * dir;
          const ty = (1 - p) * 26;
          const rot = (1 - p) * 2 * dir;
          card.style.opacity = p.toFixed(3);
          card.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(0.93 + 0.07 * p).toFixed(3)})`;
        });
      }

      // 3. Feedback sheet overlaps sticky Join the Community sheet & flattens top corners in final 80px
      if (sheetFeedback && sheetSocials && socialsInner) {
        const fr = sheetFeedback.getBoundingClientRect();
        const fbRadP = clamp01(fr.top / 80);
        const fbRad = `${(fbRadP * 40).toFixed(1)}px`;
        sheetFeedback.style.borderTopLeftRadius = fbRad;
        sheetFeedback.style.borderTopRightRadius = fbRad;

        const tgtSocialsOverlap = clamp01((vh - fr.top) / vh);
        curSocialsOverlap = lerp(curSocialsOverlap, tgtSocialsOverlap, 0.16);
        const sScale = 1 - curSocialsOverlap * 0.08;
        const sOpacity = 1 - curSocialsOverlap * 0.74;
        socialsInner.style.transform = `translate3d(0, ${(-curSocialsOverlap * 44).toFixed(1)}px, 0) scale(${sScale.toFixed(3)})`;
        socialsInner.style.opacity = sOpacity.toFixed(3);
        if (Math.abs(tgtSocialsOverlap - curSocialsOverlap) > 0.001) needsMore = true;
      }

      if (feedbackHead) {
        const r = feedbackHead.getBoundingClientRect();
        const p = easeOutCubic(clamp01((vh * 0.92 - r.top) / (vh * 0.40)));
        feedbackHead.style.opacity = p.toFixed(3);
        feedbackHead.style.transform = `translate3d(0, ${((1 - p) * 34).toFixed(1)}px, 0)`;
      }

      if (feedbackCard) {
        const r = feedbackCard.getBoundingClientRect();
        const p = easeOutCubic(clamp01((vh * 0.94 - r.top) / (vh * 0.42)));
        feedbackCard.style.opacity = p.toFixed(3);
        feedbackCard.style.transform = `translate3d(0, ${((1 - p) * 44).toFixed(1)}px, 0) scale(${(0.93 + 0.07 * p).toFixed(3)})`;
      }

      // 4. Finale: Giant Treasure Box + Rising Frosted Footer + Reverse Navbar
      if (finaleTrack && treasureWrap && frostedFooter) {
        const r = finaleTrack.getBoundingClientRect();
        const scrollable = Math.max(1, finaleTrack.offsetHeight - vh);
        const tgtF = clamp01(-r.top / scrollable);
        curFinaleP = lerp(curFinaleP, tgtF, 0.14);

        const riseP = easeOutCubic(clamp01((curFinaleP - 0.14) / 0.80));
        frostedFooter.style.transform = `translate3d(0, ${((1 - riseP) * 105).toFixed(2)}%, 0)`;

        const tScale = 1 - riseP * 0.12;
        const tShiftY = -riseP * 34;
        treasureWrap.style.transform = `translate3d(0, ${tShiftY.toFixed(1)}px, 0) scale(${tScale.toFixed(3)})`;

        if (splitNav && document.body.classList.contains('is-unlocked')) {
          splitNav.classList.toggle('is-active', curFinaleP < 0.16);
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
    window.addEventListener('resize', requestTick, { passive: true });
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
