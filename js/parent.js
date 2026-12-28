(() => {
  'use strict';

  const sidebar = document.getElementById('parent-sidebar');
  const toggleBtn = document.getElementById('parent-sidebar-toggle');
  const navItems = Array.from(document.querySelectorAll('#parent-sidebar-nav .nav-item'));
  const activePill = document.getElementById('parent-nav-active-pill');
  const logoutBtn = document.getElementById('btn-parent-logout');

  const tabPanels = {
    dashboard: document.getElementById('tab-dashboard'),
    units: document.getElementById('tab-units'),
    'koshai-logs': document.getElementById('tab-koshai-logs'),
    profile: document.getElementById('tab-profile')
  };

  const DAILY_MAX_SECONDS = 900;
  const DAILY_NEW_SESSION_LIMIT = 1;
  const TOTAL_CLASS6_SESSIONS = 100;

  const DASH_UNIT_TITLES = {
    1: 'Everyday Banking',
    2: 'Evolution of Money & Currency',
    3: 'Percentages & Simple Interest',
    4: 'Smart Goal Planning & Saving Habits',
    5: 'Personal Budgeting & Money Tracking',
    6: 'Smart Consumerism & Ad Psychology',
    7: 'Digital Safety & Cybersecurity',
    8: 'Digital Payments & UPI Safety',
    9: 'Earning, Value & Mini-Businesses',
    10: 'Giving, Community & Citizenship'
  };

  let activeStudentUnsub = null;
  let sessionTitleMap = null;

  function getTodayDateKeyIST() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function toISTDateKey(ts) {
    if (!ts) return '';
    try {
      const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
      if (Number.isNaN(d.getTime())) return '';
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
    } catch (_) {
      return '';
    }
  }

  function formatTime(sec) {
    const rem = Math.max(0, Math.round(sec));
    const mm = String(Math.floor(rem / 60)).padStart(2, '0');
    const ss = String(rem % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function getStudentAvatarSrc(data) {
    const g = String(data?.gender || '').trim().toLowerCase();
    return (g === 'girl' || g === 'female') ? '/Assets/Avatar/Girl.png' : '/Assets/Avatar/Boy.png';
  }

  function formatIndianMobile(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
    if (digits.length === 12 && digits.startsWith('91')) {
      return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
    }
    return raw ? String(raw) : '+91 98765 43210';
  }

  function loadSessionTitleMap() {
    if (sessionTitleMap) return sessionTitleMap;
    sessionTitleMap = {};
    const cfg = window.KOSHIFY_CLASS6_CONFIG?.sessions;
    if (Array.isArray(cfg)) {
      cfg.forEach((s) => {
        sessionTitleMap[Number(s.sessionId)] = s.title || `Session ${s.sessionId}`;
      });
    }
    return sessionTitleMap;
  }

  function renderParentDashboard(animate = false) {
    const panel = document.getElementById('tab-dashboard');
    if (!panel) return;

    const d = window.CURRENT_STUDENT || {};
    const prog = d.progress || {};
    const sessionsMap = prog.sessions && typeof prog.sessions === 'object' ? prog.sessions : {};

    const name = String(d.fullName || d.studentName || '').trim() || 'Student';
    const nameEl = document.getElementById('pdash-student-name');
    const avatarEl = document.getElementById('pdash-avatar-img');
    if (nameEl) nameEl.textContent = name;
    const avatarSrc = getStudentAvatarSrc(d);
    if (avatarEl && avatarEl.getAttribute('src') !== avatarSrc) avatarEl.setAttribute('src', avatarSrc);

    const titles = loadSessionTitleMap();
    const todayIST = getTodayDateKeyIST();

    let completedCount = 0;
    let starsEarned = 0;
    let quizzesDone = 0;
    let scorePctSum = 0;
    let nextSessionId = null;
    let unfinishedSessionId = null;
    let newCompletedToday = 0;

    const unitTotals = {};
    const unitDone = {};

    for (let id = 1; id <= TOTAL_CLASS6_SESSIONS; id++) {
      const unit = Math.ceil(id / 10);
      unitTotals[unit] = (unitTotals[unit] || 0) + 1;
      const s = sessionsMap[String(id)] || {};
      if (s.completed) {
        completedCount++;
        unitDone[unit] = (unitDone[unit] || 0) + 1;
        const st = Number(s.stars || 0);
        starsEarned += st;
        quizzesDone++;
        if (s.score !== undefined && s.total) {
          scorePctSum += Math.round((Number(s.score) / Math.max(1, Number(s.total))) * 100);
        } else {
          scorePctSum += st >= 3 ? 100 : st === 2 ? 67 : st === 1 ? 33 : 0;
        }
        if (toISTDateKey(s.completedAt) === todayIST) {
          newCompletedToday++;
        }
      } else {
        if (!nextSessionId) nextSessionId = id;
        if (!unfinishedSessionId && s.inProgress) unfinishedSessionId = id;
      }
    }

    const overallPct = Math.round((completedCount / TOTAL_CLASS6_SESSIONS) * 100);
    const avgScore = quizzesDone > 0 ? Math.round(scorePctSum / quizzesDone) : 0;

    // Hero Right Glass Box (NO play button on Parent Portal)
    const kickerEl = document.getElementById('pdash-hero-kicker');
    const heroStatusEl = document.getElementById('pdash-hero-status');
    if (completedCount >= TOTAL_CLASS6_SESSIONS) {
      if (kickerEl) kickerEl.textContent = 'Status';
      if (heroStatusEl) heroStatusEl.textContent = '🎉 Course Fully Completed!';
    } else if (unfinishedSessionId) {
      const t = titles[unfinishedSessionId] || `Session ${unfinishedSessionId}`;
      if (kickerEl) kickerEl.textContent = 'Unfinished · Ready to Resume';
      if (heroStatusEl) heroStatusEl.textContent = `Session ${unfinishedSessionId}: ${t}`;
    } else {
      const nid = nextSessionId || 1;
      const t = titles[nid] || `Session ${nid}`;
      if (kickerEl) kickerEl.textContent = 'Next Session in Queue';
      if (heroStatusEl) heroStatusEl.textContent = `Session ${nid}: ${t}`;
    }

    // KPI 1 & 2: Stars & Avg Score
    const starsEl = document.getElementById('pdash-stars-val');
    const avgEl = document.getElementById('pdash-avg-score');
    const quizSubEl = document.getElementById('pdash-quiz-sub');
    if (starsEl) starsEl.textContent = `${starsEarned.toLocaleString('en-IN')} Stars`;
    if (avgEl) avgEl.textContent = `${avgScore}%`;
    if (quizSubEl) quizSubEl.textContent = `Mastery Rate • ${quizzesDone} ${quizzesDone === 1 ? 'Quiz' : 'Quizzes'}`;

    // KPI 3: Daily Session Limit
    const limitValEl = document.getElementById('pdash-limit-val');
    const limitSubEl = document.getElementById('pdash-limit-sub');
    const isLimitFrozen = prog.dailySessionOverride === 'frozen';
    let doneToday = Math.min(DAILY_NEW_SESSION_LIMIT, newCompletedToday);
    if (prog.dailySessionOverrideDate === todayIST) {
      if (prog.dailySessionOverride === 'reset') doneToday = 0;
      if (prog.dailySessionOverride === 'locked') doneToday = DAILY_NEW_SESSION_LIMIT;
    }
    if (isLimitFrozen) {
      if (limitValEl) limitValEl.textContent = 'Unlimited';
      if (limitSubEl) {
        limitSubEl.textContent = 'Limit Paused';
        limitSubEl.className = 'dash-kpi-sub is-blue';
      }
    } else {
      if (limitValEl) limitValEl.textContent = `${doneToday} / ${DAILY_NEW_SESSION_LIMIT}`;
      if (limitSubEl) {
        limitSubEl.textContent = doneToday >= DAILY_NEW_SESSION_LIMIT ? 'Completed Today' : 'Available Today';
        limitSubEl.className = `dash-kpi-sub ${doneToday >= DAILY_NEW_SESSION_LIMIT ? 'is-rose' : 'is-emerald'}`;
      }
    }

    // KPI 4: Time Left Today (mirrors exact dev.html logic)
    const todayLocalKey = new Date().toISOString().slice(0, 10);
    const usedSeconds = (!prog.dateKey || (prog.dateKey !== todayLocalKey && prog.dateKey !== todayIST))
      ? 0
      : Math.min(DAILY_MAX_SECONDS, Math.max(0, Number(prog.secondsUsedToday || 0)));
    const remainingSeconds = Math.max(0, DAILY_MAX_SECONDS - usedSeconds);
    const isTimerFrozen = Boolean(prog.timerFrozen);

    const timeValEl = document.getElementById('pdash-time-val');
    const timeSubEl = document.getElementById('pdash-time-sub');
    const timeIconEl = document.getElementById('pdash-time-icon');
    if (timeValEl) timeValEl.textContent = formatTime(remainingSeconds);
    if (isTimerFrozen) {
      if (timeSubEl) { timeSubEl.textContent = 'Frozen'; timeSubEl.className = 'dash-kpi-sub is-blue'; }
      if (timeIconEl) timeIconEl.className = 'dash-kpi-icon dash-kpi-icon-time is-blue';
    } else if (remainingSeconds <= 0) {
      if (timeSubEl) { timeSubEl.textContent = 'Locked'; timeSubEl.className = 'dash-kpi-sub is-rose'; }
      if (timeIconEl) timeIconEl.className = 'dash-kpi-icon dash-kpi-icon-time is-rose';
    } else {
      if (timeSubEl) { timeSubEl.textContent = 'Active'; timeSubEl.className = 'dash-kpi-sub is-emerald'; }
      if (timeIconEl) timeIconEl.className = 'dash-kpi-icon dash-kpi-icon-time';
    }

    // Unit-Wise Progress Rows
    const unitsListEl = document.getElementById('pdash-units-list');
    let unitsCompletedCount = 0;
    const unitNums = Object.keys(DASH_UNIT_TITLES).map(Number).sort((a, b) => a - b);

    if (unitsListEl) {
      unitsListEl.innerHTML = unitNums
        .map((u) => {
          const total = unitTotals[u] || 10;
          const done = unitDone[u] || 0;
          const pct = Math.round((done / total) * 100);
          if (pct === 100) unitsCompletedCount++;
          const badgeCls = pct === 100 ? 'is-done' : pct > 0 ? 'is-progress' : 'is-upcoming';
          const badgeText = pct === 100 ? '✓ Completed' : pct > 0 ? 'In Progress' : 'Upcoming';
          const fillWidth = animate ? 0 : pct;
          return `
            <div class="dash-unit-row">
              <span class="dash-unit-label" title="Unit ${u}: ${DASH_UNIT_TITLES[u]}">Unit ${u}: ${DASH_UNIT_TITLES[u]}</span>
              <div class="dash-unit-track" aria-hidden="true">
                <div class="dash-unit-fill" data-target-pct="${pct}" style="width: ${fillWidth}%;"></div>
              </div>
              <span class="dash-unit-pct">${pct}%</span>
              <span class="dash-unit-badge ${badgeCls}">${badgeText}</span>
            </div>
          `;
        })
        .join('');
    }

    // Overall Progress Donut Ring
    const arcEl = document.getElementById('pdash-donut-arc');
    const circumference = 2 * Math.PI * 58;
    const targetOffset = circumference * (1 - overallPct / 100);
    const pctEl = document.getElementById('pdash-overall-pct');
    const capEl = document.getElementById('pdash-sessions-caption');
    const sumBarEl = document.getElementById('pdash-sum-bar');
    const sumSessionsEl = document.getElementById('pdash-sum-sessions');
    const sumRateEl = document.getElementById('pdash-sum-rate');
    const sumUnitsEl = document.getElementById('pdash-sum-units');
    const sumQuizzesEl = document.getElementById('pdash-sum-quizzes');

    if (pctEl) pctEl.textContent = `${overallPct}%`;
    if (capEl) capEl.textContent = `${completedCount} / ${TOTAL_CLASS6_SESSIONS} Sessions Completed`;
    if (sumSessionsEl) sumSessionsEl.textContent = `${completedCount} / ${TOTAL_CLASS6_SESSIONS}`;
    if (sumRateEl) sumRateEl.textContent = `${overallPct}%`;
    if (sumUnitsEl) sumUnitsEl.textContent = `${unitsCompletedCount} of ${unitNums.length}`;
    if (sumQuizzesEl) sumQuizzesEl.textContent = `${quizzesDone}`;

    if (animate) {
      if (arcEl) arcEl.style.strokeDashoffset = `${circumference}`;
      if (sumBarEl) sumBarEl.style.width = '0%';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (arcEl) arcEl.style.strokeDashoffset = `${targetOffset}`;
          if (sumBarEl) sumBarEl.style.width = `${overallPct}%`;
          unitsListEl?.querySelectorAll('.dash-unit-fill').forEach((bar) => {
            bar.style.width = `${bar.dataset.targetPct || 0}%`;
          });
        });
      });
    } else {
      if (arcEl) arcEl.style.strokeDashoffset = `${targetOffset}`;
      if (sumBarEl) sumBarEl.style.width = `${overallPct}%`;
    }
  }

  function renderParentProfile(animate = false) {
    const panel = document.getElementById('tab-profile');
    if (!panel) return;

    const d = window.CURRENT_STUDENT || {};
    const prog = d.progress || {};
    const sessionsMap = prog.sessions && typeof prog.sessions === 'object' ? prog.sessions : {};
    const titles = loadSessionTitleMap();

    const name = String(d.fullName || d.studentName || '').trim() || 'John Doe';
    const studentId = String(d.studentId || window.CURRENT_PARENT_AUTH?.studentId || '').trim() || 'KSH-2026-0424';
    const rawClass = String(d.studentClass || '6').replace(/^0+/, '') || '6';
    const section = String(d.section || 'A').trim().toUpperCase();
    const schoolName = String(d.schoolName || '').trim() || "St. Xavier's High School, Mumbai";
    const rollNo = String(d.rollNo || d.rollNumber || '').trim() || '24';
    const acadYear = String(d.academicYear || '').trim() || '2026 - 2027';
    const medium = String(d.medium || '').trim() || 'English';
    const parentName = String(d.parentName || '').trim() || 'Mr. Rajesh Kumar Doe';
    const parentMobile = formatIndianMobile(d.parentMobile);

    let completedCount = 0;
    let starsEarned = 0;
    let quizzesDone = 0;
    let scorePctSum = 0;
    let nextSessionId = null;

    for (let id = 1; id <= TOTAL_CLASS6_SESSIONS; id++) {
      const s = sessionsMap[String(id)] || {};
      if (s.completed) {
        completedCount++;
        const st = Number(s.stars || 0);
        starsEarned += st;
        quizzesDone++;
        if (s.score !== undefined && s.total) {
          scorePctSum += Math.round((Number(s.score) / Math.max(1, Number(s.total))) * 100);
        } else {
          scorePctSum += st >= 3 ? 100 : st === 2 ? 67 : st === 1 ? 33 : 0;
        }
      } else if (!nextSessionId) {
        nextSessionId = id;
      }
    }

    const overallPct = Math.round((completedCount / TOTAL_CLASS6_SESSIONS) * 100);
    const avgScore = quizzesDone > 0 ? Math.round(scorePctSum / quizzesDone) : 0;
    const isMaxed = completedCount >= TOTAL_CLASS6_SESSIONS;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    const profAvatarImgEl = document.getElementById('prof-avatar-img');
    const profAvatarSrc = getStudentAvatarSrc(d);
    if (profAvatarImgEl && profAvatarImgEl.getAttribute('src') !== profAvatarSrc) {
      profAvatarImgEl.setAttribute('src', profAvatarSrc);
    }

    setText('prof-name', name);
    setText('prof-id-line', `Student ID: ${studentId}`);
    setText('prof-stat-stars', starsEarned.toLocaleString('en-IN'));
    setText('prof-stat-sessions', `${completedCount}/${TOTAL_CLASS6_SESSIONS}`);

    setText('prof-institution', schoolName);
    setText('prof-class-section', `Class ${rawClass} - Section ${section}`);
    setText('prof-roll-no', `Roll No. ${rollNo}`);
    setText('prof-acad-year', acadYear);
    setText('prof-medium', medium);

    setText('prof-program', `Koshify Financial Literacy - Class ${rawClass}`);
    setText(
      'prof-current-session',
      nextSessionId
        ? `Session ${nextSessionId}: ${titles[nextSessionId] || `Session ${nextSessionId}`} (Up Next)`
        : 'All 100 Sessions Completed!'
    );
    setText('prof-completed-sessions', `${completedCount} of ${TOTAL_CLASS6_SESSIONS}`);
    setText('prof-avg-score', `${avgScore}% Mastery Rate`);

    setText('prof-parent-name', parentName);
    setText('prof-parent-mobile', parentMobile);

    const certCardEl = document.getElementById('prof-cert-card');
    if (certCardEl) certCardEl.hidden = !isMaxed;

    const compBar = document.getElementById('prof-completed-bar');
    if (animate) {
      if (compBar) compBar.style.width = '0%';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (compBar) compBar.style.width = `${overallPct}%`;
        });
      });
    } else if (compBar) {
      compBar.style.width = `${overallPct}%`;
    }
  }

  function moveActivePill(btn) {
    if (!activePill || !btn) return;
    activePill.style.transform = `translate3d(0, ${btn.offsetTop}px, 0)`;
  }

  function setActiveTab(tab) {
    let targetBtn = null;
    navItems.forEach((btn) => {
      const isMatch = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', isMatch);
      if (isMatch) {
        btn.setAttribute('aria-current', 'page');
        targetBtn = btn;
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    if (targetBtn) moveActivePill(targetBtn);

    Object.entries(tabPanels).forEach(([key, panel]) => {
      if (!panel) return;
      panel.hidden = key !== tab;
      if (key === tab) {
        panel.style.animation = 'none';
        void panel.offsetHeight;
        panel.style.animation = '';
      }
    });

    document.body.classList.toggle('is-koshai-active', tab === 'koshai-logs');
    if (tab === 'dashboard') renderParentDashboard(true);
    if (tab === 'koshai-logs') window.KoshifyParentKoshAI?.onTabOpen();
    if (tab === 'profile') renderParentProfile(true);
  }

  function setCollapsed(collapsed) {
    if (!sidebar || !toggleBtn) return;
    sidebar.classList.toggle('is-collapsed', collapsed);
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    toggleBtn.setAttribute('aria-label', collapsed ? 'Expand navigation panel' : 'Collapse navigation panel');
    toggleBtn.setAttribute('title', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    try {
      sessionStorage.setItem('koshify_parent_sb_collapsed', collapsed ? '1' : '0');
    } catch (_) {}
  }

  async function logoutSession() {
    window.KoshifyParentKoshAI?.cleanup();
    if (typeof activeStudentUnsub === 'function') {
      try { activeStudentUnsub(); } catch (_) {}
      activeStudentUnsub = null;
    }
    try {
      await window.auth?.signOut();
    } catch (_) {}
    window.CURRENT_PARENT_AUTH = null;
    window.CURRENT_STUDENT = null;
    window.location.replace('login.html');
  }

  // ================= AUTH LOCK (REDIRECTS IF NOT LOGGED IN AS PARENT) =================
  if (!window.auth) {
    window.location.replace('login.html');
    return;
  }

  window.auth.onAuthStateChanged(async (user) => {
    if (!user) {
      if (typeof activeStudentUnsub === 'function') {
        try { activeStudentUnsub(); } catch (_) {}
        activeStudentUnsub = null;
      }
      window.location.replace('login.html');
      return;
    }

    try {
      const tokenResult = await user.getIdTokenResult();
      const claims = tokenResult.claims || {};

      if (claims.role !== 'parent' || !claims.studentId) {
        if (typeof activeStudentUnsub === 'function') {
          try { activeStudentUnsub(); } catch (_) {}
          activeStudentUnsub = null;
        }
        await window.auth.signOut();
        window.location.replace('login.html');
        return;
      }

      window.CURRENT_PARENT_AUTH = {
        uid: user.uid,
        role: claims.role,
        studentId: claims.studentId,
        schoolId: claims.schoolId
      };

      document.body.classList.remove('is-verifying');
      window.KoshifyParentKoshAI?.onAuthReady(claims.studentId);
      setActiveTab('dashboard');
      const cur = navItems.find((b) => b.classList.contains('is-active')) || navItems[0];
      moveActivePill(cur);

      // Live real-time subscription to linked child's Firestore doc
      if (window.db) {
        if (typeof activeStudentUnsub === 'function') activeStudentUnsub();
        activeStudentUnsub = window.db
          .collection('students')
          .doc(claims.studentId)
          .onSnapshot(
            (snap) => {
              if (!snap.exists) {
                logoutSession();
                return;
              }
              window.CURRENT_STUDENT = snap.data();
              renderParentDashboard(false);
              renderParentProfile(false);
            },
            () => {}
          );
      }
    } catch (_) {
      window.location.replace('login.html');
    }
  });

  // ================= IN-PAGE PORTAL PIN CHANGE MODAL =================
  const pinModal = document.getElementById('pin-change-modal');
  const pinForm = document.getElementById('pin-change-form');
  const pinBadge = document.getElementById('pin-modal-badge');
  const pinTitle = document.getElementById('pin-modal-title');
  const pinSub = document.getElementById('pin-modal-sub');
  const pinOldInput = document.getElementById('pin-old-input');
  const pinNewInput = document.getElementById('pin-new-input');
  const pinConfirmInput = document.getElementById('pin-confirm-input');
  const pinErrorEl = document.getElementById('pin-modal-error');
  const pinSuccessEl = document.getElementById('pin-modal-success');
  const pinSubmitBtn = document.getElementById('pin-modal-submit');
  const pinCancelBtn = document.getElementById('pin-modal-cancel');
  const pinCloseBtn = document.getElementById('pin-modal-close');
  const btnChangeStudentPin = document.getElementById('btn-change-student-pin');
  const btnChangeParentPin = document.getElementById('btn-change-parent-pin');

  const pinEyeBtns = Array.from(document.querySelectorAll('.pin-eye-btn[data-toggle-pin]'));

  function setPinVisibility(btn, visible) {
    const targetId = btn?.dataset?.togglePin;
    const input = targetId ? document.getElementById(targetId) : null;
    if (!input) return;
    input.type = visible ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(visible));
    const openIcon = btn.querySelector('.pin-eye-open');
    const closedIcon = btn.querySelector('.pin-eye-closed');
    if (openIcon) openIcon.hidden = visible;
    if (closedIcon) closedIcon.hidden = !visible;
    const labelText = input.id === 'pin-old-input'
      ? 'Old PIN'
      : input.id === 'pin-new-input'
        ? 'New PIN'
        : 'Confirm New PIN';
    btn.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} ${labelText}`);
  }

  pinEyeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.togglePin;
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      setPinVisibility(btn, input.type === 'password');
    });
  });

  function resetPinVisibility() {
    pinEyeBtns.forEach((btn) => setPinVisibility(btn, false));
  }

  let activePinTarget = null;
  let pinCloseTimer = null;

  function showPinError(msg) {
    if (pinSuccessEl) pinSuccessEl.hidden = true;
    if (pinErrorEl) {
      pinErrorEl.textContent = msg;
      pinErrorEl.hidden = false;
    }
  }

  function showPinSuccess(msg) {
    if (pinErrorEl) pinErrorEl.hidden = true;
    if (pinSuccessEl) {
      pinSuccessEl.textContent = msg;
      pinSuccessEl.hidden = false;
    }
  }

  function clearPinAlerts() {
    if (pinErrorEl) {
      pinErrorEl.textContent = '';
      pinErrorEl.hidden = true;
    }
    if (pinSuccessEl) {
      pinSuccessEl.textContent = '';
      pinSuccessEl.hidden = true;
    }
  }

  function openPinModal(target) {
    if (!pinModal) return;
    if (pinCloseTimer) {
      clearTimeout(pinCloseTimer);
      pinCloseTimer = null;
    }
    activePinTarget = target;
    const isStudent = target === 'student';
    if (pinBadge) pinBadge.textContent = isStudent ? 'Student Portal' : 'Parent Portal';
    if (pinTitle) pinTitle.textContent = isStudent ? 'Change Student PIN' : 'Change Parent PIN';
    if (pinSub) {
      pinSub.textContent = isStudent
        ? 'Enter the current 4-digit Student PIN and choose a new one.'
        : 'Enter your current 4-digit Parent PIN and choose a new one.';
    }
    if (pinOldInput) pinOldInput.value = '';
    if (pinNewInput) pinNewInput.value = '';
    if (pinConfirmInput) pinConfirmInput.value = '';
    resetPinVisibility();
    if (pinSubmitBtn) {
      pinSubmitBtn.disabled = false;
      pinSubmitBtn.textContent = 'Update PIN';
    }
    clearPinAlerts();
    pinModal.hidden = false;
    setTimeout(() => pinOldInput?.focus(), 60);
  }

  function closePinModal() {
    if (pinCloseTimer) {
      clearTimeout(pinCloseTimer);
      pinCloseTimer = null;
    }
    activePinTarget = null;
    if (pinModal) pinModal.hidden = true;
  }

  // Enforce numeric-only 4-digit typing
  [pinOldInput, pinNewInput, pinConfirmInput].forEach((input) => {
    input?.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 4);
      clearPinAlerts();
    });
  });

  btnChangeStudentPin?.addEventListener('click', () => openPinModal('student'));
  btnChangeParentPin?.addEventListener('click', () => openPinModal('parent'));
  pinCancelBtn?.addEventListener('click', closePinModal);
  pinCloseBtn?.addEventListener('click', closePinModal);
  pinModal?.addEventListener('click', (e) => {
    if (e.target === pinModal) closePinModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pinModal && !pinModal.hidden) closePinModal();
  });

  pinForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activePinTarget) return;

    const oldPin = String(pinOldInput?.value || '').trim();
    const newPin = String(pinNewInput?.value || '').trim();
    const confirmPin = String(pinConfirmInput?.value || '').trim();
    const label = activePinTarget === 'student' ? 'Student' : 'Parent';

    if (!oldPin || !newPin || !confirmPin) {
      showPinError('Please fill in all three PIN fields.');
      return;
    }
    if (!/^\d{4}$/.test(oldPin)) {
      showPinError(`Old ${label} PIN must be exactly 4 digits.`);
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      showPinError('New PIN must be exactly 4 digits.');
      return;
    }
    if (!/^\d{4}$/.test(confirmPin)) {
      showPinError('Confirm PIN must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      showPinError('New PIN and Confirm New PIN do not match.');
      return;
    }
    if (newPin === oldPin) {
      showPinError('New PIN must be different from the old PIN.');
      return;
    }

    const user = window.auth?.currentUser;
    const studentId = window.CURRENT_PARENT_AUTH?.studentId;
    if (!user || !studentId) {
      showPinError('Session expired. Please sign in again.');
      return;
    }

    if (pinSubmitBtn) {
      pinSubmitBtn.disabled = true;
      pinSubmitBtn.textContent = 'Updating...';
    }
    clearPinAlerts();

    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'change-pin',
          studentId,
          target: activePinTarget,
          oldPin,
          newPin,
          confirmPin
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showPinError(data.error || `Failed to update ${label} PIN.`);
        if (pinSubmitBtn) {
          pinSubmitBtn.disabled = false;
          pinSubmitBtn.textContent = 'Update PIN';
        }
        return;
      }

      showPinSuccess(`${label} PIN updated successfully.`);
      if (pinSubmitBtn) pinSubmitBtn.textContent = 'Updated!';
      pinCloseTimer = setTimeout(closePinModal, 1500);
    } catch (_) {
      showPinError('Network error while updating PIN. Please try again.');
      if (pinSubmitBtn) {
        pinSubmitBtn.disabled = false;
        pinSubmitBtn.textContent = 'Update PIN';
      }
    }
  });

  // ================= SIDEBAR & TAB WIRING =================
  toggleBtn?.addEventListener('click', () => {
    setCollapsed(!sidebar.classList.contains('is-collapsed'));
  });

  try {
    if (sessionStorage.getItem('koshify_parent_sb_collapsed') === '1') {
      setCollapsed(true);
    }
  } catch (_) {}

  navItems.forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  });

  logoutBtn?.addEventListener('click', logoutSession);

  const initialActive = navItems.find((b) => b.classList.contains('is-active')) || navItems[0];
  moveActivePill(initialActive);
  renderParentDashboard(true);
  renderParentProfile(false);
  window.addEventListener('resize', () => {
    const cur = navItems.find((b) => b.classList.contains('is-active'));
    if (cur) moveActivePill(cur);
  }, { passive: true });
})();
