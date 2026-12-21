/**
 * Koshify Quick Check Engine
 * Renders 3-option (A/B/C) situational Quick Check questions from flashcards.json.
 * Supports restoring mid-quiz progress (index & answers) and emits state changes.
 * Stops cleanly at the final score card with "Retry Quick Check" — NO wrap-up/outro/teaser.
 */
(function (global) {
  const LETTERS = ['A', 'B', 'C', 'D'];

  function mount(containerEl, data, { initialState, onStateChange, onPrevSection, onComplete } = {}) {
    const questions = Array.isArray(data?.questions) ? data.questions : [];
    const heading = data?.heading || 'Quick Check';
    let index = Math.min(Math.max(0, Number(initialState?.index || 0)), Math.max(0, questions.length - 1));
    const answers = Object.assign({}, initialState?.answers || {});

    function getCorrectIdx(q) {
      return typeof q.correct === 'number'
        ? q.correct
        : LETTERS.indexOf(String(q.correct || 'A').toUpperCase());
    }

    function computeScore() {
      return questions.reduce((sum, q, qi) => (
        answers[String(qi)] === getCorrectIdx(q) ? sum + 1 : sum
      ), 0);
    }

    function emitState() {
      if (typeof onStateChange === 'function') {
        onStateChange({ index, answers: Object.assign({}, answers) });
      }
    }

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
      const correctIdx = getCorrectIdx(q);
      const savedChoice = answers[String(index)];
      const hasAnswered = typeof savedChoice === 'number';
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
          <div class="k-feedback-box ${hasAnswered ? (savedChoice === correctIdx ? 'is-good' : 'is-bad') : 'k-hidden'}" data-role="feedback">
            ${hasAnswered ? `${savedChoice === correctIdx ? 'Correct! ' : `Not quite (Answer: ${LETTERS[correctIdx]}). `}${q.explain || ''}` : ''}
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

      opts.forEach((optText, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'k-opt-btn';
        btn.innerHTML = `<span class="k-opt-letter">${LETTERS[i] || i + 1}</span><span>${optText}</span>`;
        if (hasAnswered) {
          btn.disabled = true;
          if (i === correctIdx) btn.classList.add('is-correct');
          else if (i === savedChoice && savedChoice !== correctIdx) btn.classList.add('is-wrong');
        }
        btn.addEventListener('click', () => {
          if (typeof answers[String(index)] === 'number') return;
          answers[String(index)] = i;
          const isCorrect = i === correctIdx;

          optsEl.querySelectorAll('.k-opt-btn').forEach((b, bi) => {
            b.disabled = true;
            if (bi === correctIdx) b.classList.add('is-correct');
            else if (bi === i && !isCorrect) b.classList.add('is-wrong');
          });

          feedbackEl.classList.remove('k-hidden', 'is-good', 'is-bad');
          feedbackEl.classList.add(isCorrect ? 'is-good' : 'is-bad');
          feedbackEl.textContent = `${isCorrect ? 'Correct! ' : `Not quite (Answer: ${LETTERS[correctIdx]}). `}${q.explain || ''}`;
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
      shell.innerHTML = `
        <div class="k-qc-result">
          <div class="k-qc-score-big">${score} / ${questions.length}</div>
          <h2 class="k-card-title">${score === questions.length ? 'Perfect Score!' : 'Quick Check Complete'}</h2>
          <p class="k-card-sub">You answered ${score} out of ${questions.length} questions correctly.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
            <button type="button" class="k-btn" data-role="back-pg">← Back to Playground</button>
            <button type="button" class="k-btn k-btn-primary" data-role="retry">↻ Retry Quick Check</button>
          </div>
        </div>
      `;
      shell.querySelector('[data-role="back-pg"]').addEventListener('click', () => {
        if (typeof onPrevSection === 'function') onPrevSection();
      });
      shell.querySelector('[data-role="retry"]').addEventListener('click', () => {
        index = 0;
        Object.keys(answers).forEach((k) => delete answers[k]);
        emitState();
        renderQuestion();
      });
      if (typeof onComplete === 'function') onComplete(score, questions.length);
    }

    // If all questions already answered on resume, stay at the saved index
    renderQuestion();
  }

  global.KoshifyFlashcardEngine = { mount };
})(window);
