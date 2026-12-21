(() => {
  'use strict';

  const sidebar = document.getElementById('student-sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle');
  const navItems = Array.from(document.querySelectorAll('.nav-item[data-tab]'));
  const activePill = document.getElementById('nav-active-pill');
  const stageTitle = document.getElementById('stage-title');
  const stagePlaceholder = document.getElementById('stage-placeholder');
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
  let secondsUsedToday = 0;
  let baseSecondsAtAnchor = 0;
  let anchorWallMs = 0;
  let timerFrozen = false;
  let timerWorker = null;
  let timerTickHandle = null;
  let isLockedOut = false;

  function resetAnchor(sec) {
    baseSecondsAtAnchor = sec;
    anchorWallMs = Date.now();
  }

  function advanceFromWallClock() {
    if (timerFrozen || isLockedOut || !anchorWallMs) return;
    const elapsed = Math.floor((Date.now() - anchorWallMs) / 1000);
    if (elapsed <= 0) return;
    secondsUsedToday = Math.min(DAILY_MAX_SECONDS, baseSecondsAtAnchor + elapsed);
    renderTimerUI();
    syncHeartbeat();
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

  async function syncHeartbeat(isOffline = false) {
    const user = window.auth?.currentUser;
    const sid = window.CURRENT_AUTH?.studentId;
    if (!user || !sid) return;
    try {
      const token = await user.getIdToken();
      await fetch('/api/student-save-progress', {
        method: 'POST',
        keepalive: isOffline,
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

      document.body.classList.remove('is-verifying');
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
              renderTimerUI();
              startTimerLoops();
            },
            () => {}
          );
      }
    } catch (_) {
      window.location.replace('login.html');
    }
  });

  const TAB_TITLES = {
    dashboard: 'Dashboard',
    curriculum: 'Curriculum',
    koshai: 'Kosh AI',
    profile: 'Your Profile'
  };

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

    if (stageTitle && TAB_TITLES[tab]) {
      stageTitle.textContent = TAB_TITLES[tab];
      if (stagePlaceholder) {
        stagePlaceholder.style.animation = 'none';
        void stagePlaceholder.offsetHeight;
        stagePlaceholder.style.animation = '';
      }
    }
  }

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
    syncHeartbeat(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) advanceFromWallClock();
  });

  // Position sliding pill cleanly on initial load & resize
  const initialActive = navItems.find((b) => b.classList.contains('is-active')) || navItems[0];
  moveActivePill(initialActive);
  window.addEventListener('resize', () => {
    const cur = navItems.find((b) => b.classList.contains('is-active'));
    if (cur) moveActivePill(cur);
  }, { passive: true });
})();
