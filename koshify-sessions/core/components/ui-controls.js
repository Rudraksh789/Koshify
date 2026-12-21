/**
 * Koshify UI Controls
 * 1. Permanently locked top-right 15-minute .timer-pill (matches student.html/.css)
 * 2. Clean story controls bar (Prev, Play/Pause, Next, Restart, Scrubber, Time, Speed)
 *    No voiceover, no caption toggle (always on), no fullscreen button.
 */
(function (global) {
  function formatTime(totalSec) {
    const clamped = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function mountLockedTimerPill({ limitMinutes = 15, onExpire } = {}) {
    let pill = document.getElementById('timer-pill');
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'timer-pill';
      pill.id = 'timer-pill';
      pill.title = 'Daily 15-minute learning timer';
      pill.innerHTML = `
        <svg class="timer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"></circle>
          <polyline points="12 7 12 12 15.5 14"></polyline>
        </svg>
        <span class="timer-text" id="header-timer-text">15:00</span>
        <span class="timer-track" aria-hidden="true">
          <span class="timer-fill" id="header-timer-bar" style="width: 100%;"></span>
        </span>
      `;
      document.body.appendChild(pill);
    }

    const textEl = pill.querySelector('#header-timer-text');
    const barEl = pill.querySelector('#header-timer-bar');
    const totalSec = Math.round(limitMinutes * 60);
    let remainingSec = totalSec;
    let intervalId = null;
    let lockEl = null;

    function update() {
      const pct = totalSec > 0 ? Math.max(0, (remainingSec / totalSec) * 100) : 0;
      if (textEl) textEl.textContent = formatTime(remainingSec);
      if (barEl) barEl.style.width = `${pct}%`;
      pill.classList.toggle('is-warning', remainingSec <= 180 && remainingSec > 60);
      pill.classList.toggle('is-danger', remainingSec <= 60);
    }

    function showLockScreen() {
      if (lockEl) return;
      lockEl = document.createElement('div');
      lockEl.className = 'k-lock-overlay';
      lockEl.innerHTML = `
        <div class="k-lock-card">
          <div style="font-size:2.4rem;">⏳</div>
          <h2 class="k-title">15-Minute Learning Limit</h2>
          <p class="k-subtitle">Great job learning today! You reached the daily 15-minute limit. Take a quick break before continuing.</p>
          <button type="button" class="k-btn k-btn-primary" id="k-lock-resume">Restart Timer</button>
        </div>
      `;
      document.body.appendChild(lockEl);
      lockEl.querySelector('#k-lock-resume').addEventListener('click', () => {
        lockEl.remove();
        lockEl = null;
        remainingSec = totalSec;
        update();
        start();
      });
    }

    function start() {
      stop();
      update();
      intervalId = setInterval(() => {
        remainingSec -= 1;
        update();
        if (remainingSec <= 0) {
          stop();
          showLockScreen();
          if (typeof onExpire === 'function') onExpire();
        }
      }, 1000);
    }

    function stop() {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }

    return { start, stop, el: pill };
  }

  function createVideoControls({
    sceneCount = 1,
    onTogglePlay,
    onPrevScene,
    onNextScene,
    onRestart,
    onSeekScene,
    onToggleSpeed
  }) {
    const bar = document.createElement('div');
    bar.className = 'k-video-controls';

    const segsHtml = Array.from({ length: sceneCount }, (_, i) => (
      `<div class="k-scrub-seg" data-scene="${i}" title="Jump to scene ${i + 1}"><div class="k-scrub-seg-fill"></div></div>`
    )).join('');

    bar.innerHTML = `
      <div class="k-scrubber" data-role="scrubber">${segsHtml}</div>
      <div class="k-vc-row">
        <div class="k-vc-group">
          <button type="button" class="k-vc-btn" data-role="prev" title="Previous scene">← Prev</button>
          <button type="button" class="k-vc-btn is-active" data-role="play">⏸ Pause</button>
          <button type="button" class="k-vc-btn" data-role="next" title="Next scene">Next →</button>
          <button type="button" class="k-vc-btn" data-role="restart" title="Restart story">↻</button>
        </div>
        <div class="k-vc-group">
          <span class="k-vc-time" data-role="time">00:00 / 00:00</span>
          <button type="button" class="k-vc-btn" data-role="speed" title="Playback speed">1x</button>
        </div>
      </div>
    `;

    const prevBtn = bar.querySelector('[data-role="prev"]');
    const playBtn = bar.querySelector('[data-role="play"]');
    const nextBtn = bar.querySelector('[data-role="next"]');
    const timeEl = bar.querySelector('[data-role="time"]');
    const speedBtn = bar.querySelector('[data-role="speed"]');
    const segFills = Array.from(bar.querySelectorAll('.k-scrub-seg-fill'));

    prevBtn.addEventListener('click', (e) => { e.stopPropagation(); onPrevScene && onPrevScene(); });
    playBtn.addEventListener('click', (e) => { e.stopPropagation(); onTogglePlay && onTogglePlay(); });
    nextBtn.addEventListener('click', (e) => { e.stopPropagation(); onNextScene && onNextScene(); });
    bar.querySelector('[data-role="restart"]').addEventListener('click', (e) => { e.stopPropagation(); onRestart && onRestart(); });
    speedBtn.addEventListener('click', (e) => { e.stopPropagation(); onToggleSpeed && onToggleSpeed(); });

    bar.querySelectorAll('.k-scrub-seg').forEach((seg) => {
      seg.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(seg.dataset.scene);
        if (seg.dataset.locked === '1') return;
        onSeekScene && onSeekScene(idx);
      });
    });

    return {
      el: bar,
      setPlaying(playing) {
        playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
        playBtn.classList.toggle('is-active', playing);
      },
      setSpeed(rate) {
        speedBtn.textContent = `${rate}x`;
      },
      setNavState({ isFirst, isLast, nextDisabled, unlockedMax = 0 }) {
        prevBtn.disabled = Boolean(isFirst);
        prevBtn.style.opacity = isFirst ? '0.45' : '1';
        nextBtn.disabled = Boolean(nextDisabled);
        nextBtn.style.opacity = nextDisabled ? '0.45' : '1';
        nextBtn.title = nextDisabled ? 'Finish this scene to unlock Next' : (isLast ? 'Go to Playground' : 'Next scene');
        nextBtn.textContent = isLast ? 'Playground →' : 'Next →';
        bar.querySelectorAll('.k-scrub-seg').forEach((seg, idx) => {
          const locked = idx > unlockedMax;
          seg.dataset.locked = locked ? '1' : '0';
          seg.style.cursor = locked ? 'not-allowed' : 'pointer';
          seg.style.opacity = locked ? '0.45' : '1';
        });
      },
      setProgress({ sceneIndex, sceneProgress, elapsedMs, totalMs }) {
        segFills.forEach((fill, idx) => {
          if (idx < sceneIndex) fill.style.width = '100%';
          else if (idx === sceneIndex) fill.style.width = `${Math.min(100, Math.max(0, sceneProgress * 100))}%`;
          else fill.style.width = '0%';
        });
        timeEl.textContent = `${formatTime(elapsedMs / 1000)} / ${formatTime(totalMs / 1000)}`;
      }
    };
  }

  global.KoshifyUIControls = {
    formatTime,
    mountLockedTimerPill,
    createVideoControls
  };
})(window);
