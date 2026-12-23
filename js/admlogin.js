(() => {
  'use strict';

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function runIntro() {
    try {
      await Promise.race([document.fonts.ready, wait(1200)]);
    } catch (_) {}

    const wordmark = document.getElementById('login-wordmark');
    const loginBox = document.getElementById('frosted-login-box');
    const splitNav = document.getElementById('split-nav');

    let finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      wordmark?.classList.add('is-visible', 'is-left');
      wordmark?.classList.remove('is-expanded');
      document.body.classList.add('is-dark');
      loginBox?.classList.add('is-expanded');
      document.body.classList.remove('is-locked');
      document.body.classList.add('is-ready');
      splitNav?.classList.add('is-active');
    }

    const failsafe = setTimeout(finish, 3600);

    if (wordmark) {
      const wmRect = wordmark.getBoundingClientRect();
      const dx = window.innerWidth / 2 - (wmRect.left + wmRect.width / 2);
      const dy = window.innerHeight / 2 - (wmRect.top + wmRect.height / 2);
      wordmark.style.setProperty('--wm-dx', `${dx.toFixed(1)}px`);
      wordmark.style.setProperty('--wm-dy', `${dy.toFixed(1)}px`);
      void wordmark.offsetHeight;
    }

    await wait(80);
    wordmark?.classList.add('is-visible');
    await wait(480);

    wordmark?.classList.add('is-expanded');
    await wait(820);

    wordmark?.classList.remove('is-expanded');
    wordmark?.classList.add('is-left');
    document.body.classList.add('is-dark');
    await wait(520);

    loginBox?.classList.add('is-expanded');
    await wait(650);

    clearTimeout(failsafe);
    finish();
  }

  function initAdminLogin() {
    const form = document.getElementById('admin-login-form');
    const sidInput = document.getElementById('admin-school-id');
    const passInput = document.getElementById('admin-password');
    const toggleBtn = document.getElementById('toggle-pass-btn');
    const errBox = document.getElementById('admin-login-error');
    const submitBtn = document.getElementById('admin-submit-btn');
    const submitText = document.getElementById('admin-submit-text');

    toggleBtn?.addEventListener('click', () => {
      if (!passInput) return;
      passInput.type = passInput.type === 'password' ? 'text' : 'password';
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const schoolId = (sidInput?.value || '').trim();
      const password = (passInput?.value || '').trim();

      if (!/^\d{4}$/.test(schoolId) || !password) {
        if (errBox) {
          errBox.textContent = 'Please enter a valid 4-digit School ID and Admin Password.';
          errBox.hidden = false;
        }
        return;
      }

      if (errBox) errBox.hidden = true;
      if (submitBtn) submitBtn.disabled = true;
      if (submitText) submitText.textContent = 'Verifying...';

      try {
        const res = await fetch('/api/admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login', schoolId, password })
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          if (errBox) {
            errBox.textContent = data.error || 'Invalid School ID or Admin Password.';
            errBox.hidden = false;
          }
          if (submitBtn) submitBtn.disabled = false;
          if (submitText) submitText.textContent = 'Launch Admin Dashboard';
          return;
        }

        if (window.firebaseAuthReady) await window.firebaseAuthReady;
        await window.auth.signInWithCustomToken(data.token);
        window.location.href = 'admin.html';
      } catch (_) {
        if (errBox) {
          errBox.textContent = 'Unable to connect to authentication service. Please try again.';
          errBox.hidden = false;
        }
        if (submitBtn) submitBtn.disabled = false;
        if (submitText) submitText.textContent = 'Launch Admin Dashboard';
      }
    });
  }

  runIntro();
  initAdminLogin();
})();
