/**
 * Koshify Quick Check Engine
 * Renders 3-option (A/B/C) situational Quick Check questions from flashcards.json.
 * - Fisher–Yates option shuffle on initial load AND every "Retry Quick Check".
 * - Tracks correct answer by ORIGINAL option index so scoring is 100% accurate.
 * - Persists shuffled order & answers for exact mid-session resume.
 * - Stops cleanly at the final score card — NO wrap-up/outro/teaser.
 */
(function (global) {
  const LETTERS = ['A', 'B', 'C', 'D'];

  function shuffleArray(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function buildOrder(questions, existingOrder) {
    const order = {};
    questions.forEach((q, qi) => {
      const key = String(qi);
      const count = Array.isArray(q.options) ? q.options.length : 0;
      const saved = existingOrder && existingOrder[key];
      if (Array.isArray(saved) && saved.length === count) {
        order[key] = saved.slice();
      } else {
        order[key] = shuffleArray(Array.from({ length: count }, (_, idx) => idx));
      }
    });
    return order;
  }

  function mount(containerEl, data, { initialState, onStateChange, onPrevSection, onReturnHome, onComplete } = {}) {
    const questions = Array.isArray(data?.questions) ? data.questions : [];
    const heading = data?.heading || 'Quick Check';
    let index = Math.min(Math.max(0, Number(initialState?.index || 0)), Math.max(0, questions.length - 1));
    const answers = Object.assign({}, initialState?.answers || {});
    let orderMap = buildOrder(questions, initialState?.order);

    function getCorrectOrigIdx(q) {
      return typeof q.correct === 'number'
        ? q.correct
        : LETTERS.indexOf(String(q.correct || 'A').toUpperCase());
    }

    function computeScore() {
      return questions.reduce((sum, q, qi) => (
        answers[String(qi)] === getCorrectOrigIdx(q) ? sum + 1 : sum
      ), 0);
    }

    function emitState() {
      if (typeof onStateChange === 'function') {
        onStateChange({
          index,
          answers: Object.assign({}, answers),
          order: JSON.parse(JSON.stringify(orderMap))
        });
      }
    }

    // Persist initial generated shuffle order once
    emitState();

    containerEl.innerHTML = '';
    const shell = document.createElement('section');
    shell.className = 'k-card-shell';
    containerEl.appendChild(shell);

    if (!questions.length) {
      shell.innerHTML = `<div class="k-qc-result"><h2 class="k-card-title">Quick Check Complete</h2></div>`;
      return;
    }

    function renderQuestion() {
      const q = questions[index];
      const opts = Array.isArray(q.options) ? q.options : [];
      const order = orderMap[String(index)] || opts.map((_, i) => i);
      const correctOrigIdx = getCorrectOrigIdx(q);
      const correctDisplayPos = order.indexOf(correctOrigIdx);
      const savedOrigChoice = answers[String(index)];
      const hasAnswered = typeof savedOrigChoice === 'number';
      const score = computeScore();

      shell.innerHTML = `
        <div class="k-card-head">
          <div>
            <h2 class="k-card-title">${heading}</h2>
            <p class="k-card-sub">Question ${index + 1} of ${questions.length}</p>
          </div>
          <span class="k-score-pill" data-role="score">Score: ${score} / ${questions.length}</span>
        </div>
        <div class="k-qc-body">
          <p class="k-qc-question">${q.q}</p>
          <div class="k-qc-options" data-role="options"></div>
          <div class="k-feedback-box ${hasAnswered ? (savedOrigChoice === correctOrigIdx ? 'is-good' : 'is-bad') : 'k-hidden'}" data-role="feedback">
            ${hasAnswered ? `${savedOrigChoice === correctOrigIdx ? 'Correct! ' : `Not quite (Answer: ${LETTERS[correctDisplayPos] || ''}). `}${q.explain || ''}` : ''}
          </div>
          <div class="k-qc-footer">
            <button type="button" class="k-btn" data-role="prev-q">
              ${index === 0 ? '← Back to Playground' : '← Prev Question'}
            </button>
            <button type="button" class="k-btn k-btn-primary ${hasAnswered ? '' : 'k-hidden'}" data-role="next">
              ${index === questions.length - 1 ? 'See Score →' : 'Next Question →'}
            </button>
          </div>
        </div>
      `;

      const optsEl = shell.querySelector('[data-role="options"]');
      const feedbackEl = shell.querySelector('[data-role="feedback"]');
      const scoreEl = shell.querySelector('[data-role="score"]');
      const prevBtn = shell.querySelector('[data-role="prev-q"]');
      const nextBtn = shell.querySelector('[data-role="next"]');

      prevBtn.addEventListener('click', () => {
        if (index > 0) {
          index -= 1;
          emitState();
          renderQuestion();
        } else if (typeof onPrevSection === 'function') {
          onPrevSection();
        }
      });

      order.forEach((origIdx, displayPos) => {
        const optText = opts[origIdx];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'k-opt-btn';
        btn.dataset.origIndex = String(origIdx);
        btn.innerHTML = `<span class="k-opt-letter">${LETTERS[displayPos] || displayPos + 1}</span><span>${optText}</span>`;

        if (hasAnswered) {
          btn.disabled = true;
          if (origIdx === correctOrigIdx) btn.classList.add('is-correct');
          else if (origIdx === savedOrigChoice && savedOrigChoice !== correctOrigIdx) btn.classList.add('is-wrong');
        }

        btn.addEventListener('click', () => {
          if (typeof answers[String(index)] === 'number') return;
          answers[String(index)] = origIdx;
          const isCorrect = origIdx === correctOrigIdx;

          optsEl.querySelectorAll('.k-opt-btn').forEach((b) => {
            const bOrig = Number(b.dataset.origIndex);
            b.disabled = true;
            if (bOrig === correctOrigIdx) b.classList.add('is-correct');
            else if (bOrig === origIdx && !isCorrect) b.classList.add('is-wrong');
          });

          feedbackEl.classList.remove('k-hidden', 'is-good', 'is-bad');
          feedbackEl.classList.add(isCorrect ? 'is-good' : 'is-bad');
          feedbackEl.textContent = `${isCorrect ? 'Correct! ' : `Not quite (Answer: ${LETTERS[correctDisplayPos] || ''}). `}${q.explain || ''}`;
          scoreEl.textContent = `Score: ${computeScore()} / ${questions.length}`;
          nextBtn.classList.remove('k-hidden');
          emitState();
        });
        optsEl.appendChild(btn);
      });

      nextBtn.addEventListener('click', () => {
        if (index < questions.length - 1) {
          index += 1;
          emitState();
          renderQuestion();
        } else {
          renderResult();
        }
      });
    }

    function renderResult() {
      const score = computeScore();
      const total = Math.max(1, questions.length);
      const stars = score === total ? 3 : score >= Math.ceil(total * 0.66) ? 2 : 1;
      const starsLabel = '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
      const needsRetry = stars < 2;
      shell.innerHTML = `
        <div class="k-qc-result">
          <div style="font-size:1.8rem;letter-spacing:4px;color:var(--k-gold);" aria-label="${stars} out of 3 stars">${starsLabel}</div>
          <div class="k-qc-score-big">${score} / ${questions.length}</div>
          <h2 class="k-card-title">${needsRetry ? 'Need 2 Stars to Unlock Next' : (score === questions.length ? 'Perfect Score!' : 'Quick Check Complete')}</h2>
          <p class="k-card-sub">${needsRetry
            ? `You earned ${stars} star. Score at least ${Math.ceil(total * 0.66)} / ${questions.length} (2 stars) to unlock the next session — retry below!`
            : `You answered ${score} out of ${questions.length} questions correctly.`}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
            <button type="button" class="k-btn" data-role="back-pg">← Back to Playground</button>
            <button type="button" class="k-btn k-btn-primary" data-role="retry">↻ Retry Quick Check</button>
            <button type="button" class="k-btn k-btn-gold" data-role="return-home">Return to Home</button>
          </div>
        </div>
      `;
      shell.querySelector('[data-role="back-pg"]').addEventListener('click', () => {
        if (typeof onPrevSection === 'function') onPrevSection();
      });
      shell.querySelector('[data-role="retry"]').addEventListener('click', () => {
        index = 0;
        Object.keys(answers).forEach((k) => delete answers[k]);
        // Fresh shuffle on every retry
        orderMap = buildOrder(questions, null);
        emitState();
        renderQuestion();
      });
      shell.querySelector('[data-role="return-home"]').addEventListener('click', () => {
        if (typeof onReturnHome === 'function') onReturnHome();
      });
      if (typeof onComplete === 'function') onComplete(score, questions.length);
    }

    renderQuestion();
  }

  global.KoshifyFlashcardEngine = { mount };
})(window);
