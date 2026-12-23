(() => {
  'use strict';

  const AVATAR_VIDEO = '/Assets/KoshAI/avatar.mp4';
  const AVATAR_POSTER = '/Assets/KoshAI/avatar.png';
  const STACK_ROTATIONS = [-2.5, 3.2, -4.5, 4.8, -1.8];
  const STACK_OFFSETS_Y = [0, 8, -7, 14, -12];
  const STACK_OFFSETS_X = [0, 6, -7, 10, -4];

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
    text: "Hi! I'm Kosh AI, your Class 6 financial literacy mentor. Ask me anything from your Koshify sessions — banking, simple interest, budgeting, smart shopping, UPI & cyber safety, or mini-businesses!",
    timestamp: Date.now()
  };

  let studentId = null;
  let chats = []; // sorted by updatedAt desc
  let activeChatId = null;
  let activeMessages = [WELCOME_MESSAGE];
  let isSending = false;
  let isGridOpen = false;
  let isAnimating = false;
  let hasPlayedEntrance = false;
  let mounted = false;

  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // DOM refs (filled on mount)
  let stackCountEl;
  let stackStageEl;
  let stackDeckEl;
  let stackHintEl;
  let chatPanelEl;
  let chatTitleChipEl;
  let messagesEl;
  let inputEl;
  let sendBtnEl;
  let viewAllBtnEl;
  let newChatBtnEl;
  let gridOverlayEl;
  let gridCardsEl;
  let gridCloseBtnEl;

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

  function makeChatTitle(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 'New Chat';
    const words = clean.split(' ').slice(0, 5).join(' ');
    return words.length > 34 ? `${words.slice(0, 31)}...` : words;
  }

  function avatarVideoHtml(cls = 'kai-avatar-video') {
    return `<video class="${cls}" src="${AVATAR_VIDEO}" poster="${AVATAR_POSTER}" autoplay loop muted playsinline aria-hidden="true"></video>`;
  }

  function renderVisualHtml(visual) {
    if (!visual || typeof visual !== 'object') return '';
    const titleHtml = visual.title
      ? `<div class="kai-visual-title">${escapeHtml(visual.title)}</div>`
      : '';

    if (visual.type === 'flowchart' && Array.isArray(visual.steps) && visual.steps.length > 0) {
      const nodes = visual.steps
        .map((step, idx) => {
          const arrow = idx < visual.steps.length - 1 ? '<span class="kai-flow-arrow" aria-hidden="true">→</span>' : '';
          return `
            <div class="kai-flow-node">
              <div class="kai-flow-label">${escapeHtml(step.label)}</div>
              ${step.sub ? `<div class="kai-flow-sub">${escapeHtml(step.sub)}</div>` : ''}
            </div>
            ${arrow}
          `;
        })
        .join('');
      return `<div class="kai-visual-card">${titleHtml}<div class="kai-flow-row">${nodes}</div></div>`;
    }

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

    if (visual.type === 'asset' && Array.isArray(visual.items) && visual.items.length > 0) {
      const valid = visual.items.filter((it) => it && ALLOWED_ASSETS.has(String(it.src || '')));
      if (!valid.length) return '';
      const cards = valid
        .map(
          (it) => `
          <div class="kai-asset-item">
            <img src="${escapeHtml(it.src)}" alt="${escapeHtml(it.label || 'Visual aid')}" loading="lazy" />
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
    if (!last || !last.text) return 'Tap to continue this conversation.';
    return String(last.text).replace(/\s+/g, ' ').trim();
  }

  function buildCardElement(chat, index, { allowDelete = false, isStack = false } = {}) {
    const card = document.createElement('article');
    card.className = 'kai-chat-card';
    card.dataset.chatId = chat.id;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Open chat: ${chat.title || 'Untitled Chat'}`);

    if (isStack) {
      const rot = STACK_ROTATIONS[index % STACK_ROTATIONS.length];
      const offY = STACK_OFFSETS_Y[index % STACK_OFFSETS_Y.length];
      const offX = STACK_OFFSETS_X[index % STACK_OFFSETS_X.length];
      const scale = Math.max(0.9, 1 - index * 0.025);
      card.style.setProperty('--stack-rot', `${rot}deg`);
      card.style.setProperty('--stack-y', `${offY}px`);
      card.style.setProperty('--stack-x', `${offX}px`);
      card.style.setProperty('--stack-scale', String(scale));
      card.style.zIndex = String(20 - index);
    }

    const msgCount = Array.isArray(chat.messages) ? chat.messages.length : 0;
    const preview = getLastPreviewText(chat);

    card.innerHTML = `
      <div class="kai-card-top">
        <div class="kai-card-title">${escapeHtml(chat.title || 'Untitled Chat')}</div>
        <span class="kai-card-date">${escapeHtml(formatShortDate(chat.updatedAt || chat.createdAt))}</span>
      </div>
      <div class="kai-card-preview">${escapeHtml(preview)}</div>
      <div class="kai-card-foot">
        <span>${msgCount} ${msgCount === 1 ? 'message' : 'messages'}</span>
        ${allowDelete ? `<button type="button" class="kai-card-delete" data-del-chat="${escapeHtml(chat.id)}" title="Delete chat" aria-label="Delete chat">×</button>` : '<span>Tap to view</span>'}
      </div>
    `;

    return card;
  }

  function renderStack({ animateDrop = false } = {}) {
    if (!stackDeckEl || !stackCountEl) return;
    stackCountEl.textContent = `Past Conversations (${chats.length})`;
    if (viewAllBtnEl) viewAllBtnEl.hidden = chats.length === 0;
    if (stackHintEl) stackHintEl.hidden = chats.length === 0;

    stackDeckEl.innerHTML = '';

    if (chats.length === 0) {
      stackDeckEl.innerHTML = `
        <div class="kai-stack-empty">
          <strong>No past chats yet</strong>
          <span>Ask Kosh AI your first Class 6 money question on the right — your conversations will stack right here.</span>
        </div>
      `;
      return;
    }

    const visible = chats.slice(0, 5);
    // Append in reverse order so index 0 sits cleanly on top
    const cards = visible.map((chat, i) => buildCardElement(chat, i, { isStack: true }));
    cards.slice().reverse().forEach((c) => stackDeckEl.appendChild(c));

    if (!animateDrop || prefersReducedMotion()) {
      cards.forEach((c) => c.classList.add('is-landed'));
      return;
    }

    // Staggered spring drop (70ms apart)
    cards.forEach((card, i) => {
      const dropOrder = cards.length - 1 - i;
      setTimeout(() => {
        card.classList.add('is-landed');
      }, 60 + dropOrder * 72);
    });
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

      const visualHtml = msg.role === 'assistant' ? renderVisualHtml(msg.visual) : '';
      const avatarHtml =
        msg.role === 'assistant' ? `<div class="kai-msg-avatar">${avatarVideoHtml()}</div>` : '';

      row.innerHTML = `
        ${avatarHtml}
        <div class="kai-msg-bubble">${escapeHtml(msg.text || '')}${visualHtml}</div>
      `;
      messagesEl.appendChild(row);
    });

    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function showTypingIndicator() {
    if (!messagesEl) return null;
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
    messagesEl.scrollTop = messagesEl.scrollHeight;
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
    gridCardsEl.innerHTML = '';

    const renderedCards = chats.map((chat, i) => {
      const card = buildCardElement(chat, i, { allowDelete: true, isStack: false });
      card.addEventListener('click', (e) => {
        const delBtn = e.target.closest('[data-del-chat]');
        if (delBtn) {
          e.stopPropagation();
          deleteChat(delBtn.dataset.delChat);
          return;
        }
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

    // FLIP: measure final grid positions, start from tilted stack origin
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
        const delay = Math.min(i * 38, 220);
        card.style.transition = `transform 0.52s var(--kai-ease) ${delay}ms, opacity 0.36s ease ${delay}ms`;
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
    }, 640);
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
      const delay = Math.min(i * 22, 120);
      card.style.transition = `transform 0.38s var(--kai-ease) ${delay}ms, opacity 0.3s ease ${delay}ms`;
      card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.88)`;
      card.style.opacity = '0';
    });

    gridOverlayEl.classList.remove('is-open');
    setTimeout(() => {
      gridOverlayEl.hidden = true;
      isGridOpen = false;
      isAnimating = false;
    }, 420);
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

    // Create floating clone of selected card that glides into Kosh AI Chat Window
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

      // All other cards animate back into tilted stack
      cards.forEach((card, i) => {
        if (card === selectedCardEl) return;
        const r = card.getBoundingClientRect();
        const dx = stackRect.left + stackRect.width / 2 - (r.left + r.width / 2);
        const dy = stackRect.top + stackRect.height / 2 - (r.top + r.height / 2);
        const rot = STACK_ROTATIONS[i % STACK_ROTATIONS.length];
        card.style.transition = 'transform 0.36s var(--kai-ease), opacity 0.28s ease';
        card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.88)`;
        card.style.opacity = '0';
      });

      // Lift & glide selected clone into the Chat Window
      requestAnimationFrame(() => {
        const tx = chatRect.left + chatRect.width / 2 - (selRect.left + selRect.width / 2);
        const ty = chatRect.top + 120 - (selRect.top + selRect.height / 2);
        clone.style.transition = 'transform 0.48s var(--kai-ease), opacity 0.42s ease 0.14s';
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
    }, prefersReducedMotion() ? 140 : 440);
  }

  function startNewChat() {
    if (isGridOpen) closeExpandedGrid();
    chatPanelEl?.classList.add('is-swapping');
    setTimeout(() => {
      activeChatId = null;
      activeMessages = [WELCOME_MESSAGE];
      updateChatHeaderTitle();
      renderMessages({ stagger: true });
      chatPanelEl?.classList.remove('is-swapping');
      inputEl?.focus();
    }, prefersReducedMotion() ? 80 : 180);
  }

  // ================= FIRESTORE PERSISTENCE =================
  function getChatsCollectionRef() {
    if (!window.db || !studentId) return null;
    return window.db.collection('students').doc(studentId).collection('koshChats');
  }

  async function loadChatsFromFirestore() {
    const col = getChatsCollectionRef();
    if (!col) return;
    try {
      const snap = await col.orderBy('updatedAt', 'desc').limit(30).get();
      chats = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderStack({ animateDrop: false });
    } catch (_) {
      // If index/order isn't ready yet, fall back to plain fetch and sort client-side
      try {
        const snap = await col.limit(30).get();
        chats = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : Number(a.updatedAt || 0);
            const tb = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : Number(b.updatedAt || 0);
            return tb - ta;
          });
        renderStack({ animateDrop: false });
      } catch (__) {}
    }
  }

  async function persistActiveChat(titleHint) {
    const col = getChatsCollectionRef();
    if (!col) return;
    const nowTs = typeof firebase !== 'undefined' && firebase.firestore?.FieldValue?.serverTimestamp
      ? firebase.firestore.FieldValue.serverTimestamp()
      : Date.now();

    const cleanMessages = activeMessages.map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      text: String(m.text || ''),
      ...(m.visual ? { visual: m.visual } : {}),
      timestamp: Number(m.timestamp || Date.now())
    }));

    try {
      if (!activeChatId) {
        const docRef = col.doc();
        activeChatId = docRef.id;
        const newTitle = makeChatTitle(titleHint || cleanMessages.find((m) => m.role === 'user')?.text);
        await docRef.set({
          title: newTitle,
          createdAt: nowTs,
          updatedAt: nowTs,
          messages: cleanMessages
        });
        chats.unshift({
          id: activeChatId,
          title: newTitle,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: cleanMessages
        });
        updateChatHeaderTitle();
      } else {
        await col.doc(activeChatId).update({
          updatedAt: nowTs,
          messages: cleanMessages
        });
        const idx = chats.findIndex((c) => c.id === activeChatId);
        if (idx >= 0) {
          chats[idx] = { ...chats[idx], updatedAt: Date.now(), messages: cleanMessages };
          const [moved] = chats.splice(idx, 1);
          chats.unshift(moved);
        }
      }
      renderStack({ animateDrop: false });
    } catch (_) {}
  }

  async function deleteChat(chatId) {
    const col = getChatsCollectionRef();
    chats = chats.filter((c) => c.id !== chatId);
    if (activeChatId === chatId) {
      activeChatId = null;
      activeMessages = [WELCOME_MESSAGE];
      updateChatHeaderTitle();
      renderMessages({ stagger: false });
    }
    renderStack({ animateDrop: false });

    if (isGridOpen) {
      if (chats.length === 0) {
        closeExpandedGrid();
      } else {
        const cardEl = gridCardsEl.querySelector(`[data-chat-id="${CSS.escape(chatId)}"]`);
        if (cardEl) cardEl.remove();
      }
    }

    if (col) {
      try {
        await col.doc(chatId).delete();
      } catch (_) {}
    }
  }

  // ================= SEND MESSAGE TO /api/kosh-ai =================
  async function handleSend() {
    if (isSending || !inputEl) return;
    const text = inputEl.value.trim();
    if (!text) return;

    inputEl.value = '';
    isSending = true;
    if (sendBtnEl) sendBtnEl.disabled = true;

    const userMsg = { role: 'user', text, timestamp: Date.now() };
    activeMessages.push(userMsg);
    renderMessages({ stagger: false });
    await persistActiveChat(text);

    showTypingIndicator();

    try {
      const user = window.auth?.currentUser;
      const token = user ? await user.getIdToken() : '';
      const studentName = window.CURRENT_STUDENT?.fullName || window.CURRENT_STUDENT?.studentName || 'Explorer';
      const historyForApi = activeMessages
        .slice(0, -1)
        .filter((m) => m.text && m !== WELCOME_MESSAGE)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/kosh-ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          message: text,
          history: historyForApi,
          studentName
        })
      });

      const data = await res.json().catch(() => ({}));
      removeTypingIndicator();

      const aiReply = {
        role: 'assistant',
        text: data.reply || "I had a quick hiccup — please ask your Class 6 money question again!",
        visual: data.visual || null,
        timestamp: Date.now()
      };
      activeMessages.push(aiReply);
      renderMessages({ stagger: false });
      await persistActiveChat();
    } catch (_) {
      removeTypingIndicator();
      activeMessages.push({
        role: 'assistant',
        text: "Looks like the network blinked! Please check your connection and try asking again.",
        timestamp: Date.now()
      });
      renderMessages({ stagger: false });
      await persistActiveChat();
    } finally {
      isSending = false;
      if (sendBtnEl) sendBtnEl.disabled = false;
      inputEl?.focus();
    }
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
    stackHintEl = document.getElementById('kai-stack-hint');
    chatPanelEl = document.getElementById('kai-chat-panel');
    chatTitleChipEl = document.getElementById('kai-chat-title-chip');
    messagesEl = document.getElementById('kai-messages');
    inputEl = document.getElementById('kai-input');
    sendBtnEl = document.getElementById('kai-send-btn');
    viewAllBtnEl = document.getElementById('kai-view-all-btn');
    newChatBtnEl = document.getElementById('kai-new-chat-btn');
    gridOverlayEl = document.getElementById('kai-grid-overlay');
    gridCardsEl = document.getElementById('kai-grid-cards');
    gridCloseBtnEl = document.getElementById('kai-grid-close');

    stackStageEl?.addEventListener('click', () => {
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

    sendBtnEl?.addEventListener('click', handleSend);
    inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });

    gridCloseBtnEl?.addEventListener('click', closeExpandedGrid);
    gridOverlayEl?.addEventListener('click', (e) => {
      if (e.target === gridOverlayEl) closeExpandedGrid();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isGridOpen) closeExpandedGrid();
    });

    renderStack({ animateDrop: false });
    renderMessages({ stagger: false });
    updateChatHeaderTitle();
  }

  function playEntranceChoreography() {
    mountDom();
    if (!chatPanelEl) return;

    if (prefersReducedMotion()) {
      renderStack({ animateDrop: false });
      chatPanelEl.classList.add('is-entered');
      return;
    }

    // Step 1: Reset chat window & drop stack pages one by one
    chatPanelEl.classList.remove('is-entered');
    renderStack({ animateDrop: true });

    // Step 2: ONLY AFTER stack finishes settling (~520ms), reveal chat window
    const visibleCount = Math.min(chats.length, 5);
    const settleDelay = visibleCount > 0 ? 460 + Math.max(0, visibleCount - 1) * 55 : 140;
    setTimeout(() => {
      chatPanelEl.classList.add('is-entered');
    }, settleDelay);
  }

  window.KoshifyKoshAI = {
    onAuthReady(sid) {
      if (!sid) return;
      const changed = sid !== studentId;
      studentId = sid;
      mountDom();
      if (changed) {
        loadChatsFromFirestore();
      }
    },
    onTabOpen() {
      mountDom();
      if (!hasPlayedEntrance) {
        hasPlayedEntrance = true;
        playEntranceChoreography();
      } else {
        playEntranceChoreography();
      }
    }
  };
})();
