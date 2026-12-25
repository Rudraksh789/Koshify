(() => {
  'use strict';

  const AVATAR_VIDEO = '/Assets/KoshAI/avatar.mp4';
  const AVATAR_POSTER = '/Assets/KoshAI/avatar.png';
  const MAX_SAVED_CHATS = 10;
  const DAILY_MSG_LIMIT = 10;
  const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
  const HOLD_DELETE_MS = 1200;
  const LIMIT_REACHED_MSG = 'Storage limit reached (10/10 chats). Delete past conversations to start a new one.';
  const PAPERCLIP_SVG = `<svg class="kai-paperclip" viewBox="0 0 14 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 11v19.5a3.5 3.5 0 0 1-7 0V7a2.5 2.5 0 0 1 5 0v19a1.5 1.5 0 0 1-3 0V12"/></svg>`;
  const STACK_ROTATIONS = [-2.5, 3.2, -4.5, 4.8, -1.8];
  const STAGE_BASE_WIDTH = 420;
  const STAGE_BASE_HEIGHT = 390;

  // Exact slot table (1-indexed: slot 1 = newest, frontmost; z-index = 11 - slot)
  const SLOT_LAYOUT = {
    1: { left: 150, top: 180, width: 235, height: 195, rot: 3 },
    2: { left: 12, top: 135, width: 215, height: 195, rot: -5 },
    3: { left: 165, top: 45, width: 230, height: 160, rot: 3 },
    4: { left: 25, top: 15, width: 210, height: 170, rot: -4 },
    5: { left: 215, top: 25, width: 185, height: 210, rot: 4 },
    6: { left: 8, top: 45, width: 200, height: 230, rot: -2 },
    7: { left: 205, top: 95, width: 205, height: 230, rot: -3 },
    8: { left: 18, top: 100, width: 200, height: 240, rot: 3 },
    9: { left: 120, top: 8, width: 200, height: 220, rot: -1 },
    10: { left: 130, top: 120, width: 250, height: 235, rot: 1 }
  };

  // Exact blank card colours by slot
  const BLANK_COLORS = {
    1: '#F5ECD3',
    2: '#E6EAF0',
    3: '#F3F1EC',
    4: '#EFE6D2',
    5: '#F5ECD3',
    6: '#E5EFE6',
    7: '#EFE6D2',
    8: '#E6EAF0',
    9: '#F6E6DA',
    10: '#F3F1EC'
  };

  function getUserDisplayName() {
    const s = window.CURRENT_STUDENT;
    const raw = s && (s.fullName || s.studentName || s.name);
    return raw ? String(raw).trim() : 'You';
  }

  function getCardTitleText(chat) {
    if (chat?.title && String(chat.title).trim()) return String(chat.title).trim();
    const msgs = Array.isArray(chat?.messages) ? chat.messages : [];
    const firstUser = msgs.find((m) => m && m.role === 'user' && String(m.text || '').trim());
    if (firstUser) return String(firstUser.text).replace(/\s+/g, ' ').trim();
    return 'Untitled';
  }

  function computeSlotGeometry(slot) {
    const base = SLOT_LAYOUT[slot];
    return {
      left: base.left,
      top: base.top,
      width: base.width,
      height: base.height,
      rot: base.rot,
      zIndex: 11 - slot
    };
  }

  function updateStageScale(stageHeight = STAGE_BASE_HEIGHT) {
    if (!stackStageEl || !stackDeckEl) return;
    const scaler = stackDeckEl.parentElement;
    const availW = Math.max(240, stackStageEl.clientWidth - 20);
    const scale = Math.min(1.16, availW / STAGE_BASE_WIDTH);
    stackDeckEl.style.width = `${STAGE_BASE_WIDTH}px`;
    stackDeckEl.style.height = `${stageHeight}px`;
    stackDeckEl.style.transform = `scale(${scale})`;
    if (scaler && scaler.classList.contains('kai-stack-scaler')) {
      scaler.style.width = `${Math.round(STAGE_BASE_WIDTH * scale)}px`;
      scaler.style.height = `${Math.round(stageHeight * scale)}px`;
    }
  }

  const ALLOWED_ASSETS = new Set([
    '/Assets/Notes/10.avif',
    '/Assets/Notes/20.jpeg',
    '/Assets/Notes/50.avif',
    '/Assets/Notes/100.webp',
    '/Assets/Notes/200.avif',
    '/Assets/Notes/500.avif',
    '/Assets/Coins/1.jpeg',
    '/Assets/Coins/2.jpeg',
    '/Assets/Coins/5.jpeg',
    '/Assets/Coins/10.jpeg',
    '/Assets/Coins/20.avif',
    '/koshify-sessions/assets/icons/bank-vault.svg',
    '/koshify-sessions/assets/icons/card.svg',
    '/koshify-sessions/assets/icons/passbook.svg',
    '/koshify-sessions/assets/icons/piggy-bank.svg',
    '/koshify-sessions/assets/icons/qr-code.svg',
    '/koshify-sessions/assets/icons/rupee-transfer.svg',
    '/koshify-sessions/assets/icons/rupee.svg',
    '/koshify-sessions/assets/icons/scam-alert.svg',
    '/koshify-sessions/assets/icons/science-kit.svg',
    '/koshify-sessions/assets/icons/shield.svg',
    '/koshify-sessions/assets/icons/upi.svg'
  ]);

  const WELCOME_MESSAGE = {
    role: 'assistant',
    text: "Hi! I'm Kosh AI, your Class 6 financial literacy mentor. Ask me anything about your completed Koshify sessions — banking, simple interest, budgeting, smart shopping, UPI & cyber safety, or mini-businesses!",
    visual: null,
    timestamp: Date.now()
  };

  let studentId = null;
  let getCompletedSessionsFn = () => [];
  let chats = [];
  let activeChatId = null;
  let activeMessages = [WELCOME_MESSAGE];
  let stackOffset = 0;
  let isCycling = false;
  let isEntrancePlaying = false;
  let isSending = false;
  let isGridOpen = false;
  let isAnimating = false;
  let mounted = false;

  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // DOM refs
  let stackCountEl;
  let stackStageEl;
  let stackDeckEl;
  let stackNavEl;
  let stackPrevBtnEl;
  let stackNextBtnEl;
  let chatPanelEl;
  let chatTitleChipEl;
  let messagesEl;
  let inputEl;
  let inputBarEl;
  let limitBarEl;
  let sendBtnEl;
  let msgCountToday = 0;
  let lastCheckedMsgDay = '';

  function getTodayDateKeyIST() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function getMsgLimitCacheKey() {
    return studentId ? `koshMsgLimit_${studentId}` : null;
  }

  function saveLocalMsgLimit(count, dateKey) {
    const key = getMsgLimitCacheKey();
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({ count, dateKey }));
    } catch (_) {}
  }

  function syncDailyMsgLimitFromState() {
    const today = getTodayDateKeyIST();
    lastCheckedMsgDay = today;
    const prog = window.CURRENT_STUDENT?.progress || {};
    let count = 0;
    if (prog.koshMsgDateKey === today) {
      count = Math.max(0, Number(prog.koshMsgCountToday || 0));
    } else {
      const key = getMsgLimitCacheKey();
      if (key) {
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || 'null');
          if (parsed && parsed.dateKey === today) {
            count = Math.max(0, Number(parsed.count || 0));
          }
        } catch (_) {}
      }
    }
    msgCountToday = count;
    renderDailyMsgLimitUI();
  }

  function renderDailyMsgLimitUI() {
    const today = getTodayDateKeyIST();
    if (lastCheckedMsgDay && lastCheckedMsgDay !== today) {
      lastCheckedMsgDay = today;
      msgCountToday = 0;
      saveLocalMsgLimit(0, today);
    }
    const reached = msgCountToday >= DAILY_MSG_LIMIT;
    if (inputBarEl) inputBarEl.hidden = reached;
    if (limitBarEl) limitBarEl.hidden = !reached;
    if (reached) {
      clearPendingAttachment();
      if (sendBtnEl) sendBtnEl.disabled = true;
    } else if (!isSending && sendBtnEl) {
      sendBtnEl.disabled = false;
    }
  }

  // Automatically reset 10-message daily limit at 12:00 AM IST alongside timer & session limit
  setInterval(() => {
    const nowDay = getTodayDateKeyIST();
    if (lastCheckedMsgDay && nowDay !== lastCheckedMsgDay) {
      lastCheckedMsgDay = nowDay;
      msgCountToday = 0;
      saveLocalMsgLimit(0, nowDay);
      renderDailyMsgLimitUI();
    }
  }, 30000);
  let fileInputEl;
  let attachBtnEl;
  let attachPreviewEl;
  let attachImgEl;
  let attachRemoveBtnEl;
  let attachMetaEl;
  let pendingAttachment = null; // { dataUrl, mimeType, base64 }
  let viewAllBtnEl;
  let newChatBtnEl;
  let gridOverlayEl;
  let gridCardsEl;
  let gridCloseBtnEl;
  let deleteAllBtnEl;
  let lightboxEl;
  let lightboxImgEl;
  let lightboxCapEl;
  let lightboxCloseBtnEl;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatShortDate(ts) {
    try {
      const d = ts && typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts || Date.now());
      return new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      }).format(d);
    } catch (_) {
      return 'Just now';
    }
  }

  function toMillis(ts) {
    if (!ts) return 0;
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts === 'number') return ts;
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function makeChatTitle(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 'New Chat';
    const words = clean.split(' ').slice(0, 6).join(' ');
    return words.length > 38 ? `${words.slice(0, 35)}...` : words;
  }

  function getLocalCacheKey() {
    return studentId ? `koshChats_${studentId}` : null;
  }

  function readLocalChats() {
    const key = getLocalCacheKey();
    if (!key) return [];
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.error('[Kosh AI Save]', 'localStorage read error:', err);
      return [];
    }
  }

  function writeLocalChats(list) {
    const key = getLocalCacheKey();
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch (_) {
      // Quota exceeded (likely base64 images) — strip image URLs in localStorage cache only
      try {
        const slim = list.map((c) => ({
          ...c,
          messages: (c.messages || []).map((m) => {
            const copy = { ...m };
            if (copy.imageDataUrl) copy.imageDataUrl = '';
            if (copy?.visual?.type === 'image') copy.visual = { ...copy.visual, url: '' };
            return copy;
          })
        }));
        localStorage.setItem(key, JSON.stringify(slim));
      } catch (err) {
        console.error('[Kosh AI Save]', 'localStorage quota error:', err);
      }
    }
  }

  function compressImageDataUrl(dataUrl, maxWidth = 760, quality = 0.78) {
    return new Promise((resolve) => {
      if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
        return resolve(dataUrl || '');
      }
      if (dataUrl.length < 180000) return resolve(dataUrl);
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxWidth / Math.max(1, img.width));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch (_) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function avatarVideoHtml(cls = 'kai-avatar-video') {
    return `<video class="${cls}" src="${AVATAR_VIDEO}" poster="${AVATAR_POSTER}" autoplay loop muted playsinline aria-hidden="true"></video>`;
  }

  const ZOOM_BADGE_HTML = `<span class="kai-zoom-badge" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg></span>`;

  let activeDynamicLightbox = null;
  let activeThumbEl = null;
  let lightboxClosing = false;
  let prevBodyOverflow = '';

  function openLightbox(src, caption, sourceEl = null) {
    if (!src) return;
    if (activeDynamicLightbox) {
      activeDynamicLightbox.remove();
      activeDynamicLightbox = null;
    }
    lightboxClosing = false;
    const imgThumb = sourceEl ? (sourceEl.querySelector?.('img') || sourceEl) : null;
    activeThumbEl = imgThumb;

    prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const overlay = document.createElement('div');
    overlay.className = 'kai-lightbox-dynamic';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', caption || 'Expanded image preview');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'kai-lightbox-close-dyn';
    closeBtn.setAttribute('aria-label', 'Close image preview');
    closeBtn.innerHTML = '&times;';

    const bigImg = document.createElement('img');
    bigImg.className = 'kai-lightbox-flip-img';
    bigImg.src = src;
    bigImg.alt = caption || 'Expanded image';

    overlay.appendChild(closeBtn);
    overlay.appendChild(bigImg);

    if (caption) {
      const capEl = document.createElement('div');
      capEl.className = 'kai-lightbox-cap-dyn';
      capEl.textContent = caption;
      overlay.appendChild(capEl);
    }

    const handleClose = (e) => {
      if (e) e.stopPropagation();
      closeLightbox();
    };
    overlay.addEventListener('click', handleClose);
    closeBtn.addEventListener('click', handleClose);
    bigImg.addEventListener('click', handleClose);

    document.body.appendChild(overlay);
    activeDynamicLightbox = overlay;

    if (prefersReducedMotion() || !imgThumb || typeof imgThumb.getBoundingClientRect !== 'function') {
      requestAnimationFrame(() => overlay.classList.add('is-open'));
      return;
    }

    const startRect = imgThumb.getBoundingClientRect();
    const targetRect = bigImg.getBoundingClientRect();

    if (startRect.width > 0 && startRect.height > 0 && targetRect.width > 0 && targetRect.height > 0) {
      const dx = startRect.left + startRect.width / 2 - (targetRect.left + targetRect.width / 2);
      const dy = startRect.top + startRect.height / 2 - (targetRect.top + targetRect.height / 2);
      const sx = startRect.width / targetRect.width;
      const sy = startRect.height / targetRect.height;

      bigImg.style.transition = 'none';
      bigImg.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      bigImg.style.borderRadius = '10px';

      void bigImg.offsetWidth;

      requestAnimationFrame(() => {
        overlay.classList.add('is-open');
        bigImg.style.transition = 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 420ms ease';
        bigImg.style.transform = 'translate3d(0, 0, 0) scale(1)';
        bigImg.style.borderRadius = '16px';
      });
    } else {
      requestAnimationFrame(() => overlay.classList.add('is-open'));
    }
  }

  function closeLightbox() {
    if (lightboxClosing) return;
    if (!activeDynamicLightbox) {
      if (lightboxEl && !lightboxEl.hidden) {
        lightboxEl.hidden = true;
        if (lightboxImgEl) lightboxImgEl.src = '';
      }
      return;
    }

    lightboxClosing = true;
    const overlay = activeDynamicLightbox;
    const bigImg = overlay.querySelector('.kai-lightbox-flip-img');
    const thumb = activeThumbEl;

    const finish = () => {
      if (overlay.parentNode) overlay.remove();
      if (activeDynamicLightbox === overlay) activeDynamicLightbox = null;
      activeThumbEl = null;
      lightboxClosing = false;
      document.body.style.overflow = prevBodyOverflow;
    };

    if (prefersReducedMotion() || !bigImg || !thumb || !document.body.contains(thumb)) {
      overlay.classList.remove('is-open');
      setTimeout(finish, prefersReducedMotion() ? 140 : 320);
      return;
    }

    const endRect = thumb.getBoundingClientRect();
    const curRect = bigImg.getBoundingClientRect();

    if (endRect.width > 0 && endRect.height > 0 && curRect.width > 0 && curRect.height > 0) {
      const dx = endRect.left + endRect.width / 2 - (curRect.left + curRect.width / 2);
      const dy = endRect.top + endRect.height / 2 - (curRect.top + curRect.height / 2);
      const sx = endRect.width / curRect.width;
      const sy = endRect.height / curRect.height;

      overlay.classList.remove('is-open');
      bigImg.style.transition = 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 380ms ease';
      bigImg.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      bigImg.style.borderRadius = '10px';

      let cleaned = false;
      const onEnd = () => {
        if (cleaned) return;
        cleaned = true;
        finish();
      };
      bigImg.addEventListener('transitionend', onEnd, { once: true });
      setTimeout(onEnd, 430);
    } else {
      overlay.classList.remove('is-open');
      setTimeout(finish, 320);
    }
  }

  function renderVisualHtml(visual) {
    if (!visual || typeof visual !== 'object') return '';
    const titleHtml = visual.title
      ? `<div class="kai-visual-title">${escapeHtml(visual.title)}</div>`
      : '';

    // 1. Generated Image Card (with hover zoom badge & FLIP lightbox)
    if (visual.type === 'image' && visual.url && String(visual.url).startsWith('data:image/')) {
      const cap = visual.caption || 'Illustration by Kosh AI';
      return `
        <div class="kai-visual-card">
          ${titleHtml}
          <button type="button" class="kai-gen-image-btn kai-zoom-thumb" data-zoom-img="${escapeHtml(visual.url)}" data-zoom-cap="${escapeHtml(cap)}" aria-label="Zoom illustration">
            <img src="${escapeHtml(visual.url)}" alt="${escapeHtml(cap)}" loading="lazy" />
            ${ZOOM_BADGE_HTML}
          </button>
          <div class="kai-visual-caption">${escapeHtml(cap)}</div>
        </div>
      `;
    }

    // 2. Flowchart Card (supports both `nodes` and `steps`)
    const flowNodes = Array.isArray(visual.nodes) ? visual.nodes : (Array.isArray(visual.steps) ? visual.steps : []);
    if (visual.type === 'flowchart' && flowNodes.length > 0) {
      const nodesHtml = flowNodes
        .map((step, idx) => {
          const arrow = idx < flowNodes.length - 1 ? '<span class="kai-flow-arrow" aria-hidden="true">→</span>' : '';
          return `
            <div class="kai-flow-node">
              <div class="kai-flow-label">${escapeHtml(step.label)}</div>
              ${step.sub ? `<div class="kai-flow-sub">${escapeHtml(step.sub)}</div>` : ''}
            </div>
            ${arrow}
          `;
        })
        .join('');
      const capHtml = visual.caption ? `<div class="kai-visual-caption">${escapeHtml(visual.caption)}</div>` : '';
      return `<div class="kai-visual-card">${titleHtml}<div class="kai-flow-row">${nodesHtml}</div>${capHtml}</div>`;
    }

    // 3. Worked Math Card
    if (visual.type === 'math') {
      const formulaHtml = visual.formula
        ? `<div class="kai-math-formula">${escapeHtml(visual.formula)}</div>`
        : '';
      const stepsHtml = Array.isArray(visual.steps)
        ? `<div class="kai-math-steps">${visual.steps.map((s) => `<div>• ${escapeHtml(s)}</div>`).join('')}</div>`
        : '';
      const resultHtml = visual.result
        ? `<div class="kai-math-result">${escapeHtml(visual.result)}</div>`
        : '';
      return `<div class="kai-visual-card">${titleHtml}${formulaHtml}${stepsHtml}${resultHtml}</div>`;
    }

    // 4. Repo Asset Card (supports `items` array or single `src`)
    if (visual.type === 'asset') {
      const rawItems = Array.isArray(visual.items) && visual.items.length > 0
        ? visual.items
        : visual.src
          ? [{ src: visual.src, label: visual.label || '', caption: visual.caption || '' }]
          : [];
      const valid = rawItems.filter((it) => it && ALLOWED_ASSETS.has(String(it.src || '')));
      if (!valid.length) return '';
      const cards = valid
        .map(
          (it) => `
          <div class="kai-asset-item">
            <button type="button" class="kai-zoom-thumb" data-zoom-img="${escapeHtml(it.src)}" data-zoom-cap="${escapeHtml(it.caption || it.label || 'Visual aid')}" aria-label="Zoom ${escapeHtml(it.label || 'visual aid')}">
              <img src="${escapeHtml(it.src)}" alt="${escapeHtml(it.label || 'Visual aid')}" loading="lazy" />
              ${ZOOM_BADGE_HTML}
            </button>
            ${it.label ? `<div class="kai-asset-label">${escapeHtml(it.label)}</div>` : ''}
            ${it.caption ? `<div class="kai-asset-cap">${escapeHtml(it.caption)}</div>` : ''}
          </div>
        `
        )
        .join('');
      return `<div class="kai-visual-card">${titleHtml}<div class="kai-asset-grid">${cards}</div></div>`;
    }

    return '';
  }

  function getLastPreviewText(chat) {
    const msgs = Array.isArray(chat?.messages) ? chat.messages : [];
    const last = msgs[msgs.length - 1];
    if (!last || !last.text) return 'Tap to continue this Kosh AI chat.';
    return String(last.text).replace(/\s+/g, ' ').trim();
  }

  let toastTimer = null;

  function showToast(message, tone = 'success') {
    let el = document.getElementById('kai-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'kai-toast';
      el.className = 'kai-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.className = `kai-toast is-${tone} is-visible`;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, tone === 'error' ? 4200 : 2600);
  }

  function pulseStackForLimit() {
    stackStageEl?.classList.remove('is-limit-pulse');
    viewAllBtnEl?.classList.remove('is-limit-pulse');
    void stackStageEl?.offsetWidth;
    stackStageEl?.classList.add('is-limit-pulse');
    viewAllBtnEl?.classList.add('is-limit-pulse');
    setTimeout(() => {
      stackStageEl?.classList.remove('is-limit-pulse');
      viewAllBtnEl?.classList.remove('is-limit-pulse');
    }, 1250);
  }

  function attachHoldToDelete(btn, chatId, cardEl) {
    let holdTimer = null;
    let nearTimer = null;
    const labelEl = btn.querySelector('.kai-card-delete-label');

    const cancelHold = () => {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      if (nearTimer) { clearTimeout(nearTimer); nearTimer = null; }
      btn.classList.remove('is-holding', 'is-near-done');
      if (labelEl) labelEl.textContent = 'Delete';
    };

    const startHold = (e) => {
      e.stopPropagation();
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      cancelHold();
      btn.classList.add('is-holding');
      if (labelEl) labelEl.textContent = 'Hold...';

      nearTimer = setTimeout(() => {
        btn.classList.add('is-near-done');
      }, HOLD_DELETE_MS - 320);

      holdTimer = setTimeout(() => {
        cancelHold();
        deleteChat(chatId, cardEl);
      }, HOLD_DELETE_MS);
    };

    btn.addEventListener('pointerdown', startHold);
    btn.addEventListener('pointerup', (e) => { e.stopPropagation(); cancelHold(); });
    btn.addEventListener('pointerleave', cancelHold);
    btn.addEventListener('pointercancel', cancelHold);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => e.stopPropagation());
  }

  function formatMiniTime(ts) {
    if (!ts) return '';
    try {
      const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
      if (Number.isNaN(d.getTime())) return '';
      return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(d);
    } catch (_) {
      return '';
    }
  }

  function renderMiniThreadHtml(chat, { isStack = false, slot = null } = {}) {
    const rawMsgs = (Array.isArray(chat?.messages) ? chat.messages : [])
      .filter((m) => m && (String(m.text || '').trim() || m.imageDataUrl));
    const maxItems = isStack ? (slot === 1 || slot === 2 ? 3 : 2) : 3;
    const slice = rawMsgs.slice(-maxItems);
    if (slice.length === 0) return '<div class="kai-mini-thread"></div>';

    const userName = getUserDisplayName();

    return `
      <div class="kai-mini-thread">
        ${slice
          .map((m, idx) => {
            const isUser = m.role === 'user';
            const senderName = isUser ? userName : 'Kosh AI';
            const timeStr = formatMiniTime(m.timestamp);
            const text = String(m.text || (m.imageDataUrl ? '[Image]' : '')).replace(/\s+/g, ' ').trim();
            const isOneLine = isStack && (slot === 1 || slot === 2) && idx < 2;
            const textCls = `kai-mini-text ${isOneLine ? 'clamp-1' : 'clamp-2'}`;
            return `
              <div class="kai-mini-bubble ${isUser ? 'is-user' : 'is-ai'}">
                <div class="kai-mini-meta">
                  <span class="kai-mini-sender">${escapeHtml(senderName)}</span>
                  ${timeStr ? `<span class="kai-mini-time">${escapeHtml(timeStr)}</span>` : ''}
                </div>
                <div class="${textCls}">${escapeHtml(text)}</div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function openChatDirectly(chatId) {
    const chat = chats.find((c) => c.id === chatId);
    if (!chat) return;
    activeChatId = chat.id;
    activeMessages = Array.isArray(chat.messages) && chat.messages.length ? [...chat.messages] : [WELCOME_MESSAGE];
    updateChatHeaderTitle();
    renderMessages({ stagger: true });
    inputEl?.focus();
  }

  function buildCardElement(chat, index, { allowDelete = false, isStack = false, slot = null, showPaperclip = false } = {}) {
    const card = document.createElement('article');
    card.className = 'kai-chat-card';
    card.dataset.chatId = chat.id;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    const titleText = getCardTitleText(chat);
    card.setAttribute('aria-label', `Open Kosh AI chat: ${titleText}`);

    if (isStack) {
      const assignedSlot = slot !== null ? slot : (index + 1);
      card.dataset.stackSlot = String(assignedSlot);
    }

    const msgCount = Array.isArray(chat.messages) ? chat.messages.length : 0;

    card.innerHTML = `
      ${showPaperclip ? PAPERCLIP_SVG : ''}
      <div class="kai-card-top">
        <div class="kai-card-title">${escapeHtml(titleText)}</div>
      </div>
      ${renderMiniThreadHtml(chat, { isStack, slot })}
      <div class="kai-card-foot">
        <span>${msgCount} ${msgCount === 1 ? 'message' : 'messages'}</span>
        ${allowDelete ? `
          <button type="button" class="kai-card-delete" data-del-chat="${escapeHtml(chat.id)}" title="Hold to delete" aria-label="Hold to delete conversation">
            <span class="kai-card-delete-fill" aria-hidden="true"></span>
            <span class="kai-card-delete-content">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                <path d="M10 11v6M14 11v6"></path>
              </svg>
              <span class="kai-card-delete-label">Delete</span>
            </span>
          </button>` : '<span>Tap to view</span>'}
      </div>
    `;

    if (isStack) {
      card.setAttribute('aria-label', `Expand past conversations (includes: ${titleText})`);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          if (chats.length > 0) openExpandedGrid();
        }
      });
    }

    if (allowDelete) {
      const delBtn = card.querySelector('[data-del-chat]');
      if (delBtn) attachHoldToDelete(delBtn, chat.id, card);
    }

    return card;
  }

  function getRotatedVisibleChats() {
    const base = chats.slice(0, MAX_SAVED_CHATS);
    const len = base.length;
    if (len <= 1) {
      stackOffset = 0;
      return base;
    }
    const norm = ((stackOffset % len) + len) % len;
    stackOffset = norm;
    return base.slice(norm).concat(base.slice(0, norm));
  }

  function cycleStack(dir) {
    if (isCycling || !stackDeckEl) return;
    const base = chats.slice(0, MAX_SAVED_CHATS);
    const filledCount = base.length;
    if (filledCount <= 1) return;

    if (prefersReducedMotion()) {
      stackOffset = (stackOffset + dir + filledCount) % filledCount;
      renderStack({ animateDrop: false });
      return;
    }

    isCycling = true;
    if (stackPrevBtnEl) stackPrevBtnEl.disabled = true;
    if (stackNextBtnEl) stackNextBtnEl.disabled = true;

    const cardEls = [];
    for (let slot = 1; slot <= filledCount; slot++) {
      const el = stackDeckEl.querySelector(`.kai-chat-card[data-stack-slot="${slot}"]`);
      if (el) cardEls.push({ slot, el });
    }

    const geoms = {};
    for (let slot = 1; slot <= filledCount; slot++) {
      geoms[slot] = computeSlotGeometry(slot);
    }

    if (dir > 0) {
      // Forward: slot 1 lifts up/right & tucks to back; slots 2..N glide one slot forward (to slot - 1)
      cardEls.forEach(({ slot, el }) => {
        if (slot === 1) {
          const cur = geoms[1];
          const dest = geoms[filledCount];
          el.style.setProperty('--target-dx', `${dest.left - cur.left}px`);
          el.style.setProperty('--target-dy', `${dest.top - cur.top}px`);
          el.style.setProperty('--target-rot', `${dest.rot}deg`);
          el.classList.add('is-lifting-back');
        } else {
          const dest = geoms[slot - 1];
          el.classList.add('is-shifting');
          el.style.left = `${dest.left}px`;
          el.style.top = `${dest.top}px`;
          el.style.width = `${dest.width}px`;
          el.style.height = `${dest.height}px`;
          el.style.zIndex = String(dest.zIndex);
          el.style.setProperty('--rot', `${dest.rot}deg`);
        }
      });
    } else {
      // Back: last filled slot lifts up/left & pulls onto slot 1; slots 1..N-1 glide one slot back (to slot + 1)
      cardEls.forEach(({ slot, el }) => {
        if (slot === filledCount) {
          const cur = geoms[filledCount];
          const dest = geoms[1];
          el.style.setProperty('--target-dx', `${dest.left - cur.left}px`);
          el.style.setProperty('--target-dy', `${dest.top - cur.top}px`);
          el.style.setProperty('--target-rot', `${dest.rot}deg`);
          el.classList.add('is-pulling-front');
        } else {
          const dest = geoms[slot + 1];
          el.classList.add('is-shifting');
          el.style.left = `${dest.left}px`;
          el.style.top = `${dest.top}px`;
          el.style.width = `${dest.width}px`;
          el.style.height = `${dest.height}px`;
          el.style.zIndex = String(dest.zIndex);
          el.style.setProperty('--rot', `${dest.rot}deg`);
        }
      });
    }

    setTimeout(() => {
      stackOffset = (stackOffset + dir + filledCount) % filledCount;
      renderStack({ animateDrop: false });
      isCycling = false;
      if (stackPrevBtnEl) stackPrevBtnEl.disabled = false;
      if (stackNextBtnEl) stackNextBtnEl.disabled = false;
    }, 550);
  }

  function getCardContentSignature(chat) {
    if (!chat) return 'blank';
    const msgs = Array.isArray(chat.messages) ? chat.messages : [];
    const tail = msgs.slice(-3).map((m) => `${m?.role || ''}:${String(m?.text || '').slice(0, 60)}:${m?.imageDataUrl ? '1' : '0'}`).join('|');
    return `${chat.id}::${getCardTitleText(chat)}::${msgs.length}::${tail}`;
  }

  function renderStack({ animateDrop = false, animateTopOnly = false } = {}) {
    if (!stackDeckEl || !stackCountEl) return;
    const totalChats = chats.length;
    stackCountEl.textContent = `Past Conversations (${totalChats} / ${MAX_SAVED_CHATS})`;
    if (viewAllBtnEl) viewAllBtnEl.hidden = totalChats === 0;
    if (stackNavEl) stackNavEl.hidden = totalChats < 2;

    // Ensure scaler wrapper exists around deck
    let scaler = stackDeckEl.parentElement;
    if (stackStageEl && (!scaler || !scaler.classList.contains('kai-stack-scaler'))) {
      scaler = document.createElement('div');
      scaler.className = 'kai-stack-scaler';
      stackStageEl.insertBefore(scaler, stackDeckEl);
      scaler.appendChild(stackDeckEl);
    }

    // Remove previous dynamic below-pile button only when visibility changes
    const prevBelowBtn = stackStageEl?.querySelector('.kai-view-all-below');
    if (totalChats > MAX_SAVED_CHATS && stackStageEl) {
      if (!prevBelowBtn) {
        const belowBtn = document.createElement('button');
        belowBtn.type = 'button';
        belowBtn.className = 'kai-view-all-below';
        belowBtn.textContent = `View all (${totalChats})`;
        belowBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openExpandedGrid();
        });
        stackStageEl.appendChild(belowBtn);
      } else {
        prevBelowBtn.textContent = `View all (${totalChats})`;
      }
    } else if (prevBelowBtn) {
      prevBelowBtn.remove();
    }

    // Always maintain EXACTLY 10 cards in a fixed 420 x 390 pile (update in place to prevent blinking!)
    const visibleChats = getRotatedVisibleChats();
    const filledCount = visibleChats.length;
    const stageHeight = STAGE_BASE_HEIGHT;

    const existingSlots = new Map();
    stackDeckEl.querySelectorAll('[data-stack-slot]').forEach((el) => {
      existingSlots.set(Number(el.dataset.stackSlot), el);
    });

    if (isEntrancePlaying && !animateDrop) {
      stackCountEl.textContent = `Past Conversations (${totalChats} / ${MAX_SAVED_CHATS})`;
      if (viewAllBtnEl) viewAllBtnEl.hidden = totalChats === 0;
      if (stackNavEl) stackNavEl.hidden = totalChats < 2;
      return;
    }

    const useInPlace = !animateDrop && existingSlots.size === 10;
    const allSheets = [];

    if (!useInPlace) {
      stackDeckEl.innerHTML = '';
    }

    for (let slot = 1; slot <= 10; slot++) {
      const isFilled = slot <= filledCount;
      const chat = isFilled ? visibleChats[slot - 1] : null;
      const geom = computeSlotGeometry(slot);
      const showPaperclip = slot === 3;
      const newSig = getCardContentSignature(chat);

      let el = useInPlace ? existingSlots.get(slot) : null;
      let isNewCard = false;
      let updatedSameChat = false;

      if (el) {
        const prevIsFilled = el.classList.contains('kai-chat-card');
        const prevSig = el.dataset.cardSig || '';
        const prevChatId = el.dataset.chatId || '';

        if (prevIsFilled !== isFilled) {
          // Swapped between blank <-> filled: replace cleanly with soft fade/drop
          const replacement = isFilled
            ? buildCardElement(chat, slot - 1, { isStack: true, slot, showPaperclip })
            : createBlankCard(slot, showPaperclip);
          el.replaceWith(replacement);
          el = replacement;
          isNewCard = isFilled && animateTopOnly && slot === 1;
        } else if (isFilled && prevSig !== newSig) {
          // Filled card content changed (either cycled chat or new message inside same chat)
          updatedSameChat = prevChatId === chat.id;
          const titleEl = el.querySelector('.kai-card-title');
          const titleText = getCardTitleText(chat);
          if (titleEl && titleEl.textContent !== titleText) titleEl.textContent = titleText;
          el.dataset.chatId = chat.id;
          el.setAttribute('aria-label', `Expand past conversations (includes: ${titleText})`);
          const threadEl = el.querySelector('.kai-mini-thread');
          if (threadEl) {
            const temp = document.createElement('div');
            temp.innerHTML = renderMiniThreadHtml(chat, { isStack: true, slot });
            const nextThread = temp.firstElementChild;
            if (nextThread) {
              if (updatedSameChat && !prefersReducedMotion()) {
                const bubbles = nextThread.querySelectorAll('.kai-mini-bubble');
                if (bubbles.length > 0) bubbles[bubbles.length - 1].classList.add('is-fresh-msg');
              }
              threadEl.replaceWith(nextThread);
            }
          }
          if (animateTopOnly && slot === 1 && !updatedSameChat) {
            isNewCard = true;
          }
        }
        el.dataset.cardSig = newSig;
        el.classList.remove('is-lifting-back', 'is-pulling-front', 'is-shifting', 'is-entering');
      } else {
        el = isFilled
          ? buildCardElement(chat, slot - 1, { isStack: true, slot, showPaperclip })
          : createBlankCard(slot, showPaperclip);
        el.dataset.cardSig = newSig;
        isNewCard = animateDrop || (animateTopOnly && slot === 1);
      }

      el.style.left = `${geom.left}px`;
      el.style.top = `${geom.top}px`;
      el.style.width = `${geom.width}px`;
      el.style.height = `${geom.height}px`;
      el.style.zIndex = String(geom.zIndex);
      el.style.setProperty('--rot', `${geom.rot}deg`);
      el.classList.add('is-landed');

      if (!useInPlace) {
        allSheets.push(el);
      } else if (isNewCard && !prefersReducedMotion()) {
        // Trigger subtle soft drop only on the newly added top card
        void el.offsetWidth;
        el.classList.add('is-entering');
      }
    }

    if (!useInPlace) {
      for (let i = allSheets.length - 1; i >= 0; i--) {
        stackDeckEl.appendChild(allSheets[i]);
      }
    }

    // Empty label toggle without rebuilding cards
    const existingEmpty = stackDeckEl.querySelector('.kai-empty-label');
    if (totalChats === 0) {
      if (!existingEmpty) {
        const emptyLabel = document.createElement('div');
        emptyLabel.className = 'kai-empty-label';
        emptyLabel.textContent = 'No conversations';
        stackDeckEl.appendChild(emptyLabel);
      }
    } else if (existingEmpty) {
      existingEmpty.remove();
    }

    updateStageScale(stageHeight);

    if (prefersReducedMotion() || useInPlace) return;

    if (animateDrop) {
      isEntrancePlaying = true;
      const backToFront = allSheets.slice().reverse();
      const staggerMs = 190;
      const dropMs = 230;
      backToFront.forEach((el, idx) => {
        el.style.animationDelay = `${idx * staggerMs}ms`;
        el.classList.add('is-stack-dropping');
      });
      const totalMs = (backToFront.length - 1) * staggerMs + dropMs + 40;
      setTimeout(() => {
        isEntrancePlaying = false;
        backToFront.forEach((el) => {
          el.classList.remove('is-stack-dropping');
          el.style.animationDelay = '';
        });
      }, totalMs);
    } else if (animateTopOnly && allSheets[0]) {
      allSheets[0].classList.add('is-entering');
    }
  }

  function createBlankCard(slot, showPaperclip) {
    const el = document.createElement('div');
    el.className = 'kai-filler-card';
    el.dataset.stackSlot = String(slot);
    el.setAttribute('aria-hidden', 'true');
    el.style.backgroundColor = BLANK_COLORS[slot];
    if (showPaperclip) el.innerHTML = PAPERCLIP_SVG;
    return el;
  }

  function scrollMessagesToBottom() {
    if (!messagesEl) return;
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderMessages({ stagger = false } = {}) {
    if (!messagesEl) return;
    messagesEl.innerHTML = '';

    activeMessages.forEach((msg, idx) => {
      const row = document.createElement('div');
      row.className = `kai-msg-row ${msg.role === 'user' ? 'is-user' : 'is-ai'}`;
      if (stagger && !prefersReducedMotion()) {
        row.style.animationDelay = `${Math.min(idx * 55, 340)}ms`;
      }

      const userImgHtml =
        msg.role === 'user' && msg.imageDataUrl && String(msg.imageDataUrl).startsWith('data:image/')
          ? `<button type="button" class="kai-user-image-btn kai-zoom-thumb" data-zoom-img="${escapeHtml(msg.imageDataUrl)}" data-zoom-cap="Uploaded image" aria-label="Zoom uploaded image"><img src="${escapeHtml(msg.imageDataUrl)}" alt="Uploaded image" loading="lazy" />${ZOOM_BADGE_HTML}</button>`
          : '';
      const visualHtml = msg.role === 'assistant' ? renderVisualHtml(msg.visual) : '';
      const avatarHtml =
        msg.role === 'assistant' ? `<div class="kai-msg-avatar">${avatarVideoHtml()}</div>` : '';
      const retryHtml =
        msg.role === 'assistant' && msg.retryPrompt
          ? `<button type="button" class="kai-retry-btn" data-retry-prompt="${escapeHtml(msg.retryPrompt)}">↻ Retry</button>`
          : '';

      row.innerHTML = `
        ${avatarHtml}
        <div class="kai-msg-bubble">${userImgHtml}${escapeHtml(msg.text || '')}${visualHtml}${retryHtml}</div>
      `;
      messagesEl.appendChild(row);
    });

    scrollMessagesToBottom();
    // Re-scroll cleanly after any inline image finishes decoding
    messagesEl.querySelectorAll('img').forEach((img) => {
      if (!img.complete) img.addEventListener('load', scrollMessagesToBottom, { once: true });
    });
  }

  function showTypingIndicator() {
    if (!messagesEl) return null;
    removeTypingIndicator();
    const row = document.createElement('div');
    row.className = 'kai-msg-row is-ai';
    row.id = 'kai-typing-row';
    row.innerHTML = `
      <div class="kai-msg-avatar">${avatarVideoHtml()}</div>
      <div class="kai-msg-bubble kai-typing" aria-label="Kosh AI is thinking">
        <span></span><span></span><span></span>
      </div>
    `;
    messagesEl.appendChild(row);
    scrollMessagesToBottom();
    return row;
  }

  function removeTypingIndicator() {
    const existing = document.getElementById('kai-typing-row');
    if (existing) existing.remove();
  }

  function updateChatHeaderTitle() {
    if (!chatTitleChipEl) return;
    if (!activeChatId) {
      chatTitleChipEl.textContent = 'New Chat';
      return;
    }
    const found = chats.find((c) => c.id === activeChatId);
    chatTitleChipEl.textContent = found?.title || 'Chat';
  }

  // ================= CHOREOGRAPHED FLIP EXPAND / COLLAPSE / SELECT =================
  function getStackDeckCenterRect() {
    if (!stackDeckEl) return { left: 100, top: 200, width: 320, height: 152 };
    const topCard = stackDeckEl.querySelector('.kai-chat-card');
    if (topCard) return topCard.getBoundingClientRect();
    return stackDeckEl.getBoundingClientRect();
  }

  function openExpandedGrid() {
    if (isGridOpen || isAnimating || chats.length === 0) return;
    isAnimating = true;
    isGridOpen = true;

    const originRect = getStackDeckCenterRect();
    const gridCountEl = document.getElementById('kai-grid-count');
    if (gridCountEl) gridCountEl.textContent = `Past Conversations (${chats.length} / ${MAX_SAVED_CHATS})`;
    gridCardsEl.innerHTML = '';

    const renderedCards = chats.map((chat, i) => {
      const card = buildCardElement(chat, i, { allowDelete: true, isStack: false });
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-del-chat]')) return;
        selectChatFromGrid(chat.id, card);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectChatFromGrid(chat.id, card);
        }
      });
      gridCardsEl.appendChild(card);
      return card;
    });

    gridOverlayEl.hidden = false;

    if (prefersReducedMotion()) {
      gridOverlayEl.classList.add('is-open');
      isAnimating = false;
      return;
    }

    const finalRects = renderedCards.map((c) => c.getBoundingClientRect());
    renderedCards.forEach((card, i) => {
      const target = finalRects[i];
      const dx = originRect.left + originRect.width / 2 - (target.left + target.width / 2);
      const dy = originRect.top + originRect.height / 2 - (target.top + target.height / 2);
      const rot = STACK_ROTATIONS[i % STACK_ROTATIONS.length];
      card.style.transition = 'none';
      card.style.opacity = '0.25';
      card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.92)`;
    });

    void gridOverlayEl.offsetHeight;
    gridOverlayEl.classList.add('is-open');

    requestAnimationFrame(() => {
      renderedCards.forEach((card, i) => {
        const delay = Math.min(i * 80, 560);
        card.style.transition = `transform 0.78s var(--kai-ease) ${delay}ms, opacity 0.55s ease ${delay}ms`;
        card.style.opacity = '1';
        card.style.transform = 'translate3d(0, 0, 0) rotate(0deg) scale(1)';
      });
    });

    setTimeout(() => {
      renderedCards.forEach((card) => {
        card.style.transition = '';
        card.style.transform = '';
      });
      isAnimating = false;
    }, 1150);
  }

  function closeExpandedGrid() {
    if (!isGridOpen || isAnimating) return;
    isAnimating = true;

    const originRect = getStackDeckCenterRect();
    const cards = Array.from(gridCardsEl.querySelectorAll('.kai-chat-card'));

    if (prefersReducedMotion() || cards.length === 0) {
      gridOverlayEl.classList.remove('is-open');
      setTimeout(() => {
        gridOverlayEl.hidden = true;
        isGridOpen = false;
        isAnimating = false;
      }, 150);
      return;
    }

    cards.forEach((card, i) => {
      const target = card.getBoundingClientRect();
      const dx = originRect.left + originRect.width / 2 - (target.left + target.width / 2);
      const dy = originRect.top + originRect.height / 2 - (target.top + target.height / 2);
      const rot = STACK_ROTATIONS[i % STACK_ROTATIONS.length];
      const delay = Math.min(i * 42, 220);
      card.style.transition = `transform 0.65s var(--kai-ease) ${delay}ms, opacity 0.48s ease ${delay}ms`;
      card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.88)`;
      card.style.opacity = '0';
    });

    gridOverlayEl.classList.remove('is-open');
    setTimeout(() => {
      gridOverlayEl.hidden = true;
      isGridOpen = false;
      isAnimating = false;
    }, 700);
  }

  function selectChatFromGrid(chatId, selectedCardEl) {
    if (isAnimating) return;
    const chat = chats.find((c) => c.id === chatId);
    if (!chat) return;
    isAnimating = true;

    const stackRect = getStackDeckCenterRect();
    const chatRect = chatPanelEl.getBoundingClientRect();
    const selRect = selectedCardEl.getBoundingClientRect();
    const cards = Array.from(gridCardsEl.querySelectorAll('.kai-chat-card'));

    let clone = null;
    if (!prefersReducedMotion()) {
      clone = selectedCardEl.cloneNode(true);
      clone.classList.add('kai-flip-clone');
      clone.style.left = `${selRect.left}px`;
      clone.style.top = `${selRect.top}px`;
      clone.style.width = `${selRect.width}px`;
      clone.style.height = `${selRect.height}px`;
      clone.style.transition = 'none';
      clone.style.transform = 'translate3d(0, 0, 0) scale(1)';
      document.body.appendChild(clone);
      selectedCardEl.style.opacity = '0';

      cards.forEach((card, i) => {
        if (card === selectedCardEl) return;
        const r = card.getBoundingClientRect();
        const dx = stackRect.left + stackRect.width / 2 - (r.left + r.width / 2);
        const dy = stackRect.top + stackRect.height / 2 - (r.top + r.height / 2);
        const rot = STACK_ROTATIONS[i % STACK_ROTATIONS.length];
        card.style.transition = 'transform 0.65s var(--kai-ease), opacity 0.5s ease';
        card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.88)`;
        card.style.opacity = '0';
      });

      requestAnimationFrame(() => {
        const tx = chatRect.left + chatRect.width / 2 - (selRect.left + selRect.width / 2);
        const ty = chatRect.top + 120 - (selRect.top + selRect.height / 2);
        clone.style.transition = 'transform 0.75s var(--kai-ease), opacity 0.52s ease 0.25s';
        clone.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.04)`;
        clone.style.opacity = '0';
      });
    }

    chatPanelEl.classList.add('is-swapping');
    gridOverlayEl.classList.remove('is-open');

    setTimeout(() => {
      gridOverlayEl.hidden = true;
      isGridOpen = false;
      if (clone) clone.remove();

      activeChatId = chat.id;
      activeMessages = Array.isArray(chat.messages) && chat.messages.length ? [...chat.messages] : [WELCOME_MESSAGE];
      updateChatHeaderTitle();
      renderMessages({ stagger: true });
      chatPanelEl.classList.remove('is-swapping');
      isAnimating = false;
    }, prefersReducedMotion() ? 140 : 720);
  }

  // ================= DUAL-LAYER PERSISTENCE (FIRESTORE + LOCALSTORAGE) =================
  function getChatsCollectionRef() {
    if (!window.db || !studentId) return null;
    return window.db.collection('students').doc(studentId).collection('koshChats');
  }

  function mergeChats(remoteList, localList) {
    const map = new Map();
    for (const c of localList) {
      if (c && c.id) map.set(c.id, c);
    }
    for (const c of remoteList) {
      if (!c || !c.id) continue;
      const existing = map.get(c.id);
      if (!existing || toMillis(c.updatedAt) >= toMillis(existing.updatedAt)) {
        map.set(c.id, c);
      }
    }
    return Array.from(map.values()).sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  }

  async function callStudentChatApi(action, payload = {}) {
    const user = window.auth?.currentUser;
    if (!user || !studentId) return null;
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action, studentId, ...payload })
      });
      if (!res.ok) return null;
      return await res.json().catch(() => null);
    } catch (_) {
      return null;
    }
  }

  async function loadChats() {
    const localList = readLocalChats();
    if (localList.length > 0 && chats.length === 0) {
      chats = localList.sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      renderStack({ animateDrop: false });
    }

    // Load authoritative list from Admin SDK backend API (bypasses client Firestore rules)
    const apiRes = await callStudentChatApi('get-kosh-chats');
    if (apiRes && Array.isArray(apiRes.chats)) {
      const remoteList = apiRes.chats;
      const remoteIds = new Set(remoteList.map((c) => c.id));
      chats = mergeChats(remoteList, localList);
      writeLocalChats(chats);
      renderStack({ animateDrop: false });

      // Backfill any localStorage-only conversations up to backend so Parent Portal sees them immediately!
      for (const localChat of localList) {
        if (localChat && localChat.id && !remoteIds.has(localChat.id)) {
          callStudentChatApi('save-kosh-chat', { chat: localChat });
        }
      }
      return;
    }

    const col = getChatsCollectionRef();
    if (!col) return;
    try {
      const snap = await col.orderBy('updatedAt', 'desc').limit(40).get();
      const remoteList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      chats = mergeChats(remoteList, localList);
      writeLocalChats(chats);
      renderStack({ animateDrop: false });
    } catch (err) {
      console.error('[Kosh AI Save]', 'Firestore read error (falling back to localStorage):', err);
      try {
        const snap = await col.limit(40).get();
        const remoteList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        chats = mergeChats(remoteList, localList);
        writeLocalChats(chats);
        renderStack({ animateDrop: false });
      } catch (innerErr) {
        console.error('[Kosh AI Save]', 'Firestore fallback read error:', innerErr);
      }
    }
  }

  async function prepareMessagesForStorage(messages) {
    const cleaned = [];
    for (const m of messages) {
      if (!m || m.retryPrompt) continue;
      let visual = m.visual || null;
      if (visual && visual.type === 'image' && visual.url) {
        const compressed = await compressImageDataUrl(visual.url);
        visual = { ...visual, url: compressed };
      }
      cleaned.push({
        role: m.role === 'user' ? 'user' : 'assistant',
        text: String(m.text || ''),
        ...(m.imageDataUrl ? { imageDataUrl: await compressImageDataUrl(m.imageDataUrl, 900, 0.78) } : {}),
        visual,
        timestamp: Number(m.timestamp || Date.now())
      });
    }
    return cleaned;
  }

  async function persistActiveChat(titleHint, { animateTop = false } = {}) {
    const hasUserMsg = activeMessages.some((m) => m.role === 'user' && String(m.text || '').trim());
    if (!hasUserMsg) return false;

    const cleanMessages = await prepareMessagesForStorage(activeMessages);
    const nowMs = Date.now();
    const existingIdx = activeChatId ? chats.findIndex((c) => c.id === activeChatId) : -1;
    const isNew = !activeChatId || existingIdx === -1;

    if (isNew && chats.length >= MAX_SAVED_CHATS) {
      showToast(LIMIT_REACHED_MSG, 'error');
      pulseStackForLimit();
      return false;
    }

    if (!activeChatId) {
      activeChatId = `chat_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
    }

    const firstUserText = cleanMessages.find((m) => m.role === 'user')?.text || '';
    const title =
      existingIdx >= 0 && chats[existingIdx].title
        ? chats[existingIdx].title
        : makeChatTitle(titleHint || firstUserText);

    const record = {
      id: activeChatId,
      title,
      createdAt: existingIdx >= 0 ? (chats[existingIdx].createdAt || nowMs) : nowMs,
      updatedAt: nowMs,
      messages: cleanMessages
    };

    // Update in-memory list & localStorage immediately so "+ New Chat" never loses anything
    if (existingIdx >= 0) {
      chats.splice(existingIdx, 1);
    }
    chats.unshift(record);
    writeLocalChats(chats);
    updateChatHeaderTitle();
    renderStack({ animateTopOnly: animateTop && isNew });

    // Persist to backend via Admin SDK API (guaranteed sync for Student & Parent portals)
    const saved = await callStudentChatApi('save-kosh-chat', { chat: record });
    if (!saved) {
      const col = getChatsCollectionRef();
      if (col) {
        try {
          await col.doc(activeChatId).set(record, { merge: true });
        } catch (err) {
          console.error('[Kosh AI Save]', 'Firestore write error:', err);
        }
      }
    }
    return true;
  }

  async function startNewChat() {
    if (isGridOpen) closeExpandedGrid();

    const hasUserMsg = activeMessages.some((m) => m.role === 'user' && String(m.text || '').trim());
    if (!hasUserMsg && !activeChatId && chats.length >= MAX_SAVED_CHATS) {
      showToast(LIMIT_REACHED_MSG, 'error');
      pulseStackForLimit();
      return;
    }

    if (hasUserMsg) {
      const existingIdx = activeChatId ? chats.findIndex((c) => c.id === activeChatId) : -1;
      const wouldExceed = existingIdx === -1 && chats.length >= MAX_SAVED_CHATS;
      if (wouldExceed) {
        showToast(LIMIT_REACHED_MSG, 'error');
        pulseStackForLimit();
        return;
      }
      // Save current chat immediately and land it on top of the stack BEFORE clearing
      await persistActiveChat(null, { animateTop: true });
    }

    if (chats.length >= MAX_SAVED_CHATS && activeChatId) {
      // Allow starting blank only after user frees a slot if they are already at 10/10
      showToast(LIMIT_REACHED_MSG, 'error');
      pulseStackForLimit();
      return;
    }

    chatPanelEl?.classList.add('is-swapping');
    setTimeout(() => {
      activeChatId = null;
      activeMessages = [{ ...WELCOME_MESSAGE, timestamp: Date.now() }];
      updateChatHeaderTitle();
      renderMessages({ stagger: true });
      chatPanelEl?.classList.remove('is-swapping');
      inputEl?.focus();
    }, prefersReducedMotion() ? 80 : 200);
  }

  async function deleteChat(chatId, cardEl = null) {
    const finishDelete = async () => {
      chats = chats.filter((c) => c.id !== chatId);
      writeLocalChats(chats);

      if (activeChatId === chatId) {
        activeChatId = null;
        activeMessages = [{ ...WELCOME_MESSAGE, timestamp: Date.now() }];
        updateChatHeaderTitle();
        renderMessages({ stagger: false });
      }
      renderStack({ animateDrop: false });

      if (isGridOpen) {
        if (cardEl && cardEl.parentNode) cardEl.remove();
        const gridCountEl = document.getElementById('kai-grid-count');
        if (gridCountEl) gridCountEl.textContent = `Past Conversations (${chats.length} / ${MAX_SAVED_CHATS})`;
        if (chats.length === 0) closeExpandedGrid();
      }

      const deleted = await callStudentChatApi('delete-kosh-chat', { chatId });
      if (!deleted) {
        const col = getChatsCollectionRef();
        if (col) {
          try {
            await col.doc(chatId).delete();
          } catch (err) {
            console.error('[Kosh AI Save]', 'Firestore delete error:', err);
          }
        }
      }

      showToast('Conversation deleted', 'success');
    };

    if (cardEl && !prefersReducedMotion()) {
      cardEl.classList.add('is-deleting');
      setTimeout(finishDelete, 320);
    } else {
      await finishDelete();
    }
  }

  function clearPendingAttachment() {
    pendingAttachment = null;
    if (fileInputEl) fileInputEl.value = '';
    if (attachPreviewEl) attachPreviewEl.hidden = true;
    if (attachImgEl) attachImgEl.src = '';
  }

  function resizeImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(png|jpeg|webp)$/i.test(file.type)) {
        return reject(new Error('Please choose a PNG, JPEG, or WebP image.'));
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return reject(new Error('Image is too large (max 4 MB).'));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode the image.'));
        img.onload = () => {
          try {
            const maxDim = 1024;
            const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const mimeType = 'image/jpeg';
            const dataUrl = canvas.toDataURL(mimeType, 0.8);
            const base64 = dataUrl.split(',')[1] || '';
            resolve({ dataUrl, mimeType, base64, name: file.name || 'Pasted image' });
          } catch (err) {
            reject(err);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleImageSelected(file) {
    if (!file) return;
    try {
      const processed = await resizeImageFile(file);
      pendingAttachment = processed;
      if (attachImgEl) attachImgEl.src = processed.dataUrl;
      if (attachMetaEl) attachMetaEl.textContent = processed.name;
      if (attachPreviewEl) attachPreviewEl.hidden = false;
      inputEl?.focus();
    } catch (err) {
      showToast(err?.message || 'Could not attach image.', 'error');
    }
  }

  async function deleteAllChats() {
    if (chats.length === 0) return;
    const toDelete = [...chats];
    const cards = Array.from(gridCardsEl?.querySelectorAll('.kai-chat-card') || []);

    const finishDeleteAll = async () => {
      chats = [];
      activeChatId = null;
      activeMessages = [{ ...WELCOME_MESSAGE, timestamp: Date.now() }];
      writeLocalChats([]);
      updateChatHeaderTitle();
      renderMessages({ stagger: false });
      renderStack({ animateDrop: false });

      const gridCountEl = document.getElementById('kai-grid-count');
      if (gridCountEl) gridCountEl.textContent = `Past Conversations (0 / ${MAX_SAVED_CHATS})`;
      if (isGridOpen) closeExpandedGrid();

      const deletedAll = await callStudentChatApi('delete-all-kosh-chats');
      if (!deletedAll) {
        const col = getChatsCollectionRef();
        if (col) {
          try {
            await Promise.all(toDelete.map((c) => col.doc(c.id).delete()));
          } catch (err) {
            console.error('[Kosh AI Save]', 'Firestore delete-all error:', err);
          }
        }
      }

      showToast('All conversations deleted', 'success');
    };

    if (cards.length > 0 && !prefersReducedMotion()) {
      cards.forEach((c) => c.classList.add('is-deleting'));
      setTimeout(finishDeleteAll, 320);
    } else {
      await finishDeleteAll();
    }
  }

  function attachHoldToDeleteAll(btn) {
    let holdTimer = null;
    let nearTimer = null;
    const labelEl = btn.querySelector('.kai-delete-all-label');

    const cancelHold = () => {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      if (nearTimer) { clearTimeout(nearTimer); nearTimer = null; }
      btn.classList.remove('is-holding', 'is-near-done');
      if (labelEl) labelEl.textContent = 'Delete All';
    };

    const startHold = (e) => {
      if (chats.length === 0) return;
      e.stopPropagation();
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      cancelHold();
      btn.classList.add('is-holding');
      if (labelEl) labelEl.textContent = 'Hold...';

      nearTimer = setTimeout(() => {
        btn.classList.add('is-near-done');
      }, HOLD_DELETE_MS - 320);

      holdTimer = setTimeout(() => {
        cancelHold();
        deleteAllChats();
      }, HOLD_DELETE_MS);
    };

    btn.addEventListener('pointerdown', startHold);
    btn.addEventListener('pointerup', (e) => { e.stopPropagation(); cancelHold(); });
    btn.addEventListener('pointerleave', cancelHold);
    btn.addEventListener('pointercancel', cancelHold);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => e.stopPropagation());
  }

  // ================= SEND MESSAGE TO /api/kosh-ai =================
  async function sendPromptToApi(promptText, { appendUserMsg = true, attachment = null } = {}) {
    if (isSending) return;
    syncDailyMsgLimitFromState();
    if (msgCountToday >= DAILY_MSG_LIMIT) {
      renderDailyMsgLimitUI();
      return;
    }
    const text = String(promptText || '').trim();
    if (!text && !attachment) return;

    isSending = true;
    if (sendBtnEl) sendBtnEl.disabled = true;

    if (appendUserMsg) {
      const isNewChat = !activeChatId || !chats.some((c) => c.id === activeChatId);
      if (isNewChat && chats.length >= MAX_SAVED_CHATS) {
        showToast(LIMIT_REACHED_MSG, 'error');
        pulseStackForLimit();
        isSending = false;
        if (sendBtnEl) sendBtnEl.disabled = false;
        return;
      }
      activeMessages.push({
        role: 'user',
        text,
        ...(attachment ? { imageDataUrl: attachment.dataUrl } : {}),
        visual: null,
        timestamp: Date.now()
      });
      renderMessages({ stagger: false });
      await persistActiveChat(text || 'Image Question');
    }

    showTypingIndicator();

    try {
      const user = window.auth?.currentUser;
      const token = user ? await user.getIdToken() : '';
      const studentName = window.CURRENT_STUDENT?.fullName || window.CURRENT_STUDENT?.studentName || 'Explorer';
      const completedSessions = getCompletedSessionsFn();
      const historyForApi = activeMessages
        .slice(0, appendUserMsg ? -1 : undefined)
        .filter((m) => m.text && !m.retryPrompt && m.text !== WELCOME_MESSAGE.text)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/kosh-ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          action: 'chat',
          message: text,
          ...(attachment ? { image: { mimeType: attachment.mimeType, data: attachment.base64 } } : {}),
          history: historyForApi,
          studentName,
          studentClass: 6,
          completedSessions
        })
      });

      const data = await res.json().catch(() => ({}));
      removeTypingIndicator();

      if (!res.ok) {
        if (res.status === 429 && data.error === 'DAILY_MSG_LIMIT') {
          msgCountToday = DAILY_MSG_LIMIT;
          saveLocalMsgLimit(DAILY_MSG_LIMIT, data.dateKey || getTodayDateKeyIST());
          renderDailyMsgLimitUI();
          return;
        }
        console.error('[Kosh AI Client]', res.status, data);
        activeMessages.push({
          role: 'assistant',
          text: data.reply || 'Kosh AI could not answer right now. Tap Retry to try your question again!',
          visual: null,
          retryPrompt: text,
          timestamp: Date.now()
        });
        renderMessages({ stagger: false });
        return;
      }

      if (typeof data.msgCountToday === 'number') {
        msgCountToday = data.msgCountToday;
        saveLocalMsgLimit(msgCountToday, data.dateKey || getTodayDateKeyIST());
        renderDailyMsgLimitUI();
      }

      activeMessages.push({
        role: 'assistant',
        text: data.reply || 'Ask me anything about your completed Class 6 Koshify sessions!',
        visual: data.visual || null,
        timestamp: Date.now()
      });
      renderMessages({ stagger: false });
      await persistActiveChat();
    } catch (err) {
      removeTypingIndicator();
      console.error('[Kosh AI Client]', 'Network error:', err);
      activeMessages.push({
        role: 'assistant',
        text: 'Could not reach Kosh AI right now. Check your internet and tap Retry to resend your question!',
        visual: null,
        retryPrompt: text,
        timestamp: Date.now()
      });
      renderMessages({ stagger: false });
    } finally {
      isSending = false;
      if (sendBtnEl) sendBtnEl.disabled = false;
      inputEl?.focus();
    }
  }

  function handleSendClick() {
    if (!inputEl || isSending) return;
    const text = inputEl.value.trim();
    const attachment = pendingAttachment;
    if (!text && !attachment) return;
    inputEl.value = '';
    clearPendingAttachment();
    sendPromptToApi(text, { appendUserMsg: true, attachment });
  }

  // ================= MOUNT & ENTRANCE CHOREOGRAPHY =================
  function mountDom() {
    if (mounted) return;
    const panel = document.getElementById('tab-koshai');
    if (!panel) return;
    mounted = true;

    stackCountEl = document.getElementById('kai-stack-count');
    stackStageEl = document.getElementById('kai-stack-stage');
    stackDeckEl = document.getElementById('kai-stack-deck');
    stackNavEl = document.getElementById('kai-stack-nav');
    stackPrevBtnEl = document.getElementById('kai-stack-prev');
    stackNextBtnEl = document.getElementById('kai-stack-next');
    chatPanelEl = document.getElementById('kai-chat-panel');
    chatTitleChipEl = document.getElementById('kai-chat-title-chip');
    messagesEl = document.getElementById('kai-messages');
    inputEl = document.getElementById('kai-input');
    inputBarEl = document.getElementById('kai-input-bar');
    limitBarEl = document.getElementById('kai-limit-bar');
    sendBtnEl = document.getElementById('kai-send-btn');
    fileInputEl = document.getElementById('kai-file-input');
    attachBtnEl = document.getElementById('kai-attach-btn');
    attachPreviewEl = document.getElementById('kai-attach-preview');
    attachImgEl = document.getElementById('kai-attach-img');
    attachRemoveBtnEl = document.getElementById('kai-attach-remove');
    attachMetaEl = document.getElementById('kai-attach-meta');
    viewAllBtnEl = document.getElementById('kai-view-all-btn');
    newChatBtnEl = document.getElementById('kai-new-chat-btn');
    gridOverlayEl = document.getElementById('kai-grid-overlay');
    gridCardsEl = document.getElementById('kai-grid-cards');
    gridCloseBtnEl = document.getElementById('kai-grid-close');
    deleteAllBtnEl = document.getElementById('kai-delete-all-btn');
    lightboxEl = document.getElementById('kai-lightbox');
    lightboxImgEl = document.getElementById('kai-lightbox-img');
    lightboxCapEl = document.getElementById('kai-lightbox-cap');
    lightboxCloseBtnEl = document.getElementById('kai-lightbox-close');

    stackPrevBtnEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      cycleStack(-1);
    });
    stackNextBtnEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      cycleStack(1);
    });

    window.addEventListener('resize', () => {
      updateStageScale(STAGE_BASE_HEIGHT);
    });

    stackStageEl?.addEventListener('click', (e) => {
      if (e.target.closest('.kai-stack-nav, .kai-view-all-below')) return;
      if (chats.length > 0) openExpandedGrid();
    });
    viewAllBtnEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      openExpandedGrid();
    });
    newChatBtnEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      startNewChat();
    });

    sendBtnEl?.addEventListener('click', handleSendClick);
    attachBtnEl?.addEventListener('click', () => fileInputEl?.click());
    fileInputEl?.addEventListener('change', () => {
      const file = fileInputEl.files?.[0];
      if (file) handleImageSelected(file);
    });
    attachRemoveBtnEl?.addEventListener('click', clearPendingAttachment);
    inputEl?.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleImageSelected(file);
            return;
          }
        }
      }
    });
    inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendClick();
      }
    });

    messagesEl?.addEventListener('click', (e) => {
      const zoomBtn = e.target.closest('[data-zoom-img]');
      if (zoomBtn) {
        openLightbox(zoomBtn.dataset.zoomImg, zoomBtn.dataset.zoomCap, zoomBtn);
        return;
      }
      const retryBtn = e.target.closest('[data-retry-prompt]');
      if (retryBtn && !isSending) {
        const prompt = retryBtn.dataset.retryPrompt;
        const row = retryBtn.closest('.kai-msg-row');
        if (row) row.remove();
        activeMessages = activeMessages.filter((m) => m.retryPrompt !== prompt);
        sendPromptToApi(prompt, { appendUserMsg: false });
      }
    });

    gridCloseBtnEl?.addEventListener('click', closeExpandedGrid);
    if (deleteAllBtnEl) attachHoldToDeleteAll(deleteAllBtnEl);
    gridOverlayEl?.addEventListener('click', (e) => {
      if (e.target === gridOverlayEl) closeExpandedGrid();
    });

    lightboxCloseBtnEl?.addEventListener('click', closeLightbox);
    lightboxEl?.addEventListener('click', (e) => {
      if (e.target === lightboxEl) closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (activeDynamicLightbox || (lightboxEl && !lightboxEl.hidden)) {
          closeLightbox();
        } else if (isGridOpen) {
          closeExpandedGrid();
        }
      }
    });

    renderStack({ animateDrop: false });
    renderMessages({ stagger: false });
    updateChatHeaderTitle();
    syncDailyMsgLimitFromState();
  }

  function playEntranceChoreography() {
    mountDom();
    if (!chatPanelEl) return;

    if (prefersReducedMotion()) {
      renderStack({ animateDrop: false });
      chatPanelEl.classList.add('is-entered');
      return;
    }

    chatPanelEl.classList.remove('is-entered');
    renderStack({ animateDrop: true });

    const settleDelay = (MAX_SAVED_CHATS - 1) * 190 + 230;
    setTimeout(() => {
      chatPanelEl.classList.add('is-entered');
    }, settleDelay);
  }

  window.KoshifyKoshAI = {
    onAuthReady(sid, completedProvider) {
      if (!sid) return;
      if (typeof completedProvider === 'function') {
        getCompletedSessionsFn = completedProvider;
      }
      const changed = sid !== studentId;
      studentId = sid;
      mountDom();
      if (changed) {
        loadChats();
      }
    },
    onTabOpen() {
      mountDom();
      syncDailyMsgLimitFromState();
      loadChats();
      playEntranceChoreography();
    },
    syncLimit() {
      syncDailyMsgLimitFromState();
    }
  };

  // Pause looping Kosh AI avatar videos automatically whenever hidden or offscreen (saves GPU video decoding)
  if (typeof IntersectionObserver !== 'undefined') {
    const vidObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const v = entry.target;
        if (entry.isIntersecting && !document.hidden) {
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      }
    }, { threshold: 0.01 });
    document.addEventListener('DOMContentLoaded', () => {
      document.querySelectorAll('.kai-avatar-video').forEach((v) => vidObserver.observe(v));
    });
    document.querySelectorAll('.kai-avatar-video').forEach((v) => vidObserver.observe(v));
    document.addEventListener('visibilitychange', () => {
      document.querySelectorAll('.kai-avatar-video').forEach((v) => {
        if (document.hidden) v.pause();
        else if (v.offsetParent !== null) v.play().catch(() => {});
      });
    });
  }
})();
