(() => {
  'use strict';

  const sidebar = document.getElementById('student-sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle');
  const navItems = Array.from(document.querySelectorAll('.nav-item[data-tab]'));
  const activePill = document.getElementById('nav-active-pill');
  const stageTitle = document.getElementById('stage-title');
  const stagePlaceholder = document.getElementById('stage-placeholder');
  const logoutBtn = document.getElementById('btn-student-logout');
  const lockoutModal = document.getElementById('multi-device-lockout-modal');
  const lockoutLogoutBtn = document.getElementById('btn-lockout-logout');

  if (!sidebar || !toggleBtn) return;

  // ================= AUTH GUARD & TAB-ISOLATED SESSION LOCK =================
  let activeStudentUnsub = null;

  function getClientSessionId() {
    const key = 'koshify_client_session_id';
    try {
      let sid = sessionStorage.getItem(key);
      if (!sid) {
        sid = `web_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem(key, sid);
      }
      return sid;
    } catch (_) {
      return `web_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    }
  }

  function evaluateConcurrentSessions(studentData) {
    const activeSessions = studentData?.progress?.activeSessions;
    if (!activeSessions || typeof activeSessions !== 'object') return;
    const mySid = getClientSessionId();
    const now = Date.now();
    const hasOtherActive = Object.entries(activeSessions).some(([sid, info]) => {
      if (sid === mySid || !info) return false;
      const lastSeen = Number(info.lastSeen || info.updatedAt || 0);
      return lastSeen > 0 && now - lastSeen < 120000;
    });
    if (lockoutModal) lockoutModal.hidden = !hasOtherActive;
  }

  async function logoutSession() {
    if (typeof activeStudentUnsub === 'function') {
      try { activeStudentUnsub(); } catch (_) {}
      activeStudentUnsub = null;
    }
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
              evaluateConcurrentSessions(data);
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

  // Position sliding pill cleanly on initial load & resize
  const initialActive = navItems.find((b) => b.classList.contains('is-active')) || navItems[0];
  moveActivePill(initialActive);
  window.addEventListener('resize', () => {
    const cur = navItems.find((b) => b.classList.contains('is-active'));
    if (cur) moveActivePill(cur);
  }, { passive: true });
})();
