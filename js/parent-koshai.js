(() => {
  'use strict';

  const AVATAR_VIDEO = '/Assets/KoshAI/avatar.mp4';
  const AVATAR_POSTER = '/Assets/KoshAI/avatar.png';
  const MAX_SAVED_CHATS = 10;
  const PAPERCLIP_SVG = `<svg class="kai-paperclip" viewBox="0 0 14 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 11v19.5a3.5 3.5 0 0 1-7 0V7a2.5 2.5 0 0 1 5 0v19a1.5 1.5 0 0 1-3 0V12"/></svg>`;
  const ZOOM_BADGE_HTML = `<span class="kai-zoom-badge" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg></span>`;
  const STACK_ROTATIONS = [-2.5, 3.2, -4.5, 4.8, -1.8];
  const STAGE_BASE_WIDTH = 420;
  const STAGE_BASE_HEIGHT = 390;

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

  let studentId = null;
  let chats = [];
  let activeChatId = null;
  let activeChatMsgSig = '';
  let stackOffset = 0;
  let isCycling = false;
  let isEntrancePlaying = false;
  let isGridOpen = false;
  let isAnimating = false;
  let chatsUnsub = null;
  let pollTimer = null;
  let mounted = false;

  let stackCountEl;
  let stackStageEl;
  let stackDeckEl;
  let stackNavEl;
  let stackPrevBtnEl;
  let stackNextBtnEl;
  let chatPanelEl;
  let chatTitleChipEl;
  let messagesEl;
  let viewAllBtnEl;
  let gridOverlayEl;
  let gridCardsEl;
  let gridCloseBtnEl;

  let activeDynamicLightbox = null;
  let activeThumbEl = null;
  let lightboxClosing = false;
  let prevBodyOverflow = '';

  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toMillis(ts) {
    if (!ts) return 0;
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts === 'number') return ts;
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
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

  function getChildDisplayName() {
    const s = window.CURRENT_STUDENT;
    const raw = s && (s.fullName || s.studentName || s.name);
    return raw ? String(raw).trim() : 'Student';
  }

  function getCardTitleText(chat) {
    if (chat?.title && String(chat.title).trim()) return String(chat.title).trim();
    const msgs = Array.isArray(chat?.messages) ? chat.messages : [];
    const firstUser = msgs.find((m) => m && m.role === 'user' && String(m.text || '').trim());
    if (firstUser) return String(firstUser.text).replace(/\s+/g, ' ').trim();
    return 'Untitled';
  }

  function avatarVideoHtml(cls = 'kai-avatar-video') {
    return `<video class="${cls}" src="${AVATAR_VIDEO}" poster="${AVATAR_POSTER}" autoplay loop muted playsinline aria-hidden="true"></video>`;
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

  // ================= FLIP ANIMATED LIGHTBOX =================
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
    if (lightboxClosing || !activeDynamicLightbox) return;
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
      const onEnd = () => { if (!cleaned) { cleaned = true; finish(); } };
      bigImg.addEventListener('transitionend', onEnd, { once: true });
      setTimeout(onEnd, 430);
    } else {
      overlay.classList.remove('is-open');
      setTimeout(finish, 320);
    }
  }

  // ================= VISUAL & MESSAGE RENDERING =================
  function renderVisualHtml(visual) {
    if (!visual || typeof visual !== 'object') return '';
    const titleHtml = visual.title ? `<div class="kai-visual-title">${escapeHtml(visual.title)}</div>` : '';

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

    if (visual.type === 'math') {
      const formulaHtml = visual.formula ? `<div class="kai-math-formula">${escapeHtml(visual.formula)}</div>` : '';
      const stepsHtml = Array.isArray(visual.steps)
        ? `<div class="kai-math-steps">${visual.steps.map((s) => `<div>• ${escapeHtml(s)}</div>`).join('')}</div>`
        : '';
      const resultHtml = visual.result ? `<div class="kai-math-result">${escapeHtml(visual.result)}</div>` : '';
      return `<div class="kai-visual-card">${titleHtml}${formulaHtml}${stepsHtml}${resultHtml}</div>`;
    }

    if (visual.type === 'asset') {
      const rawItems = Array.isArray(visual.items) && visual.items.length > 0
        ? visual.items
        : visual.src ? [{ src: visual.src, label: visual.label || '', caption: visual.caption || '' }] : [];
      const valid = rawItems.filter((it) => it && ALLOWED_ASSETS.has(String(it.src || '')));
      if (!valid.length) return '';
      const cards = valid
        .map((it) => `
          <div class="kai-asset-item">
            <button type="button" class="kai-zoom-thumb" data-zoom-img="${escapeHtml(it.src)}" data-zoom-cap="${escapeHtml(it.caption || it.label || 'Visual aid')}" aria-label="Zoom ${escapeHtml(it.label || 'visual aid')}">
              <img src="${escapeHtml(it.src)}" alt="${escapeHtml(it.label || 'Visual aid')}" loading="lazy" />
              ${ZOOM_BADGE_HTML}
            </button>
            ${it.label ? `<div class="kai-asset-label">${escapeHtml(it.label)}</div>` : ''}
            ${it.caption ? `<div class="kai-asset-cap">${escapeHtml(it.caption)}</div>` : ''}
          </div>
        `)
        .join('');
      return `<div class="kai-visual-card">${titleHtml}<div class="kai-asset-grid">${cards}</div></div>`;
    }

    return '';
  }

  function renderMiniThreadHtml(chat, { isStack = false, slot = null } = {}) {
    const rawMsgs = (Array.isArray(chat?.messages) ? chat.messages : [])
      .filter((m) => m && (String(m.text || '').trim() || m.imageDataUrl));
    const maxItems = isStack ? (slot === 1 || slot === 2 ? 3 : 2) : 3;
    const slice = rawMsgs.slice(-maxItems);
    if (slice.length === 0) return '<div class="kai-mini-thread"></div>';

    const childName = getChildDisplayName();
    return `
      <div class="kai-mini-thread">
        ${slice
        .map((m, idx) => {
          const isUser = m.role === 'user';
          const senderName = isUser ? childName : 'Kosh AI';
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

  function getCardContentSignature(chat) {
    if (!chat) return 'blank';
    const msgs = Array.isArray(chat.messages) ? chat.messages : [];
    const tail = msgs.slice(-3).map((m) => `${m?.role || ''}:${String(m?.text || '').slice(0, 60)}:${m?.imageDataUrl ? '1' : '0'}`).join('|');
    return `${chat.id}::${getCardTitleText(chat)}::${msgs.length}::${tail}`;
  }

  function buildCardElement(chat, index, { isStack = false, slot = null, showPaperclip = false } = {}) {
    const card = document.createElement('article');
    card.className = 'kai-chat-card';
    card.dataset.chatId = chat.id;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    const titleText = getCardTitleText(chat);
    card.setAttribute('aria-label', isStack ? `Expand past conversations (includes: ${titleText})` : `View Kosh AI chat: ${titleText}`);
    if (isStack) card.dataset.stackSlot = String(slot !== null ? slot : index + 1);

    const msgCount = Array.isArray(chat.messages) ? chat.messages.length : 0;
    card.innerHTML = `
      ${showPaperclip ? PAPERCLIP_SVG : ''}
      <div class="kai-card-top">
        <div class="kai-card-title">${escapeHtml(titleText)}</div>
      </div>
      ${renderMiniThreadHtml(chat, { isStack, slot })}
      <div class="kai-card-foot">
        <span>${msgCount} ${msgCount === 1 ? 'message' : 'messages'}</span>
        <span>Tap to read</span>
      </div>
    `;

    if (isStack) {
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          if (chats.length > 0) openExpandedGrid();
        }
      });
    }
    return card;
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
    for (let slot = 1; slot <= filledCount; slot++) geoms[slot] = computeSlotGeometry(slot);

    if (dir > 0) {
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

  function renderStack({ animateDrop = false } = {}) {
    if (!stackDeckEl || !stackCountEl) return;
    const totalChats = chats.length;
    stackCountEl.textContent = `Past Conversations (${totalChats} / ${MAX_SAVED_CHATS})`;
    if (viewAllBtnEl) viewAllBtnEl.hidden = totalChats === 0;
    if (stackNavEl) stackNavEl.hidden = totalChats < 2;

    let scaler = stackDeckEl.parentElement;
    if (stackStageEl && (!scaler || !scaler.classList.contains('kai-stack-scaler'))) {
      scaler = document.createElement('div');
      scaler.className = 'kai-stack-scaler';
      stackStageEl.insertBefore(scaler, stackDeckEl);
      scaler.appendChild(stackDeckEl);
    }

    const visibleChats = getRotatedVisibleChats();
    const filledCount = visibleChats.length;

    const existingSlots = new Map();
    stackDeckEl.querySelectorAll('[data-stack-slot]').forEach((el) => {
      existingSlots.set(Number(el.dataset.stackSlot), el);
    });

    if (isEntrancePlaying && !animateDrop) return;
    const useInPlace = !animateDrop && existingSlots.size === 10;
    const allSheets = [];

    if (!useInPlace) stackDeckEl.innerHTML = '';

    for (let slot = 1; slot <= 10; slot++) {
      const isFilled = slot <= filledCount;
      const chat = isFilled ? visibleChats[slot - 1] : null;
      const geom = computeSlotGeometry(slot);
      const showPaperclip = slot === 3;
      const newSig = getCardContentSignature(chat);

      let el = useInPlace ? existingSlots.get(slot) : null;
      let updatedSameChat = false;

      if (el) {
        const prevIsFilled = el.classList.contains('kai-chat-card');
        const prevSig = el.dataset.cardSig || '';
        const prevChatId = el.dataset.chatId || '';

        if (prevIsFilled !== isFilled) {
          const replacement = isFilled
            ? buildCardElement(chat, slot - 1, { isStack: true, slot, showPaperclip })
            : createBlankCard(slot, showPaperclip);
          el.replaceWith(replacement);
          el = replacement;
        } else if (isFilled && prevSig !== newSig) {
          updatedSameChat = prevChatId === chat.id;
          const titleEl = el.querySelector('.kai-card-title');
          const titleText = getCardTitleText(chat);
          if (titleEl && titleEl.textContent !== titleText) titleEl.textContent = titleText;
          el.dataset.chatId = chat.id;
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
        }
        el.dataset.cardSig = newSig;
        el.classList.remove('is-lifting-back', 'is-pulling-front', 'is-shifting', 'is-entering');
      } else {
        el = isFilled
          ? buildCardElement(chat, slot - 1, { isStack: true, slot, showPaperclip })
          : createBlankCard(slot, showPaperclip);
        el.dataset.cardSig = newSig;
      }

      el.style.left = `${geom.left}px`;
      el.style.top = `${geom.top}px`;
      el.style.width = `${geom.width}px`;
      el.style.height = `${geom.height}px`;
      el.style.zIndex = String(geom.zIndex);
      el.style.setProperty('--rot', `${geom.rot}deg`);
      el.classList.add('is-landed');

      if (!useInPlace) allSheets.push(el);
    }

    if (!useInPlace) {
      for (let i = allSheets.length - 1; i >= 0; i--) stackDeckEl.appendChild(allSheets[i]);
    }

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

    updateStageScale(STAGE_BASE_HEIGHT);

    if (prefersReducedMotion() || useInPlace || !animateDrop) return;

    isEntrancePlaying = true;
    const backToFront = allSheets.slice().reverse();
    const staggerMs = 190;
    const dropMs = 230;
    backToFront.forEach((el, idx) => {
      el.style.animationDelay = `${idx * staggerMs}ms`;
      el.classList.add('is-stack-dropping');
    });
    setTimeout(() => {
      isEntrancePlaying = false;
      backToFront.forEach((el) => {
        el.classList.remove('is-stack-dropping');
        el.style.animationDelay = '';
      });
    }, (backToFront.length - 1) * staggerMs + dropMs + 40);
  }

  function scrollMessagesToBottom() {
    if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderActiveChat({ stagger = false, force = false } = {}) {
    if (!messagesEl) return;
    const chat = chats.find((c) => c.id === activeChatId) || null;

    if (!chat) {
      if (chatTitleChipEl) chatTitleChipEl.textContent = 'Select a chat';
      const emptySig = '__empty__';
      if (!force && activeChatMsgSig === emptySig) return;
      activeChatMsgSig = emptySig;
      messagesEl.innerHTML = `<div class="kai-empty-center">Open a conversation to view chat history</div>`;
      return;
    }

    if (chatTitleChipEl) chatTitleChipEl.textContent = getCardTitleText(chat);
    const msgs = Array.isArray(chat.messages) ? chat.messages : [];
    const sig = getCardContentSignature(chat);
    if (!force && sig === activeChatMsgSig) return;
    activeChatMsgSig = sig;

    messagesEl.innerHTML = '';
    msgs.forEach((msg, idx) => {
      const row = document.createElement('div');
      row.className = `kai-msg-row ${msg.role === 'user' ? 'is-user' : 'is-ai'}`;
      if (stagger && !prefersReducedMotion()) {
        row.style.animationDelay = `${Math.min(idx * 45, 280)}ms`;
      }
      const userImgHtml =
        msg.role === 'user' && msg.imageDataUrl && String(msg.imageDataUrl).startsWith('data:image/')
          ? `<button type="button" class="kai-user-image-btn kai-zoom-thumb" data-zoom-img="${escapeHtml(msg.imageDataUrl)}" data-zoom-cap="Uploaded image" aria-label="Zoom uploaded image"><img src="${escapeHtml(msg.imageDataUrl)}" alt="Uploaded image" loading="lazy" />${ZOOM_BADGE_HTML}</button>`
          : '';
      const visualHtml = msg.role === 'assistant' ? renderVisualHtml(msg.visual) : '';
      const avatarHtml = msg.role === 'assistant' ? `<div class="kai-msg-avatar">${avatarVideoHtml()}</div>` : '';
      row.innerHTML = `${avatarHtml}<div class="kai-msg-bubble">${userImgHtml}${escapeHtml(msg.text || '')}${visualHtml}</div>`;
      messagesEl.appendChild(row);
    });

    scrollMessagesToBottom();
    messagesEl.querySelectorAll('img').forEach((img) => {
      if (!img.complete) img.addEventListener('load', scrollMessagesToBottom, { once: true });
    });
  }

  // ================= VIEW ALL EXPANDED GALLERY (READ-ONLY) =================
  function getStackDeckCenterRect() {
    if (!stackDeckEl) return { left: 100, top: 200, width: 320, height: 152 };
    const topCard = stackDeckEl.querySelector('.kai-chat-card');
    return topCard ? topCard.getBoundingClientRect() : stackDeckEl.getBoundingClientRect();
  }

  function populateGridCards() {
    if (!gridCardsEl) return;
    const gridCountEl = document.getElementById('pkai-grid-count');
    if (gridCountEl) gridCountEl.textContent = `Past Conversations (${chats.length} / ${MAX_SAVED_CHATS})`;
    gridCardsEl.innerHTML = '';

    return chats.map((chat, i) => {
      const card = buildCardElement(chat, i, { isStack: false });
      card.addEventListener('click', () => selectChatFromGrid(chat.id, card));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectChatFromGrid(chat.id, card);
        }
      });
      gridCardsEl.appendChild(card);
      return card;
    });
  }

  function openExpandedGrid() {
    if (isGridOpen || isAnimating || chats.length === 0) return;
    isAnimating = true;
    isGridOpen = true;
    const originRect = getStackDeckCenterRect();
    const renderedCards = populateGridCards() || [];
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
        const delay = Math.min(i * 65, 420);
        card.style.transition = `transform 0.65s var(--kai-ease) ${delay}ms, opacity 0.45s ease ${delay}ms`;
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
    }, 950);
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
      }, 140);
      return;
    }

    cards.forEach((card, i) => {
      const target = card.getBoundingClientRect();
      const dx = originRect.left + originRect.width / 2 - (target.left + target.width / 2);
      const dy = originRect.top + originRect.height / 2 - (target.top + target.height / 2);
      const rot = STACK_ROTATIONS[i % STACK_ROTATIONS.length];
      const delay = Math.min(i * 35, 180);
      card.style.transition = `transform 0.55s var(--kai-ease) ${delay}ms, opacity 0.42s ease ${delay}ms`;
      card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.88)`;
      card.style.opacity = '0';
    });

    gridOverlayEl.classList.remove('is-open');
    setTimeout(() => {
      gridOverlayEl.hidden = true;
      isGridOpen = false;
      isAnimating = false;
    }, 620);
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
        card.style.transition = 'transform 0.55s var(--kai-ease), opacity 0.42s ease';
        card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.88)`;
        card.style.opacity = '0';
      });

      requestAnimationFrame(() => {
        const tx = chatRect.left + chatRect.width / 2 - (selRect.left + selRect.width / 2);
        const ty = chatRect.top + 120 - (selRect.top + selRect.height / 2);
        clone.style.transition = 'transform 0.65s var(--kai-ease), opacity 0.45s ease 0.2s';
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
      renderActiveChat({ stagger: true, force: true });
      chatPanelEl.classList.remove('is-swapping');
      isAnimating = false;
    }, prefersReducedMotion() ? 140 : 640);
  }

  // ================= REAL-TIME SYNC (FIRESTORE SNAPSHOT + SERVER API FALLBACK) =================
  function applyChatsList(list) {
    chats = (Array.isArray(list) ? list : [])
      .slice()
      .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));

    if (activeChatId && !chats.some((c) => c.id === activeChatId)) {
      activeChatId = null;
    }

    renderStack({ animateDrop: false });
    if (isGridOpen && !isAnimating) populateGridCards();
    renderActiveChat({ stagger: false, force: false });
  }

  async function fetchChatsFromApi() {
    const user = window.auth?.currentUser;
    if (!user || !studentId) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'get-kosh-chats', studentId })
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data.chats)) {
        applyChatsList(data.chats);
      }
    } catch (_) { }
  }

  function startApiPolling() {
    if (pollTimer) return;
    fetchChatsFromApi();
    pollTimer = setInterval(() => {
      if (!document.hidden) fetchChatsFromApi();
    }, 4000);
  }

  function subscribeToChats() {
    if (!studentId) return;
    if (typeof chatsUnsub === 'function') {
      try { chatsUnsub(); } catch (_) { }
      chatsUnsub = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }

    // Immediate server fetch guarantees chats load even if client Firestore rules restrict parent reads on koshChats
    fetchChatsFromApi();

    if (!window.db) {
      startApiPolling();
      return;
    }

    const colRef = window.db.collection('students').doc(studentId).collection('koshChats');
    const handleSnap = (snap) => {
      applyChatsList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    const handleErr = (err) => {
      console.warn('[Parent Kosh AI] Snapshot fallback to server API:', err?.code || err?.message || err);
      startApiPolling();
    };

    try {
      chatsUnsub = colRef.orderBy('updatedAt', 'desc').limit(40).onSnapshot(
        handleSnap,
        () => {
          try {
            chatsUnsub = colRef.limit(40).onSnapshot(handleSnap, handleErr);
          } catch (e) {
            handleErr(e);
          }
        }
      );
    } catch (e) {
      handleErr(e);
    }
  }

  // ================= MOUNT & PUBLIC API =================
  function mountDom() {
    if (mounted) return;
    if (!document.getElementById('pkai-workspace')) return;
    mounted = true;

    stackCountEl = document.getElementById('pkai-stack-count');
    stackStageEl = document.getElementById('pkai-stack-stage');
    stackDeckEl = document.getElementById('pkai-stack-deck');
    stackNavEl = document.getElementById('pkai-stack-nav');
    stackPrevBtnEl = document.getElementById('pkai-stack-prev');
    stackNextBtnEl = document.getElementById('pkai-stack-next');
    chatPanelEl = document.getElementById('pkai-chat-panel');
    chatTitleChipEl = document.getElementById('pkai-chat-title-chip');
    messagesEl = document.getElementById('pkai-messages');
    viewAllBtnEl = document.getElementById('pkai-view-all-btn');
    gridOverlayEl = document.getElementById('pkai-grid-overlay');
    gridCardsEl = document.getElementById('pkai-grid-cards');
    gridCloseBtnEl = document.getElementById('pkai-grid-close');

    stackPrevBtnEl?.addEventListener('click', (e) => { e.stopPropagation(); cycleStack(-1); });
    stackNextBtnEl?.addEventListener('click', (e) => { e.stopPropagation(); cycleStack(1); });
    stackStageEl?.addEventListener('click', (e) => {
      if (e.target.closest('.kai-stack-nav')) return;
      if (chats.length > 0) openExpandedGrid();
    });
    viewAllBtnEl?.addEventListener('click', (e) => { e.stopPropagation(); openExpandedGrid(); });
    gridCloseBtnEl?.addEventListener('click', closeExpandedGrid);
    gridOverlayEl?.addEventListener('click', (e) => {
      if (e.target === gridOverlayEl) closeExpandedGrid();
    });
    messagesEl?.addEventListener('click', (e) => {
      const zoomBtn = e.target.closest('[data-zoom-img]');
      if (zoomBtn) openLightbox(zoomBtn.dataset.zoomImg, zoomBtn.dataset.zoomCap, zoomBtn);
    });
    window.addEventListener('resize', () => updateStageScale(STAGE_BASE_HEIGHT));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (activeDynamicLightbox) closeLightbox();
        else if (isGridOpen) closeExpandedGrid();
      }
    });

    renderStack({ animateDrop: false });
    renderActiveChat({ stagger: false, force: true });
  }

  window.KoshifyParentKoshAI = {
    onAuthReady(sid) {
      if (!sid) return;
      const changed = sid !== studentId;
      studentId = sid;
      mountDom();
      if (changed) subscribeToChats();
    },
    onTabOpen() {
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
      setTimeout(() => chatPanelEl.classList.add('is-entered'), settleDelay);
    },
    cleanup() {
      if (typeof chatsUnsub === 'function') {
        try { chatsUnsub(); } catch (_) { }
        chatsUnsub = null;
      }
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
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
    document.querySelectorAll('.kai-avatar-video').forEach((v) => vidObserver.observe(v));
    document.addEventListener('visibilitychange', () => {
      document.querySelectorAll('.kai-avatar-video').forEach((v) => {
        if (document.hidden) v.pause();
        else if (v.offsetParent !== null) v.play().catch(() => {});
      });
    });
  }
})();
