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

    practiceEl.innerHTML = MathSite.practiceModules.length
      ? MathSite.practiceModules
          .map((m) => rowHtml(m, `practice.html?module=${encodeURIComponent(m.id)}`))
          .join('')
      : '<p class="empty">No practice modules yet.</p>';

    quizEl.innerHTML = MathSite.quizModules.length
      ? MathSite.quizModules
          .map((m) => rowHtml(m, `quiz.html?module=${encodeURIComponent(m.id)}`))
          .join('')
      : '<p class="empty">No quizzes yet.</p>';
  }

  window.MathSiteLoader.loadModules(render);
})();
