(() => {
  'use strict';

  let activeUser = null;
  let schoolsCache = [];
  let pendingSchoolId = null;
  let schoolsUnsubscribe = null;
  let displayedSchoolCount = 0;

  const pinGate = document.getElementById('master-pin-gate');
  const dashboard = document.getElementById('master-dashboard');

  const loginForm = document.getElementById('master-login-form');
  const pinInput = document.getElementById('master-pin-input');
  const pinError = document.getElementById('master-pin-error');
  const unlockBtn = document.getElementById('master-unlock-btn');
  const unlockText = document.getElementById('master-unlock-text');

  const toastBox = document.getElementById('master-toast');
  const kpiTotalEl = document.getElementById('kpi-total-schools');
  const tbodyEl = document.getElementById('schools-table-tbody');

  const createForm = document.getElementById('create-school-form');
  const createBtn = document.getElementById('create-school-btn');
  const newIdInput = document.getElementById('new-school-id');
  const newNameInput = document.getElementById('new-school-name');
  const newPassInput = document.getElementById('new-school-pass');

  const resetModal = document.getElementById('modal-reset-password');
  const resetForm = document.getElementById('reset-password-form');
  const resetIdDisplay = document.getElementById('reset-school-id-display');
  const resetPassInput = document.getElementById('reset-pass-input');
  const confirmResetBtn = document.getElementById('confirm-reset-btn');

  const deleteModal = document.getElementById('modal-delete-school');
  const deleteIdDisplay = document.getElementById('delete-school-id-display');
  const deleteNameDisplay = document.getElementById('delete-school-name-display');
  const confirmDeleteBtn = document.getElementById('confirm-delete-school-btn');

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function wireEyeToggle(btnId, inputEl) {
    const btn = document.getElementById(btnId);
    if (!btn || !inputEl) return;
    btn.addEventListener('click', () => {
      inputEl.type = inputEl.type === 'password' ? 'text' : 'password';
    });
  }

  wireEyeToggle('toggle-pin-btn', pinInput);
  wireEyeToggle('toggle-new-pass-btn', newPassInput);
  wireEyeToggle('toggle-reset-pass-btn', resetPassInput);

  // Subtle radial sheen on KPI cards (rAF-throttled)
  document.querySelectorAll('.kpi-card').forEach((card) => {
    let raf = 0;
    let lastE = null;
    card.addEventListener(
      'mousemove',
      (e) => {
        lastE = e;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          if (!lastE) return;
          const r = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${(((lastE.clientX - r.left) / Math.max(1, r.width)) * 100).toFixed(1)}%`);
          card.style.setProperty('--my', `${(((lastE.clientY - r.top) / Math.max(1, r.height)) * 100).toFixed(1)}%`);
        });
      },
      { passive: true }
    );
  });

  function showToast(msg, tone = 'emerald') {
    if (!toastBox) return;
    toastBox.className = `toast-banner toast-banner--${tone}`;
    toastBox.innerHTML = `<span>${escapeHtml(msg)}</span><span class="mono-id" style="font-size:11px;opacity:0.7;">${new Date().toLocaleTimeString()}</span>`;
    toastBox.hidden = false;
  }

  function animateSchoolCount(target) {
    if (!kpiTotalEl) return;
    const start = displayedSchoolCount;
    if (start === target) {
      kpiTotalEl.textContent = String(target);
      return;
    }
    const startTime = performance.now();
    const duration = 420;
    function step(now) {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      displayedSchoolCount = Math.round(start + (target - start) * eased);
      kpiTotalEl.textContent = String(displayedSchoolCount);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  async function getIdToken() {
    if (!activeUser) return '';
    return activeUser.getIdToken();
  }

  function showPinGate() {
    if (dashboard) dashboard.hidden = true;
    if (pinGate) pinGate.hidden = false;
  }

  function showMasterConsole() {
    if (pinGate) pinGate.hidden = true;
    if (dashboard) dashboard.hidden = false;
    initSchoolsListener();
  }

  function renderSchoolsTable() {
    if (!tbodyEl) return;
    if (schoolsCache.length === 0) {
      tbodyEl.innerHTML = `
        <tr>
          <td colspan="5" class="table-empty">
            No institutional schools registered in Firestore yet. Use the form above to add your first school.
          </td>
        </tr>
      `;
      return;
    }

    tbodyEl.innerHTML = schoolsCache
      .map((school, idx) => {
        const sid = escapeHtml(school.schoolId || '');
        const sname = escapeHtml(school.schoolName || '');
        const screated = escapeHtml(school.createdAt || '-');
        return `
          <tr style="--row-idx: ${idx};">
            <td class="td-id">${sid}</td>
            <td>
              <div class="td-name">${sname}</div>
              <div class="td-sub">Institutional School Unit</div>
            </td>
            <td>
              <span class="status-chip">Hashed in Firestore</span>
            </td>
            <td>${screated}</td>
            <td class="td-actions">
              <button type="button" class="row-btn row-btn--reset" data-action="reset" data-id="${sid}">Reset Pass</button>
              <button type="button" class="row-btn row-btn--delete" data-action="delete" data-id="${sid}" data-name="${sname}">Delete</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function initSchoolsListener() {
    if (!window.db) return;
    if (schoolsUnsubscribe) schoolsUnsubscribe();
    schoolsUnsubscribe = window.db.collection('schools').onSnapshot(
      (snapshot) => {
        schoolsCache = [];
        snapshot.forEach((doc) => schoolsCache.push(doc.data()));
        animateSchoolCount(schoolsCache.length);
        renderSchoolsTable();
      },
      () => {
        showToast('Permission denied or Firestore read error.', 'rose');
      }
    );
  }

  // Firebase Auth listener
  if (window.auth) {
    window.auth.onAuthStateChanged(async (user) => {
      if (user) {
        try {
          const tokenRes = await user.getIdTokenResult();
          if (tokenRes.claims?.role === 'master') {
            activeUser = user;
            showMasterConsole();
            return;
          }
        } catch (_) {}
      }
      showPinGate();
    });
  } else {
    showPinGate();
  }

  // Master Gate Submit
  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = (pinInput?.value || '').trim();
    if (!password) return;

    if (pinError) pinError.hidden = true;
    if (unlockBtn) unlockBtn.disabled = true;
    if (unlockText) unlockText.textContent = 'Verifying...';

    try {
      const response = await fetch('/api/master-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await response.json();

      if (!response.ok) {
        if (pinError) {
          pinError.textContent = data.error || 'Access Denied: Invalid Master Password.';
          pinError.hidden = false;
        }
        if (unlockBtn) unlockBtn.disabled = false;
        if (unlockText) unlockText.textContent = 'Unlock Master Console';
        return;
      }

      if (window.firebaseAuthReady) await window.firebaseAuthReady;
      await window.auth.signInWithCustomToken(data.token);
    } catch (_) {
      if (pinError) {
        pinError.textContent = 'Unable to reach master authentication endpoint.';
        pinError.hidden = false;
      }
      if (unlockBtn) unlockBtn.disabled = false;
      if (unlockText) unlockText.textContent = 'Unlock Master Console';
    }
  });

  // Lock Session
  document.getElementById('master-logout-btn')?.addEventListener('click', async () => {
    if (schoolsUnsubscribe) schoolsUnsubscribe();
    await window.auth?.signOut().catch(() => {});
    window.location.reload();
  });

  // Create School
  createForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const schoolId = (newIdInput?.value || '').trim();
    const schoolName = (newNameInput?.value || '').trim();
    const password = (newPassInput?.value || '').trim();

    if (!/^\d{4}$/.test(schoolId)) {
      showToast('School ID must be exactly 4 digits (e.g. 0001).', 'rose');
      return;
    }
    if (!schoolName) {
      showToast('Please enter the School / Institution Name.', 'rose');
      return;
    }
    if (password.length < 4) {
      showToast('Admin Password must be at least 4 characters.', 'rose');
      return;
    }

    if (createBtn) createBtn.disabled = true;
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/master-create-school', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ schoolId, schoolName, password })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to create school.', 'rose');
        return;
      }
      createForm.reset();
      showToast(`Created School ${schoolId} (${schoolName}) in Firestore!`, 'emerald');
    } catch (_) {
      showToast('Network error creating school.', 'rose');
    } finally {
      if (createBtn) createBtn.disabled = false;
    }
  });

  // Table Row Actions (Event Delegation)
  tbodyEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const sid = btn.dataset.id || '';
    const sname = btn.dataset.name || 'Institution';

    if (action === 'reset') {
      pendingSchoolId = sid;
      if (resetIdDisplay) resetIdDisplay.textContent = sid;
      if (resetPassInput) resetPassInput.value = '';
      if (confirmResetBtn) confirmResetBtn.disabled = false;
      if (resetModal) resetModal.hidden = false;
      resetPassInput?.focus();
    } else if (action === 'delete') {
      pendingSchoolId = sid;
      if (deleteIdDisplay) deleteIdDisplay.textContent = sid;
      if (deleteNameDisplay) deleteNameDisplay.textContent = sname;
      if (confirmDeleteBtn) confirmDeleteBtn.disabled = false;
      if (deleteModal) deleteModal.hidden = false;
    }
  });

  // Reset Password Modal
  document.getElementById('cancel-reset-btn')?.addEventListener('click', () => {
    pendingSchoolId = null;
    if (resetModal) resetModal.hidden = true;
  });

  resetForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pendingSchoolId) return;
    const newPassword = (resetPassInput?.value || '').trim();
    if (newPassword.length < 4) {
      showToast('New password must be at least 4 characters.', 'rose');
      return;
    }

    if (confirmResetBtn) confirmResetBtn.disabled = true;
    const sid = pendingSchoolId;
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/master-reset-school-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ schoolId: sid, newPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to reset password.', 'rose');
        if (confirmResetBtn) confirmResetBtn.disabled = false;
        return;
      }
      pendingSchoolId = null;
      if (resetModal) resetModal.hidden = true;
      showToast(`Reset admin password for School ${sid}!`, 'emerald');
    } catch (_) {
      showToast('Failed to reset password. Check connection.', 'rose');
      if (confirmResetBtn) confirmResetBtn.disabled = false;
    }
  });

  // Delete School Modal
  document.getElementById('cancel-delete-btn')?.addEventListener('click', () => {
    pendingSchoolId = null;
    if (deleteModal) deleteModal.hidden = true;
  });

  confirmDeleteBtn?.addEventListener('click', async () => {
    if (!pendingSchoolId) return;
    confirmDeleteBtn.disabled = true;
    const sid = pendingSchoolId;

    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/master-delete-school', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ schoolId: sid })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to delete school.', 'rose');
        confirmDeleteBtn.disabled = false;
        return;
      }
      pendingSchoolId = null;
      if (deleteModal) deleteModal.hidden = true;
      showToast(`Deleted School ${sid} from active Firestore registry.`, 'rose');
    } catch (_) {
      showToast('Network error deleting school.', 'rose');
      confirmDeleteBtn.disabled = false;
    }
  });
})();
