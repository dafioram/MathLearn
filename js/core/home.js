(function () {
  function rowHtml(mod, href) {
    return `
      <a class="mod-row" href="${href}">
        <div class="mod-row-text">
          <h3>${mod.title}</h3>
          <p>${mod.description || ''}</p>
        </div>
        <span class="mod-tag">${mod.category || ''}</span>
      </a>`;
  }

  function render() {
    const practiceEl = document.getElementById('practice-list');
    const quizEl = document.getElementById('quiz-list');
    const missingEl = document.getElementById('missing-quiz-list');

    practiceEl.innerHTML = MathSite.practiceModules.length
      ? MathSite.practiceModules
          .map((m) => rowHtml(m, `practice.html?module=${encodeURIComponent(m.id)}`))
          .join('')
      : '<p class="empty">No practice modules yet.</p>';

    const mainQuizzes = MathSite.quizModules.filter((m) => m.section !== 'missing-number');
    const missingQuizzes = MathSite.quizModules.filter((m) => m.section === 'missing-number');

    quizEl.innerHTML = mainQuizzes.length
      ? mainQuizzes
          .map((m) => rowHtml(m, `quiz.html?module=${encodeURIComponent(m.id)}`))
          .join('')
      : '<p class="empty">No quizzes yet.</p>';

    if (missingEl) {
      missingEl.innerHTML = missingQuizzes.length
        ? missingQuizzes
            .map((m) => rowHtml(m, `quiz.html?module=${encodeURIComponent(m.id)}`))
            .join('')
        : '<p class="empty">No missing-number quizzes yet.</p>';
    }
  }

  function renderProgress() {
    const data = MathSite.progress.load();
    const root = document.getElementById('saved-progress-list');
    root.replaceChildren();
    const topics = Object.entries(data?.topics || {}).filter(([, topic]) => topic.attempts);
    if (!topics.length) root.textContent = 'Complete a session to start tracking your progress.';
    for (const [id, topic] of topics) {
      const mod = MathSite.getQuiz(id);
      if (!mod) continue;
      const card = document.createElement('div'); card.className = 'progress-topic';
      const link = document.createElement('a'); link.href = `quiz.html?module=${encodeURIComponent(id)}`; link.textContent = mod.title;
      card.appendChild(link);
      const summary = document.createElement('p');
      summary.textContent = `${topic.correct} / ${topic.attempts} correct without hints (${Math.round(topic.correct / topic.attempts * 100)}%); ${topic.hints} with hints.`;
      if (topic.testAttempts) summary.textContent += ` Test average: ${(topic.testSeconds / topic.testAttempts).toFixed(1)}s.`;
      card.appendChild(summary);
      const weak = Object.values(topic.facts).filter((fact) => fact.recent ? fact.recent.some((correct) => !correct) : fact.correct < fact.attempts)
        .sort((a, b) => a.correct / a.attempts - b.correct / b.attempts || b.updated - a.updated).slice(0, 5);
      if (weak.length) {
        const note = document.createElement('p');
        note.textContent = `Needs practice: ${weak.map((fact) => `${fact.prompt} (${fact.correct}/${fact.attempts})`).join('; ')}.`;
        card.appendChild(note);
      }
      const latest = topic.history.at(-1);
      if (latest && Number.isFinite(latest.correct) && Number.isFinite(latest.count)) {
        const note = document.createElement('p');
        note.textContent = `Latest session: ${latest.correct}/${latest.count} without hints.`;
        card.appendChild(note);
      }
      root.appendChild(card);
    }
    MathSite.progress.showStatus();
  }
  window.MathSiteLoader.loadModules(() => {
    render(); renderProgress();
    document.getElementById('clear-progress').addEventListener('click', () => {
      if (!window.confirm('Clear all saved MathLearn progress and settings in this browser?')) return;
      if (MathSite.progress.clear()) renderProgress();
      MathSite.progress.showStatus();
    });
  });
})();
