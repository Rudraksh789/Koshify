(() => {
  'use strict';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // 1. Activate split-rod navbar
  const splitNav = document.getElementById('split-nav');
  setTimeout(() => {
    if (splitNav) splitNav.classList.add('is-active');
  }, 200);

  // 2. Scroll reveal for legal cards & active TOC highlighting
  const cards = Array.from(document.querySelectorAll('.legal-card'));
  const tocLinks = Array.from(document.querySelectorAll('.toc-link'));

  if ('IntersectionObserver' in window) {
    const revealIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revealIO.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    cards.forEach((c) => revealIO.observe(c));

    const tocIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('id');
            tocLinks.forEach((l) => {
              l.classList.toggle('is-current', l.getAttribute('href') === `#${id}`);
            });
          }
        });
      },
      { rootMargin: '-25% 0px -60% 0px' }
    );
    cards.forEach((c) => {
      if (c.id) tocIO.observe(c);
    });
  } else {
    cards.forEach((c) => c.classList.add('is-in'));
  }

  // 3. Subtle cursor spotlight on legal cards (rAF-throttled)
  cards.forEach((card) => {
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

  // 4. Finale: Giant Treasure Box + Rising Frosted Glass Footer
  const finaleTrack = document.getElementById('finale-track');
  const treasureWrap = document.getElementById('finale-treasure-wrap');
  const frostedFooter = document.getElementById('frosted-footer');

  if (finaleTrack && treasureWrap && frostedFooter) {
    let targetP = 0;
    let currentP = 0;
    let rafId = null;
    let lastTime = 0;
    let scrollable = Math.max(1, finaleTrack.offsetHeight - window.innerHeight);

    function updateMetrics() {
      scrollable = Math.max(1, finaleTrack.offsetHeight - window.innerHeight);
      updateTarget();
    }

    function updateTarget() {
      const rect = finaleTrack.getBoundingClientRect();
      targetP = clamp01(-rect.top / scrollable);
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFinale);
      }
    }

    function renderFinale(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      currentP = lerp(currentP, targetP, 1 - Math.exp(-12 * dt));

      const riseP = 1 - Math.pow(1 - clamp01((currentP - 0.14) / 0.80), 3);
      const footerY = (1 - riseP) * 105;
      frostedFooter.style.transform = `translate3d(0, ${footerY.toFixed(2)}%, 0)`;

      const tScale = 1 - riseP * 0.12;
      const tShiftY = -riseP * 34;
      treasureWrap.style.transform = `translate3d(0, ${tShiftY.toFixed(1)}px, 0) scale(${tScale.toFixed(3)})`;

      if (splitNav) {
        splitNav.classList.toggle('is-active', currentP < 0.16);
      }

      if (Math.abs(targetP - currentP) > 0.0005) {
        rafId = requestAnimationFrame(renderFinale);
      } else {
        rafId = null;
      }
    }

    window.addEventListener('scroll', updateTarget, { passive: true });
    window.addEventListener('resize', updateMetrics, { passive: true });
    updateTarget();
  }
})();
