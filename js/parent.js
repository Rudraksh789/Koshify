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

  let activeStudentUnsub = null;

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
    if (tab === 'koshai-logs') window.KoshifyParentKoshAI?.onTabOpen();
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

      // Subscribe live to the linked child's Firestore document for upcoming tabs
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
            },
            () => {}
          );
      }
    } catch (_) {
      window.location.replace('login.html');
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
  window.addEventListener('resize', () => {
    const cur = navItems.find((b) => b.classList.contains('is-active'));
    if (cur) moveActivePill(cur);
  }, { passive: true });
})();
