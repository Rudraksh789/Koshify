(() => {
  'use strict';

  let activeUser = null;
  let schoolsCache = [];
  let pendingSchoolId = null;
  let schoolsUnsubscribe = null;

  const pinGate = document.getElementById('master-pin-gate');
  const dashboard = document.getElementById('master-dashboard');

  const loginForm = document.getElementById('master-login-form');
  const pinInput = document.getElementById('master-pin-input');
  const pinError = document.getElementById('master-pin-error');
  const unlockBtn = document.getElementById('master-unlock-btn');
  const unlockText = document.getElementById('master-unlock-text');

  const toastBox = document.getElementById('master-toast');
  const tbodyEl = document.getElementById('schools-table-tbody');

  const createForm = document.getElementById('create-school-form');
  const createBtn = document.getElementById('create-school-btn');
  const newIdInput = document.getElementById('new-school-id');
  const newNameInput = document.getElementById('new-school-name');
  const newPassInput = document.getElementById('new-school-pass');
  const classesDropdown = document.getElementById('new-school-classes-dropdown');
  const classesSummaryEl = document.getElementById('new-school-classes-summary');
  const classesGridEl = document.getElementById('new-school-classes-grid');

  function getSelectedAllowedClasses() {
    if (!classesGridEl) return [];
    return Array.from(classesGridEl.querySelectorAll('input[type="checkbox"]:checked'))
      .map((cb) => String(cb.value).padStart(2, '0'))
      .sort();
  }

  function updateClassesSummary() {
    if (!classesSummaryEl) return;
    const selected = getSelectedAllowedClasses();
    if (selected.length === 12) {
      classesSummaryEl.textContent = 'All Classes (1–12)';
    } else if (selected.length === 0) {
      classesSummaryEl.textContent = 'None selected';
    } else {
      const nums = selected.map((c) => Number(c)).join(', ');
      classesSummaryEl.textContent = selected.length <= 4
        ? `Class ${nums}`
        : `${selected.length} Classes (${nums.slice(0, 14)}${nums.length > 14 ? '...' : ''})`;
    }
  }

  classesGridEl?.addEventListener('change', updateClassesSummary);
  document.getElementById('classes-select-all')?.addEventListener('click', () => {
    classesGridEl?.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = true; });
    updateClassesSummary();
  });
  document.getElementById('classes-clear-all')?.addEventListener('click', () => {
    classesGridEl?.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
    updateClassesSummary();
  });
  document.addEventListener('click', (e) => {
    if (classesDropdown?.open && !classesDropdown.contains(e.target)) {
      classesDropdown.open = false;
    }
  });
  updateClassesSummary();

  const resetModal = document.getElementById('modal-reset-password');
  const resetForm = document.getElementById('reset-password-form');
  const resetIdDisplay = document.getElementById('reset-school-id-display');
  const resetPassInput = document.getElementById('reset-pass-input');
  const confirmResetBtn = document.getElementById('confirm-reset-btn');

  const deleteModal = document.getElementById('modal-delete-school');
  const deleteIdDisplay = document.getElementById('delete-school-id-display');
  const deleteNameDisplay = document.getElementById('delete-school-name-display');
  const confirmDeleteBtn = document.getElementById('confirm-delete-school-btn');

  const editModal = document.getElementById('modal-edit-school');
  const editForm = document.getElementById('edit-school-form');
  const editIdDisplay = document.getElementById('edit-school-id-display');
  const editNameInput = document.getElementById('edit-school-name-input');
  const editClassesGrid = document.getElementById('edit-school-classes-grid');
  const confirmEditBtn = document.getElementById('confirm-edit-school-btn');

  document.getElementById('edit-classes-select-all')?.addEventListener('click', () => {
    editClassesGrid?.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = true; });
  });
  document.getElementById('edit-classes-clear-all')?.addEventListener('click', () => {
    editClassesGrid?.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
  });
  document.getElementById('cancel-edit-btn')?.addEventListener('click', () => {
    pendingSchoolId = null;
    if (editModal) editModal.hidden = true;
  });
  document.getElementById('edit-open-reset-btn')?.addEventListener('click', () => {
    const sid = pendingSchoolId;
    if (!sid) return;
    if (editModal) editModal.hidden = true;
    if (resetIdDisplay) resetIdDisplay.textContent = sid;
    if (resetPassInput) resetPassInput.value = '';
    if (confirmResetBtn) confirmResetBtn.disabled = false;
    if (resetModal) resetModal.hidden = false;
    resetPassInput?.focus();
  });
  editModal?.addEventListener('click', (e) => {
    if (e.target === editModal) {
      pendingSchoolId = null;
      editModal.hidden = true;
    }
  });

  editForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pendingSchoolId) return;
    const schoolName = (editNameInput?.value || '').trim();
    const allowedClasses = Array.from(editClassesGrid?.querySelectorAll('input[type="checkbox"]:checked') || [])
      .map((cb) => String(cb.value).padStart(2, '0'))
      .sort();

    if (!schoolName) {
      showToast('Please enter the School / Institution Name.', 'rose');
      return;
    }
    if (allowedClasses.length === 0) {
      showToast('Please select at least one allowed class (1–12).', 'rose');
      return;
    }

    if (confirmEditBtn) confirmEditBtn.disabled = true;
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ action: 'update-school', schoolId: pendingSchoolId, schoolName, allowedClasses })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update school.', 'rose');
        return;
      }
      const updatedId = pendingSchoolId;
      pendingSchoolId = null;
      if (editModal) editModal.hidden = true;
      showToast(`Updated School ${updatedId} (${schoolName})!`, 'emerald');
    } catch (_) {
      showToast('Network error updating school.', 'rose');
    } finally {
      if (confirmEditBtn) confirmEditBtn.disabled = false;
    }
  });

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

  function showToast(msg, tone = 'emerald') {
    if (!toastBox) return;
    toastBox.className = `toast-banner toast-banner--${tone}`;
    toastBox.innerHTML = `<span>${escapeHtml(msg)}</span><span class="mono-id" style="font-size:11px;opacity:0.7;">${new Date().toLocaleTimeString()}</span>`;
    toastBox.hidden = false;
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
        const allowed = Array.isArray(school.allowedClasses) && school.allowedClasses.length > 0
          ? school.allowedClasses.map((c) => Number(c)).sort((a, b) => a - b)
          : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
        const allowedLabel = allowed.length === 12
          ? 'All (1–12)'
          : `Class ${allowed.join(', ')}`;
        return `
          <tr style="--row-idx: ${idx};">
            <td class="td-id">${sid}</td>
            <td>
              <div class="td-name">${sname}</div>
            </td>
            <td>
              <span class="classes-badge-cell" title="${escapeHtml(allowedLabel)}">${escapeHtml(allowedLabel)}</span>
            </td>
            <td>${screated}</td>
            <td class="td-actions">
              <button type="button" class="row-btn row-btn--edit" data-action="edit" data-id="${sid}">Edit</button>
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
      const response = await fetch('/api/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', password })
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
    const allowedClasses = getSelectedAllowedClasses();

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
    if (allowedClasses.length === 0) {
      showToast('Please select at least one allowed class (1–12).', 'rose');
      if (classesDropdown) classesDropdown.open = true;
      return;
    }

    if (createBtn) createBtn.disabled = true;
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ action: 'create-school', schoolId, schoolName, password, allowedClasses })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to create school.', 'rose');
        return;
      }
      createForm.reset();
      classesGridEl?.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = true; });
      if (classesDropdown) classesDropdown.open = false;
      updateClassesSummary();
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

    if (action === 'edit') {
      const school = schoolsCache.find((s) => s.schoolId === sid);
      if (!school) return;
      pendingSchoolId = sid;
      if (editIdDisplay) editIdDisplay.textContent = sid;
      if (editNameInput) editNameInput.value = school.schoolName || '';
      const allowedSet = new Set(
        Array.isArray(school.allowedClasses) && school.allowedClasses.length > 0
          ? school.allowedClasses.map((c) => String(c).trim().padStart(2, '0'))
          : ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']
      );
      editClassesGrid?.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.checked = allowedSet.has(String(cb.value).padStart(2, '0'));
      });
      if (confirmEditBtn) confirmEditBtn.disabled = false;
      if (editModal) editModal.hidden = false;
      editNameInput?.focus();
    } else if (action === 'reset') {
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
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ action: 'reset-school-password', schoolId: sid, newPassword })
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
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ action: 'delete-school', schoolId: sid })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to delete school.', 'rose');
        confirmDeleteBtn.disabled = false;
        return;
      }
      pendingSchoolId = null;
      if (deleteModal) deleteModal.hidden = true;
      const count = Number(data.deletedStudentsCount || 0);
      showToast(`Deleted School ${sid} and ${count} student account${count === 1 ? '' : 's'}.`, 'rose');
    } catch (_) {
      showToast('Network error deleting school.', 'rose');
      confirmDeleteBtn.disabled = false;
    }
  });
})();
