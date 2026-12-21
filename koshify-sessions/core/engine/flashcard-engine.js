/**
 * Koshify Quick Check Engine
 * Renders 3-option (A/B/C) situational Quick Check questions from flashcards.json.
 * Stops cleanly at the final score card with "Retry Quick Check" — NO wrap-up/outro/teaser.
 */
(function (global) {
  const LETTERS = ['A', 'B', 'C', 'D'];

  function mount(containerEl, data, { onComplete } = {}) {
    const questions = Array.isArray(data?.questions) ? data.questions : [];
    const heading = data?.heading || 'Quick Check';
    let index = 0;
    let score = 0;
    let answered = false;

    containerEl.innerHTML = '';
    const shell = document.createElement('section');
    shell.className = 'k-card-shell';
    containerEl.appendChild(shell);

    if (!questions.length) {
      shell.innerHTML = `<div class="k-qc-result"><h2 class="k-card-title">Quick Check Complete</h2></div>`;
      return;
    }

    function renderQuestion() {
      answered = false;
      const q = questions[index];
      const opts = Array.isArray(q.options) ? q.options : [];
      const correctIdx = typeof q.correct === 'number'
        ? q.correct
        : LETTERS.indexOf(String(q.correct || 'A').toUpperCase());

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
          <div class="k-feedback-box k-hidden" data-role="feedback"></div>
          <div class="k-qc-footer">
            <span></span>
            <button type="button" class="k-btn k-btn-primary k-hidden" data-role="next">
              ${index === questions.length - 1 ? 'See Score →' : 'Next Question →'}
            </button>
          </div>
        </div>
      `;

      const optsEl = shell.querySelector('[data-role="options"]');
      const feedbackEl = shell.querySelector('[data-role="feedback"]');
      const scoreEl = shell.querySelector('[data-role="score"]');
      const nextBtn = shell.querySelector('[data-role="next"]');

      opts.forEach((optText, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'k-opt-btn';
        btn.innerHTML = `<span class="k-opt-letter">${LETTERS[i] || i + 1}</span><span>${optText}</span>`;
        btn.addEventListener('click', () => {
          if (answered) return;
          answered = true;
          const isCorrect = i === correctIdx;
          if (isCorrect) score += 1;

          optsEl.querySelectorAll('.k-opt-btn').forEach((b, bi) => {
            b.disabled = true;
            if (bi === correctIdx) b.classList.add('is-correct');
            else if (bi === i && !isCorrect) b.classList.add('is-wrong');
          });

          feedbackEl.classList.remove('k-hidden', 'is-good', 'is-bad');
          feedbackEl.classList.add(isCorrect ? 'is-good' : 'is-bad');
          feedbackEl.textContent = `${isCorrect ? 'Correct! ' : `Not quite (Answer: ${LETTERS[correctIdx]}). `}${q.explain || ''}`;
          scoreEl.textContent = `Score: ${score} / ${questions.length}`;
          nextBtn.classList.remove('k-hidden');
        });
        optsEl.appendChild(btn);
      });

      nextBtn.addEventListener('click', () => {
        if (index < questions.length - 1) {
          index += 1;
          renderQuestion();
        } else {
          renderResult();
        }
      });
    }

    function renderResult() {
      shell.innerHTML = `
        <div class="k-qc-result">
          <span class="k-badge">${heading}</span>
          <div class="k-qc-score-big">${score} / ${questions.length}</div>
          <h2 class="k-card-title">${score === questions.length ? 'Perfect Score!' : 'Quick Check Complete'}</h2>
          <p class="k-card-sub">You answered ${score} out of ${questions.length} questions correctly.</p>
          <button type="button" class="k-btn k-btn-primary" data-role="retry">↻ Retry Quick Check</button>
        </div>
      `;
      shell.querySelector('[data-role="retry"]').addEventListener('click', () => {
        index = 0;
        score = 0;
        renderQuestion();
      });
      if (typeof onComplete === 'function') onComplete(score, questions.length);
    }

    renderQuestion();
  }

  global.KoshifyFlashcardEngine = { mount };
})(window);
