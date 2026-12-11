(() => {
  'use strict';

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function runLoginIntro() {
    try {
      await Promise.race([document.fonts.ready, wait(1200)]);
    } catch (_) {}

    const wordmark = document.getElementById('login-wordmark');
    const brandCaption = document.getElementById('brand-caption');
    const loginBox = document.getElementById('frosted-login-box');

    let finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      wordmark.classList.add('is-visible', 'is-left');
      wordmark.classList.remove('is-expanded');
      document.body.classList.add('is-dark');
      brandCaption.classList.add('is-visible');
      loginBox.classList.add('is-expanded');
      document.body.classList.remove('is-locked');
      document.body.classList.add('is-ready');
    }

    // Hard failsafe so the page always becomes interactable
    const failsafe = setTimeout(finish, 3600);

    // Center the wordmark on the viewport before starting
    const wmRect = wordmark.getBoundingClientRect();
    const dx = window.innerWidth / 2 - (wmRect.left + wmRect.width / 2);
    const dy = window.innerHeight / 2 - (wmRect.top + wmRect.height / 2);
    wordmark.style.setProperty('--wm-dx', `${dx.toFixed(1)}px`);
    wordmark.style.setProperty('--wm-dy', `${dy.toFixed(1)}px`);
    void wordmark.offsetHeight;

    // 1. "Kf" initials appear dead-center on Warm Parchment
    await wait(80);
    wordmark.classList.add('is-visible');
    await wait(480);

    // 2. "Kf" expands into "Koshify" dead-center
    wordmark.classList.add('is-expanded');
    await wait(820);

    // 3. Closes back into "Kf" initials while moving to the left + bg shifts from white to dark
    wordmark.classList.remove('is-expanded');
    wordmark.classList.add('is-left');
    document.body.classList.add('is-dark');
    await wait(520);

    // 4. Frosted login box expands from right-center + left caption fades in
    brandCaption.classList.add('is-visible');
    loginBox.classList.add('is-expanded');
    await wait(650);

    clearTimeout(failsafe);
    finish();
  }

  // Interactive Role Switcher & Form Handling
  function initLoginUI() {
    const slider = document.getElementById('role-slider');
    const btnStudent = document.getElementById('role-btn-student');
    const btnParent = document.getElementById('role-btn-parent');
    const submitBtn = document.getElementById('login-submit-btn');
    const submitText = document.getElementById('login-submit-text');
    const pillText = document.getElementById('brand-pill-text');
    const brandTitle = document.getElementById('brand-title');
    const formSub = document.getElementById('form-subheading');

    const idInput = document.getElementById('input-student-id');
    const pinInput = document.getElementById('input-password');
    const togglePinBtn = document.getElementById('toggle-pin-btn');
    const alertBox = document.getElementById('login-alert');
    const form = document.getElementById('portal-login-form');

    function setRole(role) {
      const isParent = role === 'parent';
      slider?.classList.toggle('is-parent', isParent);
      btnStudent?.classList.toggle('is-selected', !isParent);
      btnParent?.classList.toggle('is-selected', isParent);
      btnStudent?.setAttribute('aria-selected', String(!isParent));
      btnParent?.setAttribute('aria-selected', String(isParent));
      submitBtn?.classList.toggle('is-parent', isParent);

      if (submitText) submitText.textContent = isParent ? 'Launch Parent Portal' : 'Launch Student Portal';
      if (pillText) pillText.textContent = isParent ? 'Parent Progress Hub' : 'Student Learning Space';
      if (brandTitle) {
        brandTitle.textContent = isParent
          ? 'Track Financial Growth in Real Time'
          : 'Build Smart Money Habits Every Day';
      }
      if (formSub) {
        formSub.textContent = isParent
          ? "Enter your child's school-issued 9-digit Student ID and Parent PIN."
          : 'Select your portal role below and enter your school-issued Student ID and 4-digit PIN.';
      }
      if (alertBox) alertBox.hidden = true;
    }

    btnStudent?.addEventListener('click', () => setRole('student'));
    btnParent?.addEventListener('click', () => setRole('parent'));

    togglePinBtn?.addEventListener('click', () => {
      if (!pinInput) return;
      pinInput.type = pinInput.type === 'password' ? 'text' : 'password';
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = (idInput?.value || '').trim();
      const pinVal = (pinInput?.value || '').trim();

      if (!/^\d{9}$/.test(idVal) || !/^\d{4}$/.test(pinVal)) {
        if (alertBox) {
          alertBox.textContent = 'Please enter a valid 9-digit Student ID and 4-digit numeric PIN.';
          alertBox.hidden = false;
        }
        return;
      }
      if (alertBox) {
        alertBox.textContent = 'Portal authentication will connect to your school backend once deployed.';
        alertBox.hidden = false;
      }
    });
  }

  runLoginIntro();
  initLoginUI();
})();
