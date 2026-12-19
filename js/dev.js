(() => {
  'use strict';

  const DAILY_MAX_SECONDS = 900;

  let activeUser = null;
  let studentsCache = [];
  let selectedStudent = null;
  let devUnsub = null;
  let devTickHandle = null;

  function getTodayDateKey() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch (_) {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }

  function getEffectiveSecondsUsed(prog) {
    if (!prog) return 0;
    const todayKey = getTodayDateKey();
    if (!prog.dateKey || prog.dateKey !== todayKey) {
      return 0;
    }
    const baseUsed = Math.min(DAILY_MAX_SECONDS, Math.max(0, Number(prog.secondsUsedToday || 0)));
    if (prog.timerFrozen || prog.studentOnline === false || baseUsed >= DAILY_MAX_SECONDS) return baseUsed;

    const hb = Number(prog.studentHeartbeat || 0);
    if (hb > 0) {
      const sinceHbSec = Math.floor((Date.now() - hb) / 1000);
      if (sinceHbSec > 0 && sinceHbSec <= 15) {
        return Math.min(DAILY_MAX_SECONDS, baseUsed + sinceHbSec);
      }
    }
    return baseUsed;
  }

  const authGate = document.getElementById('dev-auth-gate');
  const workspace = document.getElementById('dev-workspace');
  const loginForm = document.getElementById('dev-login-form');
  const passInput = document.getElementById('dev-password-input');
  const loginError = document.getElementById('dev-login-error');
  const unlockBtn = document.getElementById('dev-unlock-btn');

  const toastEl = document.getElementById('dev-toast');
  const selectEl = document.getElementById('dev-student-select');
  const refreshBtn = document.getElementById('dev-refresh-btn');

  const infoId = document.getElementById('dev-info-id');
  const infoName = document.getElementById('dev-info-name');
  const infoClass = document.getElementById('dev-info-class');
  const infoTime = document.getElementById('dev-info-time');
  const infoStatus = document.getElementById('dev-info-status');

  const btnReset = document.getElementById('btn-time-reset');
  const btn10s = document.getElementById('btn-time-10s');
  const btnLock = document.getElementById('btn-time-lock');
  const btnFreeze = document.getElementById('btn-time-freeze');
  const timeButtons = [btnReset, btn10s, btnLock, btnFreeze];

  function showToast(msg, tone = 'emerald') {
    if (!toastEl) return;
    toastEl.className = `toast-banner toast-banner--${tone}`;
    toastEl.textContent = msg;
    toastEl.hidden = false;
  }

  function formatTime(sec) {
    const rem = Math.max(0, Math.round(sec));
    const mm = String(Math.floor(rem / 60)).padStart(2, '0');
    const ss = String(rem % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  async function getIdToken() {
    if (!activeUser) return '';
    return activeUser.getIdToken();
  }

  function setButtonsDisabled(disabled) {
    timeButtons.forEach((b) => {
      if (b) b.disabled = disabled;
    });
  }

  function renderSelectedStudent() {
    if (!selectedStudent) {
      if (infoId) infoId.textContent = '-';
      if (infoName) infoName.textContent = '-';
      if (infoClass) infoClass.textContent = '-';
      if (infoTime) infoTime.textContent = '15:00';
      if (infoStatus) {
        infoStatus.textContent = '-';
        infoStatus.className = 'detail-value';
      }
      if (btnFreeze) btnFreeze.textContent = 'Freeze Timer';
      setButtonsDisabled(true);
      return;
    }

    const prog = selectedStudent.progress || {};
    const used = getEffectiveSecondsUsed(prog);
    const remaining = Math.max(0, DAILY_MAX_SECONDS - used);
    const frozen = Boolean(prog.timerFrozen);

    if (infoId) infoId.textContent = selectedStudent.studentId || '-';
    if (infoName) infoName.textContent = selectedStudent.fullName || 'Student';
    if (infoClass) infoClass.textContent = `Class ${selectedStudent.studentClass || '01'} · ${selectedStudent.section || 'A'}`;
    if (infoTime) infoTime.textContent = formatTime(remaining);

    if (infoStatus) {
      if (frozen) {
        infoStatus.textContent = 'Frozen';
        infoStatus.className = 'detail-value blue';
      } else if (remaining <= 0) {
        infoStatus.textContent = 'Locked';
        infoStatus.className = 'detail-value rose';
      } else {
        infoStatus.textContent = 'Active';
        infoStatus.className = 'detail-value emerald';
      }
    }

    if (btnFreeze) btnFreeze.textContent = frozen ? 'Unfreeze Timer' : 'Freeze Timer';
    setButtonsDisabled(false);
  }

  function populateSelect() {
    if (!selectEl) return;
    if (studentsCache.length === 0) {
      selectEl.innerHTML = '<option value="">No students found</option>';
      selectedStudent = null;
      renderSelectedStudent();
      return;
    }

    const prevId = selectedStudent?.studentId;
    selectEl.innerHTML = studentsCache
      .map(
        (s) =>
          `<option value="${s.studentId}">${s.studentId} — ${s.fullName || s.studentName || 'Student'} (Class ${s.studentClass || '01'} · ${s.section || 'A'})</option>`
      )
      .join('');

    selectedStudent =
      studentsCache.find((s) => s.studentId === prevId) || studentsCache[0];
    selectEl.value = selectedStudent.studentId;
    renderSelectedStudent();
  }

  function startLiveListener() {
    if (!window.db) return;
    if (devUnsub) devUnsub();
    devUnsub = window.db.collection('students').onSnapshot(
      (snap) => {
        studentsCache = [];
        snap.forEach((doc) => {
          const data = doc.data();
          studentsCache.push({
            studentId: data.studentId,
            fullName: data.fullName || data.studentName || 'Student',
            studentClass: data.studentClass || '01',
            section: data.section || 'A',
            schoolId: data.schoolId || '0001',
            progress: data.progress || null
          });
        });
        studentsCache.sort((a, b) => String(a.studentId).localeCompare(String(b.studentId)));
        populateSelect();
      },
      () => {}
    );

    if (!devTickHandle) {
      devTickHandle = setInterval(() => {
        if (!document.hidden && selectedStudent) renderSelectedStudent();
      }, 1000);
    }
  }

  async function loadStudents() {
    try {
      const token = await getIdToken();
      const res = await fetch('/api/dev-update-progress?action=list', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Failed to load students.', 'rose');
        return;
      }

      studentsCache = Array.isArray(data.students) ? data.students : [];
      populateSelect();
    } catch (_) {
      showToast('Network error loading students.', 'rose');
    }
  }

  async function saveProgressUpdate(patch, message, tone) {
    if (!selectedStudent) return;
    setButtonsDisabled(true);

    const nextProgress = {
      ...(selectedStudent.progress || {}),
      dateKey: getTodayDateKey(),
      studentOnline: false,
      studentHeartbeat: 0,
      ...patch,
      devModeActive: true
    };

    try {
      const token = await getIdToken();
      const res = await fetch('/api/dev-update-progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          studentId: selectedStudent.studentId,
          progress: nextProgress
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Update failed.', 'rose');
        return;
      }

      selectedStudent.progress = data.progress || nextProgress;
      renderSelectedStudent();
      showToast(message, tone);
    } catch (_) {
      showToast('Network error updating timer.', 'rose');
    } finally {
      setButtonsDisabled(!selectedStudent);
    }
  }

  function showGate() {
    if (workspace) workspace.hidden = true;
    if (authGate) authGate.hidden = false;
  }

  function showWorkspace() {
    if (authGate) authGate.hidden = true;
    if (workspace) workspace.hidden = false;
    loadStudents();
    startLiveListener();
  }

  document.getElementById('toggle-dev-pass')?.addEventListener('click', () => {
    if (passInput) passInput.type = passInput.type === 'password' ? 'text' : 'password';
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = (passInput?.value || '').trim();
    if (!password) return;

    if (loginError) loginError.hidden = true;
    if (unlockBtn) unlockBtn.disabled = true;

    try {
      const res = await fetch('/api/master-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (loginError) {
          loginError.textContent = data.error || 'Invalid password.';
          loginError.hidden = false;
        }
        return;
      }

      if (window.firebaseAuthReady) await window.firebaseAuthReady;
      await window.auth.signInWithCustomToken(data.token);
    } catch (_) {
      if (loginError) {
        loginError.textContent = 'Connection error.';
        loginError.hidden = false;
      }
    } finally {
      if (unlockBtn) unlockBtn.disabled = false;
    }
  });

  document.getElementById('dev-logout-btn')?.addEventListener('click', async () => {
    if (devUnsub) devUnsub();
    if (devTickHandle) clearInterval(devTickHandle);
    await window.auth?.signOut().catch(() => {});
    window.location.reload();
  });

  selectEl?.addEventListener('change', () => {
    selectedStudent = studentsCache.find((s) => s.studentId === selectEl.value) || null;
    renderSelectedStudent();
  });

  refreshBtn?.addEventListener('click', loadStudents);

  btnReset?.addEventListener('click', () => {
    saveProgressUpdate({ secondsUsedToday: 0, timerFrozen: false }, 'Timer reset to 15:00.', 'emerald');
  });

  btn10s?.addEventListener('click', () => {
    saveProgressUpdate({ secondsUsedToday: 890, timerFrozen: false }, 'Set to 00:10 left.', 'gold');
  });

  btnLock?.addEventListener('click', () => {
    saveProgressUpdate({ secondsUsedToday: 900, timerFrozen: false }, 'Locked at 00:00.', 'rose');
  });

  btnFreeze?.addEventListener('click', () => {
    const currentlyFrozen = Boolean(selectedStudent?.progress?.timerFrozen);
    saveProgressUpdate(
      { timerFrozen: !currentlyFrozen },
      !currentlyFrozen ? 'Timer frozen.' : 'Timer unfrozen.',
      !currentlyFrozen ? 'gold' : 'emerald'
    );
  });

  if (window.auth) {
    window.auth.onAuthStateChanged(async (user) => {
      if (user) {
        try {
          const tokenRes = await user.getIdTokenResult();
          if (tokenRes.claims?.role === 'master') {
            activeUser = user;
            showWorkspace();
            return;
          }
        } catch (_) {}
      }
      showGate();
    });
  } else {
    showGate();
  }
})();
