/**
 * Koshify Cinematic Story Player (Master Controller)
 * Video-like auto-playing engine synced to durationMs or Web Speech API female narrator.
 * Flow: Animated Story -> Interactive Playground -> Quick Check (stops cleanly at score card).
 * ZERO hardcoded story text or quiz content allowed inside /core.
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

  function pickFemaleEnglishVoice() {
    if (!('speechSynthesis' in global)) return null;
    const voices = global.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    const isFemale = (v) => /female|heera|neerja|priya|kavya|samantha|zira|karen|tessa|moira|aria|jenny|sonia|libby|google uk english female|google us english/i.test(v.name);
    return (
      voices.find((v) => /en[-_]IN/i.test(v.lang) && isFemale(v)) ||
      voices.find((v) => /en[-_]IN/i.test(v.lang)) ||
      voices.find((v) => /google us english/i.test(v.name)) ||
      voices.find((v) => /samantha|zira/i.test(v.name)) ||
      voices.find((v) => /^en/i.test(v.lang) && isFemale(v)) ||
      voices.find((v) => /^en/i.test(v.lang)) ||
      voices[0]
    );
  }

  async function loadJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
    return res.json();
  }

  function renderPlayground(containerEl, pg, onFinish) {
    const items = Array.isArray(pg?.items) ? pg.items : [];
    const mode = pg?.mode || 'threat-test';
    containerEl.innerHTML = '';

    const shell = document.createElement('section');
    shell.className = 'k-card-shell';
    containerEl.appendChild(shell);

    const head = document.createElement('div');
    head.className = 'k-card-head';
    head.innerHTML = `
      <div>
        <h2 class="k-card-title">${pg.heading || 'Interactive Playground'}</h2>
        <p class="k-card-sub">${pg.instruction || 'Complete the activity below to unlock the Quick Check.'}</p>
      </div>
      <span class="k-score-pill" data-role="pg-progress">0 / ${items.length} Done</span>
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
      <span></span>
      <button type="button" class="k-btn k-btn-primary" data-role="to-quiz" disabled>Start Quick Check →</button>
    `;
    shell.appendChild(footer);

    const progressEl = head.querySelector('[data-role="pg-progress"]');
    const toQuizBtn = footer.querySelector('[data-role="to-quiz"]');
    toQuizBtn.addEventListener('click', () => onFinish && onFinish());

    if (mode === 'ordered-drill') {
      const selected = [];
      const list = document.createElement('div');
      list.className = 'k-drill-list';
      const feedback = document.createElement('div');
      feedback.className = 'k-feedback-box k-hidden';

      items.forEach((step) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'k-drill-btn';
        btn.dataset.stepId = String(step.id);
        btn.innerHTML = `<span class="k-drill-num">?</span><span>${step.label}</span>`;
        btn.addEventListener('click', () => {
          if (selected.includes(step.id)) return;
          const expectedOrder = selected.length + 1;
          if (step.order === expectedOrder) {
            selected.push(step.id);
            btn.classList.add('is-selected');
            btn.querySelector('.k-drill-num').textContent = String(expectedOrder);
            progressEl.textContent = `${selected.length} / ${items.length} Done`;
            feedback.classList.remove('k-hidden', 'is-bad');
            feedback.classList.add('is-good');
            feedback.textContent = `Step ${expectedOrder} locked in! ${step.feedback || ''}`;
            if (selected.length === items.length) {
              toQuizBtn.disabled = false;
            }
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

    // Standard multi-item choice modes: threat-test, card-builder, passbook-audit, payment-race
    let completed = 0;
    items.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'k-pg-item';
      card.innerHTML = `
        <p class="k-pg-prompt">${idx + 1}. ${item.prompt}</p>
        <div class="k-pg-options" data-role="opts"></div>
        <div class="k-feedback-box k-hidden" data-role="fb"></div>
      `;
      const optsEl = card.querySelector('[data-role="opts"]');
      const fbEl = card.querySelector('[data-role="fb"]');
      let solved = false;

      (item.options || []).forEach((opt, oi) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'k-opt-btn';
        btn.textContent = typeof opt === 'string' ? opt : opt.label;
        btn.addEventListener('click', () => {
          const isRight = oi === item.correctIndex;
          optsEl.querySelectorAll('.k-opt-btn').forEach((b) => b.classList.remove('is-wrong'));
          fbEl.classList.remove('k-hidden', 'is-good', 'is-bad');
          if (isRight) {
            btn.classList.add('is-correct');
            optsEl.querySelectorAll('.k-opt-btn').forEach((b) => { b.disabled = true; });
            fbEl.classList.add('is-good');
            fbEl.textContent = item.explain || 'Correct!';
            if (!solved) {
              solved = true;
              completed += 1;
              progressEl.textContent = `${completed} / ${items.length} Done`;
              if (completed === items.length) toQuizBtn.disabled = false;
            }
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

    // Default: Visual props row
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
      coreBasePath = '../../../..',
      limitMinutes = 15
    } = options || {};

    const root = document.getElementById(mountId);
    if (!root) throw new Error(`Mount container #${mountId} not found.`);

    const [story, flashcards] = await Promise.all([
      loadJSON(storyUrl),
      loadJSON(flashcardsUrl).catch(() => ({ questions: [] }))
    ]);

    const scenes = Array.isArray(story.scenes) ? story.scenes : [];
    const totalMs = scenes.reduce((sum, s) => sum + (s.durationMs || 9000), 0);
    document.title = `${story.title || 'Session'} | Koshify`;

    // Detect embedded mode inside student.html iframe (parent already shows the locked timer pill)
    const isEmbedded = new URLSearchParams(window.location.search).get('embedded') === '1';
    if (!isEmbedded) {
      const timerGuard = global.KoshifyUIControls.mountLockedTimerPill({ limitMinutes });
      timerGuard.start();
    }

    root.innerHTML = `
      <div class="k-app">
        <header class="k-header"${isEmbedded ? ' style="padding-right:0;"' : ''}>
          <div>
            <div class="k-brand-row">
              <span class="k-badge">${story.badge || `Class ${story.classLevel || ''} · Session ${story.sessionId || ''}`}</span>
              <h1 class="k-title">${story.title || 'Session'}</h1>
            </div>
            ${story.subtitle ? `<p class="k-subtitle">${story.subtitle}</p>` : ''}
          </div>
          <nav class="k-phase-tabs" aria-label="Session phases">
            <span class="k-phase-pill is-active" data-phase="story">1. Story</span>
            <span class="k-phase-pill" data-phase="playground">2. Playground</span>
            <span class="k-phase-pill" data-phase="quiz">3. Quick Check</span>
          </nav>
        </header>
        <main data-role="main"></main>
      </div>
    `;

    const mainEl = root.querySelector('[data-role="main"]');
    const setPhaseTab = (active) => {
      const order = ['story', 'playground', 'quiz'];
      const activeIdx = order.indexOf(active);
      root.querySelectorAll('.k-phase-pill').forEach((el) => {
        const idx = order.indexOf(el.dataset.phase);
        el.classList.toggle('is-active', idx === activeIdx);
        el.classList.toggle('is-done', idx < activeIdx);
      });
    };

    function startStory() {
      setPhaseTab('story');
      let sceneIdx = 0;
      let isPlaying = false;
      let started = false;
      let voiceOn = true;
      let ccOn = true;
      let speed = 1;
      let sceneElapsed = 0;
      let tickTimer = null;
      let sceneTimeout = null;
      let hideCtrlTimer = null;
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
            <div class="k-play-gate" data-role="play-gate">
              <button type="button" class="k-play-gate-btn" aria-label="Play story">▶</button>
              <span class="k-play-gate-label">Play Animated Story</span>
            </div>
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
      const playGate = stage.querySelector('[data-role="play-gate"]');

      function stopSpeech() {
        if ('speechSynthesis' in global) {
          global.speechSynthesis.cancel();
        }
      }

      function clearTimers() {
        if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
        if (sceneTimeout) { clearTimeout(sceneTimeout); sceneTimeout = null; }
      }

      function scheduleHideControls() {
        clearTimeout(hideCtrlTimer);
        stage.classList.remove('controls-hidden');
        if (isPlaying) {
          hideCtrlTimer = setTimeout(() => {
            if (isPlaying) stage.classList.add('controls-hidden');
          }, 2600);
        }
      }

      stage.addEventListener('mousemove', scheduleHideControls);
      stage.addEventListener('click', () => {
        if (!started) return;
        scheduleHideControls();
      });

      const controls = global.KoshifyUIControls.createVideoControls({
        sceneCount: scenes.length,
        onTogglePlay: () => {
          if (!started) { beginPlayback(); return; }
          if (isPlaying) pause();
          else resume();
        },
        onRestart: () => {
          stopSpeech();
          clearTimers();
          sceneIdx = 0;
          sceneElapsed = 0;
          isPlaying = true;
          started = true;
          playGate.classList.add('k-hidden');
          controls.setPlaying(true);
          playScene(0);
        },
        onSeekScene: (idx) => {
          stopSpeech();
          clearTimers();
          sceneIdx = Math.max(0, Math.min(scenes.length - 1, idx));
          sceneElapsed = 0;
          if (!started) {
            started = true;
            playGate.classList.add('k-hidden');
          }
          isPlaying = true;
          controls.setPlaying(true);
          playScene(sceneIdx);
        },
        onToggleVoice: () => {
          voiceOn = !voiceOn;
          controls.setVoice(voiceOn);
          if (!voiceOn) stopSpeech();
        },
        onToggleSubtitles: () => {
          ccOn = !ccOn;
          controls.setSubtitles(ccOn);
          subBar.classList.toggle('k-hidden', !ccOn);
        },
        onToggleSpeed: () => {
          speed = speed === 1 ? 1.25 : 1;
          controls.setSpeed(speed);
        },
        onToggleFullscreen: () => {
          if (document.fullscreenElement) document.exitFullscreen?.();
          else stage.requestFullscreen?.();
        }
      });
      stage.appendChild(controls.el);
      controls.setPlaying(false);

      function updateScrubber() {
        const scene = scenes[sceneIdx];
        const dur = (scene?.durationMs || 9000);
        const priorMs = scenes.slice(0, sceneIdx).reduce((s, x) => s + (x.durationMs || 9000), 0);
        controls.setProgress({
          sceneIndex: sceneIdx,
          sceneProgress: dur ? sceneElapsed / dur : 0,
          elapsedMs: priorMs + Math.min(sceneElapsed, dur),
          totalMs
        });
      }

      function advanceScene() {
        clearTimers();
        stopSpeech();
        if (sceneIdx < scenes.length - 1) {
          sceneIdx += 1;
          sceneElapsed = 0;
          playScene(sceneIdx);
        } else {
          isPlaying = false;
          controls.setPlaying(false);
          if (story.playground) {
            startPlayground();
          } else {
            startQuiz();
          }
        }
      }

      function speakNarration(text, onDone) {
        if (!voiceOn || !text || !('speechSynthesis' in global)) {
          return false;
        }
        try {
          stopSpeech();
          const utter = new SpeechSynthesisUtterance(text);
          const voice = pickFemaleEnglishVoice();
          if (voice) utter.voice = voice;
          utter.rate = 0.95 * speed;
          utter.pitch = 1.05;
          utter.onend = () => { if (isPlaying) onDone(); };
          utter.onerror = () => { /* timer fallback continues */ };
          global.speechSynthesis.speak(utter);
          return true;
        } catch {
          return false;
        }
      }

      function renderSceneVisuals(idx) {
        const scene = scenes[idx];
        if (!scene) return;
        const durSec = (scene.durationMs || 9000) / 1000 / speed;

        bgEl.src = resolveBg(coreBasePath, scene.background);
        global.KoshifyAnimations.runCamera(scene.cameraPreset || 'kenBurnsSlow', bgEl, durSec);
        if (scene.cameraPreset === 'screenShake') {
          global.KoshifyAnimations.screenShake(stage);
        }
        global.KoshifyAnimations.runFx(scene.fxPreset, fxEl);

        badgeEl.textContent = `Scene ${scene.sceneId || idx + 1} · ${scene.title || ''}`;

        charsEl.innerHTML = '';
        (scene.characters || []).forEach((c, ci) => {
          const node = global.KoshifyCharacterRig.render(c, coreBasePath);
          charsEl.appendChild(node);
          global.KoshifyAnimations.slideCharIn(node, c.position === 'right' ? 'right' : 'left', ci * 0.12);
          global.KoshifyAnimations.bobIdle(node);
        });

        renderOverlay(overlayEl, scene, coreBasePath);
        subText.textContent = scene.narration || '';
        subBar.classList.toggle('k-hidden', !ccOn || !scene.narration);
      }

      function playScene(idx) {
        clearTimers();
        renderSceneVisuals(idx);
        const scene = scenes[idx];
        if (!scene) return;

        const durMs = (scene.durationMs || 9000) / speed;
        lastTick = Date.now();
        tickTimer = setInterval(() => {
          if (!isPlaying) return;
          const now = Date.now();
          sceneElapsed += (now - lastTick) * speed;
          lastTick = now;
          updateScrubber();
        }, 120);

        const spoke = speakNarration(scene.narration, () => {
          sceneTimeout = setTimeout(advanceScene, 350);
        });

        // Safety timer fallback when muted or speechSynthesis doesn't fire onend
        sceneTimeout = setTimeout(advanceScene, spoke ? Math.max(durMs, 22000 / speed) : durMs);
        scheduleHideControls();
      }

      function pause() {
        isPlaying = false;
        clearTimers();
        stopSpeech();
        controls.setPlaying(false);
        stage.classList.remove('controls-hidden');
      }

      function resume() {
        isPlaying = true;
        controls.setPlaying(true);
        playScene(sceneIdx);
      }

      function beginPlayback() {
        started = true;
        isPlaying = true;
        playGate.classList.add('k-hidden');
        controls.setPlaying(true);
        playScene(sceneIdx);
      }

      playGate.addEventListener('click', beginPlayback);
      renderSceneVisuals(0);
      updateScrubber();
    }

    function startPlayground() {
      setPhaseTab('playground');
      renderPlayground(mainEl, story.playground, () => startQuiz());
    }

    function startQuiz() {
      setPhaseTab('quiz');
      global.KoshifyFlashcardEngine.mount(mainEl, flashcards, {
        onComplete(score, total) {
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

    startStory();
  }

  global.KoshifyStoryPlayer = { init };
})(window);
