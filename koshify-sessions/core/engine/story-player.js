/**
 * Koshify Story Player (Master Controller)
 * - Auto-playing visual story engine (NO voiceover, captions ALWAYS ON).
 * - Scene duration scales automatically with caption word count.
 * - GATED PROGRESSION: Next stays locked until the current scene/section finishes once;
 *   going back with Prev keeps Next unlocked for already-completed scenes/sections.
 * - MID-SESSION PROGRESS SYNC: Saves exact phase, scene, completed scenes, playground
 *   progress, and quiz answers to localStorage + posts to parent (student.js -> server).
 */
(function (global) {
  function resolveBg(basePath, name) {
    if (!name) return '';
    if (name.includes('.') || name.startsWith('http') || name.startsWith('/')) {
      return name.startsWith('http') || name.startsWith('/') ? name : `${basePath}/assets/backgrounds/${name}`;
    }
    return `${basePath}/assets/backgrounds/${name}.png`;
  }

  function resolveIcon(basePath, name) {
    if (!name) return '';
    if (name.includes('.') || name.startsWith('http') || name.startsWith('/')) {
      return name.startsWith('http') || name.startsWith('/') ? name : `${basePath}/assets/icons/${name}`;
    }
    return `${basePath}/assets/icons/${name}.svg`;
  }

  function getCaptionText(scene) {
    return String(scene?.caption || scene?.narration || '').trim();
  }

  function computeSceneDurationMs(scene) {
    const text = getCaptionText(scene);
    if (!text) return Math.max(4500, scene?.durationMs || 6000);
    const words = text.split(/\s+/).filter(Boolean).length;
    return Math.max(4500, Math.round(words * 420 + 2200));
  }

  async function loadJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
    return res.json();
  }

  function createDefaultState() {
    return {
      phase: 'story',
      sceneIdx: 0,
      completedScenes: [],
      unlockedSceneMax: 0,
      storyDone: false,
      playground: { solvedIndices: [], drillSelectedIds: [] },
      playgroundDone: false,
      quiz: { index: 0, answers: {} },
      savedAt: Date.now()
    };
  }

  function mergeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;
    return {
      phase: ['story', 'playground', 'quiz'].includes(raw.phase) ? raw.phase : 'story',
      sceneIdx: Math.max(0, Number(raw.sceneIdx || 0)),
      completedScenes: Array.isArray(raw.completedScenes) ? Array.from(new Set(raw.completedScenes.map(Number))) : [],
      unlockedSceneMax: Math.max(0, Number(raw.unlockedSceneMax || 0)),
      storyDone: Boolean(raw.storyDone),
      playground: {
        solvedIndices: Array.isArray(raw.playground?.solvedIndices) ? Array.from(new Set(raw.playground.solvedIndices.map(Number))) : [],
        drillSelectedIds: Array.isArray(raw.playground?.drillSelectedIds) ? Array.from(new Set(raw.playground.drillSelectedIds.map(Number))) : []
      },
      playgroundDone: Boolean(raw.playgroundDone),
      quiz: {
        index: Math.max(0, Number(raw.quiz?.index || 0)),
        answers: raw.quiz?.answers && typeof raw.quiz.answers === 'object' ? Object.assign({}, raw.quiz.answers) : {}
      },
      savedAt: Number(raw.savedAt || Date.now())
    };
  }

  function renderPlayground(containerEl, pg, { state, onStateChange, onPrevSection, onNextSection }) {
    const items = Array.isArray(pg?.items) ? pg.items : [];
    const mode = pg?.mode || 'threat-test';
    containerEl.innerHTML = '';

    const shell = document.createElement('section');
    shell.className = 'k-card-shell';
    containerEl.appendChild(shell);

    const solvedSet = new Set(state.playground.solvedIndices || []);
    const drillSelected = [...(state.playground.drillSelectedIds || [])];
    const doneCount = mode === 'ordered-drill' ? drillSelected.length : solvedSet.size;
    const isComplete = state.playgroundDone || (items.length > 0 && doneCount >= items.length);
    if (isComplete) state.playgroundDone = true;

    const head = document.createElement('div');
    head.className = 'k-card-head';
    head.innerHTML = `
      <div>
        <h2 class="k-card-title">${pg.heading || 'Interactive Playground'}</h2>
        <p class="k-card-sub">${pg.instruction || 'Complete all items below to unlock the Quick Check.'}</p>
      </div>
      <span class="k-score-pill" data-role="pg-progress">${doneCount} / ${items.length} Done</span>
    `;
    shell.appendChild(head);

    const body = document.createElement('div');
    body.style.display = 'flex';
    body.style.flexDirection = 'column';
    body.style.gap = '12px';
    shell.appendChild(body);

    const footer = document.createElement('div');
    footer.className = 'k-qc-footer';
    footer.innerHTML = `
      <button type="button" class="k-btn" data-role="back-story">← Back to Story</button>
      <button type="button" class="k-btn k-btn-primary" data-role="to-quiz" ${isComplete ? '' : 'disabled'}>Next: Quick Check →</button>
    `;
    shell.appendChild(footer);

    const progressEl = head.querySelector('[data-role="pg-progress"]');
    const toQuizBtn = footer.querySelector('[data-role="to-quiz"]');
    footer.querySelector('[data-role="back-story"]').addEventListener('click', () => onPrevSection && onPrevSection());
    toQuizBtn.addEventListener('click', () => {
      if (state.playgroundDone) onNextSection && onNextSection();
    });

    if (mode === 'ordered-drill') {
      const list = document.createElement('div');
      list.className = 'k-drill-list';
      const feedback = document.createElement('div');
      feedback.className = 'k-feedback-box k-hidden';

      if (drillSelected.length === items.length && items.length > 0) {
        feedback.classList.remove('k-hidden');
        feedback.classList.add('is-good');
        feedback.textContent = 'All steps completed in the right order! Quick Check is unlocked.';
      }

      items.forEach((step) => {
        const alreadyPos = drillSelected.indexOf(step.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `k-drill-btn${alreadyPos >= 0 ? ' is-selected' : ''}`;
        btn.dataset.stepId = String(step.id);
        btn.innerHTML = `<span class="k-drill-num">${alreadyPos >= 0 ? alreadyPos + 1 : '?'}</span><span>${step.label}</span>`;
        btn.addEventListener('click', () => {
          if (drillSelected.includes(step.id)) return;
          const expectedOrder = drillSelected.length + 1;
          if (step.order === expectedOrder) {
            drillSelected.push(step.id);
            state.playground.drillSelectedIds = [...drillSelected];
            btn.classList.add('is-selected');
            btn.querySelector('.k-drill-num').textContent = String(expectedOrder);
            progressEl.textContent = `${drillSelected.length} / ${items.length} Done`;
            feedback.classList.remove('k-hidden', 'is-bad');
            feedback.classList.add('is-good');
            feedback.textContent = `Step ${expectedOrder} locked in! ${step.feedback || ''}`;
            if (drillSelected.length >= items.length) {
              state.playgroundDone = true;
              toQuizBtn.disabled = false;
            }
            onStateChange();
          } else {
            feedback.classList.remove('k-hidden', 'is-good');
            feedback.classList.add('is-bad');
            feedback.textContent = `Not quite — think about what should happen in Step ${expectedOrder} first.`;
          }
        });
        list.appendChild(btn);
      });
      body.appendChild(list);
      body.appendChild(feedback);
      return;
    }

    items.forEach((item, idx) => {
      const alreadySolved = solvedSet.has(idx);
      const card = document.createElement('div');
      card.className = 'k-pg-item';
      card.innerHTML = `
        <p class="k-pg-prompt">${idx + 1}. ${item.prompt}</p>
        <div class="k-pg-options" data-role="opts"></div>
        <div class="k-feedback-box ${alreadySolved ? 'is-good' : 'k-hidden'}" data-role="fb">${alreadySolved ? (item.explain || 'Correct!') : ''}</div>
      `;
      const optsEl = card.querySelector('[data-role="opts"]');
      const fbEl = card.querySelector('[data-role="fb"]');

      (item.options || []).forEach((opt, oi) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'k-opt-btn';
        btn.textContent = typeof opt === 'string' ? opt : opt.label;
        if (alreadySolved) {
          btn.disabled = true;
          if (oi === item.correctIndex) btn.classList.add('is-correct');
        }
        btn.addEventListener('click', () => {
          if (solvedSet.has(idx)) return;
          const isRight = oi === item.correctIndex;
          optsEl.querySelectorAll('.k-opt-btn').forEach((b) => b.classList.remove('is-wrong'));
          fbEl.classList.remove('k-hidden', 'is-good', 'is-bad');
          if (isRight) {
            btn.classList.add('is-correct');
            optsEl.querySelectorAll('.k-opt-btn').forEach((b) => { b.disabled = true; });
            fbEl.classList.add('is-good');
            fbEl.textContent = item.explain || 'Correct!';
            solvedSet.add(idx);
            state.playground.solvedIndices = Array.from(solvedSet);
            progressEl.textContent = `${solvedSet.size} / ${items.length} Done`;
            if (solvedSet.size >= items.length) {
              state.playgroundDone = true;
              toQuizBtn.disabled = false;
            }
            onStateChange();
          } else {
            btn.classList.add('is-wrong');
            fbEl.classList.add('is-bad');
            fbEl.textContent = item.wrongHint || 'Try another option!';
          }
        });
        optsEl.appendChild(btn);
      });
      body.appendChild(card);
    });
  }

  function renderOverlay(overlayEl, scene, coreBasePath) {
    overlayEl.innerHTML = '';
    const ov = scene.overlay || {};

    if (ov.type === 'split-screen') {
      const grid = document.createElement('div');
      grid.className = 'k-split-grid';
      grid.innerHTML = `
        <div class="k-split-panel k-split-panel--danger">
          <div class="k-split-title">${ov.left?.title || ''}</div>
          <div class="k-split-meta">${ov.left?.subtitle || ''}</div>
        </div>
        <div class="k-split-panel k-split-panel--safe">
          <div class="k-split-title">${ov.right?.title || ''}</div>
          <div class="k-split-meta">${ov.right?.subtitle || ''}</div>
        </div>
      `;
      overlayEl.appendChild(grid);
      global.KoshifyAnimations.splitScreenWipe(grid, 0.08);
      return;
    }

    if (ov.type === 'stamp') {
      const wrap = document.createElement('div');
      wrap.className = 'k-stamp-wrap';
      wrap.innerHTML = `
        <div class="k-stamp-question">${ov.question || ''}</div>
        <div class="k-stamp-badge">${ov.stamp || 'MYTH!'}</div>
        <div class="k-stamp-verdict">${ov.verdict || ''}</div>
      `;
      overlayEl.appendChild(wrap);
      global.KoshifyAnimations.stampSlam(wrap.querySelector('.k-stamp-badge'), 0.45);
      global.KoshifyAnimations.popBubble(wrap.querySelector('.k-stamp-verdict'), 1.1);
      return;
    }

    if (ov.type === 'ledger') {
      const table = document.createElement('div');
      table.className = 'k-ledger';
      table.innerHTML = `
        <div class="k-ledger-row k-ledger-head">
          <div>Day</div><div>Details</div><div>Change</div><div>Balance</div>
        </div>
      `;
      overlayEl.appendChild(table);
      (ov.rows || []).forEach((r, idx) => {
        const row = document.createElement('div');
        row.className = 'k-ledger-row';
        const chClass = r.kind === 'in' ? 'k-ledger-in' : (r.kind === 'out' ? 'k-ledger-out' : '');
        row.innerHTML = `
          <div>${r.day}</div>
          <div>${r.detail}</div>
          <div class="${chClass}">${r.change}</div>
          <div class="k-ledger-bal">${r.balance}</div>
        `;
        table.appendChild(row);
        global.KoshifyAnimations.ledgerRowTypeIn(row, 0.25 + idx * 0.45);
      });
      return;
    }

    if (ov.type === 'racetrack') {
      const track = document.createElement('div');
      track.className = 'k-racetrack';
      (ov.lanes || []).forEach((lane, idx) => {
        const el = document.createElement('div');
        el.className = 'k-lane';
        el.innerHTML = `
          <div class="k-lane-fill" style="background:${lane.color || '#24826B'};"></div>
          <div class="k-lane-content">
            <span>${lane.label}</span>
            <span>${lane.tag}</span>
          </div>
        `;
        track.appendChild(el);
        global.KoshifyAnimations.progressBarFill(el.querySelector('.k-lane-fill'), lane.width || '100%', 0.25 + idx * 0.35);
      });
      overlayEl.appendChild(track);
      return;
    }

    if (ov.type === 'toggle') {
      const card = document.createElement('div');
      card.className = 'k-toggle-card';
      card.innerHTML = `
        <div class="k-toggle-track"><div class="k-toggle-knob"></div></div>
        <div>
          <div class="k-split-title">${ov.title || ''}</div>
          <div class="k-split-meta">${ov.subtitle || ''}</div>
        </div>
      `;
      overlayEl.appendChild(card);
      global.KoshifyAnimations.toggleSlideFreeze(card, 0.2);
      return;
    }

    if (ov.type === 'meter') {
      const card = document.createElement('div');
      card.className = 'k-meter-card';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-family:var(--k-font-display);font-weight:800;">
          <span>${ov.label || ''}</span>
          <span style="color:var(--k-gold);">${ov.valueText || ''}</span>
        </div>
        <div class="k-meter-track"><div class="k-meter-fill"></div></div>
      `;
      overlayEl.appendChild(card);
      global.KoshifyAnimations.progressBarFill(card.querySelector('.k-meter-fill'), ov.width || '60%', 0.2);
      return;
    }

    if (ov.type === 'sms') {
      const banner = document.createElement('div');
      banner.className = 'k-sms-banner';
      banner.textContent = ov.text || '';
      overlayEl.appendChild(banner);
      global.KoshifyAnimations.popBubble(banner, 0.25);
      return;
    }

    const props = scene.visualProps || [];
    if (props.length) {
      const row = document.createElement('div');
      row.className = 'k-props-row';
      props.forEach((p, idx) => {
        const card = document.createElement('div');
        card.className = `k-prop-card ${p.variant ? `k-prop-card--${p.variant}` : ''}`;
        const iconHtml = p.id ? `<img src="${resolveIcon(coreBasePath, p.id)}" alt="${p.label || p.id}" />` : '';
        card.innerHTML = `
          ${iconHtml}
          ${p.label ? `<span class="k-prop-label">${p.label}</span>` : ''}
          ${p.sub ? `<span class="k-prop-sub">${p.sub}</span>` : ''}
        `;
        row.appendChild(card);
        global.KoshifyAnimations.runProp(p.animation || 'popBubble', card, 0.16 + idx * 0.18);
      });
      overlayEl.appendChild(row);
    }
  }

  async function init(options) {
    const {
      mountId = 'koshify-app',
      storyUrl = './story.json',
      flashcardsUrl = './flashcards.json',
      coreBasePath = '/koshify-sessions',
      limitMinutes = 15
    } = options || {};

    const root = document.getElementById(mountId);
    if (!root) throw new Error(`Mount container #${mountId} not found.`);

    const [story, flashcards] = await Promise.all([
      loadJSON(storyUrl),
      loadJSON(flashcardsUrl).catch(() => ({ questions: [] }))
    ]);

    const scenes = (Array.isArray(story.scenes) ? story.scenes : []).map((s) => ({
      ...s,
      computedDurationMs: computeSceneDurationMs(s)
    }));
    const totalMs = scenes.reduce((sum, s) => sum + s.computedDurationMs, 0);
    const localKey = `koshify_mid_c${story.classLevel || 6}_s${story.sessionId || 1}`;
    document.title = `${story.title || 'Session'} | Koshify`;

    const urlParams = new URLSearchParams(window.location.search);
    const isEmbedded = urlParams.get('embedded') === '1';
    const isAlreadyCompleted = urlParams.get('completed') === '1';

    // Load local saved state first
    let state = createDefaultState();
    try {
      const savedRaw = JSON.parse(localStorage.getItem(localKey) || 'null');
      if (savedRaw) state = mergeState(savedRaw);
    } catch (_) {}

    // Already-completed sessions keep every scene, section & Next button unlocked!
    if (isAlreadyCompleted) {
      state.completedScenes = scenes.map((_, i) => i);
      state.unlockedSceneMax = Math.max(0, scenes.length - 1);
      state.storyDone = true;
      state.playgroundDone = true;
    }

    function persistState() {
      if (isAlreadyCompleted) return;
      state.savedAt = Date.now();
      try {
        localStorage.setItem(localKey, JSON.stringify(state));
      } catch (_) {}
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          type: 'koshify-mid-progress',
          sessionId: story.sessionId,
          state: JSON.parse(JSON.stringify(state))
        }, '*');
      }
    }

    // Embedded mode inside student.html iframe (parent already renders locked timer pill)
    if (!isEmbedded) {
      const timerGuard = global.KoshifyUIControls.mountLockedTimerPill({ limitMinutes });
      timerGuard.start();
    }

    let cleanupActiveStory = null;

    root.innerHTML = `
      <div class="k-app">
        <header class="k-header"${isEmbedded ? ' style="padding-right:0;"' : ''}>
          <div>
            <h1 class="k-title">${story.title || 'Session'}</h1>
            ${story.subtitle ? `<p class="k-subtitle">${story.subtitle}</p>` : ''}
          </div>
          <nav class="k-phase-tabs" aria-label="Session sections">
            <button type="button" class="k-phase-pill is-active" data-phase="story" style="cursor:pointer;">1. Story</button>
            <button type="button" class="k-phase-pill" data-phase="playground" style="cursor:pointer;">2. Playground</button>
            <button type="button" class="k-phase-pill" data-phase="quiz" style="cursor:pointer;">3. Quick Check</button>
          </nav>
        </header>
        <main data-role="main"></main>
      </div>
    `;

    const mainEl = root.querySelector('[data-role="main"]');
    const updatePhaseTabs = (active) => {
      const order = ['story', 'playground', 'quiz'];
      const activeIdx = order.indexOf(active);
      root.querySelectorAll('.k-phase-pill').forEach((el) => {
        const phase = el.dataset.phase;
        const idx = order.indexOf(phase);
        const unlocked =
          phase === 'story' ||
          (phase === 'playground' && state.storyDone) ||
          (phase === 'quiz' && state.storyDone && state.playgroundDone);
        el.disabled = !unlocked;
        el.style.cursor = unlocked ? 'pointer' : 'not-allowed';
        el.style.opacity = unlocked ? '1' : '0.45';
        el.classList.toggle('is-active', idx === activeIdx);
        el.classList.toggle('is-done',
          (phase === 'story' && state.storyDone && idx !== activeIdx) ||
          (phase === 'playground' && state.playgroundDone && idx !== activeIdx)
        );
      });
    };

    const goToPhase = (phase) => {
      if (phase === 'playground' && !state.storyDone) return;
      if (phase === 'quiz' && (!state.storyDone || !state.playgroundDone)) return;
      if (cleanupActiveStory) {
        cleanupActiveStory();
        cleanupActiveStory = null;
      }
      state.phase = phase;
      persistState();
      if (phase === 'story') startStory();
      else if (phase === 'playground') startPlayground();
      else if (phase === 'quiz') startQuiz();
    };

    root.querySelectorAll('.k-phase-pill').forEach((btn) => {
      btn.addEventListener('click', () => goToPhase(btn.dataset.phase));
    });

    function startStory() {
      state.phase = 'story';
      updatePhaseTabs('story');
      let sceneIdx = Math.min(Math.max(0, state.sceneIdx), Math.max(0, scenes.length - 1));
      let isPlaying = true;
      let speed = 1;
      let sceneElapsed = 0;
      let tickTimer = null;
      let sceneTimeout = null;
      let lastTick = 0;

      mainEl.innerHTML = `
        <div class="k-stage-shell">
          <div class="k-stage" data-role="stage">
            <div class="k-stage-bg-wrap"><img class="k-stage-bg" data-role="bg" alt="Scene background" /></div>
            <div class="k-fx-layer" data-role="fx"></div>
            <div class="k-characters-layer" data-role="chars"></div>
            <span class="k-scene-badge" data-role="scene-badge"></span>
            <div class="k-overlay-layer" data-role="overlay"></div>
            <div class="k-subtitle-bar" data-role="sub-bar">
              <div class="k-subtitle-pill" data-role="sub-text"></div>
            </div>
          </div>
          <div class="k-qc-footer">
            <span></span>
            <button type="button" class="k-btn k-btn-primary" data-role="skip-to-pg" ${state.storyDone ? '' : 'disabled'}>Next: Playground →</button>
          </div>
        </div>
      `;

      const stage = mainEl.querySelector('[data-role="stage"]');
      const bgEl = stage.querySelector('[data-role="bg"]');
      const fxEl = stage.querySelector('[data-role="fx"]');
      const charsEl = stage.querySelector('[data-role="chars"]');
      const badgeEl = stage.querySelector('[data-role="scene-badge"]');
      const overlayEl = stage.querySelector('[data-role="overlay"]');
      const subBar = stage.querySelector('[data-role="sub-bar"]');
      const subText = stage.querySelector('[data-role="sub-text"]');
      const nextPgBtn = mainEl.querySelector('[data-role="skip-to-pg"]');

      nextPgBtn.addEventListener('click', () => {
        if (state.storyDone) goToPhase(story.playground ? 'playground' : 'quiz');
      });

      function clearTimers() {
        if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
        if (sceneTimeout) { clearTimeout(sceneTimeout); sceneTimeout = null; }
      }

      cleanupActiveStory = () => {
        isPlaying = false;
        clearTimers();
      };

      const isSceneDone = (i) => state.completedScenes.includes(i);

      function syncStoryNav() {
        const currentCompleted = isSceneDone(sceneIdx);
        controls.setNavState({
          isFirst: sceneIdx === 0,
          isLast: sceneIdx === scenes.length - 1,
          nextDisabled: !currentCompleted,
          unlockedMax: state.unlockedSceneMax
        });
        nextPgBtn.disabled = !state.storyDone;
        updatePhaseTabs('story');
      }

      const controls = global.KoshifyUIControls.createVideoControls({
        sceneCount: scenes.length,
        onTogglePlay: () => {
          if (isPlaying) {
            isPlaying = false;
            clearTimers();
            controls.setPlaying(false);
          } else {
            isPlaying = true;
            controls.setPlaying(true);
            playScene(sceneIdx, true);
          }
        },
        onPrevScene: () => {
          if (sceneIdx > 0) {
            sceneIdx -= 1;
            state.sceneIdx = sceneIdx;
            sceneElapsed = 0;
            persistState();
            isPlaying = true;
            controls.setPlaying(true);
            playScene(sceneIdx, false);
          }
        },
        onNextScene: () => {
          if (!isSceneDone(sceneIdx)) return;
          if (sceneIdx < scenes.length - 1) {
            sceneIdx += 1;
            state.sceneIdx = sceneIdx;
            sceneElapsed = 0;
            persistState();
            isPlaying = true;
            controls.setPlaying(true);
            playScene(sceneIdx, false);
          } else if (state.storyDone) {
            goToPhase(story.playground ? 'playground' : 'quiz');
          }
        },
        onRestart: () => {
          sceneIdx = 0;
          state.sceneIdx = 0;
          sceneElapsed = 0;
          persistState();
          isPlaying = true;
          controls.setPlaying(true);
          playScene(0, false);
        },
        onSeekScene: (idx) => {
          if (idx > state.unlockedSceneMax) return;
          sceneIdx = Math.max(0, Math.min(scenes.length - 1, idx));
          state.sceneIdx = sceneIdx;
          sceneElapsed = 0;
          persistState();
          isPlaying = true;
          controls.setPlaying(true);
          playScene(sceneIdx, false);
        },
        onToggleSpeed: () => {
          speed = speed === 1 ? 1.25 : 1;
          controls.setSpeed(speed);
          if (isPlaying) playScene(sceneIdx, true);
        }
      });
      stage.appendChild(controls.el);
      controls.setPlaying(true);

      function updateScrubber() {
        const scene = scenes[sceneIdx];
        const dur = scene?.computedDurationMs || 6000;
        const shownElapsed = isSceneDone(sceneIdx) && sceneElapsed === 0 ? dur : sceneElapsed;
        const priorMs = scenes.slice(0, sceneIdx).reduce((s, x) => s + x.computedDurationMs, 0);
        controls.setProgress({
          sceneIndex: sceneIdx,
          sceneProgress: dur ? shownElapsed / dur : 0,
          elapsedMs: priorMs + Math.min(shownElapsed, dur),
          totalMs
        });
      }

      function markSceneCompletedAndAdvance() {
        clearTimers();
        if (!state.completedScenes.includes(sceneIdx)) {
          state.completedScenes.push(sceneIdx);
        }
        state.unlockedSceneMax = Math.max(state.unlockedSceneMax, Math.min(scenes.length - 1, sceneIdx + 1));
        if (state.completedScenes.length >= scenes.length) {
          state.storyDone = true;
        }
        persistState();
        syncStoryNav();

        if (sceneIdx < scenes.length - 1) {
          sceneIdx += 1;
          state.sceneIdx = sceneIdx;
          sceneElapsed = 0;
          persistState();
          playScene(sceneIdx, false);
        } else {
          // Completed last scene — keep paused at unlocked state or advance cleanly
          isPlaying = false;
          controls.setPlaying(false);
          updateScrubber();
        }
      }

      function renderSceneVisuals(idx) {
        const scene = scenes[idx];
        if (!scene) return;
        const durSec = (scene.computedDurationMs || 6000) / 1000 / speed;

        bgEl.src = resolveBg(coreBasePath, scene.background);
        global.KoshifyAnimations.runCamera(scene.cameraPreset || 'kenBurnsSlow', bgEl, durSec);
        if (scene.cameraPreset === 'screenShake') {
          global.KoshifyAnimations.screenShake(stage);
        }
        global.KoshifyAnimations.runFx(scene.fxPreset, fxEl);

        badgeEl.textContent = `Scene ${scene.sceneId || idx + 1} / ${scenes.length} · ${scene.title || ''}`;

        charsEl.innerHTML = '';
        const isPhoneBg = /phone-screen/.test(String(scene.background || ''));
        const activeSpeaker = String(scene.speaker || '').toLowerCase();
        (scene.characters || []).forEach((c, ci) => {
          const node = global.KoshifyCharacterRig.render(c, coreBasePath);
          if (isPhoneBg) {
            node.style.height = '45%';
            if (c.position === 'left') node.style.left = '4%';
            if (c.position === 'right') node.style.right = '4%';
          }
          if (activeSpeaker && activeSpeaker !== 'caption' && activeSpeaker !== 'narrator') {
            const isSpeaking = String(c.id || '').toLowerCase() === activeSpeaker;
            node.style.opacity = isSpeaking ? '1' : '0.78';
            node.style.transform = isSpeaking ? 'scale(1.03)' : 'scale(1)';
          }
          charsEl.appendChild(node);
          global.KoshifyAnimations.slideCharIn(node, c.position === 'right' ? 'right' : 'left', ci * 0.12);
          global.KoshifyAnimations.bobIdle(node);
        });

        renderOverlay(overlayEl, scene, coreBasePath);
        const capText = getCaptionText(scene);
        subText.textContent = scene.speaker && scene.speaker !== 'Caption' && capText
          ? `${scene.speaker}: ${capText}`
          : capText;
        subBar.classList.toggle('k-hidden', !capText);

        syncStoryNav();
      }

      function playScene(idx, resumeOnly) {
        clearTimers();
        if (!resumeOnly) renderSceneVisuals(idx);
        const scene = scenes[idx];
        if (!scene) return;

        // If already completed, let user freely read/navigate with Next enabled
        if (isSceneDone(idx)) {
          isPlaying = false;
          controls.setPlaying(false);
          updateScrubber();
          syncStoryNav();
          return;
        }

        const durMs = scene.computedDurationMs || 6000;
        const remainingMs = Math.max(400, (durMs - sceneElapsed) / speed);

        updateScrubber();
        lastTick = Date.now();

        if (isPlaying) {
          tickTimer = setInterval(() => {
            if (!isPlaying) return;
            const now = Date.now();
            sceneElapsed += (now - lastTick) * speed;
            lastTick = now;
            updateScrubber();
          }, 120);

          sceneTimeout = setTimeout(markSceneCompletedAndAdvance, remainingMs);
        }
      }

      playScene(sceneIdx, false);
    }

    function startPlayground() {
      state.phase = 'playground';
      updatePhaseTabs('playground');
      renderPlayground(mainEl, story.playground || { items: [] }, {
        state,
        onStateChange: () => {
          persistState();
          updatePhaseTabs('playground');
        },
        onPrevSection: () => goToPhase('story'),
        onNextSection: () => goToPhase('quiz')
      });
    }

    function startQuiz() {
      state.phase = 'quiz';
      updatePhaseTabs('quiz');
      global.KoshifyFlashcardEngine.mount(mainEl, flashcards, {
        initialState: state.quiz,
        onStateChange: (quizState) => {
          state.quiz = quizState;
          persistState();
        },
        onPrevSection: () => goToPhase(story.playground ? 'playground' : 'story'),
        onReturnHome: () => {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'koshify-return-home' }, '*');
          } else {
            window.location.href = '/student.html';
          }
        },
        onComplete(score, total) {
          try { localStorage.removeItem(localKey); } catch (_) {}
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({
              type: 'koshify-session-complete',
              sessionId: story.sessionId,
              score,
              total
            }, '*');
          }
        }
      });
    }

    // Boot directly into saved phase/spot
    function bootCurrentState() {
      if (state.phase === 'quiz' && state.storyDone && state.playgroundDone) {
        startQuiz();
      } else if (state.phase === 'playground' && state.storyDone) {
        startPlayground();
      } else {
        startStory();
      }
    }

    // Listen for server-merged state pushed from student.js parent iframe host
    window.addEventListener('message', (event) => {
      const msg = event?.data;
      if (!msg || msg.type !== 'koshify-init-state' || !msg.state) return;
      const incoming = mergeState(msg.state);
      if (Number(incoming.savedAt || 0) > Number(state.savedAt || 0)) {
        if (cleanupActiveStory) { cleanupActiveStory(); cleanupActiveStory = null; }
        state = incoming;
        try { localStorage.setItem(localKey, JSON.stringify(state)); } catch (_) {}
        bootCurrentState();
      }
    });

    window.addEventListener('beforeunload', () => persistState());
    bootCurrentState();
  }

  global.KoshifyStoryPlayer = { init };
})(window);
