(() => {
  'use strict';

  const sidebar = document.getElementById('student-sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle');
  const navItems = Array.from(document.querySelectorAll('.nav-item[data-tab]'));
  const activePill = document.getElementById('nav-active-pill');
  const stageTitle = document.getElementById('stage-title');
  const stagePlaceholder = document.getElementById('stage-placeholder');
  const logoutBtn = document.getElementById('btn-student-logout');

  if (!sidebar || !toggleBtn) return;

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

  logoutBtn?.addEventListener('click', () => {
    window.location.href = 'login.html';
  });

  // Position sliding pill cleanly on initial load & resize
  const initialActive = navItems.find((b) => b.classList.contains('is-active')) || navItems[0];
  moveActivePill(initialActive);
  window.addEventListener('resize', () => {
    const cur = navItems.find((b) => b.classList.contains('is-active'));
    if (cur) moveActivePill(cur);
  }, { passive: true });
})();
