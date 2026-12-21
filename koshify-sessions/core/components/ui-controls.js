/**
 * Koshify UI Controls
 * 1. Permanently locked top-right 15-minute .timer-pill (matches student.html/.css exactly)
 * 2. Video-style player controls bar (Play/Pause, Restart, Scrubber, Time, Voice, Subtitles, Speed, Fullscreen)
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
    onRestart,
    onSeekScene,
    onToggleVoice,
    onToggleSubtitles,
    onToggleSpeed,
    onToggleFullscreen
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
          <button type="button" class="k-vc-btn is-active" data-role="play">⏸ Pause</button>
          <button type="button" class="k-vc-btn" data-role="restart" title="Restart video">↻</button>
          <span class="k-vc-time" data-role="time">00:00 / 00:00</span>
        </div>
        <div class="k-vc-group">
          <button type="button" class="k-vc-btn is-active" data-role="voice" title="Toggle narrator voice">🔊 Voice</button>
          <button type="button" class="k-vc-btn is-active" data-role="cc" title="Toggle subtitles">CC</button>
          <button type="button" class="k-vc-btn" data-role="speed" title="Playback speed">1x</button>
          <button type="button" class="k-vc-btn" data-role="fullscreen" title="Fullscreen">⛶</button>
        </div>
      </div>
    `;

    const playBtn = bar.querySelector('[data-role="play"]');
    const timeEl = bar.querySelector('[data-role="time"]');
    const voiceBtn = bar.querySelector('[data-role="voice"]');
    const ccBtn = bar.querySelector('[data-role="cc"]');
    const speedBtn = bar.querySelector('[data-role="speed"]');
    const segFills = Array.from(bar.querySelectorAll('.k-scrub-seg-fill'));

    playBtn.addEventListener('click', (e) => { e.stopPropagation(); onTogglePlay && onTogglePlay(); });
    bar.querySelector('[data-role="restart"]').addEventListener('click', (e) => { e.stopPropagation(); onRestart && onRestart(); });
    voiceBtn.addEventListener('click', (e) => { e.stopPropagation(); onToggleVoice && onToggleVoice(); });
    ccBtn.addEventListener('click', (e) => { e.stopPropagation(); onToggleSubtitles && onToggleSubtitles(); });
    speedBtn.addEventListener('click', (e) => { e.stopPropagation(); onToggleSpeed && onToggleSpeed(); });
    bar.querySelector('[data-role="fullscreen"]').addEventListener('click', (e) => { e.stopPropagation(); onToggleFullscreen && onToggleFullscreen(); });

    bar.querySelectorAll('.k-scrub-seg').forEach((seg) => {
      seg.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(seg.dataset.scene);
        onSeekScene && onSeekScene(idx);
      });
    });

    return {
      el: bar,
      setPlaying(playing) {
        playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
        playBtn.classList.toggle('is-active', playing);
      },
      setVoice(enabled) {
        voiceBtn.textContent = enabled ? '🔊 Voice' : '🔇 Muted';
        voiceBtn.classList.toggle('is-active', enabled);
      },
      setSubtitles(enabled) {
        ccBtn.classList.toggle('is-active', enabled);
      },
      setSpeed(rate) {
        speedBtn.textContent = `${rate}x`;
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
