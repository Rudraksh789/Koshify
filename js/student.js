(() => {
  'use strict';

  const sidebar = document.getElementById('student-sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle');
  const navItems = Array.from(document.querySelectorAll('.nav-item[data-tab]'));
  const activePill = document.getElementById('nav-active-pill');
  const tabPanels = {
    dashboard: document.getElementById('tab-dashboard'),
    curriculum: document.getElementById('tab-curriculum'),
    koshai: document.getElementById('tab-koshai'),
    profile: document.getElementById('tab-profile')
  };
  const logoutBtn = document.getElementById('btn-student-logout');
  const lockoutModal = document.getElementById('daily-lockout-modal');
  const lockoutLogoutBtn = document.getElementById('btn-lockout-logout');
  const lockoutNameEl = document.getElementById('lockout-student-name');
  const timerPill = document.getElementById('timer-pill');
  const timerText = document.getElementById('header-timer-text');
  const timerBar = document.getElementById('header-timer-bar');

  if (!sidebar || !toggleBtn) return;

  // ================= DAILY 15-MINUTE TIMER & LOCKOUT =================
  const DAILY_MAX_SECONDS = 900;
  const HEARTBEAT_INTERVAL_MS = 30000;
  let secondsUsedToday = 0;
  let baseSecondsAtAnchor = 0;
  let anchorWallMs = 0;
  let timerFrozen = false;
  let timerWorker = null;
  let timerTickHandle = null;
  let isLockedOut = false;
  let lastHeartbeatSentMs = 0;

  function resetAnchor(sec) {
    baseSecondsAtAnchor = sec;
    anchorWallMs = Date.now();
  }

  function advanceFromWallClock() {
    if (timerFrozen || isLockedOut || !anchorWallMs) return;
    const elapsed = Math.floor((Date.now() - anchorWallMs) / 1000);
    if (elapsed <= 0) return;
    const nextUsed = Math.min(DAILY_MAX_SECONDS, baseSecondsAtAnchor + elapsed);
    const hitLimit = nextUsed >= DAILY_MAX_SECONDS && secondsUsedToday < DAILY_MAX_SECONDS;
    secondsUsedToday = nextUsed;
    renderTimerUI();
    syncHeartbeat(false, hitLimit);
  }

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

  function renderTimerUI() {
    const remaining = Math.max(0, DAILY_MAX_SECONDS - secondsUsedToday);
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    if (timerText) timerText.textContent = `${mm}:${ss}`;

    const pct = (remaining / DAILY_MAX_SECONDS) * 100;
    if (timerBar) timerBar.style.width = `${pct.toFixed(1)}%`;

    if (timerPill) {
      timerPill.classList.toggle('is-frozen', timerFrozen);
      timerPill.classList.toggle('is-danger', !timerFrozen && remaining <= 60);
      timerPill.classList.toggle('is-warning', !timerFrozen && remaining > 60 && remaining <= 180);
    }

    const shouldLock = !timerFrozen && remaining <= 0;
    isLockedOut = shouldLock;
    if (lockoutModal) lockoutModal.hidden = !shouldLock;
  }

  async function syncHeartbeat(isOffline = false, force = false) {
    const user = window.auth?.currentUser;
    const sid = window.CURRENT_AUTH?.studentId;
    if (!user || !sid) return;
    const now = Date.now();
    if (!isOffline && !force && lastHeartbeatSentMs && now - lastHeartbeatSentMs < HEARTBEAT_INTERVAL_MS) {
      return;
    }
    lastHeartbeatSentMs = now;
    try {
      const token = await user.getIdToken();
      await fetch('/api/student', {
        method: 'POST',
        keepalive: Boolean(isOffline || force),
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'heartbeat',
          studentId: sid,
          secondsUsedToday,
          offline: Boolean(isOffline)
        })
      });
    } catch (_) {}
  }

  function startTimerLoops() {
    if (timerWorker || timerTickHandle) return;
    // Use an inline Web Worker so Chrome/Edge do not throttle ticks when tab is inactive
    try {
      const blob = new Blob(['setInterval(() => postMessage(1), 1000);'], { type: 'application/javascript' });
      timerWorker = new Worker(URL.createObjectURL(blob));
      timerWorker.onmessage = () => advanceFromWallClock();
    } catch (_) {
      timerTickHandle = setInterval(() => advanceFromWallClock(), 1000);
    }
  }

  function stopTimerLoops() {
    if (timerWorker) {
      timerWorker.terminate();
      timerWorker = null;
    }
    if (timerTickHandle) {
      clearInterval(timerTickHandle);
      timerTickHandle = null;
    }
  }

  // ================= AUTH GUARD =================
  let activeStudentUnsub = null;

  async function logoutSession() {
    stopTimerLoops();
    if (typeof activeStudentUnsub === 'function') {
      try { activeStudentUnsub(); } catch (_) {}
      activeStudentUnsub = null;
    }
    try {
      await syncHeartbeat(true);
    } catch (_) {}
    try {
      await window.auth?.signOut();
    } catch (_) {}
    window.CURRENT_AUTH = null;
    window.CURRENT_STUDENT = null;
    window.location.replace('login.html');
  }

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

      if (claims.role !== 'student' || !claims.studentId) {
        if (typeof activeStudentUnsub === 'function') {
          try { activeStudentUnsub(); } catch (_) {}
          activeStudentUnsub = null;
        }
        await window.auth.signOut();
        window.location.replace('login.html');
        return;
      }

      window.CURRENT_AUTH = {
        uid: user.uid,
        role: claims.role,
        studentId: claims.studentId,
        schoolId: claims.schoolId
      };

      sessionProgress = loadLocalSessions();
      window.KoshifyKoshAI?.onAuthReady(claims.studentId, () =>
        SESSION_IDS.filter((id) => Boolean(sessionProgress[String(id)]?.completed))
      );
      document.body.classList.remove('is-verifying');
      setActiveTab('dashboard');
      const cur = navItems.find((b) => b.classList.contains('is-active')) || navItems[0];
      if (cur) moveActivePill(cur);

      if (window.db && !activeStudentUnsub) {
        activeStudentUnsub = window.db
          .collection('students')
          .doc(claims.studentId)
          .onSnapshot(
            (snap) => {
              if (!snap.exists) {
                logoutSession();
                return;
              }
              const data = snap.data();
              window.CURRENT_STUDENT = data;
              if (lockoutNameEl) {
                lockoutNameEl.textContent = data.fullName || data.studentName || 'Explorer';
              }
              const prog = data.progress || {};
              const todayKey = getTodayDateKey();
              const incomingUsed =
                !prog.dateKey || prog.dateKey !== todayKey
                  ? 0
                  : Math.min(DAILY_MAX_SECONDS, Math.max(0, Number(prog.secondsUsedToday || 0)));
              const incomingFrozen = Boolean(prog.timerFrozen);

              // Sync anchor cleanly when dev overrides or on initial load / freeze toggle
              if (
                !anchorWallMs ||
                incomingFrozen !== timerFrozen ||
                Math.abs(incomingUsed - secondsUsedToday) > 2
              ) {
                secondsUsedToday = incomingUsed;
                resetAnchor(secondsUsedToday);
              }
              timerFrozen = incomingFrozen;
              dailySessionOverride = prog.dailySessionOverride || null;
              dailySessionOverrideDate = String(prog.dailySessionOverrideDate || '');
              if (prog.sessionsResetAt && Number(prog.sessionsResetAt) > Number(localStorage.getItem(getStudentScopedKey('koshify_reset_ts')) || 0)) {
                localStorage.setItem(getStudentScopedKey('koshify_reset_ts'), String(prog.sessionsResetAt));
                sessionProgress = {};
                saveLocalSessions();
                if (prog.courseCompleteCelebrated === false) {
                  try { localStorage.removeItem(getStudentScopedKey(COURSE_COMPLETE_FLAG_BASE)); } catch (_) {}
                }
              }
              if (prog.sessions && typeof prog.sessions === 'object') {
                mergeServerSessions(prog.sessions);
              }
              renderTimerUI();
              renderCurriculum();
              renderDashboard(false);
              renderProfile(false);
              window.KoshifyKoshAI?.syncLimit?.();
              startTimerLoops();
            },
            () => {}
          );
      }
    } catch (_) {
      window.location.replace('login.html');
    }
  });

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

    document.body.classList.toggle('is-koshai-active', tab === 'koshai');
    if (tab === 'dashboard') renderDashboard(true);
    if (tab === 'curriculum') renderCurriculum();
    if (tab === 'koshai') window.KoshifyKoshAI?.onTabOpen();
    if (tab === 'profile') renderProfile(true);
    saveLastScreenState(tab, activeSession ? activeSession.id : null, activePhase);
  }

  // ================= STUDENT DASHBOARD RENDERER =================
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

  function getDashboardStudentName() {
    const d = window.CURRENT_STUDENT || {};
    const raw = d.fullName || d.studentName || '';
    return String(raw).trim() || 'Explorer';
  }

  function getStudentAvatarSrc(data) {
    const g = String(data?.gender || '').trim().toLowerCase();
    return (g === 'girl' || g === 'female') ? '/Assets/Avatar/Girl.png' : '/Assets/Avatar/Boy.png';
  }

  function renderDashboard(animate = false) {
    const panel = document.getElementById('tab-dashboard');
    if (!panel) return;

    const studentName = getDashboardStudentName();
    const avatarSrc = getStudentAvatarSrc(window.CURRENT_STUDENT);

    const avatarImgEl = document.getElementById('dash-avatar-img');
    const nameEl = document.getElementById('dash-student-name');
    const heroNameEl = document.getElementById('dash-hero-name');
    if (avatarImgEl && avatarImgEl.getAttribute('src') !== avatarSrc) {
      avatarImgEl.setAttribute('src', avatarSrc);
    }
    if (nameEl) nameEl.textContent = studentName;
    if (heroNameEl) heroNameEl.textContent = studentName;

    const totalSessions = SESSION_CATALOG.length || 100;
    let completedCount = 0;
    let starsEarned = 0;
    let quizzesDone = 0;
    let scorePctSum = 0;
    let nextSession = null;

    const unitTotals = {};
    const unitDone = {};

    for (const s of SESSION_CATALOG) {
      const u = Number(s.unit);
      unitTotals[u] = (unitTotals[u] || 0) + 1;
      const prog = sessionProgress[String(s.id)] || {};
      const isDone = Boolean(prog.completed);
      if (isDone) {
        completedCount++;
        unitDone[u] = (unitDone[u] || 0) + 1;
        const st = Number(prog.stars || 0);
        starsEarned += st;
        quizzesDone++;
        if (prog.score !== undefined && prog.total) {
          scorePctSum += Math.round((Number(prog.score) / Math.max(1, Number(prog.total))) * 100);
        } else {
          // Derive realistic mastery % from saved star tier when raw score isn't stored
          scorePctSum += st >= 3 ? 100 : st === 2 ? 67 : st === 1 ? 33 : 0;
        }
      } else if (!nextSession) {
        nextSession = s;
      }
    }

    const overallPct = Math.round((completedCount / totalSessions) * 100);
    const avgScore = quizzesDone > 0 ? Math.round(scorePctSum / quizzesDone) : 0;

    // Hero CTA & Status Bar (or celebratory Course Fully Completed state when 100%)
    const isCourseFullyDone = completedCount >= totalSessions && totalSessions > 0;
    const activeWrap = document.getElementById('dash-hero-active-wrap');
    const completeWrap = document.getElementById('dash-hero-complete-wrap');
    const replayBtn = document.getElementById('dash-replay-btn');
    if (activeWrap) activeWrap.hidden = isCourseFullyDone;
    if (completeWrap) completeWrap.hidden = !isCourseFullyDone;
    if (replayBtn) replayBtn.onclick = () => setActiveTab('curriculum');

    const ctaBtn = document.getElementById('dash-cta-btn');
    const ctaLabel = document.getElementById('dash-cta-label');
    const targetSession = nextSession || SESSION_CATALOG[SESSION_CATALOG.length - 1];
    if (ctaLabel && targetSession && !isCourseFullyDone) {
      const shortTitle = targetSession.title.length > 26
        ? `${targetSession.title.slice(0, 24).trim()}...`
        : targetSession.title;
      ctaLabel.textContent = `Start Session ${targetSession.id}: ${shortTitle}`;
    }
    if (ctaBtn && targetSession && !isCourseFullyDone) {
      ctaBtn.onclick = () => openSessionPlayer(targetSession.id, true);
    }

    const doneToday = getNewSessionsCompletedToday();
    const limitReached = !isDailySessionLimitFrozen() && doneToday >= DAILY_NEW_SESSION_LIMIT;
    const limitStatusEl = document.getElementById('dash-limit-status');
    const limitBarEl = document.getElementById('dash-limit-bar');
    if (limitStatusEl) {
      limitStatusEl.textContent = isDailySessionLimitFrozen()
        ? 'Unlimited'
        : limitReached
          ? 'Completed'
          : 'Not Completed';
    }
    if (limitBarEl) {
      limitBarEl.style.width = isDailySessionLimitFrozen()
        ? '0%'
        : `${Math.min(100, Math.round((doneToday / DAILY_NEW_SESSION_LIMIT) * 100))}%`;
    }

    const nextMilestoneEl = document.getElementById('dash-next-milestone');
    if (nextMilestoneEl) {
      nextMilestoneEl.textContent = nextSession ? `Unit ${nextSession.unit}` : 'All Complete!';
    }

    // KPI Cards
    const starsEl = document.getElementById('dash-stars-val');
    const avgEl = document.getElementById('dash-avg-score');
    const quizSubEl = document.getElementById('dash-quiz-sub');
    if (starsEl) starsEl.textContent = `${starsEarned.toLocaleString('en-IN')} Stars`;
    if (avgEl) avgEl.textContent = `${avgScore}%`;
    if (quizSubEl) quizSubEl.textContent = `Mastery Rate • ${quizzesDone} ${quizzesDone === 1 ? 'Quiz' : 'Quizzes'}`;

    // Unit-Wise Progress Rows
    const unitsListEl = document.getElementById('dash-units-list');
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
    } else {
      unitNums.forEach((u) => {
        if ((unitDone[u] || 0) >= (unitTotals[u] || 10)) unitsCompletedCount++;
      });
    }

    // Overall Progress Donut Ring
    const arcEl = document.getElementById('dash-donut-arc');
    const circumference = 2 * Math.PI * 58; // ~364.42
    const targetOffset = circumference * (1 - overallPct / 100);
    const pctEl = document.getElementById('dash-overall-pct');
    const capEl = document.getElementById('dash-sessions-caption');
    const sumBarEl = document.getElementById('dash-sum-bar');
    const sumSessionsEl = document.getElementById('dash-sum-sessions');
    const sumRateEl = document.getElementById('dash-sum-rate');
    const sumUnitsEl = document.getElementById('dash-sum-units');
    const sumQuizzesEl = document.getElementById('dash-sum-quizzes');

    if (pctEl) pctEl.textContent = `${overallPct}%`;
    if (capEl) capEl.textContent = `${completedCount} / ${totalSessions} Sessions Completed`;
    if (sumSessionsEl) sumSessionsEl.textContent = `${completedCount} / ${totalSessions}`;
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

  // ================= YOUR PROFILE RENDERER =================
  const PROF_LEVEL_TITLES = [
    '',
    'Money Explorer',
    'Smart Saver',
    'Budget Builder',
    'Interest Detective',
    'Goal Planner',
    'Financial Apprentice',
    'Cyber Guardian',
    'UPI Navigator',
    'Young Entrepreneur',
    'Koshify Master'
  ];

  function formatIndianMobile(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
    if (digits.length === 12 && digits.startsWith('91')) {
      return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
    }
    return raw ? String(raw) : '+91 98765 43210';
  }

  function formatProfileDate(ts) {
    try {
      const d = ts && typeof ts.toDate === 'function' ? ts.toDate() : (ts ? new Date(ts) : new Date());
      if (Number.isNaN(d.getTime())) return '25 Dec 2026';
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
    } catch (_) {
      return '25 Dec 2026';
    }
  }

  function renderProfile(animate = false) {
    const panel = document.getElementById('tab-profile');
    if (!panel) return;

    const d = window.CURRENT_STUDENT || {};
    const name = String(d.fullName || d.studentName || '').trim() || 'John Doe';
    const initial = name.charAt(0).toUpperCase() || 'J';
    const studentId = String(d.studentId || window.CURRENT_AUTH?.studentId || '').trim() || 'KSH-2026-0424';
    const rawClass = String(d.studentClass || '6').replace(/^0+/, '') || '6';
    const section = String(d.section || 'A').trim().toUpperCase();
    const schoolName = String(d.schoolName || '').trim() || "St. Xavier's High School, Mumbai";
    const rollNo = String(d.rollNo || d.rollNumber || '').trim() || '24';
    const acadYear = String(d.academicYear || '').trim() || '2026 - 2027';
    const medium = String(d.medium || '').trim() || 'English';
    const parentName = String(d.parentName || '').trim() || 'Mr. Rajesh Kumar Doe';
    const parentMobile = formatIndianMobile(d.parentMobile);

    const totalSessions = SESSION_CATALOG.length || 100;
    let completedCount = 0;
    let starsEarned = 0;
    let quizzesDone = 0;
    let scorePctSum = 0;
    let nextSession = null;

    for (const s of SESSION_CATALOG) {
      const prog = sessionProgress[String(s.id)] || {};
      if (prog.completed) {
        completedCount++;
        const st = Number(prog.stars || 0);
        starsEarned += st;
        quizzesDone++;
        if (prog.score !== undefined && prog.total) {
          scorePctSum += Math.round((Number(prog.score) / Math.max(1, Number(prog.total))) * 100);
        } else {
          scorePctSum += st >= 3 ? 100 : st === 2 ? 67 : st === 1 ? 33 : 0;
        }
      } else if (!nextSession) {
        nextSession = s;
      }
    }

    const overallPct = Math.round((completedCount / totalSessions) * 100);
    const avgScore = quizzesDone > 0 ? Math.round(scorePctSum / quizzesDone) : 0;
    const isMaxed = completedCount >= totalSessions;
    const level = isMaxed ? 10 : Math.min(10, Math.floor(completedCount / 10) + 1);
    const levelTitle = PROF_LEVEL_TITLES[level] || 'Financial Apprentice';
    const levelPct = isMaxed ? 100 : (completedCount % 10) * 10;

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
    setText('prof-stat-sessions', `${completedCount}/${totalSessions}`);

    setText('prof-institution', schoolName);
    setText('prof-class-section', `Class ${rawClass} - Section ${section}`);
    setText('prof-roll-no', `Roll No. ${rollNo}`);
    setText('prof-acad-year', acadYear);
    setText('prof-medium', medium);

    setText('prof-program', `Koshify Financial Literacy - Class ${rawClass}`);
    setText(
      'prof-current-session',
      nextSession
        ? `Session ${nextSession.id}: ${nextSession.title} (Up Next)`
        : 'All 100 Sessions Completed!'
    );
    setText('prof-completed-sessions', `${completedCount} of ${totalSessions}`);
    setText('prof-avg-score', `${avgScore}% Mastery Rate`);

    setText('prof-parent-name', parentName);
    setText('prof-parent-mobile', parentMobile);

    // Toggle Course Completion Certificate Card on Your Profile
    const certCardEl = document.getElementById('prof-cert-card');
    if (certCardEl) certCardEl.hidden = !isMaxed;

    const levelFill = document.getElementById('prof-level-fill');
    const compBar = document.getElementById('prof-completed-bar');
    if (animate) {
      if (levelFill) levelFill.style.width = '0%';
      if (compBar) compBar.style.width = '0%';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (levelFill) levelFill.style.width = `${levelPct}%`;
          if (compBar) compBar.style.width = `${overallPct}%`;
        });
      });
    } else {
      if (levelFill) levelFill.style.width = `${levelPct}%`;
      if (compBar) compBar.style.width = `${overallPct}%`;
    }
  }

  // ================= ONE-TIME COURSE COMPLETION CELEBRATION =================
  const COURSE_COMPLETE_FLAG_BASE = 'koshify_c6_congrats_shown';
  const ccModalEl = document.getElementById('course-complete-modal');
  const ccConfettiEl = document.getElementById('cc-confetti');
  const ccNameEl = document.getElementById('cc-student-name');
  const ccCloseBtn = document.getElementById('cc-close-btn');

  function spawnConfettiBurst() {
    if (!ccConfettiEl || ccConfettiEl.children.length > 0) return;
    const colors = ['#10B981', '#FBBF24', '#34D399', '#F59E0B', '#FDE047', '#FFFFFF'];
    for (let i = 0; i < 36; i++) {
      const piece = document.createElement('span');
      piece.className = 'cc-piece';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--cc-dur', `${(2.6 + Math.random() * 2.2).toFixed(2)}s`);
      piece.style.setProperty('--cc-delay', `${(Math.random() * 1.8).toFixed(2)}s`);
      piece.style.setProperty('--cc-drift', `${Math.round((Math.random() - 0.5) * 140)}px`);
      ccConfettiEl.appendChild(piece);
    }
  }

  function showCourseCompleteModal(studentName) {
    if (!ccModalEl) return;
    const flagKey = getStudentScopedKey(COURSE_COMPLETE_FLAG_BASE);
    try {
      localStorage.setItem(flagKey, '1');
    } catch (_) {}
    if (window.CURRENT_STUDENT) {
      if (!window.CURRENT_STUDENT.progress || typeof window.CURRENT_STUDENT.progress !== 'object') {
        window.CURRENT_STUDENT.progress = {};
      }
      window.CURRENT_STUDENT.progress.courseCompleteCelebrated = true;
    }
    if (ccNameEl) ccNameEl.textContent = studentName || 'Explorer';
    spawnConfettiBurst();
    ccModalEl.hidden = false;
  }

  function hasCourseCompleteBeenCelebrated() {
    if (window.CURRENT_STUDENT?.progress?.courseCompleteCelebrated === true) return true;
    try {
      return localStorage.getItem(getStudentScopedKey(COURSE_COMPLETE_FLAG_BASE)) === '1';
    } catch (_) {
      return false;
    }
  }

  ccCloseBtn?.addEventListener('click', () => {
    if (ccModalEl) ccModalEl.hidden = true;
  });
  ccModalEl?.addEventListener('click', (e) => {
    if (e.target === ccModalEl) ccModalEl.hidden = true;
  });

  // Initial Dashboard paint happens after catalog & progress load (via snapshot / tab init)

  // ================= CURRICULUM & MODULAR /koshify-sessions PLAYER =================
  const SESSION_CATALOG = [
    { id: 1, unit: 1, title: 'What Is a Bank?', subtitle: 'The Great ₹2,000 Cookie Jar Incident', duration: '15 min', icon: 'bank' },
    { id: 2, unit: 1, title: 'Student Savings Accounts', subtitle: 'The ₹0 Penalty Mystery', duration: '15 min', icon: 'card' },
    { id: 3, unit: 1, title: 'Reading a Simple Passbook', subtitle: 'The Diary That Never Forgets', duration: '15 min', icon: 'passbook' },
    { id: 4, unit: 1, title: 'Cash, Checks & Digital Transfers', subtitle: 'The Three-Lane Payment Race', duration: '15 min', icon: 'transfer' },
    { id: 5, unit: 1, title: 'Parent Controls & Card Safety', subtitle: 'Operation Freeze', duration: '15 min', icon: 'shield' },
    { id: 6, unit: 1, title: 'Free Digital Summaries vs. Paper Slips', subtitle: 'Save Paper, Avoid Fees', duration: '15 min', icon: 'passbook' },
    { id: 7, unit: 1, title: 'Introductory Savings Interest', subtitle: 'The Bonus Seed', duration: '15 min', icon: 'bank' },
    { id: 8, unit: 1, title: 'Checking Your Balance With a Parent', subtitle: 'Mini-Audit', duration: '15 min', icon: 'shield' },
    { id: 9, unit: 1, title: 'Unit 1 Rapid Recap: Banking Basics', subtitle: '5 Smart Skills Unlocked', duration: '15 min', icon: 'transfer' },
    { id: 10, unit: 1, title: 'Junior Banking Explorer', subtitle: 'Unit 1 Check-In', duration: '15 min', icon: 'card' },
    { id: 11, unit: 2, title: 'Before Money Existed: The Barter System', subtitle: 'Direct Swaps & Deadlocks', duration: '15 min', icon: 'transfer' },
    { id: 12, unit: 2, title: 'Early Commodity Money & Metal Coins', subtitle: 'From Shells to Stamped Metal', duration: '15 min', icon: 'bank' },
    { id: 13, unit: 2, title: 'The Birth of Paper Banknotes & Central Banks', subtitle: 'Light Notes, Legal Tender', duration: '15 min', icon: 'passbook' },
    { id: 14, unit: 2, title: 'Security Features on Currency Notes', subtitle: 'Spotting Real vs. Fake', duration: '15 min', icon: 'shield' },
    { id: 15, unit: 2, title: 'The Currency & Trade Museum Lab', subtitle: 'Mid-Unit Consolidation', duration: '15 min', icon: 'card' },
    { id: 16, unit: 2, title: 'The Three Jobs of Money', subtitle: 'Exchange, Measure & Store of Value', duration: '15 min', icon: 'transfer' },
    { id: 17, unit: 2, title: 'Physical Cash vs. Digital Money', subtitle: 'Same Value, Different Form', duration: '15 min', icon: 'bank' },
    { id: 18, unit: 2, title: 'World Currencies & Travel Exchange', subtitle: 'Converting Global Prices', duration: '15 min', icon: 'passbook' },
    { id: 19, unit: 2, title: 'Unit 2 Comprehensive Revision', subtitle: 'From Barter to Global Currencies', duration: '15 min', icon: 'shield' },
    { id: 20, unit: 2, title: 'Junior Currency & Trade Historian', subtitle: 'Unit 2 Mastery Challenge', duration: '15 min', icon: 'card' },
    { id: 21, unit: 3, title: 'Percentages & Simple Interest', subtitle: 'Deconstructing I = P × r × t', duration: '15 min', icon: 'passbook' },
    { id: 22, unit: 3, title: 'Half-Years & Quarter-Years', subtitle: 'Simple Interest for Months', duration: '15 min', icon: 'bank' },
    { id: 23, unit: 3, title: 'Calculating Total Savings (A = P + I)', subtitle: 'Principal + Interest', duration: '15 min', icon: 'transfer' },
    { id: 24, unit: 3, title: 'Patience in Saving', subtitle: 'How Withdrawing Early Reduces Rewards', duration: '15 min', icon: 'shield' },
    { id: 25, unit: 3, title: 'The Smart Savings Plan Comparison Lab', subtitle: 'Mid-Unit Consolidation', duration: '15 min', icon: 'card' },
    { id: 26, unit: 3, title: 'Monthly Savings Builders', subtitle: 'How Regular Additions Add Up', duration: '15 min', icon: 'bank' },
    { id: 27, unit: 3, title: 'Comparing Rates & Timelines', subtitle: 'Finding the Better Deal', duration: '15 min', icon: 'passbook' },
    { id: 28, unit: 3, title: 'The Cost of Borrowing', subtitle: 'Understanding Simple Loan Interest', duration: '15 min', icon: 'transfer' },
    { id: 29, unit: 3, title: 'Unit 3 Comprehensive Revision', subtitle: 'Percentages, Interest & Smart Math', duration: '15 min', icon: 'shield' },
    { id: 30, unit: 3, title: 'The Junior Savings & Goal Planner', subtitle: 'Unit 3 Mastery Challenge', duration: '15 min', icon: 'card' },
    { id: 31, unit: 4, title: 'How Students Earn & Build Savings', subtitle: 'Effort Makes Every Rupee Count', duration: '15 min', icon: 'bank' },
    { id: 32, unit: 4, title: 'Pay Yourself First', subtitle: 'The Golden Rule of Saving', duration: '15 min', icon: 'shield' },
    { id: 33, unit: 4, title: 'Short-, Medium- & Long-Term Goals', subtitle: 'Organizing Wishes by Timeline', duration: '15 min', icon: 'passbook' },
    { id: 34, unit: 4, title: 'Consistent Saving Multiplies Totals', subtitle: 'Small Weekly Steps = Big Results', duration: '15 min', icon: 'transfer' },
    { id: 35, unit: 4, title: 'The 1-Year Goal Roadmap Challenge', subtitle: 'Mid-Unit Consolidation', duration: '15 min', icon: 'card' },
    { id: 36, unit: 4, title: 'Rising Prices (Inflation) & Purchasing Power', subtitle: 'Why Prices Slowly Climb', duration: '15 min', icon: 'shield' },
    { id: 37, unit: 4, title: 'Idle Cash vs. Interest-Earning Savings', subtitle: 'Simple 3-Year Comparison', duration: '15 min', icon: 'bank' },
    { id: 38, unit: 4, title: 'Why Borrowing for Wants Hurts Goals', subtitle: 'Opportunity Cost & Debt', duration: '15 min', icon: 'transfer' },
    { id: 39, unit: 4, title: 'Unit 4 Comprehensive Revision', subtitle: 'Goals, Consistency, Inflation & Debt-Free', duration: '15 min', icon: 'passbook' },
    { id: 40, unit: 4, title: 'The Junior Goal & Savings Strategist', subtitle: 'Unit 4 Mastery Challenge', duration: '15 min', icon: 'card' },
    { id: 41, unit: 5, title: 'The Flow of Money: Money In vs. Money Out', subtitle: 'Cash Inflows & Outflows', duration: '15 min', icon: 'transfer' },
    { id: 42, unit: 5, title: 'Setting Up a Money-In / Money-Out Tracker', subtitle: 'The 5-Column Habit', duration: '15 min', icon: 'passbook' },
    { id: 43, unit: 5, title: 'Detecting Micro-Spending Leaks', subtitle: 'Small Daily Buys Add Up', duration: '15 min', icon: 'shield' },
    { id: 44, unit: 5, title: 'The Three-Jar System for Allowances', subtitle: 'Spend (50%), Save (40%), Give (10%)', duration: '15 min', icon: 'bank' },
    { id: 45, unit: 5, title: 'Pocket Money Tracker Audit', subtitle: 'Mid-Unit Consolidation', duration: '15 min', icon: 'card' },
    { id: 46, unit: 5, title: 'Budgeting for Goal Milestones', subtitle: 'Short vs. Medium-Term', duration: '15 min', icon: 'passbook' },
    { id: 47, unit: 5, title: 'Sinking Funds for School & Hobbies', subtitle: 'Plan Ahead, Zero Stress', duration: '15 min', icon: 'bank' },
    { id: 48, unit: 5, title: 'Digital Spreadsheet Budgeting', subtitle: 'Google Sheets & Excel Basics', duration: '15 min', icon: 'transfer' },
    { id: 49, unit: 5, title: 'Unit 5 Comprehensive Revision', subtitle: 'Tracking, Jars & Spreadsheets', duration: '15 min', icon: 'shield' },
    { id: 50, unit: 5, title: 'The Student Budget Architect', subtitle: 'Unit 5 Mastery Challenge', duration: '15 min', icon: 'card' },
    { id: 51, unit: 6, title: 'Basic Function vs. Brand Hype', subtitle: 'Paying for Function, Not Logos', duration: '15 min', icon: 'passbook' },
    { id: 52, unit: 6, title: 'Peer Pressure & The Bandwagon Effect', subtitle: 'Buying for Yourself, Not the Crowd', duration: '15 min', icon: 'shield' },
    { id: 53, unit: 6, title: 'The 48-Hour Cooling-Off Rule', subtitle: 'Pause Before You Buy', duration: '15 min', icon: 'bank' },
    { id: 54, unit: 6, title: 'Commercial Advertising Deconstructed', subtitle: '4 Common Marketing Tactics', duration: '15 min', icon: 'transfer' },
    { id: 55, unit: 6, title: 'The Mall Temptation Gauntlet', subtitle: 'Mid-Unit Consolidation', duration: '15 min', icon: 'card' },
    { id: 56, unit: 6, title: 'Packaging Tricks: Big Boxes & Misleading Labels', subtitle: 'Spotting Slack Fill & Buzzwords', duration: '15 min', icon: 'shield' },
    { id: 57, unit: 6, title: 'Unit Pricing Mastery (Price per Gram / Item)', subtitle: 'Finding the True Bargain', duration: '15 min', icon: 'passbook' },
    { id: 58, unit: 6, title: 'Store Brands vs. Name Brands: The Price Gap', subtitle: 'Paying Less for Equal Quality', duration: '15 min', icon: 'transfer' },
    { id: 59, unit: 6, title: 'Unit 6 Comprehensive Revision', subtitle: 'Smart Consumerism & Ad Psychology', duration: '15 min', icon: 'bank' },
    { id: 60, unit: 6, title: 'Unit 6 Mastery Challenge: The Informed Consumer Inspector', subtitle: 'Audit the Grocery Aisle', duration: '15 min', icon: 'card' },
    { id: 61, unit: 7, title: 'The Three Digital Keys: Passwords, PINs & OTPs', subtitle: 'Keeping Secret Codes Private', duration: '15 min', icon: 'shield' },
    { id: 62, unit: 7, title: 'Constructing Strong, Uncrackable Passwords', subtitle: 'Passphrases & Unique Logins', duration: '15 min', icon: 'bank' },
    { id: 63, unit: 7, title: 'Multi-Factor Authentication (2FA) Mechanics', subtitle: 'Two Locks Are Better Than One', duration: '15 min', icon: 'transfer' },
    { id: 64, unit: 7, title: 'Phishing 101: Spotting Trick Links, Texts & Emails', subtitle: 'Hover, Check & Tell a Parent', duration: '15 min', icon: 'shield' },
    { id: 65, unit: 7, title: 'Mid-Unit Consolidation: Cyber Threat Triage Lab', subtitle: 'Spotting Scams & Responding Fast', duration: '15 min', icon: 'card' },
    { id: 66, unit: 7, title: 'Public Wi-Fi & Shoulder Surfing Risks', subtitle: 'Safer Networks & Screen Privacy', duration: '15 min', icon: 'shield' },
    { id: 67, unit: 7, title: 'App Permissions & Oversharing Online', subtitle: 'Least Privilege & Private Profiles', duration: '15 min', icon: 'passbook' },
    { id: 68, unit: 7, title: 'Shared Devices, Auto-Lock & Safe Logouts', subtitle: 'Closing Sessions Properly', duration: '15 min', icon: 'bank' },
    { id: 69, unit: 7, title: 'Unit 7 Comprehensive Revision', subtitle: 'Digital Safety & Cybersecurity', duration: '15 min', icon: 'transfer' },
    { id: 70, unit: 7, title: 'Unit 7 Mastery Challenge: Chief Cybersecurity Defender', subtitle: 'Three Final Defense Missions', duration: '15 min', icon: 'card' },
    { id: 71, unit: 8, title: 'How QR Codes & Digital Payments Work', subtitle: 'Scan to Pay, Never to Receive', duration: '15 min', icon: 'transfer' },
    { id: 72, unit: 8, title: 'Verify Before You Pay: Name, Amount & Stickers', subtitle: 'Three Calm Seconds Before Confirming', duration: '15 min', icon: 'shield' },
    { id: 73, unit: 8, title: 'Digital Receipts & Transaction IDs', subtitle: 'Proof of Every Payment', duration: '15 min', icon: 'passbook' },
    { id: 74, unit: 8, title: 'Pending & Failed Payments: Staying Calm', subtitle: 'Never Rush a Second Payment', duration: '15 min', icon: 'bank' },
    { id: 75, unit: 8, title: 'Mid-Unit Consolidation: Payment Safety Check Lab', subtitle: 'QR, Receipt & Pending Drills', duration: '15 min', icon: 'card' },
    { id: 76, unit: 8, title: 'Cash vs. Digital Receipts: Keeping Good Records', subtitle: 'Combine App Logs & Cash Notes', duration: '15 min', icon: 'passbook' },
    { id: 77, unit: 8, title: 'Daily Spending Limits & Transaction Alerts', subtitle: 'Your Everyday Safety Net', duration: '15 min', icon: 'shield' },
    { id: 78, unit: 8, title: 'Spotting Fake Refund, Cashback & Collect-Request Scams', subtitle: 'Never Tap Accept for Surprises', duration: '15 min', icon: 'bank' },
    { id: 79, unit: 8, title: 'Unit 8 Comprehensive Revision', subtitle: 'Digital Payments & UPI Safety', duration: '15 min', icon: 'transfer' },
    { id: 80, unit: 8, title: 'Unit 8 Mastery Challenge: Smart Digital Payer', subtitle: 'Final Checkout Mastery', duration: '15 min', icon: 'card' },
    { id: 81, unit: 9, title: 'How People Earn: Solving Problems & Creating Value', subtitle: 'Useful Ideas Turn Into Earnings', duration: '15 min', icon: 'bank' },
    { id: 82, unit: 9, title: 'Revenue, Costs & Profit: The Golden Equation', subtitle: 'Profit = Revenue − Costs', duration: '15 min', icon: 'passbook' },
    { id: 83, unit: 9, title: 'Pricing Smartly: Covering Costs & Fair Value', subtitle: 'Finding the Fair Price Sweet Spot', duration: '15 min', icon: 'transfer' },
    { id: 84, unit: 9, title: 'Simple Sales Log & Keeping Track of Inventory', subtitle: 'Less Waste, Better Profit', duration: '15 min', icon: 'shield' },
    { id: 85, unit: 9, title: 'Mid-Unit Consolidation: The Lemonade Stand Profit Lab', subtitle: 'Audit Sales From Supplies to Profit', duration: '15 min', icon: 'card' },
    { id: 86, unit: 9, title: 'Customer Service, Trust & Repeat Buyers', subtitle: 'Reputation Lasts Beyond One Sale', duration: '15 min', icon: 'shield' },
    { id: 87, unit: 9, title: 'Reinvesting Profits to Grow Smarter', subtitle: 'Better Tools & Bigger Batches', duration: '15 min', icon: 'bank' },
    { id: 88, unit: 9, title: 'Teamwork, Roles & Fair Profit-Sharing', subtitle: 'Repay Costs First, Split Fairly', duration: '15 min', icon: 'transfer' },
    { id: 89, unit: 9, title: 'Unit 9 Comprehensive Revision', subtitle: 'Earning, Value & Mini-Businesses', duration: '15 min', icon: 'passbook' },
    { id: 90, unit: 9, title: 'Unit 9 Mastery Challenge: Young Entrepreneur', subtitle: 'Saturday Craft Stand Audit', duration: '15 min', icon: 'card' },
    { id: 91, unit: 10, title: 'Generosity & the Give Jar: Helping Thoughtfully', subtitle: 'Planned Giving Without Draining Goals', duration: '15 min', icon: 'bank' },
    { id: 92, unit: 10, title: 'Smart Charity Checks: Giving Safely', subtitle: 'Kind Heart + Quick Verification', duration: '15 min', icon: 'shield' },
    { id: 93, unit: 10, title: 'Sharing vs. Lending Money to Friends', subtitle: 'Clear Boundaries Protect Friendships', duration: '15 min', icon: 'transfer' },
    { id: 94, unit: 10, title: 'Public Goods & Taxes: How Communities Share Costs', subtitle: 'Roads, Parks, Lights & Schools', duration: '15 min', icon: 'passbook' },
    { id: 95, unit: 10, title: 'Mid-Unit Consolidation: The Community Budget Challenge', subtitle: 'Allocating a ₹1,000 Shared Grant', duration: '15 min', icon: 'card' },
    { id: 96, unit: 10, title: 'Review Block A: Banking, Currency & Interest (Units 1–3)', subtitle: 'Refreshing Core Foundations', duration: '15 min', icon: 'bank' },
    { id: 97, unit: 10, title: 'Review Block B: Goals, Budgets & Smart Shopping (Units 4–6)', subtitle: 'Save First, Budget & Shop Smart', duration: '15 min', icon: 'passbook' },
    { id: 98, unit: 10, title: 'Review Block C: Cyber Safety, Payments & Enterprise (Units 7–9)', subtitle: 'Stay Safe & Build Value', duration: '15 min', icon: 'shield' },
    { id: 99, unit: 10, title: 'Building Your Personal Class 6 Money Playbook', subtitle: 'Four Simple Weekly Habits', duration: '15 min', icon: 'transfer' },
    { id: 100, unit: 10, title: 'Class 6 Grand Capstone: Koshify Financial Literacy Master', subtitle: 'Session 100 · Final Mission', duration: '15 min', icon: 'card' }
  ];
  const SESSION_IDS = SESSION_CATALOG.map((c) => c.id);
  const loadedScriptPromises = {};

  function getModularSessionUrl(sessionId, alreadyCompleted = false) {
    const slug = String(sessionId).padStart(2, '0');
    return `/koshify-sessions/classes/class6/sessions/session-${slug}?embedded=1${alreadyCompleted ? '&completed=1' : ''}`;
  }

  function getTodayDateKeyIST() {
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

  function toISTDateKey(isoOrMs) {
    if (!isoOrMs) return '';
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date(isoOrMs));
    } catch (_) {
      return '';
    }
  }

  const DAILY_NEW_SESSION_LIMIT = 1;
  let lastCheckedISTDay = getTodayDateKeyIST();
  let dailySessionOverride = null; // 'reset' | 'locked' | 'frozen' | null (reset/locked expire at 12 AM IST; frozen persists until unfrozen)
  let dailySessionOverrideDate = '';

  function isDailySessionLimitFrozen() {
    return dailySessionOverride === 'frozen';
  }

  function getNewSessionsCompletedToday() {
    if (isDailySessionLimitFrozen()) return 0;
    const today = getTodayDateKeyIST();
    if (dailySessionOverrideDate === today) {
      if (dailySessionOverride === 'reset') return 0;
      if (dailySessionOverride === 'locked') return DAILY_NEW_SESSION_LIMIT;
    }
    const count = SESSION_IDS.filter((id) => {
      const p = sessionProgress[String(id)];
      return Boolean(p?.completed) && toISTDateKey(p?.completedAt) === today;
    }).length;
    return Math.min(DAILY_NEW_SESSION_LIMIT, count);
  }

  // Automatically reset both the 15-min timer and daily session limit at 12:00 AM IST
  setInterval(() => {
    const nowDay = getTodayDateKeyIST();
    if (nowDay !== lastCheckedISTDay) {
      lastCheckedISTDay = nowDay;
      secondsUsedToday = 0;
      baseSecondsAtAnchor = 0;
      anchorWallMs = Date.now();
      isLockedOut = false;
      if (dailySessionOverride !== 'frozen') {
        dailySessionOverride = null;
        dailySessionOverrideDate = '';
      }
      if (typeof renderTimerUI === 'function') renderTimerUI();
      if (typeof renderCurriculum === 'function') renderCurriculum();
      if (typeof renderDashboard === 'function') renderDashboard(false);
    }
  }, 30000);

  const dailyLimitModal = document.getElementById('daily-session-limit-modal');
  const dailyLimitOkBtn = document.getElementById('daily-limit-ok-btn');
  dailyLimitOkBtn?.addEventListener('click', () => {
    if (dailyLimitModal) dailyLimitModal.hidden = true;
  });
  dailyLimitModal?.addEventListener('click', (e) => {
    if (e.target === dailyLimitModal) dailyLimitModal.hidden = true;
  });

  function showDailyLimitPopup() {
    if (dailyLimitModal) dailyLimitModal.hidden = false;
  }

  function loadSessionScript(sessionId) {
    if (window.KOSHIFY_SESSIONS?.[sessionId]) return Promise.resolve(window.KOSHIFY_SESSIONS[sessionId]);
    if (loadedScriptPromises[sessionId]) return loadedScriptPromises[sessionId];
    loadedScriptPromises[sessionId] = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `sessions/class6/session${sessionId}.js`;
      script.async = true;
      script.onload = () => resolve(window.KOSHIFY_SESSIONS?.[sessionId] || null);
      script.onerror = () => reject(new Error(`Failed to load session ${sessionId}`));
      document.head.appendChild(script);
    });
    return loadedScriptPromises[sessionId];
  }

  // Receive mid-session progress & completion events from modular /koshify-sessions iframe player
  window.addEventListener('message', (event) => {
    const data = event?.data;
    if (!data) return;

    if (data.type === 'koshify-mid-progress') {
      const sid = String(data.sessionId || '');
      if (!sid || !data.state) return;
      const prev = sessionProgress[sid] || {};
      sessionProgress[sid] = {
        completed: Boolean(prev.completed),
        stars: Number(prev.stars || 0),
        inProgress: data.state
      };
      saveLocalSessions();
      saveLastScreenState(getCurrentTab(), Number(sid), data.state.phase || 'story');

      if (midProgressDebounce) clearTimeout(midProgressDebounce);
      midProgressDebounce = setTimeout(async () => {
        const user = window.auth?.currentUser;
        const studentId = window.CURRENT_AUTH?.studentId;
        if (!user || !studentId) return;
        try {
          const token = await user.getIdToken();
          await fetch('/api/student', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              action: 'save-mid-progress',
              studentId,
              sessionId: Number(sid),
              tab: getCurrentTab(),
              inProgress: data.state
            })
          });
        } catch (_) {}
      }, 450);
      return;
    }

    if (data.type === 'koshify-return-home') {
      closeSessionPlayer();
      return;
    }

    if (data.type === 'koshify-session-complete') {
      const sid = Number(data.sessionId);
      if (!sid) return;
      const prev = sessionProgress[String(sid)] || {};
      const total = Math.max(1, Number(data.total || 3));
      const score = Math.max(0, Number(data.score || 0));
      const stars = score === total ? 3 : score >= Math.ceil(total * 0.66) ? 2 : 1;
      saveSessionCompletion(sid, stars, { score, total });
    }
  });

  let videoSubtitles = true;
  window.KOSHIFY_ON_VIDEO_COMPLETE = function onVideoComplete(sessionId) {
    if (activeSession && activeSession.id === Number(sessionId)) {
      stopVideoTimer();
      setPhase('activity');
    }
  };
  const LOCAL_PROGRESS_KEY_BASE = 'koshify_c6_progress';
  const LOCAL_SCREEN_KEY_BASE = 'koshify_last_screen';
  let sessionProgress = loadLocalSessions();
  let didRestoreFromServer = false;
  let midProgressDebounce = null;

  function getStudentScopedKey(base) {
    const sid = window.CURRENT_AUTH?.studentId;
    return sid ? `${base}_${sid}` : base;
  }

  function saveLastScreenState(tab, sessionId = null, phase = 'story') {
    try {
      localStorage.setItem(getStudentScopedKey(LOCAL_SCREEN_KEY_BASE), JSON.stringify({
        tab: tab || 'dashboard',
        sessionId: sessionId || null,
        phase: phase || 'story',
        savedAt: Date.now()
      }));
    } catch (_) {}
  }

  function loadLastScreenState() {
    try {
      const raw = localStorage.getItem(getStudentScopedKey(LOCAL_SCREEN_KEY_BASE));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function getCurrentTab() {
    const cur = navItems.find((b) => b.classList.contains('is-active'));
    return cur ? cur.dataset.tab : 'dashboard';
  }

  function restoreLastScreenFromData(screen) {
    if (!screen || typeof screen !== 'object') return;
    if (screen.tab && tabPanels[screen.tab]) {
      setActiveTab(screen.tab);
    }
    if (screen.sessionId && SESSION_IDS.includes(Number(screen.sessionId))) {
      const sid = Number(screen.sessionId);
      const saved = sessionProgress[String(sid)]?.inProgress;
      if (!sessionProgress[String(sid)]?.completed || saved) {
        openSessionPlayer(sid, true);
      }
    }
  }

  function restoreResumeScreen() {
    const localScreen = loadLastScreenState();
    if (localScreen) {
      didRestoreFromServer = true;
      restoreLastScreenFromData(localScreen);
    }
  }

  const currRingFill = document.getElementById('curr-ring-fill');
  const currRingPct = document.getElementById('curr-ring-pct');
  const currHeroSub = document.getElementById('curr-hero-sub');
  const currGoalLabel = document.getElementById('curr-goal-label');
  const currHeroCta = document.getElementById('curr-hero-cta');
  const currStarsCount = document.getElementById('curr-stars-count');
  const unit1ProgressFill = document.getElementById('unit1-progress-fill');
  const unit1SessionGrid = document.getElementById('unit1-session-grid');

  const playerModal = document.getElementById('session-player-modal');
  const playerTitle = document.getElementById('player-title');
  const playerBody = document.getElementById('player-body');
  const playerCloseBtn = document.getElementById('player-close-btn');
  const playerPrevBtn = document.getElementById('player-prev-btn');
  const playerNextBtn = document.getElementById('player-next-btn');
  const phaseSteps = Array.from(document.querySelectorAll('.phase-step[data-phase]'));

  const PHASE_ORDER = ['story', 'activity', 'quiz'];
  let activeSession = null;
  let activePhase = 'story';
  let quizAnswers = {};
  let activityState = {};
  let videoPlaying = true;
  let videoTimer = null;

  function stopVideoTimer() {
    if (videoTimer) {
      clearTimeout(videoTimer);
      videoTimer = null;
    }
  }

  function loadLocalSessions() {
    try {
      const raw = localStorage.getItem(getStudentScopedKey(LOCAL_PROGRESS_KEY_BASE));
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveLocalSessions() {
    try {
      localStorage.setItem(getStudentScopedKey(LOCAL_PROGRESS_KEY_BASE), JSON.stringify(sessionProgress));
    } catch (_) {}
  }

  function mergeServerSessions(serverSessions) {
    Object.keys(serverSessions).forEach((id) => {
      const s = serverSessions[id];
      const prev = sessionProgress[id] || {};
      if (!s || typeof s !== 'object') return;
      const merged = {
        completed: Boolean(prev.completed || s.completed),
        stars: Math.max(Number(prev.stars || 0), Number(s.stars ?? s.score ?? 0))
      };
      // Preserve earliest/existing completedAt so the daily 1-new-session limit survives refresh & sync
      if (merged.completed) {
        const localAt = prev.completedAt ? new Date(prev.completedAt).getTime() : 0;
        const serverAt = s.completedAt ? new Date(s.completedAt).getTime() : 0;
        if (localAt && serverAt) merged.completedAt = Math.min(localAt, serverAt);
        else if (serverAt || localAt) merged.completedAt = serverAt || localAt;
      }
      if (!merged.completed) {
        const localIn = prev.inProgress;
        const serverIn = s.inProgress;
        if (localIn && serverIn) {
          merged.inProgress = (Number(serverIn.savedAt || 0) > Number(localIn.savedAt || 0)) ? serverIn : localIn;
        } else if (serverIn || localIn) {
          merged.inProgress = serverIn || localIn;
        }
      }
      sessionProgress[id] = merged;
    });
    saveLocalSessions();
  }

  function saveCurrentMidProgress() {
    if (!activeSession) return;
    const sid = String(activeSession.id);
    const prev = sessionProgress[sid] || {};
    const inProgData = {
      phase: activePhase,
      activityState: JSON.parse(JSON.stringify(activityState || {})),
      quizAnswers: Object.assign({}, quizAnswers || {}),
      savedAt: Date.now()
    };

    sessionProgress[sid] = {
      completed: Boolean(prev.completed),
      stars: Number(prev.stars || 0),
      inProgress: inProgData
    };
    saveLocalSessions();
    saveLastScreenState(getCurrentTab(), activeSession.id, activePhase);

    if (midProgressDebounce) clearTimeout(midProgressDebounce);
    midProgressDebounce = setTimeout(async () => {
      const user = window.auth?.currentUser;
      const studentId = window.CURRENT_AUTH?.studentId;
      if (!user || !studentId || !activeSession) return;
      try {
        const token = await user.getIdToken();
        await fetch('/api/student', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            action: 'save-mid-progress',
            studentId,
            sessionId: activeSession.id,
            tab: getCurrentTab(),
            inProgress: inProgData
          })
        });
      } catch (_) {}
    }, 400);
  }

  async function clearMidProgress(sessionId) {
    const sid = String(sessionId);
    if (sessionProgress[sid]) {
      delete sessionProgress[sid].inProgress;
      saveLocalSessions();
    }
    const user = window.auth?.currentUser;
    const studentId = window.CURRENT_AUTH?.studentId;
    if (!user || !studentId) return;
    try {
      const token = await user.getIdToken();
      await fetch('/api/student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'clear-mid-progress',
          studentId,
          sessionId: Number(sessionId)
        })
      });
    } catch (_) {}
  }

  async function saveSessionCompletion(sessionId, stars, meta = {}) {
    const key = String(sessionId);
    const prev = sessionProgress[key] || {};
    const wasAlreadyCompleted = Boolean(prev.completed);
    const wasCourseCompleteBefore =
      SESSION_CATALOG.length > 0 &&
      SESSION_CATALOG.every((s) => Boolean(sessionProgress[String(s.id)]?.completed));
    const best = Math.max(Number(prev.stars || 0), stars);
    const completedAt = (prev.completed && prev.completedAt)
      ? new Date(prev.completedAt).getTime()
      : Date.now();
    sessionProgress[key] = {
      completed: true,
      stars: best,
      score: meta.score ?? prev.score,
      total: meta.total ?? prev.total,
      completedAt
    };
    const isNowCourseComplete =
      SESSION_CATALOG.length > 0 &&
      SESSION_CATALOG.every((s) => Boolean(sessionProgress[String(s.id)]?.completed));
    const shouldCelebrateNow =
      !wasAlreadyCompleted &&
      !wasCourseCompleteBefore &&
      isNowCourseComplete &&
      !hasCourseCompleteBeenCelebrated();

    saveLocalSessions();
    clearMidProgress(sessionId);
    renderCurriculum();
    renderDashboard(false);
    renderProfile(false);

    if (shouldCelebrateNow) {
      const student = window.CURRENT_STUDENT || {};
      showCourseCompleteModal(student.fullName || student.studentName || 'Explorer');
    }

    const user = window.auth?.currentUser;
    const sid = window.CURRENT_AUTH?.studentId;
    if (!user || !sid) return;
    try {
      const token = await user.getIdToken();
      await fetch('/api/student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'complete_session',
          studentId: sid,
          sessionId: Number(sessionId),
          stars: best,
          completedAt,
          ...(shouldCelebrateNow ? { courseCompleteCelebrated: true } : {})
        })
      });
    } catch (_) {}
  }

  function getSessionIconSvg(type) {
    switch (type) {
      case 'bank':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8"/><path d="M3 18h18"/></svg>';
      case 'card':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>';
      case 'passbook':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
      case 'transfer':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>';
      case 'shield':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';
      default:
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/></svg>';
    }
  }

  function starsSvg(count) {
    let html = '';
    for (let i = 1; i <= 3; i += 1) {
      html += `<svg class="${i <= count ? 'is-lit' : ''}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    }
    return html;
  }

  const MIN_STARS_TO_UNLOCK = 2;

  function getNextUnlockedId() {
    for (const id of SESSION_IDS) {
      const p = sessionProgress[String(id)];
      if (!p?.completed || Number(p?.stars || 0) < MIN_STARS_TO_UNLOCK) return id;
    }
    return SESSION_IDS[SESSION_IDS.length - 1];
  }

  function renderCurriculum() {
    if (!unit1SessionGrid) return;
    const sessions = window.KOSHIFY_SESSIONS || {};
    let completedCount = 0;
    let totalStars = 0;
    const nextId = getNextUnlockedId();

    function renderSessionCard(s) {
      const id = s.id;
      const prog = sessionProgress[String(id)] || {};
      const isDone = Boolean(prog.completed);
      const prevProg = id > 1 ? sessionProgress[String(id - 1)] : null;
      const prevCleared = id === 1 || (Boolean(prevProg?.completed) && Number(prevProg?.stars || 0) >= MIN_STARS_TO_UNLOCK);
      const isUnlocked = prevCleared || isDone;
      const needsRetryStars = isDone && Number(prog.stars || 0) < MIN_STARS_TO_UNLOCK;
      const isActive = isUnlocked && (!isDone || needsRetryStars) && id === nextId;
      const stars = Number(prog.stars || 0);

      if (isDone) completedCount += 1;
      totalStars += stars;

      const lockHint = prevProg?.completed && Number(prevProg?.stars || 0) < MIN_STARS_TO_UNLOCK
        ? `Get 2★ in S${id - 1}`
        : `Complete S${id - 1}`;

      const stateClass = (isDone && !needsRetryStars) ? 'is-done' : isActive ? 'is-active' : 'is-locked';
      return `
        <div class="session-card ${stateClass}" data-session-id="${id}" ${isUnlocked ? 'role="button" tabindex="0"' : ''}>
          <div>
            <div class="sc-top">
              <span class="sc-icon">${getSessionIconSvg(s.icon)}</span>
              <span class="sc-stars" aria-label="${stars} out of 3 stars">${starsSvg(stars)}</span>
            </div>
            <div class="sc-num">Session ${id} · ${s.duration}</div>
            <div class="sc-title">${s.title}</div>
            <div class="sc-sub">${s.subtitle}</div>
          </div>
          <div class="sc-foot">
            ${
              isUnlocked
                ? `<button type="button" class="sc-action-btn" data-open-session="${id}">${needsRetryStars ? 'Retry (Need 2★)' : isDone ? 'Replay' : prog.inProgress ? 'Resume' : 'Start'}</button>`
                : `<span class="sc-lock-hint">${lockHint}</span>`
            }
          </div>
        </div>
      `;
    }

    unit1SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => (s.unit || 1) === 1).map((s) => renderSessionCard(s)).join('');
    const unit2SessionGrid = document.getElementById('unit2-session-grid');
    const unit2ProgressFill = document.getElementById('unit2-progress-fill');
    const unit3SessionGrid = document.getElementById('unit3-session-grid');
    const unit3ProgressFill = document.getElementById('unit3-progress-fill');
    const unit4SessionGrid = document.getElementById('unit4-session-grid');
    const unit4ProgressFill = document.getElementById('unit4-progress-fill');
    const unit5SessionGrid = document.getElementById('unit5-session-grid');
    const unit5ProgressFill = document.getElementById('unit5-progress-fill');
    const unit6SessionGrid = document.getElementById('unit6-session-grid');
    const unit6ProgressFill = document.getElementById('unit6-progress-fill');
    const unit7SessionGrid = document.getElementById('unit7-session-grid');
    const unit7ProgressFill = document.getElementById('unit7-progress-fill');
    const unit8SessionGrid = document.getElementById('unit8-session-grid');
    const unit8ProgressFill = document.getElementById('unit8-progress-fill');
    const unit9SessionGrid = document.getElementById('unit9-session-grid');
    const unit9ProgressFill = document.getElementById('unit9-progress-fill');
    const unit10SessionGrid = document.getElementById('unit10-session-grid');
    const unit10ProgressFill = document.getElementById('unit10-progress-fill');
    if (unit2SessionGrid) {
      unit2SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 2).map((s) => renderSessionCard(s)).join('');
    }
    if (unit3SessionGrid) {
      unit3SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 3).map((s) => renderSessionCard(s)).join('');
    }
    if (unit4SessionGrid) {
      unit4SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 4).map((s) => renderSessionCard(s)).join('');
    }
    if (unit5SessionGrid) {
      unit5SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 5).map((s) => renderSessionCard(s)).join('');
    }
    if (unit6SessionGrid) {
      unit6SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 6).map((s) => renderSessionCard(s)).join('');
    }
    if (unit7SessionGrid) {
      unit7SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 7).map((s) => renderSessionCard(s)).join('');
    }
    if (unit8SessionGrid) {
      unit8SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 8).map((s) => renderSessionCard(s)).join('');
    }
    if (unit9SessionGrid) {
      unit9SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 9).map((s) => renderSessionCard(s)).join('');
    }
    if (unit10SessionGrid) {
      unit10SessionGrid.innerHTML = SESSION_CATALOG.filter((s) => s.unit === 10).map((s) => renderSessionCard(s)).join('');
    }
    const unit1List = SESSION_CATALOG.filter((s) => (s.unit || 1) === 1);
    const unit2List = SESSION_CATALOG.filter((s) => s.unit === 2);
    const unit3List = SESSION_CATALOG.filter((s) => s.unit === 3);
    const unit4List = SESSION_CATALOG.filter((s) => s.unit === 4);
    const unit5List = SESSION_CATALOG.filter((s) => s.unit === 5);
    const unit6List = SESSION_CATALOG.filter((s) => s.unit === 6);
    const unit7List = SESSION_CATALOG.filter((s) => s.unit === 7);
    const unit8List = SESSION_CATALOG.filter((s) => s.unit === 8);
    const unit9List = SESSION_CATALOG.filter((s) => s.unit === 9);
    const unit10List = SESSION_CATALOG.filter((s) => s.unit === 10);
    const unit1Done = unit1List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit2Done = unit2List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit3Done = unit3List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit4Done = unit4List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit5Done = unit5List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit6Done = unit6List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit7Done = unit7List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit8Done = unit8List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit9Done = unit9List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit10Done = unit10List.filter((s) => Boolean(sessionProgress[String(s.id)]?.completed)).length;
    const unit1Cleared = unit1List.length > 0 && unit1List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit2Cleared = unit2List.length > 0 && unit2List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit3Cleared = unit3List.length > 0 && unit3List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit4Cleared = unit4List.length > 0 && unit4List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit5Cleared = unit5List.length > 0 && unit5List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit6Cleared = unit6List.length > 0 && unit6List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit7Cleared = unit7List.length > 0 && unit7List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit8Cleared = unit8List.length > 0 && unit8List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit9Cleared = unit9List.length > 0 && unit9List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    const unit10Cleared = unit10List.length > 0 && unit10List.every((s) => {
      const p = sessionProgress[String(s.id)];
      return Boolean(p?.completed) && Number(p?.stars || 0) >= MIN_STARS_TO_UNLOCK;
    });
    if (unit1ProgressFill) unit1ProgressFill.style.width = `${Math.round((unit1Done / Math.max(1, unit1List.length)) * 100)}%`;
    if (unit2ProgressFill) unit2ProgressFill.style.width = `${Math.round((unit2Done / Math.max(1, unit2List.length)) * 100)}%`;
    if (unit3ProgressFill) unit3ProgressFill.style.width = `${Math.round((unit3Done / Math.max(1, unit3List.length)) * 100)}%`;
    if (unit4ProgressFill) unit4ProgressFill.style.width = `${Math.round((unit4Done / Math.max(1, unit4List.length)) * 100)}%`;
    if (unit5ProgressFill) unit5ProgressFill.style.width = `${Math.round((unit5Done / Math.max(1, unit5List.length)) * 100)}%`;
    if (unit6ProgressFill) unit6ProgressFill.style.width = `${Math.round((unit6Done / Math.max(1, unit6List.length)) * 100)}%`;
    if (unit7ProgressFill) unit7ProgressFill.style.width = `${Math.round((unit7Done / Math.max(1, unit7List.length)) * 100)}%`;
    if (unit8ProgressFill) unit8ProgressFill.style.width = `${Math.round((unit8Done / Math.max(1, unit8List.length)) * 100)}%`;
    if (unit9ProgressFill) unit9ProgressFill.style.width = `${Math.round((unit9Done / Math.max(1, unit9List.length)) * 100)}%`;
    if (unit10ProgressFill) unit10ProgressFill.style.width = `${Math.round((unit10Done / Math.max(1, unit10List.length)) * 100)}%`;

    // Sync unit card states: completed = green & minimized, current = open, locked = greyed out & non-expandable
    const unitStates = [
      { num: 1, done: unit1Cleared, locked: false },
      { num: 2, done: unit2Cleared, locked: !unit1Cleared },
      { num: 3, done: unit3Cleared, locked: !unit2Cleared },
      { num: 4, done: unit4Cleared, locked: !unit3Cleared },
      { num: 5, done: unit5Cleared, locked: !unit4Cleared },
      { num: 6, done: unit6Cleared, locked: !unit5Cleared },
      { num: 7, done: unit7Cleared, locked: !unit6Cleared },
      { num: 8, done: unit8Cleared, locked: !unit7Cleared },
      { num: 9, done: unit9Cleared, locked: !unit8Cleared },
      { num: 10, done: unit10Cleared, locked: !unit9Cleared }
    ];
    unitStates.forEach(({ num, done, locked }) => {
      const card = document.querySelector(`.unit-card[data-unit="${num}"]`);
      if (!card) return;
      const header = card.querySelector('.unit-header');
      card.classList.toggle('is-done', done);
      card.classList.toggle('is-locked', locked);
      if (header) {
        header.disabled = locked;
        header.setAttribute('aria-disabled', String(locked));
      }
      if (locked) {
        card.classList.remove('is-open');
        if (header) header.setAttribute('aria-expanded', 'false');
      } else if (!card.dataset.userToggled) {
        // Default on open/refresh: completed units minimized, current unit expanded
        const shouldOpen = !done;
        card.classList.toggle('is-open', shouldOpen);
        if (header) header.setAttribute('aria-expanded', String(shouldOpen));
      }
    });

    const pct = Math.round((completedCount / SESSION_IDS.length) * 100);
    const circ = 314.16;
    if (currRingFill) currRingFill.style.strokeDashoffset = String(circ - (circ * pct) / 100);
    if (currRingPct) currRingPct.textContent = `${pct}%`;
    if (currHeroSub) currHeroSub.textContent = `${completedCount} of ${SESSION_IDS.length} sessions complete`;
    const currDailyLimitEl = document.getElementById('curr-daily-limit');
    if (currDailyLimitEl) {
      const frozen = isDailySessionLimitFrozen();
      const doneToday = getNewSessionsCompletedToday();
      const reached = !frozen && doneToday >= DAILY_NEW_SESSION_LIMIT;
      currDailyLimitEl.textContent = frozen
        ? 'Daily limit: Frozen'
        : reached
          ? 'Daily limit reached'
          : `Daily limit: ${doneToday} / ${DAILY_NEW_SESSION_LIMIT}`;
      currDailyLimitEl.classList.toggle('is-reached', reached);
    }
    if (currStarsCount) currStarsCount.textContent = `${totalStars} / ${SESSION_IDS.length * 3}`;

    const targetSession = SESSION_CATALOG.find((c) => c.id === nextId);
    if (currGoalLabel && targetSession) {
      currGoalLabel.textContent = completedCount === SESSION_IDS.length
        ? 'All Units Complete! Replay any session.'
        : `Next: Session ${nextId} — ${targetSession.title}`;
    }
    if (currHeroCta) {
      const nextHasResume = Boolean(sessionProgress[String(nextId)]?.inProgress);
      currHeroCta.textContent = completedCount === SESSION_IDS.length ? 'Replay' : nextHasResume ? 'Resume' : completedCount > 0 ? 'Continue' : 'Start';
      currHeroCta.dataset.openSession = String(nextId);
    }

    [unit1SessionGrid, unit2SessionGrid, unit3SessionGrid, unit4SessionGrid, unit5SessionGrid, unit6SessionGrid, unit7SessionGrid, unit8SessionGrid, unit9SessionGrid, unit10SessionGrid].filter(Boolean).forEach((grid) => {
      grid.querySelectorAll('[data-open-session]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openSessionPlayer(Number(btn.dataset.openSession));
        });
      });

      grid.querySelectorAll('.session-card:not(.is-locked)').forEach((card) => {
        card.addEventListener('click', () => {
          openSessionPlayer(Number(card.dataset.sessionId));
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openSessionPlayer(Number(card.dataset.sessionId));
          }
        });
      });
    });
  }

  currHeroCta?.addEventListener('click', () => {
    const id = Number(currHeroCta.dataset.openSession || 1);
    openSessionPlayer(id);
  });

  // Accordion toggle (respects locked units & records manual user toggles)
  document.querySelectorAll('.unit-card .unit-header').forEach((header) => {
    header.addEventListener('click', () => {
      const card = header.closest('.unit-card');
      if (!card || card.classList.contains('is-locked')) return;
      card.dataset.userToggled = '1';
      const isOpen = card.classList.toggle('is-open');
      header.setAttribute('aria-expanded', String(isOpen));
    });
  });

  // ================= SESSION PLAYER ENGINE =================
  async function openSessionPlayer(sessionId, resumeSaved = true) {
    if (!playerModal) return;
    const id = Number(sessionId);
    const isAlreadyDone = Boolean(sessionProgress[String(id)]?.completed);

    // Enforce 1 new session per day (replays of already-completed sessions and frozen limits are always allowed)
    if (!isAlreadyDone && !isDailySessionLimitFrozen() && getNewSessionsCompletedToday() >= DAILY_NEW_SESSION_LIMIT) {
      showDailyLimitPopup();
      return;
    }

    const meta = SESSION_CATALOG.find((c) => c.id === id);
    if (playerTitle && meta) playerTitle.textContent = `Session ${meta.id}: ${meta.title}`;
    playerModal.hidden = false;

    // Hide legacy modal footer & phase tabs when running the modular /koshify-sessions player
    const playerHeaderNav = playerModal.querySelector('.player-phases');
    const playerFooter = playerModal.querySelector('.player-footer');
    if (playerHeaderNav) playerHeaderNav.style.display = 'none';
    if (playerFooter) playerFooter.style.display = 'none';

    if (playerBody) {
      playerBody.style.padding = '0';
      playerBody.style.maxWidth = 'none';
      playerBody.style.overflow = 'hidden';
      const iframeUrl = getModularSessionUrl(id, isAlreadyDone);
      const savedState = resumeSaved && !isAlreadyDone ? sessionProgress[String(id)]?.inProgress : null;
      playerBody.innerHTML = `
        <iframe
          id="koshify-session-iframe"
          src="${iframeUrl}"
          title="${meta ? `Session ${meta.id}: ${meta.title}` : `Session ${id}`}"
          style="width:100%;height:100%;min-height:calc(100vh - 68px);border:0;display:block;background:#F8F7F4;"
          allow="autoplay; fullscreen"
        ></iframe>
      `;
      if (savedState && !sessionProgress[String(id)]?.completed) {
        const iframe = playerBody.querySelector('#koshify-session-iframe');
        iframe?.addEventListener('load', () => {
          iframe.contentWindow?.postMessage({ type: 'koshify-init-state', state: savedState }, '*');
        });
      }
    }

    activeSession = { id, title: meta?.title || `Session ${id}`, isModular: true };
    activePhase = 'story';
    saveLastScreenState(getCurrentTab(), id, 'story');
  }

  function closeSessionPlayer() {
    stopVideoTimer();
    const playerHeaderNav = playerModal?.querySelector('.player-phases');
    const playerFooter = playerModal?.querySelector('.player-footer');
    if (playerHeaderNav) playerHeaderNav.style.display = '';
    if (playerFooter) playerFooter.style.display = '';
    if (playerBody) {
      playerBody.style.padding = '';
      playerBody.style.maxWidth = '';
      playerBody.style.overflow = '';
      playerBody.innerHTML = '';
    }
    if (activeSession && !activeSession.isModular && !sessionProgress[String(activeSession.id)]?.completed) {
      saveCurrentMidProgress();
    }
    if (playerModal) playerModal.hidden = true;
    activeSession = null;
    saveLastScreenState(getCurrentTab(), null, 'story');
    renderCurriculum();
  }

  function setPhase(phase) {
    if (!PHASE_ORDER.includes(phase)) return;
    stopVideoTimer();
    activePhase = phase;
    if (phase === 'story') videoPlaying = true;
    if (activeSession && !sessionProgress[String(activeSession.id)]?.completed) {
      saveCurrentMidProgress();
    }
    renderPlayerPhase();
  }

  function renderPlayerPhase() {
    if (!activeSession || !playerBody) return;
    phaseSteps.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.phase === activePhase);
    });
    const idx = PHASE_ORDER.indexOf(activePhase);
    if (playerPrevBtn) playerPrevBtn.disabled = idx === 0;
    if (playerNextBtn) playerNextBtn.textContent = idx === PHASE_ORDER.length - 1 ? 'Finish' : 'Next';

    if (activePhase === 'story') {
      playerBody.innerHTML = renderStoryPhase(activeSession);
      bindStoryEvents(activeSession);
    } else if (activePhase === 'activity') {
      playerBody.innerHTML = renderActivityPhase(activeSession);
      bindActivityEvents(activeSession);
    } else {
      playerBody.innerHTML = renderQuizPhase(activeSession);
      bindQuizEvents(activeSession);
    }
  }

  function renderNote(src, cls = '') {
    return `<div class="note-crop ${cls}"><img src="${src}" alt="Indian currency note" loading="lazy" /></div>`;
  }

  function renderStorySceneVisual(sessionId, sceneIdx) {
    // Session 1: What Is a Bank?
    if (sessionId === 1) {
      if (sceneIdx === 0) {
        return `
          <div class="v-split">
            <div class="v-card">
              <h5>Aarav · Clay Piggy Bank</h5>
              <div class="v-note-sm">${renderNote('Assets/Notes/500.avif')}</div>
              <p>Puts ₹500 inside a clay piggy bank on his study desk</p>
            </div>
            <div class="v-card is-safe">
              <h5>Diya · Bank Counter</h5>
              <div class="v-note-sm">${renderNote('Assets/Notes/500.avif')}</div>
              <p>Hands ₹500 to parent → glowing <strong>+₹500</strong> in digital vault</p>
            </div>
          </div>`;
      }
      if (sceneIdx === 1) {
        return `
          <div class="v-split">
            <div class="v-card is-danger v-pulse-warn">
              <h5>Aarav · Lost at School!</h5>
              <div class="v-note-sm">${renderNote('Assets/Notes/500.avif')}</div>
              <p>Crumpled & lost under books in school bag</p>
            </div>
            <div class="v-card is-safe">
              <h5>Diya · Locked Shield</h5>
              <span class="video-badge-chip is-gold">Parent-Supervised Bank Account</span>
              <p>₹500 stays locked safely inside the digital vault</p>
            </div>
          </div>`;
      }
      if (sceneIdx === 2) {
        return `
          <div class="v-split">
            <div class="v-card is-safe">
              <h5>Diya · ₹150 Science Kit</h5>
              <div class="v-flow">
                <span class="v-flow-pill">Bank Vault</span><span>→</span>
                <span class="v-flow-pill">Parent ✓</span><span>→</span>
                <span class="v-flow-pill">Delivery Box</span>
              </div>
              <p>Digital money works instantly online!</p>
            </div>
            <div class="v-card is-danger">
              <h5>Aarav · Bounces Off Screen!</h5>
              <div class="v-note-sm v-boing">${renderNote('Assets/Notes/500.avif')}</div>
              <p>Paper note bounces off tablet with a <strong>boing!</strong></p>
            </div>
          </div>`;
      }
      return `
        <div style="display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;">
          <div class="v-tri">
            <div class="v-card is-gold v-pop-1"><h5>1. Safe</h5><p>Protected from loss & theft</p></div>
            <div class="v-card is-safe v-pop-2"><h5>2. Supervised</h5><p>Linked with parent controls</p></div>
            <div class="v-card is-gold v-pop-3"><h5>3. Digital Ready</h5><p>Ready for online payments</p></div>
          </div>
          <button type="button" class="v-cta-btn" id="video-complete-cta">Start Class Poll</button>
        </div>`;
    }
    // Session 2: Student Savings Accounts
    if (sessionId === 2) {
      if (sceneIdx === 0) {
        return `
          <div class="v-slide-in" style="display:flex;flex-direction:column;align-items:center;gap:12px;">
            <div class="mock-bank-card" style="width:min(360px,82vw);margin:0;">
              <div class="mock-card-bank">Junior Student Bank Welcome Kit</div>
              <div class="mock-card-num">4092 •••• •••• 0881</div>
              <div class="mock-card-foot"><span>Riya Sharma</span><span>Zero-Balance</span></div>
            </div>
            <span class="video-badge-chip is-gold">Account Number: 4092-XXXX-881</span>
          </div>`;
      }
      if (sceneIdx === 1) {
        return `
          <div class="v-split">
            <div class="v-card is-danger v-pulse-warn">
              <h5>Adult Regular Account</h5>
              <div style="font-family:'DM Mono',monospace;font-size:1.5rem;color:#FECACA;">₹0</div>
              <span class="video-badge-chip is-danger">−₹250 Penalty Fee!</span>
            </div>
            <div class="v-card is-safe">
              <h5>Zero-Balance Student Account</h5>
              <div style="font-family:'DM Mono',monospace;font-size:1.5rem;color:#A7F3D0;">₹500 → ₹0</div>
              <span class="video-badge-chip is-gold">₹0 Penalty! Safe at Zero</span>
            </div>
          </div>`;
      }
      if (sceneIdx === 2) {
        return `
          <div class="v-card is-gold" style="max-width:480px;width:100%;">
            <h5>100% Ownership Diagram</h5>
            <div class="v-note-md">${renderNote('Assets/Notes/200.avif')}</div>
            <span class="video-badge-chip is-gold">Owner: Riya | Supervisor: Parent</span>
            <p>Every single rupee deposited in the bank still belongs to you.</p>
          </div>`;
      }
      const pickedBal = activityState.s2CalcBal ?? 0;
      return `
        <div class="v-card is-safe" style="max-width:520px;width:100%;gap:14px;">
          <h5>Zero-Balance Fee Calculator</h5>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
            ${[1000, 25, 0].map((v) => `<button type="button" class="v-inline-btn ${pickedBal === v ? 'is-active' : ''}" data-s2-calc="${v}">₹${v.toLocaleString('en-IN')}</button>`).join('')}
          </div>
          <div style="font-family:'Fredoka',sans-serif;font-size:1.6rem;color:#FCE09B;">Penalty Fee: ₹0</div>
          <button type="button" class="v-cta-btn" id="video-complete-cta">Start Activity</button>
        </div>`;
    }
    // Session 3: Reading a Simple Passbook
    if (sessionId === 3) {
      const hp = sceneIdx === 0 ? 64 : sceneIdx === 1 ? 80 : sceneIdx === 2 ? 72 : (activityState.s3StoryAns === 350 ? 56 : 72);
      const showRow2 = sceneIdx >= 1;
      const showRow3 = sceneIdx >= 2;
      const showRow4 = sceneIdx >= 3;
      const ans = activityState.s3StoryAns;
      return `
        <div style="width:100%;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-family:'DM Mono',monospace;font-size:11.5px;color:#E5A93B;white-space:nowrap;">Savings Health Bar</span>
            <div class="hp-bar-track" style="flex:1;background:rgba(255,255,255,0.14);"><div class="hp-bar-fill" style="width:${hp}%;"></div></div>
          </div>
          <table class="v-ledger">
            <thead><tr><th>Date</th><th>Details</th><th>Money In (+)</th><th>Money Out (−)</th><th>Balance Left</th></tr></thead>
            <tbody>
              <tr><td>01 Aug</td><td>Opening Savings</td><td>—</td><td>—</td><td>₹400</td></tr>
              ${showRow2 ? '<tr class="is-new-green"><td>05 Aug</td><td>Birthday Gift</td><td>+₹100</td><td>—</td><td>₹500</td></tr>' : ''}
              ${showRow3 ? '<tr class="is-new-red"><td>10 Aug</td><td>Book Fair</td><td>—</td><td>−₹50</td><td>₹450</td></tr>' : ''}
              ${showRow4 ? `<tr class="is-new-red"><td>15 Aug</td><td>Art Supplies</td><td>—</td><td>−₹100</td><td><strong>${ans === 350 ? '₹350 ✓' : '[ ? ]'}</strong></td></tr>` : ''}
            </tbody>
          </table>
          ${sceneIdx === 2 ? '<div style="text-align:center;font-family:\'DM Mono\',monospace;color:#FCE09B;font-size:13px;">₹500 − ₹50 = ₹450</div>' : ''}
          ${showRow4 ? `
            <div style="display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;">
              ${[350, 550, 400].map((v) => `<button type="button" class="v-inline-btn ${ans === v ? 'is-active' : ''}" data-s3-chip="${v}">₹${v}</button>`).join('')}
              <button type="button" class="v-cta-btn" id="video-complete-cta" style="margin-top:0;">Start Activity</button>
            </div>
          ` : ''}
        </div>`;
    }
    // Session 4: Cash, Checks & Digital Transfers
    if (sessionId === 4) {
      if (sceneIdx === 0 || sceneIdx === 1) {
        const racing = sceneIdx === 1;
        return `
          <div style="width:100%;display:flex;flex-direction:column;gap:12px;">
            <div class="v-race-lane">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;"><span>Lane 1: Physical Cash</span><span>${racing ? 'Fast in person' : 'Ready'}</span></div>
              <div class="v-race-track"><div class="v-race-fill" style="width:${racing ? 68 : 8}%;"></div></div>
            </div>
            <div class="v-race-lane">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;"><span>Lane 2: Paper Bank Check</span><span>${racing ? '1–2 Days clearing' : 'Ready'}</span></div>
              <div class="v-race-track"><div class="v-race-fill" style="width:${racing ? 26 : 8}%;"></div></div>
            </div>
            <div class="v-race-lane">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;"><span>Lane 3: Digital Transfer ⚡</span><span>${racing ? 'Instant! (2 sec)' : 'Ready'}</span></div>
              <div class="v-race-track"><div class="v-race-fill" style="width:${racing ? 100 : 8}%;"></div></div>
            </div>
          </div>`;
      }
      if (sceneIdx === 2) {
        return `
          <div class="v-split">
            <div class="v-card is-gold">
              <h5>Paper Check Signature</h5>
              <div style="width:100%;padding:12px;border-radius:10px;background:rgba(255,255,255,0.92);color:#1A2536;font-family:'DM Mono',monospace;font-size:12px;">
                Pay: Bicycle Shop · ₹1,000<br><br>
                <span style="border-bottom:2px solid #E5A93B;padding:0 18px;">Parent Signature</span>
              </div>
            </div>
            <div class="v-card is-safe">
              <h5>Digital Approval Screen</h5>
              <span class="video-badge-chip is-gold">Parent Fingerprint / PIN</span>
              <p>Only parents or guardians approve transfers!</p>
            </div>
          </div>`;
      }
      return `
        <div style="display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;">
          <div class="v-tri">
            <div class="v-card v-pop-1"><h5>Cash</h5><p>Best for small local shops, no internet needed</p></div>
            <div class="v-card v-pop-2"><h5>Check</h5><p>Written paper order for large payments</p></div>
            <div class="v-card is-gold v-pop-3"><h5>Digital</h5><p>Fastest & tracks automatically</p></div>
          </div>
          <button type="button" class="v-cta-btn" id="video-complete-cta">Start Activity</button>
        </div>`;
    }
    // Session 5: Parent Controls & Card Safety
    if (sessionId === 5) {
      if (sceneIdx === 0) {
        return `
          <div class="v-card is-danger v-pulse-warn" style="max-width:460px;width:100%;">
            <h5>Park Bench — Lost Card!</h5>
            <div class="mock-bank-card" style="width:min(280px,72vw);margin:0;transform:rotate(-6deg);">
              <div class="mock-card-bank">Junior Debit Card</div>
              <div class="mock-card-num">•••• •••• •••• 4821</div>
            </div>
            <p>A stranger spots your dropped card near the bench...</p>
          </div>`;
      }
      if (sceneIdx === 1) {
        return `
          <div class="v-split">
            <div class="v-card is-safe">
              <h5>Parent Banking App</h5>
              <span class="video-badge-chip is-gold">Freeze / Lock Card: ON</span>
              <p>One tap wraps the lost card in an icy shield</p>
            </div>
            <div class="v-card is-danger v-pulse-warn">
              <h5>Card Tap Attempt</h5>
              <span class="video-badge-chip is-danger">CARD LOCKED — DECLINED</span>
              <p>Nobody can spend even ₹1!</p>
            </div>
          </div>`;
      }
      if (sceneIdx === 2) {
        return `
          <div style="display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;max-width:560px;">
            <div class="v-sms-banner">Instant SMS Alert: ₹50 spent at Book Store</div>
            <div class="v-card is-gold" style="width:100%;">
              <h5>Daily Spend Limit: ₹200 / day</h5>
              <div class="hp-bar-track" style="width:100%;background:rgba(255,255,255,0.16);"><div class="hp-bar-fill" style="width:40%;"></div></div>
              <p>Blocks a ₹500 purchase attempt automatically!</p>
            </div>
          </div>`;
      }
      return `
        <div style="display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;">
          <div class="v-tri">
            <div class="v-card is-gold v-pop-1"><h5>Step 1</h5><p>Tell Parent Right Away</p></div>
            <div class="v-card is-safe v-pop-2"><h5>Step 2</h5><p>Freeze Card in App</p></div>
            <div class="v-card is-gold v-pop-3"><h5>Step 3</h5><p>Check SMS Alerts</p></div>
          </div>
          <button type="button" class="v-cta-btn" id="video-complete-cta">Start Emergency Drill</button>
        </div>`;
    }
    return '';
  }

  function renderStoryPhase(s) {
    const st = s.phases.story;
    const scenes = Array.isArray(st.scenes) ? st.scenes : [];
    if (!scenes.length) return '';
    const idx = Math.min(Math.max(0, Number(activityState.storySceneIdx || 0)), scenes.length - 1);
    const sc = scenes[idx];
    const pct = ((idx + 1) / scenes.length) * 100;

    return `
      <div class="v16x9-shell">
        <div class="v16x9-stage">
          <div class="v16x9-topbar">
            <span class="v16x9-time">${sc.time || ''} · Scene ${idx + 1}/${scenes.length}</span>
            <h3 class="v16x9-scene-title">${sc.title || st.heading}</h3>
          </div>
          <div class="v16x9-canvas">
            ${renderStorySceneVisual(s.id, idx)}
          </div>
          ${videoSubtitles ? `<div class="v16x9-caption">${sc.caption || sc.text || ''}</div>` : ''}
        </div>
        <div class="video-progress-rail">
          <div class="video-progress-bar" style="width:${pct}%;"></div>
        </div>
        <div class="video-controls">
          <div class="video-ctrl-group">
            <button type="button" class="video-ctrl-btn is-play" id="video-play-toggle">${videoPlaying ? '❚❚ Pause' : '▶ Play'}</button>
            <button type="button" class="video-ctrl-btn" id="video-replay-btn">↻ Replay</button>
            <button type="button" class="video-ctrl-btn" id="video-prev-scene" ${idx === 0 ? 'disabled' : ''}>Prev</button>
            <button type="button" class="video-ctrl-btn" id="video-next-scene" ${idx === scenes.length - 1 ? 'disabled' : ''}>Next</button>
            <button type="button" class="video-ctrl-btn" id="video-cc-toggle">${videoSubtitles ? 'CC On' : 'CC Off'}</button>
          </div>
          <div class="video-dots" aria-label="Scene timeline">
            ${scenes.map((sceneObj, di) => `<button type="button" class="video-dot ${di === idx ? 'is-active' : di < idx ? 'is-done' : ''}" data-scene-idx="${di}" title="${sceneObj.time || ''}"></button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function bindStoryEvents(s) {
    const scenes = s.phases.story?.scenes || [];
    if (!scenes.length) return;
    stopVideoTimer();

    const goToScene = (targetIdx) => {
      const clamped = Math.min(Math.max(0, targetIdx), scenes.length - 1);
      activityState.storySceneIdx = clamped;
      saveCurrentMidProgress();
      renderPlayerPhase();
    };

    document.getElementById('video-prev-scene')?.addEventListener('click', () => {
      videoPlaying = false;
      goToScene((Number(activityState.storySceneIdx) || 0) - 1);
    });

    document.getElementById('video-next-scene')?.addEventListener('click', () => {
      goToScene((Number(activityState.storySceneIdx) || 0) + 1);
    });

    document.getElementById('video-replay-btn')?.addEventListener('click', () => {
      videoPlaying = true;
      goToScene(0);
    });

    document.getElementById('video-cc-toggle')?.addEventListener('click', () => {
      videoSubtitles = !videoSubtitles;
      renderPlayerPhase();
    });

    document.getElementById('video-play-toggle')?.addEventListener('click', () => {
      videoPlaying = !videoPlaying;
      renderPlayerPhase();
    });

    document.getElementById('video-complete-cta')?.addEventListener('click', () => {
      window.KOSHIFY_ON_VIDEO_COMPLETE(s.id);
    });

    playerBody.querySelectorAll('.video-dot[data-scene-idx]').forEach((dot) => {
      dot.addEventListener('click', () => {
        goToScene(Number(dot.dataset.sceneIdx));
      });
    });

    playerBody.querySelectorAll('[data-s2-calc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activityState.s2CalcBal = Number(btn.dataset.s2Calc);
        videoPlaying = false;
        renderPlayerPhase();
      });
    });

    playerBody.querySelectorAll('[data-s3-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activityState.s3StoryAns = Number(btn.dataset.s3Chip);
        videoPlaying = false;
        renderPlayerPhase();
      });
    });

    if (videoPlaying) {
      const cur = Number(activityState.storySceneIdx) || 0;
      const waitMs = Number(scenes[cur]?.durationMs || 20000);
      videoTimer = setTimeout(() => {
        if (!activeSession || activePhase !== 'story' || !videoPlaying) return;
        if (cur < scenes.length - 1) {
          activityState.storySceneIdx = cur + 1;
          renderPlayerPhase();
        } else {
          window.KOSHIFY_ON_VIDEO_COMPLETE(s.id);
        }
      }, waitMs);
    }
  }

  function renderActivityPhase(s) {
    const act = s.phases.activity;
    if (act.type === 'safe-risky-poll') {
      const idx = activityState.pollIdx || 0;
      const item = act.scenarios[idx];
      if (!item) {
        return `
          <h3 class="phase-heading">${act.heading}</h3>
          <div class="story-takeaway">All 5 scenarios done! Tap Next for the Quick Check.</div>
        `;
      }
      const visual = item.imgType === 'coin'
        ? `<img src="${item.img}" class="coin-img" alt="Coin" />`
        : renderNote(item.img);
      return `
        <h3 class="phase-heading">${act.heading} (${idx + 1}/${act.scenarios.length})</h3>
        <p class="phase-desc">${act.instruction}</p>
        <div class="poll-card">
          <div class="poll-visual">${visual}</div>
          <div class="poll-label">${item.label}</div>
          <div class="poll-actions">
            <button type="button" class="choice-btn" data-poll-choice="safe">👍 Safe</button>
            <button type="button" class="choice-btn" data-poll-choice="risky">👎 Risky</button>
          </div>
          <div class="inline-feedback" id="act-feedback"></div>
        </div>
      `;
    }
    if (act.type === 'spot-penalty') {
      const solved = activityState.solvedAccs || {};
      const allSolved = Object.keys(solved).length >= act.accounts.length;
      return `
        <h3 class="phase-heading">${act.heading}</h3>
        <p class="phase-desc">${act.instruction}</p>
        <div class="penalty-grid">
          ${act.accounts.map((acc) => {
            const isSolved = Boolean(solved[acc.id]);
            return `
            <div class="penalty-card" data-acc-id="${acc.id}">
              <div class="penalty-name">${acc.name}</div>
              <div class="penalty-bal">₹${acc.balance}</div>
              <div class="penalty-opts">
                ${acc.options.map((opt) => `<button type="button" class="choice-btn ${isSolved && opt === 0 ? 'is-right' : ''}" data-penalty-acc="${acc.id}" data-penalty-val="${opt}">₹${opt}</button>`).join('')}
              </div>
              <div class="inline-feedback" data-penalty-fb="${acc.id}">${isSolved ? 'Correct! ₹0 fine.' : ''}</div>
            </div>
          `;
          }).join('')}
        </div>
        <div class="story-takeaway" id="penalty-summary" ${allSolved ? '' : 'hidden'}>${act.takeaway}</div>
      `;
    }
    if (act.type === 'passbook-detective') {
      const solved = Boolean(activityState.passbookSolved);
      return `
        <h3 class="phase-heading">${act.heading}</h3>
        <p class="phase-desc">${act.instruction}</p>
        <table class="passbook-table">
          <thead><tr><th>Date</th><th>Details</th><th>Money In (+)</th><th>Money Out (−)</th><th>Balance</th></tr></thead>
          <tbody>
            ${act.rows.map((r) => `
              <tr>
                <td>${r.date}</td>
                <td>${r.details}</td>
                <td class="num-in">${r.moneyIn ? `+₹${r.moneyIn}` : '—'}</td>
                <td class="num-out">${r.moneyOut ? `−₹${r.moneyOut}` : '—'}</td>
                <td class="num-bal" id="${r.balance === null ? 'missing-bal-cell' : ''}">${r.balance === null ? (solved ? `₹${act.correctBalance}` : '₹ ?') : `₹${r.balance}`}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="poll-actions" style="margin-top:16px;flex-wrap:wrap;">
          ${act.options.map((opt) => `<button type="button" class="choice-btn ${solved && opt === act.correctBalance ? 'is-right' : ''}" data-bal-opt="${opt}">₹${opt}</button>`).join('')}
        </div>
        <div class="inline-feedback" id="act-feedback" style="text-align:center;">${solved ? 'Solved! ₹450 − ₹50 = ₹400.' : ''}</div>
      `;
    }
    if (act.type === 'payment-picker') {
      const idx = activityState.payIdx || 0;
      const sc = act.scenarios[idx];
      if (!sc) {
        return `
          <h3 class="phase-heading">${act.heading}</h3>
          <div class="story-takeaway">All 4 scenarios done! Tap Next for the Quick Check.</div>
        `;
      }
      return `
        <h3 class="phase-heading">${act.heading} (${idx + 1}/${act.scenarios.length})</h3>
        <p class="phase-desc">${act.instruction}</p>
        <div class="poll-card">
          ${sc.img ? `<div class="poll-visual"><img src="${sc.img}" class="coin-img" alt="₹20 coin" /></div>` : ''}
          <div class="poll-label">${sc.text}</div>
          <div class="poll-actions" style="flex-wrap:wrap;">
            ${act.tools.map((t) => `<button type="button" class="choice-btn" data-pay-choice="${t.id}">${t.label}</button>`).join('')}
          </div>
          <div class="inline-feedback" id="act-feedback"></div>
        </div>
      `;
    }
    if (act.type === 'emergency-drill') {
      const picked = activityState.drillPicked || [];
      return `
        <h3 class="phase-heading">${act.heading}</h3>
        <p class="phase-desc">${act.scenario} ${act.instruction}</p>
        <div class="drill-steps">
          ${act.steps.map((st) => {
            const pos = picked.indexOf(st.id);
            return `
              <button type="button" class="drill-btn ${pos >= 0 ? 'is-picked' : ''}" data-drill-id="${st.id}">
                <span class="drill-num">${pos >= 0 ? pos + 1 : '?'}</span>
                <span>${st.text}</span>
              </button>
            `;
          }).join('')}
        </div>
        <div class="inline-feedback" id="act-feedback" style="text-align:center;"></div>
      `;
    }
    return '';
  }

  function bindActivityEvents(s) {
    const act = s.phases.activity;
    if (act.type === 'safe-risky-poll') {
      const idx = activityState.pollIdx || 0;
      const item = act.scenarios[idx];
      if (!item) return;
      playerBody.querySelectorAll('[data-poll-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ok = btn.dataset.pollChoice === item.answer;
          btn.classList.add(ok ? 'is-right' : 'is-wrong');
          const fb = document.getElementById('act-feedback');
          if (fb) {
            fb.textContent = ok ? `Correct! ${item.explain}` : `Not quite — ${item.explain}`;
            fb.classList.toggle('is-error', !ok);
          }
          setTimeout(() => {
            activityState.pollIdx = idx + 1;
            saveCurrentMidProgress();
            renderPlayerPhase();
          }, 950);
        });
      });
    }
    if (act.type === 'spot-penalty') {
      const solved = activityState.solvedAccs || {};
      playerBody.querySelectorAll('[data-penalty-acc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const accId = btn.dataset.penaltyAcc;
          const val = Number(btn.dataset.penaltyVal);
          const ok = val === 0;
          btn.classList.add(ok ? 'is-right' : 'is-wrong');
          const fb = playerBody.querySelector(`[data-penalty-fb="${accId}"]`);
          if (fb) {
            fb.textContent = ok ? 'Correct! ₹0 fine.' : 'Try again — it is zero-balance!';
            fb.classList.toggle('is-error', !ok);
          }
          if (ok) {
            solved[accId] = true;
            activityState.solvedAccs = solved;
            saveCurrentMidProgress();
            if (Object.keys(solved).length >= act.accounts.length) {
              const sum = document.getElementById('penalty-summary');
              if (sum) sum.hidden = false;
            }
          }
        });
      });
    }
    if (act.type === 'passbook-detective') {
      playerBody.querySelectorAll('[data-bal-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = Number(btn.dataset.balOpt);
          const ok = val === act.correctBalance;
          btn.classList.add(ok ? 'is-right' : 'is-wrong');
          const fb = document.getElementById('act-feedback');
          const cell = document.getElementById('missing-bal-cell');
          if (ok && cell) {
            cell.textContent = `₹${act.correctBalance}`;
            activityState.passbookSolved = true;
            saveCurrentMidProgress();
          }
          if (fb) {
            fb.textContent = ok ? 'Solved! ₹450 − ₹50 = ₹400.' : 'Check the row above: ₹450 − ₹50 = ?';
            fb.classList.toggle('is-error', !ok);
          }
        });
      });
    }
    if (act.type === 'payment-picker') {
      const idx = activityState.payIdx || 0;
      const sc = act.scenarios[idx];
      if (!sc) return;
      playerBody.querySelectorAll('[data-pay-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ok = btn.dataset.payChoice === sc.answer;
          btn.classList.add(ok ? 'is-right' : 'is-wrong');
          const fb = document.getElementById('act-feedback');
          if (fb) {
            fb.textContent = ok ? `Right! ${sc.explain}` : `Better choice: ${sc.answer}. ${sc.explain}`;
            fb.classList.toggle('is-error', !ok);
          }
          setTimeout(() => {
            activityState.payIdx = idx + 1;
            saveCurrentMidProgress();
            renderPlayerPhase();
          }, 1100);
        });
      });
    }
    if (act.type === 'emergency-drill') {
      playerBody.querySelectorAll('[data-drill-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.drillId);
          const picked = activityState.drillPicked || [];
          const nextExpected = act.correctOrder[picked.length];
          const fb = document.getElementById('act-feedback');
          if (picked.includes(id)) return;
          if (id === nextExpected) {
            picked.push(id);
            activityState.drillPicked = picked;
            saveCurrentMidProgress();
            renderPlayerPhase();
            if (picked.length === act.correctOrder.length) {
              const fb2 = document.getElementById('act-feedback');
              if (fb2) fb2.textContent = 'Great drill! Tell parent → Freeze Card → Check SMS alerts.';
            }
          } else if (fb) {
            fb.textContent = 'Try another step first!';
            fb.classList.add('is-error');
          }
        });
      });
    }
  }

  function renderQuizPhase(s) {
    const qz = s.phases.quiz;
    const answeredAll = Object.keys(quizAnswers).length === qz.questions.length;
    let score = 0;
    if (answeredAll) {
      qz.questions.forEach((q, qi) => {
        if (quizAnswers[qi] === q.correct) score += 1;
      });
    }
    return `
      <h3 class="phase-heading">${qz.heading}</h3>
      <p class="phase-desc">Answer all ${qz.questions.length} questions to earn stars.</p>
      <div class="quiz-list">
        ${qz.questions.map((q, qi) => `
          <div class="quiz-card">
            <div class="quiz-q">${qi + 1}. ${q.q}</div>
            ${q.visual ? `<img src="${q.visual}" class="coin-img" alt="Coin" style="width:56px;height:56px;margin-bottom:10px;" />` : ''}
            <div class="quiz-opts">
              ${q.options.map((opt, oi) => {
                const picked = quizAnswers[qi];
                let cls = '';
                if (picked !== undefined) {
                  if (oi === q.correct) cls = 'is-right';
                  else if (oi === picked) cls = 'is-wrong';
                }
                return `<button type="button" class="quiz-opt ${cls}" data-qi="${qi}" data-oi="${oi}">${opt}</button>`;
              }).join('')}
            </div>
            ${quizAnswers[qi] !== undefined ? `<div class="inline-feedback ${quizAnswers[qi] === q.correct ? '' : 'is-error'}">${q.explain}</div>` : ''}
          </div>
        `).join('')}
      </div>
      ${answeredAll ? `
        <div class="quiz-result-box">
          <div class="quiz-stars">${'★'.repeat(Math.max(1, score))}${'☆'.repeat(3 - Math.max(1, score))}</div>
          <strong>${score} / ${qz.questions.length} Correct — Session Complete!</strong>
        </div>
      ` : ''}
    `;
  }

  function bindQuizEvents(s) {
    const qz = s.phases.quiz;
    playerBody.querySelectorAll('[data-qi]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qi = Number(btn.dataset.qi);
        const oi = Number(btn.dataset.oi);
        if (quizAnswers[qi] !== undefined) return;
        quizAnswers[qi] = oi;
        if (Object.keys(quizAnswers).length === qz.questions.length) {
          let score = 0;
          qz.questions.forEach((q, idx) => {
            if (quizAnswers[idx] === q.correct) score += 1;
          });
          saveSessionCompletion(s.id, Math.max(1, score));
        } else {
          saveCurrentMidProgress();
        }
        renderPlayerPhase();
      });
    });
  }

  phaseSteps.forEach((btn) => {
    btn.addEventListener('click', () => setPhase(btn.dataset.phase));
  });

  playerPrevBtn?.addEventListener('click', () => {
    const idx = PHASE_ORDER.indexOf(activePhase);
    if (idx > 0) setPhase(PHASE_ORDER[idx - 1]);
  });

  playerNextBtn?.addEventListener('click', () => {
    const idx = PHASE_ORDER.indexOf(activePhase);
    if (idx < PHASE_ORDER.length - 1) setPhase(PHASE_ORDER[idx + 1]);
    else closeSessionPlayer();
  });

  playerCloseBtn?.addEventListener('click', closeSessionPlayer);
  playerModal?.addEventListener('click', (e) => {
    if (e.target === playerModal) closeSessionPlayer();
  });

  renderCurriculum();

  // Collapse / Expand Toggle
  function setCollapsed(collapsed) {
    sidebar.classList.toggle('is-collapsed', collapsed);
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    toggleBtn.setAttribute('aria-label', collapsed ? 'Expand navigation panel' : 'Collapse navigation panel');
    toggleBtn.setAttribute('title', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    try {
      sessionStorage.setItem('koshify_sb_collapsed', collapsed ? '1' : '0');
    } catch (_) {}
  }

  toggleBtn.addEventListener('click', () => {
    setCollapsed(!sidebar.classList.contains('is-collapsed'));
  });

  // Restore sidebar state within tab session
  try {
    if (sessionStorage.getItem('koshify_sb_collapsed') === '1') {
      setCollapsed(true);
    }
  } catch (_) {}

  navItems.forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  });

  logoutBtn?.addEventListener('click', logoutSession);
  lockoutLogoutBtn?.addEventListener('click', logoutSession);
  window.addEventListener('beforeunload', () => {
    syncHeartbeat(true, true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (Date.now() - lastHeartbeatSentMs >= 5000) syncHeartbeat(false, true);
    } else {
      advanceFromWallClock();
    }
  });

  // Position sliding pill & paint initial Dashboard cleanly on load
  const initialActive = navItems.find((b) => b.classList.contains('is-active')) || navItems[0];
  moveActivePill(initialActive);
  renderDashboard(true);
  renderProfile(false);
  window.addEventListener('resize', () => {
    const cur = navItems.find((b) => b.classList.contains('is-active'));
    if (cur) moveActivePill(cur);
  }, { passive: true });
})();
