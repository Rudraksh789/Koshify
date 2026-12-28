(() => {
  'use strict';

  let activeUser = null;
  let currentSchoolId = '';
  let studentsCache = [];
  let pendingDeleteId = null;
  let activeCredId = null;
  let studentsUnsubscribe = null;

  const tbodyEl = document.getElementById('admin-students-tbody');
  const summaryTotalEl = document.getElementById('summary-total-students');
  const summaryClassesEl = document.getElementById('summary-class-counts');
  const toastEl = document.getElementById('admin-toast');

  const filterClass = document.getElementById('filter-class');
  const filterSection = document.getElementById('filter-section');
  const filterSort = document.getElementById('filter-sort');
  const filterSearch = document.getElementById('filter-search');

  const formModal = document.getElementById('modal-student-form');
  const studentForm = document.getElementById('admin-student-form');
  const editModeFlag = document.getElementById('edit-mode-flag');
  const readonlyIdBanner = document.getElementById('readonly-id-banner');
  const formStudentIdDisplay = document.getElementById('form-student-id-display');
  const formModalTitle = document.getElementById('form-modal-title');
  const formErrorAlert = document.getElementById('form-error-alert');
  const formSubmitBtn = document.getElementById('form-submit-btn');

  const credModal = document.getElementById('modal-credentials-view');
  const deleteModal = document.getElementById('modal-delete-confirm');
  const confirmDeleteBtn = document.getElementById('confirm-delete-btn');

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getMiniAvatarSVG(gender) {
    const isBoy = String(gender || '').toLowerCase() === 'boy' || String(gender || '').toLowerCase() === 'male';
    const bg = isBoy ? '#0284C7' : '#EC4899';
    return `<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="15" r="7" fill="#FDE68A"/><path d="M8 38 C8 26, 32 26, 32 38 Z" fill="${bg}"/></svg>`;
  }

  function showToast(msg, tone = 'emerald') {
    if (!toastEl) return;
    toastEl.className = `toast-banner toast-banner--${tone}`;
    toastEl.innerHTML = `<span>${escapeHtml(msg)}</span><span class="mono-tag" style="font-size:11px;opacity:0.7;">${new Date().toLocaleTimeString()}</span>`;
    toastEl.hidden = false;
  }

  async function getIdToken() {
    if (!activeUser) return '';
    return activeUser.getIdToken();
  }

  let hasRenderedOnce = false;
  let lastRenderSig = '';
  let lastSummarySig = '';

  function computeStudentProgress(s) {
    const clsCode = String(s.studentClass || '01').padStart(2, '0');
    const maxSess = clsCode === '09' || clsCode === '10' ? 120 : clsCode === '06' || clsCode === '07' || clsCode === '08' ? 100 : 60;
    let completed = 0;
    let stars = 0;
    if (s.progress?.sessions) {
      for (let i = 1; i <= maxSess; i++) {
        const sess = s.progress.sessions[i];
        if (sess?.completed) completed++;
        if (sess && sess.stars) stars += Number(sess.stars || 0);
        else if (sess && sess.score !== null && sess.score !== undefined) stars += Number(sess.score || 0);
      }
    }
    return { clsCode, maxSess, completed, stars };
  }

  function renderTable() {
    if (!tbodyEl) return;
    const clsF = filterClass?.value || 'ALL';
    const secF = filterSection?.value || 'ALL';
    const sortMode = filterSort?.value || 'id_asc';
    const q = (filterSearch?.value || '').trim().toLowerCase();

    const filtered = studentsCache.filter((s) => {
      const normCls = String(s.studentClass || '01').trim().padStart(2, '0');
      if (clsF !== 'ALL' && normCls !== clsF) return false;
      if (secF !== 'ALL' && s.section !== secF) return false;
      if (q) {
        const hay = `${s.studentId} ${s.fullName || s.studentName} ${s.parentName} ${s.parentMobile}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const rollA = parseInt(a.rollNo || a.rollNumber || '0', 10);
      const rollB = parseInt(b.rollNo || b.rollNumber || '0', 10);
      const nameA = (a.fullName || a.studentName || '').toLowerCase();
      const nameB = (b.fullName || b.studentName || '').toLowerCase();
      if (sortMode === 'roll_asc') return rollA - rollB;
      if (sortMode === 'roll_desc') return rollB - rollA;
      if (sortMode === 'name_asc') return nameA.localeCompare(nameB);
      if (sortMode === 'name_desc') return nameB.localeCompare(nameA);
      if (sortMode === 'sec_asc') return (a.section || '').localeCompare(b.section || '') || rollA - rollB;
      return (a.studentId || '').localeCompare(b.studentId || '');
    });

    const sig = JSON.stringify(
      filtered.map((s) => {
        const p = computeStudentProgress(s);
        const sPinText = s.studentPinChanged || !s.studentPin ? '####' : s.studentPin;
        const pPinText = s.parentPinChanged || !s.parentPin ? '####' : s.parentPin;
        return [
          s.studentId,
          s.fullName || s.studentName || '',
          s.gender || '',
          s.studentClass || '',
          s.section || '',
          s.rollNo || s.rollNumber || '',
          sPinText,
          s.parentName || '',
          s.parentMobile || '',
          pPinText,
          p.completed,
          p.stars
        ];
      })
    );

    if (sig === lastRenderSig && hasRenderedOnce) return;
    const animateRows = !hasRenderedOnce;
    lastRenderSig = sig;
    hasRenderedOnce = true;

    if (filtered.length === 0) {
      tbodyEl.innerHTML = `
        <tr>
          <td colspan="7" class="table-empty">No students found for the selected filters.</td>
        </tr>
      `;
      return;
    }

    tbodyEl.innerHTML = filtered
      .map((s, idx) => {
        const sid = escapeHtml(s.studentId);
        const sName = escapeHtml(s.fullName || s.studentName || 'Student');
        const isBoy = (s.gender || '').toLowerCase() === 'boy' || (s.gender || '').toLowerCase() === 'male';
        const roll = escapeHtml(s.rollNo || s.rollNumber || '1');
        const { maxSess, completed, stars } = computeStudentProgress(s);
        const clsAttr = animateRows ? ' class="is-entering"' : '';

        return `
          <tr${clsAttr} style="--row-idx: ${idx};">
            <td>
              <div class="student-cell">
                <div class="avatar-ring ${isBoy ? 'avatar-ring--boy' : 'avatar-ring--girl'}">
                  <div class="avatar-inner">${getMiniAvatarSVG(s.gender)}</div>
                </div>
                <button type="button" class="student-name-btn" data-action="inspect" data-id="${sid}">${sName}</button>
              </div>
            </td>
            <td>
              <div class="mono-tag">${sid}</div>
              <span class="pin-chip">PIN ${escapeHtml(s.studentPinChanged || !s.studentPin ? '####' : s.studentPin)}</span>
            </td>
            <td><span class="class-pill">Class ${escapeHtml(s.studentClass)} · ${escapeHtml(s.section)}</span></td>
            <td class="mono-tag">#${roll}</td>
            <td>
              <div><strong>${escapeHtml(s.parentName || '-')}</strong></div>
              <div style="font-size:11.5px;color:#475569;">+91 ${escapeHtml(s.parentMobile || '-')}</div>
              <span class="pin-chip pin-chip--parent">PIN ${escapeHtml(s.parentPinChanged || !s.parentPin ? '####' : s.parentPin)}</span>
            </td>
            <td><span class="progress-pill">${completed}/${maxSess} · ${stars}★</span></td>
            <td class="td-actions">
              <button type="button" class="act-btn" data-action="inspect" data-id="${sid}">PINs</button>
              <button type="button" class="act-btn" data-action="edit" data-id="${sid}">Edit</button>
              <button type="button" class="act-btn act-btn--del" data-action="delete" data-id="${sid}">Delete</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  const ALL_CLASSES = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
  let allowedClassesCache = [...ALL_CLASSES];

  function applyAllowedClassesToUI() {
    const formClassEl = document.getElementById('form-student-class');
    const prevFilter = filterClass?.value || 'ALL';
    if (filterClass) {
      filterClass.innerHTML = [
        '<option value="ALL">All Classes</option>',
        ...allowedClassesCache.map((c) => `<option value="${c}">Class ${c}</option>`)
      ].join('');
      filterClass.value = prevFilter !== 'ALL' && allowedClassesCache.includes(prevFilter) ? prevFilter : 'ALL';
    }
    if (formClassEl) {
      const prevFormVal = formClassEl.value;
      formClassEl.innerHTML = allowedClassesCache
        .map((c) => `<option value="${c}">Class ${c}</option>`)
        .join('');
      if (allowedClassesCache.includes(prevFormVal)) {
        formClassEl.value = prevFormVal;
      }
    }
  }

  function updateSummaryBox() {
    if (summaryTotalEl) summaryTotalEl.textContent = String(studentsCache.length);
    if (!summaryClassesEl) return;

    const counts = Object.fromEntries(allowedClassesCache.map((c) => [c, 0]));
    for (const s of studentsCache) {
      const cls = String(s.studentClass || '01').trim().padStart(2, '0');
      counts[cls] = (counts[cls] || 0) + 1;
    }

    const sumSig = JSON.stringify(counts);
    if (sumSig === lastSummarySig) return;
    lastSummarySig = sumSig;

    summaryClassesEl.innerHTML = Object.keys(counts)
      .sort()
      .map((cls) => `<span class="class-stat-chip">Class ${escapeHtml(cls)} <strong>${counts[cls]}</strong></span>`)
      .join('');
  }

  async function initDashboard() {
    const idEl = document.getElementById('admin-header-school-id');
    const nameEl = document.getElementById('admin-header-school-name');
    const formSidEl = document.getElementById('form-school-id-display');

    if (idEl) idEl.textContent = currentSchoolId;
    if (formSidEl) formSidEl.textContent = currentSchoolId;

    try {
      const schoolDoc = await window.db.collection('schools').doc(currentSchoolId).get();
      if (schoolDoc.exists) {
        const sData = schoolDoc.data() || {};
        if (nameEl) nameEl.textContent = sData.schoolName || `School #${currentSchoolId}`;
        if (Array.isArray(sData.allowedClasses) && sData.allowedClasses.length > 0) {
          allowedClassesCache = sData.allowedClasses
            .map((c) => String(c).trim().padStart(2, '0'))
            .filter((c) => ALL_CLASSES.includes(c))
            .sort();
        } else {
          allowedClassesCache = [...ALL_CLASSES];
        }
      }
    } catch (_) {}
    applyAllowedClassesToUI();

    if (studentsUnsubscribe) studentsUnsubscribe();
    studentsUnsubscribe = window.db
      .collection('students')
      .where('schoolId', '==', currentSchoolId)
      .onSnapshot(
        (snapshot) => {
          studentsCache = [];
          snapshot.forEach((doc) => studentsCache.push(doc.data()));
          updateSummaryBox();
          renderTable();
        },
        () => showToast('Permission denied or error fetching students.', 'rose')
      );
  }

  if (window.auth) {
    window.auth.onAuthStateChanged(async (user) => {
      if (!user) {
        window.location.replace('admlogin.html');
        return;
      }
      activeUser = user;
      try {
        const tokenRes = await user.getIdTokenResult();
        const claims = tokenRes.claims || {};
        if (claims.role !== 'admin' && claims.role !== 'master') {
          await window.auth.signOut();
          window.location.replace('admlogin.html');
          return;
        }
        currentSchoolId = claims.schoolId || '0001';
        initDashboard();
      } catch (_) {
        window.location.replace('admlogin.html');
      }
    });
  }

  [filterClass, filterSection, filterSort].forEach((el) => el?.addEventListener('change', renderTable));
  filterSearch?.addEventListener('input', renderTable);

  // Hold-to-Sign-Out (1200ms smooth red gradient fill, matches Kosh AI Hold-to-Delete)
  const adminLogoutBtn = document.getElementById('admin-logout-btn');
  if (adminLogoutBtn) {
    const HOLD_SIGNOUT_MS = 1200;
    const labelEl = adminLogoutBtn.querySelector('.btn-signout-label');
    let holdTimer = null;
    let nearTimer = null;

    const cancelHold = () => {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      if (nearTimer) { clearTimeout(nearTimer); nearTimer = null; }
      adminLogoutBtn.classList.remove('is-holding', 'is-near-done');
      if (labelEl) labelEl.textContent = 'Sign Out';
    };

    const startHold = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      cancelHold();
      adminLogoutBtn.classList.add('is-holding');
      if (labelEl) labelEl.textContent = 'Hold...';

      nearTimer = setTimeout(() => {
        adminLogoutBtn.classList.add('is-near-done');
      }, HOLD_SIGNOUT_MS - 320);

      holdTimer = setTimeout(async () => {
        cancelHold();
        if (labelEl) labelEl.textContent = 'Signing out...';
        if (studentsUnsubscribe) studentsUnsubscribe();
        await window.auth?.signOut().catch(() => {});
        window.location.replace('admlogin.html');
      }, HOLD_SIGNOUT_MS);
    };

    adminLogoutBtn.addEventListener('pointerdown', startHold);
    adminLogoutBtn.addEventListener('pointerup', cancelHold);
    adminLogoutBtn.addEventListener('pointerleave', cancelHold);
    adminLogoutBtn.addEventListener('pointercancel', cancelHold);
    adminLogoutBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    adminLogoutBtn.addEventListener('click', (e) => e.preventDefault());
  }

  // Register Student Modal
  document.getElementById('btn-register-student')?.addEventListener('click', () => {
    if (editModeFlag) editModeFlag.value = 'add';
    if (formModalTitle) formModalTitle.textContent = 'Register New Student';
    if (readonlyIdBanner) readonlyIdBanner.hidden = true;
    studentForm?.reset();
    const girlRadio = document.getElementById('form-gender-girl');
    if (girlRadio) girlRadio.checked = true;
    if (formErrorAlert) formErrorAlert.hidden = true;
    if (formSubmitBtn) {
      formSubmitBtn.disabled = false;
      formSubmitBtn.textContent = 'Register & Generate PINs';
    }
    if (formModal) formModal.hidden = false;
  });

  function closeFormModal() {
    if (formModal) formModal.hidden = true;
  }
  document.getElementById('close-form-modal-btn')?.addEventListener('click', closeFormModal);
  document.getElementById('cancel-form-modal-btn')?.addEventListener('click', closeFormModal);

  function openCredentialsModal(student) {
    activeCredId = student.studentId;
    const isBoy = (student.gender || '').toLowerCase() === 'boy' || (student.gender || '').toLowerCase() === 'male';
    const ring = document.getElementById('cred-modal-avatar-ring');
    const inner = document.getElementById('cred-modal-avatar-inner');
    if (ring) ring.className = `avatar-ring ${isBoy ? 'avatar-ring--boy' : 'avatar-ring--girl'}`;
    if (inner) inner.innerHTML = getMiniAvatarSVG(student.gender);

    document.getElementById('cred-modal-name').textContent = student.fullName || student.studentName || 'Student';
    document.getElementById('cred-modal-id').textContent = student.studentId;
    document.getElementById('cred-modal-student-pin').textContent = student.studentPinChanged || !student.studentPin ? '####' : student.studentPin;
    document.getElementById('cred-modal-parent-pin').textContent = student.parentPinChanged || !student.parentPin ? '####' : student.parentPin;
    document.getElementById('cred-modal-class-info').textContent = `Class ${student.studentClass} · Section ${student.section} · Roll #${student.rollNo || student.rollNumber || '1'}`;
    document.getElementById('cred-modal-parent-name').textContent = student.parentName || '-';
    document.getElementById('cred-modal-parent-mobile').textContent = `+91 ${student.parentMobile || '-'}`;

    if (credModal) credModal.hidden = false;
  }

  function closeCredModal() {
    activeCredId = null;
    if (credModal) credModal.hidden = true;
  }
  document.getElementById('close-cred-modal-btn')?.addEventListener('click', closeCredModal);
  document.getElementById('done-cred-modal-btn')?.addEventListener('click', closeCredModal);

  studentForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const mode = editModeFlag?.value || 'add';
    const studentName = document.getElementById('form-student-name').value.trim();
    const gender = document.querySelector('input[name="studentGender"]:checked')?.value || 'girl';
    const studentClass = document.getElementById('form-student-class').value;
    const section = document.getElementById('form-student-section').value;
    const rollNumber = parseInt(document.getElementById('form-student-roll').value, 10);
    const parentName = document.getElementById('form-parent-name').value.trim();
    const parentMobile = document.getElementById('form-parent-mobile').value.trim();

    if (formErrorAlert) formErrorAlert.hidden = true;
    if (formSubmitBtn) {
      formSubmitBtn.disabled = true;
      formSubmitBtn.textContent = 'Processing...';
    }

    try {
      const idToken = await getIdToken();
      const action = mode === 'add' ? 'create-student' : 'update-student';
      const payload =
        mode === 'add'
          ? { action, studentName, gender, studentClass, section, rollNumber, parentName, parentMobile }
          : { action, studentId: mode, studentName, gender, studentClass, section, rollNumber, parentName, parentMobile };

      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (formErrorAlert) {
          formErrorAlert.textContent = data.error || 'Failed to save student record.';
          formErrorAlert.hidden = false;
        }
        if (formSubmitBtn) {
          formSubmitBtn.disabled = false;
          formSubmitBtn.textContent = mode === 'add' ? 'Register & Generate PINs' : 'Save Updated Details';
        }
        return;
      }

      closeFormModal();
      if (mode === 'add') {
        showToast(`Registered ${studentName} (${data.studentId})`, 'emerald');
        openCredentialsModal({
          studentId: data.studentId,
          fullName: studentName,
          gender,
          studentClass,
          section,
          rollNo: rollNumber,
          parentName,
          parentMobile,
          studentPin: data.studentPin,
          parentPin: data.parentPin
        });
      } else {
        showToast(`Updated details for ${studentName} (${mode}).`, 'amber');
      }
    } catch (_) {
      if (formErrorAlert) {
        formErrorAlert.textContent = 'Network error. Please try again.';
        formErrorAlert.hidden = false;
      }
      if (formSubmitBtn) {
        formSubmitBtn.disabled = false;
        formSubmitBtn.textContent = mode === 'add' ? 'Register & Generate PINs' : 'Save Updated Details';
      }
    }
  });

  // Table Row Actions
  tbodyEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const sid = btn.dataset.id;
    const action = btn.dataset.action;
    const target = studentsCache.find((s) => s.studentId === sid);
    if (!target) return;

    if (action === 'inspect') {
      openCredentialsModal(target);
    } else if (action === 'edit') {
      if (editModeFlag) editModeFlag.value = sid;
      if (formModalTitle) formModalTitle.textContent = 'Edit Student Details';
      if (readonlyIdBanner) readonlyIdBanner.hidden = false;
      if (formStudentIdDisplay) formStudentIdDisplay.textContent = sid;
      if (formErrorAlert) formErrorAlert.hidden = true;

      document.getElementById('form-student-name').value = target.fullName || target.studentName || '';
      const isBoy = (target.gender || '').toLowerCase() === 'boy' || (target.gender || '').toLowerCase() === 'male';
      document.getElementById(isBoy ? 'form-gender-boy' : 'form-gender-girl').checked = true;
      document.getElementById('form-student-class').value = String(target.studentClass || '01').padStart(2, '0');
      document.getElementById('form-student-section').value = target.section || 'A';
      document.getElementById('form-student-roll').value = target.rollNo || target.rollNumber || '1';
      document.getElementById('form-parent-name').value = target.parentName || '';
      document.getElementById('form-parent-mobile').value = target.parentMobile || '';

      if (formSubmitBtn) {
        formSubmitBtn.disabled = false;
        formSubmitBtn.textContent = 'Save Updated Details';
      }
      if (formModal) formModal.hidden = false;
    } else if (action === 'delete') {
      pendingDeleteId = sid;
      document.getElementById('delete-target-name').textContent = target.fullName || target.studentName || 'Student';
      document.getElementById('delete-target-id').textContent = sid;
      if (confirmDeleteBtn) confirmDeleteBtn.disabled = false;
      if (deleteModal) deleteModal.hidden = false;
    }
  });

  // Reset Both PINs
  document.getElementById('btn-reset-pins')?.addEventListener('click', async () => {
    if (!activeCredId) return;
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ action: 'reset-pin', studentId: activeCredId, target: 'both' })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Failed to reset PINs.', 'rose');
        return;
      }
      document.getElementById('cred-modal-student-pin').textContent = data.studentPin;
      document.getElementById('cred-modal-parent-pin').textContent = data.parentPin;
      showToast(`PINs reset for ${activeCredId}.`, 'emerald');
    } catch (_) {
      showToast('Failed to reset PINs.', 'rose');
    }
  });

  // Delete Student
  document.getElementById('cancel-delete-btn')?.addEventListener('click', () => {
    pendingDeleteId = null;
    if (deleteModal) deleteModal.hidden = true;
  });

  confirmDeleteBtn?.addEventListener('click', async () => {
    if (!pendingDeleteId) return;
    confirmDeleteBtn.disabled = true;
    const sid = pendingDeleteId;

    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ action: 'delete-student', studentId: sid })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Failed to delete student.', 'rose');
        confirmDeleteBtn.disabled = false;
        return;
      }
      pendingDeleteId = null;
      if (deleteModal) deleteModal.hidden = true;
      showToast(`Deleted student ${sid}.`, 'rose');
    } catch (_) {
      showToast('Network error deleting student.', 'rose');
      confirmDeleteBtn.disabled = false;
    }
  });
})();
