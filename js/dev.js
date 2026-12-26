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
      if (sinceHbSec > 0 && sinceHbSec <= 45) {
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
  const btnSessionLimitReset = document.getElementById('btn-session-limit-reset');
  const btnSessionLimitLock = document.getElementById('btn-session-limit-lock');
  const btnSessionLimitFreeze = document.getElementById('btn-session-limit-freeze');
  const btnKoshMsgReset = document.getElementById('btn-kosh-msg-reset');
  const btnKoshMsgLock = document.getElementById('btn-kosh-msg-lock');
  const btnSessionsCompleteAll = document.getElementById('btn-sessions-complete-all');
  const btnSessionsResetAll = document.getElementById('btn-sessions-reset-all');
  const sessionsGrid = document.getElementById('dev-sessions-grid');
  const unitsGrid = document.getElementById('dev-units-grid');
  const timeButtons = [btnReset, btn10s, btnLock, btnFreeze, btnSessionLimitReset, btnSessionLimitLock, btnSessionLimitFreeze, btnKoshMsgReset, btnKoshMsgLock, btnSessionsCompleteAll, btnSessionsResetAll];

  const DEV_SESSIONS = [
    { id: 1, title: 'What Is a Bank?' },
    { id: 2, title: 'Student Savings' },
    { id: 3, title: 'Simple Passbook' },
    { id: 4, title: 'Cash & Transfers' },
    { id: 5, title: 'Card Safety' },
    { id: 6, title: 'Digital Summaries' },
    { id: 7, title: 'Savings Interest' },
    { id: 8, title: 'Balance Mini-Audit' },
    { id: 9, title: 'Unit 1 Rapid Recap' },
    { id: 10, title: 'Banking Explorer' },
    { id: 11, title: 'Barter System' },
    { id: 12, title: 'Coins & Commodities' },
    { id: 13, title: 'Paper Notes & RBI' },
    { id: 14, title: 'Note Security' },
    { id: 15, title: 'Currency Museum Lab' },
    { id: 16, title: 'Three Jobs of Money' },
    { id: 17, title: 'Cash vs. Digital' },
    { id: 18, title: 'World Currencies' },
    { id: 19, title: 'Unit 2 Revision' },
    { id: 20, title: 'Unit 2 Mastery' },
    { id: 21, title: 'Simple Interest I=Prt' },
    { id: 22, title: 'Months & Fractions' },
    { id: 23, title: 'Total Savings A=P+I' },
    { id: 24, title: 'Patience in Saving' },
    { id: 25, title: 'Savings Plan Lab' },
    { id: 26, title: 'Monthly Builders' },
    { id: 27, title: 'Compare Rates' },
    { id: 28, title: 'Cost of Borrowing' },
    { id: 29, title: 'Unit 3 Revision' },
    { id: 30, title: 'Unit 3 Mastery' },
    { id: 31, title: 'Earning & Effort' },
    { id: 32, title: 'Pay Yourself First' },
    { id: 33, title: 'Goal Horizons' },
    { id: 34, title: 'Consistent Saving' },
    { id: 35, title: '1-Year Roadmap' },
    { id: 36, title: 'Inflation & Power' },
    { id: 37, title: 'Drawer vs. Bank' },
    { id: 38, title: 'Borrowing for Wants' },
    { id: 39, title: 'Unit 4 Revision' },
    { id: 40, title: 'Unit 4 Mastery' },
    { id: 41, title: 'Money In vs Out' },
    { id: 42, title: '5-Column Tracker' },
    { id: 43, title: 'Spending Leaks' },
    { id: 44, title: 'Three-Jar System' },
    { id: 45, title: 'Tracker Audit' },
    { id: 46, title: 'Goal Milestones' },
    { id: 47, title: 'Sinking Funds' },
    { id: 48, title: 'Spreadsheets' },
    { id: 49, title: 'Unit 5 Revision' },
    { id: 50, title: 'Unit 5 Mastery' },
    { id: 51, title: 'Function vs. Hype' },
    { id: 52, title: 'Bandwagon Effect' },
    { id: 53, title: '48-Hour Rule' },
    { id: 54, title: 'Ad Tactics' },
    { id: 55, title: 'Mall Gauntlet' },
    { id: 56, title: 'Packaging Tricks' },
    { id: 57, title: 'Unit Pricing' },
    { id: 58, title: 'Store vs. Name Brand' },
    { id: 59, title: 'Unit 6 Revision' },
    { id: 60, title: 'Unit 6 Mastery' },
    { id: 61, title: 'Digital Keys' },
    { id: 62, title: 'Strong Passwords' },
    { id: 63, title: '2FA Mechanics' },
    { id: 64, title: 'Phishing 101' },
    { id: 65, title: 'Cyber Triage Lab' },
    { id: 66, title: 'Public Wi-Fi Risks' },
    { id: 67, title: 'App Permissions' },
    { id: 68, title: 'Safe Logouts' },
    { id: 69, title: 'Unit 7 Revision' },
    { id: 70, title: 'Unit 7 Mastery' },
    { id: 71, title: 'How QR Codes Work' },
    { id: 72, title: 'Verify Before Paying' },
    { id: 73, title: 'Digital Receipts' },
    { id: 74, title: 'Pending Payments' },
    { id: 75, title: 'Payment Safety Lab' },
    { id: 76, title: 'Cash vs. Digital Logs' },
    { id: 77, title: 'Limits & Alerts' },
    { id: 78, title: 'Refund & Collect Scams' },
    { id: 79, title: 'Unit 8 Revision' },
    { id: 80, title: 'Unit 8 Mastery' },
    { id: 81, title: 'Creating Value' },
    { id: 82, title: 'Revenue & Profit' },
    { id: 83, title: 'Pricing Smartly' },
    { id: 84, title: 'Sales & Inventory' },
    { id: 85, title: 'Lemonade Profit Lab' },
    { id: 86, title: 'Customer Trust' },
    { id: 87, title: 'Reinvesting Profits' },
    { id: 88, title: 'Teamwork & Splits' },
    { id: 89, title: 'Unit 9 Revision' },
    { id: 90, title: 'Unit 9 Mastery' },
    { id: 91, title: 'Give Jar & Generosity' },
    { id: 92, title: 'Smart Charity Checks' },
    { id: 93, title: 'Sharing vs. Lending' },
    { id: 94, title: 'Public Goods & Taxes' },
    { id: 95, title: 'Community Budget' },
    { id: 96, title: 'Review A (Units 1–3)' },
    { id: 97, title: 'Review B (Units 4–6)' },
    { id: 98, title: 'Review C (Units 7–9)' },
    { id: 99, title: 'Money Playbook' },
    { id: 100, title: 'Grand Capstone' }
  ];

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
    const sessionLimitFrozen = selectedStudent?.progress?.dailySessionOverride === 'frozen';
    if (btnSessionLimitFreeze) btnSessionLimitFreeze.textContent = sessionLimitFrozen ? 'Unfreeze Limit' : 'Freeze Limit';
    setButtonsDisabled(false);
    renderSessionsPanel();
  }

  function renderSessionsPanel() {
    if (!sessionsGrid) return;
    if (!selectedStudent) {
      sessionsGrid.innerHTML = '';
      return;
    }
    const sessionsMap = selectedStudent.progress?.sessions || {};
    if (unitsGrid) {
      const units = Array.from({ length: 10 }, (_, i) => i + 1);
      unitsGrid.innerHTML = units.map((u) => {
        const start = (u - 1) * 10 + 1;
        const end = u * 10;
        const unitSessions = DEV_SESSIONS.filter((s) => s.id >= start && s.id <= end);
        const allDone = unitSessions.length > 0 && unitSessions.every((s) => Boolean(sessionsMap[String(s.id)]?.completed));
        return `<button type="button" class="dev-unit-btn ${allDone ? 'is-done' : ''}" data-dev-unit-done="${u}">${allDone ? `Unit ${u} ✓` : `Complete Unit ${u} (3★)`}</button>`;
      }).join('');

      unitsGrid.querySelectorAll('[data-dev-unit-done]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const u = Number(btn.dataset.devUnitDone);
          const start = (u - 1) * 10 + 1;
          const end = u * 10;
          const curSessions = { ...(selectedStudent.progress?.sessions || {}) };
          const now = Date.now();
          DEV_SESSIONS.filter((s) => s.id >= start && s.id <= end).forEach((s) => {
            curSessions[String(s.id)] = { completed: true, stars: 3, score: 3, completedAt: now };
          });
          saveProgressUpdate({ sessions: curSessions }, `Unit ${u} (Sessions ${start}–${end}) marked complete (3★).`, 'emerald');
        });
      });
    }
    sessionsGrid.innerHTML = DEV_SESSIONS.map((s) => {
      const rec = sessionsMap[String(s.id)] || {};
      const done = Boolean(rec.completed);
      const stars = Number(rec.stars ?? rec.score ?? 0);
      const inProg = Boolean(rec.inProgress && !done);
      return `
        <div class="dev-session-card ${done ? 'is-done' : ''}">
          <div>
            <div class="dev-s-num">Session ${s.id}</div>
            <div class="dev-s-title">${s.title}</div>
            <div class="dev-s-meta">${done ? `Done · ${stars}★` : inProg ? 'In Progress' : 'Locked / Ready'}</div>
          </div>
          <div class="dev-s-actions">
            <button type="button" class="dev-s-btn is-complete ${done && stars === 2 ? 'is-active' : ''}" data-dev-s-done="${s.id}" data-dev-s-stars="2">2★</button>
            <button type="button" class="dev-s-btn is-complete ${done && stars === 3 ? 'is-active' : ''}" data-dev-s-done="${s.id}" data-dev-s-stars="3">3★</button>
            <button type="button" class="dev-s-btn is-reset" data-dev-s-reset="${s.id}">Reset</button>
          </div>
        </div>
      `;
    }).join('');

    sessionsGrid.querySelectorAll('[data-dev-s-done]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = Number(btn.dataset.devSDone);
        const starCount = btn.dataset.devSStars === '2' ? 2 : 3;
        const curSessions = { ...(selectedStudent.progress?.sessions || {}) };
        curSessions[String(sid)] = { completed: true, stars: starCount, score: starCount, completedAt: Date.now() };
        saveProgressUpdate({ sessions: curSessions }, `Session ${sid} marked complete (${starCount}★).`, 'emerald');
      });
    });

    sessionsGrid.querySelectorAll('[data-dev-s-reset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = Number(btn.dataset.devSReset);
        const curSessions = { ...(selectedStudent.progress?.sessions || {}) };
        delete curSessions[String(sid)];
        saveProgressUpdate({ sessions: curSessions, sessionsResetAt: Date.now() }, `Session ${sid} reset.`, 'gold');
      });
    });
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
      const res = await fetch('/api/student?action=dev-update-progress&mode=list', {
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
      const res = await fetch('/api/student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'dev-update-progress',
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
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', password })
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

  btnSessionLimitReset?.addEventListener('click', () => {
    saveProgressUpdate(
      { dailySessionOverride: 'reset', dailySessionOverrideDate: getTodayDateKey() },
      'Daily session limit reset (0 / 1 for today).',
      'emerald'
    );
  });

  btnSessionLimitLock?.addEventListener('click', () => {
    saveProgressUpdate(
      { dailySessionOverride: 'locked', dailySessionOverrideDate: getTodayDateKey() },
      'Daily session limit locked (1 / 1 for today).',
      'rose'
    );
  });

  btnSessionLimitFreeze?.addEventListener('click', () => {
    const currentlyFrozen = selectedStudent?.progress?.dailySessionOverride === 'frozen';
    saveProgressUpdate(
      {
        dailySessionOverride: currentlyFrozen ? null : 'frozen',
        dailySessionOverrideDate: ''
      },
      !currentlyFrozen ? 'Daily session limit frozen.' : 'Daily session limit unfrozen.',
      !currentlyFrozen ? 'gold' : 'emerald'
    );
  });

  function getTodayDateKeyIST() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch (_) {
      return getTodayDateKey();
    }
  }

  btnKoshMsgReset?.addEventListener('click', () => {
    saveProgressUpdate(
      { koshMsgDateKey: getTodayDateKeyIST(), koshMsgCountToday: 0 },
      'Kosh AI daily message limit reset (0 / 10).',
      'emerald'
    );
  });

  btnKoshMsgLock?.addEventListener('click', () => {
    saveProgressUpdate(
      { koshMsgDateKey: getTodayDateKeyIST(), koshMsgCountToday: 10 },
      'Kosh AI daily message limit finished (10 / 10).',
      'rose'
    );
  });

  btnSessionsCompleteAll?.addEventListener('click', () => {
    const nextSessions = {};
    DEV_SESSIONS.forEach((s) => {
      nextSessions[String(s.id)] = { completed: true, stars: 3, score: 3, completedAt: Date.now() };
    });
    saveProgressUpdate({ sessions: nextSessions }, `All ${DEV_SESSIONS.length} sessions marked complete (3★).`, 'emerald');
  });

  btnSessionsResetAll?.addEventListener('click', () => {
    saveProgressUpdate({ sessions: {}, lastScreen: null, sessionsResetAt: Date.now() }, 'All sessions reset.', 'rose');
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
