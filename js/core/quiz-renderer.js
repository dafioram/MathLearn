(function () {
  const el = (id) => document.getElementById(id);
  let mod, settings, session, questionStart, answered = false, mode = 'learn';

  function formatValue(value) {
    return typeof value === 'number' ? MathSite.formatNumber(value) : String(value);
  }
  function panel(name) {
    for (const id of ['settings', 'quiz', 'summary']) el(`${id}-panel`).classList.toggle('hidden', id !== name);
  }
  function init() {
    mod = MathSite.getQuiz(MathSite.qs('module'));
    if (!mod) {
      el('quiz-title').textContent = 'Not found';
      el('settings-panel').textContent = 'This quiz was not found. Use the link above to return home.';
      return;
    }
    document.title = `${mod.title} · Math Practice`;
    el('quiz-title').textContent = mod.title;
    el('quiz-desc').textContent = mod.description || '';
    el('start-quiz').addEventListener('click', startQuiz);
    el('submit-answer').addEventListener('click', submitAnswer);
    el('next-question').addEventListener('click', nextQuestion);
    el('retry-quiz').addEventListener('click', showSettings);
    el('review-mistakes').addEventListener('click', () => {
      const questions = session.mistakes;
      if (!questions.length) return;
      session = new MathSite.QuizSession({ questions, mode: 'learn' });
      mode = 'learn';
      nextQuestion();
    });
    el('hint-button').addEventListener('click', () => {
      if (answered || !session?.active) return;
      session.hint();
      el('hint-text').textContent = session.active.question.hint || 'Try breaking the problem into smaller steps.';
    });
    el('skip-question').addEventListener('click', () => {
      if (answered || !session?.active || mode !== 'learn') return;
      const item = session.skip();
      if (!item) { finishQuiz(); return; }
      renderQuestion(item);
    });
    el('answer-input').addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.repeat) { event.preventDefault(); submitAnswer(); }
    });
    buildSettings();
    const saved = MathSite.progress.load()?.preferences[mod.id];
    if (saved) {
      try {
        const restored = MathSite.validateSettings(mod.settingsSchema, saved.settings);
        mod.validateSettings?.(restored);
        Object.entries(restored).forEach(([key, value]) => writeField(key, value));
        el('session-mode').value = saved.mode;
      } catch (_) { /* Stale preferences must never prevent a new session. */ }
    }
    MathSite.progress.showStatus();
    showSettings();
  }
  function readField(field) {
    const node = el(`field-${field.key}`);
    if (field.type === 'checkbox') return node.checked ? '1' : '0';
    if (field.type === 'radio') return node.querySelector('input:checked')?.value;
    return node.value;
  }
  function writeField(key, value) {
    const node = el(`field-${key}`);
    const type = mod.settingsSchema.find((field) => field.key === key)?.type;
    if (type === 'checkbox') node.checked = Boolean(value);
    else if (type === 'radio') node.querySelector(`input[value="${value}"]`).checked = true;
    else node.value = value;
    if (type === 'range') node.nextElementSibling.textContent = value;
  }
  function buildControl(field, row) {
    if (field.type === 'radio') {
      const set = document.createElement('span');
      set.id = `field-${field.key}`; set.className = 'choices';
      set.setAttribute('role', 'radiogroup'); set.setAttribute('aria-label', field.label);
      for (const option of field.options) {
        const choice = document.createElement('label');
        const radio = document.createElement('input');
        radio.type = 'radio'; radio.name = `field-${field.key}`; radio.value = option.value;
        radio.checked = option.value === field.default;
        choice.append(radio, ` ${option.label}`);
        set.appendChild(choice);
      }
      row.appendChild(set);
      return;
    }
    const input = document.createElement(field.options ? 'select' : 'input');
    input.id = `field-${field.key}`;
    if (field.options) field.options.forEach((option) => input.add(new Option(option.label, option.value)));
    else {
      input.type = field.type || 'number';
      if (field.type !== 'checkbox') {
        input.step = '1'; input.required = true;
        if (field.min !== undefined) input.min = field.min;
        if (field.max !== undefined) input.max = field.max;
      }
    }
    if (field.type === 'checkbox') input.checked = Boolean(field.default);
    else input.value = field.default;
    row.appendChild(input);
    if (field.type === 'range') {
      const output = document.createElement('output');
      output.textContent = field.default;
      input.addEventListener('input', () => { output.textContent = input.value; });
      row.appendChild(output);
    }
  }
  function buildSettings() {
    const form = el('settings-form');
    let group;
    for (const field of mod.settingsSchema) {
      const row = document.createElement(field.type === 'radio' ? 'div' : 'label');
      row.className = 'field-row';
      const label = document.createElement('span');
      label.textContent = field.label;
      row.appendChild(label);
      buildControl(field, row);
      if (field.group && group?.dataset.name !== field.group) {
        group = document.createElement('fieldset');
        group.dataset.name = field.group;
        const legend = document.createElement('legend');
        legend.textContent = field.group;
        group.appendChild(legend);
        form.appendChild(group);
      }
      (field.group ? group : form).appendChild(row);
    }
    const preset = el('preset');
    preset.closest('label').classList.toggle('hidden', !mod.presets?.length);
    preset.replaceChildren(new Option('Custom ranges', ''));
    (mod.presets || []).forEach((item, i) => preset.add(new Option(item.label, i)));
    preset.addEventListener('change', () => {
      if (preset.value === '') return;
      const values = mod.presets[Number(preset.value)].values;
      Object.entries(values).forEach(([key, value]) => writeField(key, value));
    });
    form.addEventListener('input', () => { preset.value = ''; });
  }
  function showSettings() {
    panel('settings');
    el('settings-error').textContent = '';
    el('start-quiz').focus();
  }
  function startQuiz() {
    const raw = {};
    mod.settingsSchema.forEach((field) => { raw[field.key] = readField(field); });
    try {
      settings = MathSite.validateSettings(mod.settingsSchema, raw);
      mod.validateSettings?.(settings);
    } catch (error) {
      el('settings-error').textContent = error.message;
      return;
    }
    el('settings-error').textContent = '';
    mode = el('session-mode').value;
    MathSite.progress.remember(mod.id, settings, mode);
    MathSite.progress.showStatus();
    session = new MathSite.QuizSession({ generate: () => mod.generateQuestion(settings), count: settings.numQuestions, mode });
    nextQuestion();
  }
  function renderQuestion(item) {
    panel('quiz');
    answered = false;
    const firstCorrect = session.firstAttempts.filter((r) => r.correct && !r.assisted).length;
    el('progress').textContent = item.review
      ? `Review · ${session.reviewOnly ? `${session.originalDone + 1} of ${session.count}` : 'extra practice; original score unchanged'}`
      : `Question ${session.originalDone + 1} of ${session.count} · ${firstCorrect} correct without hints`;
    const q = item.question;
    el('prompt').textContent = q.completePrompt ? q.prompt : `${q.prompt} =`;
    const input = el('answer-input');
    input.value = ''; input.disabled = false;
    input.inputMode = q.answerType === 'fraction' ? 'text' : 'numeric';
    el('submit-answer').disabled = false;
    el('hint-button').disabled = false;
    el('hint-button').classList.toggle('hidden', mode !== 'learn');
    el('skip-question').disabled = false;
    el('skip-question').classList.toggle('hidden', mode !== 'learn');
    el('hint-text').textContent = '';
    el('feedback').textContent = ''; el('feedback').className = 'feedback';
    el('next-question').classList.add('hidden');
    el('answer-error').textContent = '';
    questionStart = performance.now();
    input.focus();
  }
  function nextQuestion() {
    const item = session.next();
    if (!item) { finishQuiz(); return; }
    renderQuestion(item);
  }
  function submitAnswer() {
    if (answered || !session?.active) return;
    const { question } = session.active;
    const response = MathSite.parseResponse(el('answer-input').value, question);
    if (response === null) {
      el('answer-error').textContent = question.answerType === 'fraction'
        ? 'Enter a whole number, fraction (7/3) or decimal. Round repeating decimals to 2 or more places.'
        : 'Enter a whole number. Use a minus sign for a negative answer.';
      return;
    }
    const result = session.submit(response, (performance.now() - questionStart) / 1000);
    answered = true;
    el('answer-error').textContent = '';
    el('answer-input').disabled = true;
    el('submit-answer').disabled = true;
    el('hint-button').disabled = true;
    el('skip-question').disabled = true;
    el('feedback').textContent = result.correct
      ? (result.assisted ? 'Correct with a hint.' : 'Correct!') : `Not quite — the answer is ${formatValue(result.question.answer)}.`;
    el('feedback').className = `feedback ${result.correct ? 'correct' : 'incorrect'}`;
    // Feedback stays visible until the learner is ready, in either mode.
    el('next-question').classList.remove('hidden');
    el('next-question').focus();
  }
  function finishQuiz() {
    panel('summary');
    const first = session.firstAttempts;
    const scored = session.reviewOnly ? session.results : first;
    const correct = scored.filter((r) => r.correct && !r.assisted).length;
    const assisted = scored.filter((r) => r.assisted).length;
    const seconds = scored.reduce((sum, r) => sum + r.seconds, 0);
    el('summary-title').textContent = session.reviewOnly ? 'Review complete' : 'Session complete';
    el('summary-score').textContent = `${correct} / ${scored.length} correct without hints${session.reviewOnly ? ' in this review' : ' on the first attempt'}`;
    el('summary-assisted').textContent = `${assisted} answered after using a hint. Review attempts do not change the original score.`;
    el('summary-time').textContent = mode === 'test' ? `Answering time: ${MathSite.formatSeconds(seconds)} (excludes feedback and review)` : '';
    el('summary-avg').textContent = mode === 'test' && scored.length ? `Average per original question: ${(seconds / scored.length).toFixed(1)}s` : '';
    const rows = el('mistake-rows'); rows.replaceChildren();
    for (const r of scored.filter((r) => !r.correct || r.assisted)) {
      const tr = document.createElement('tr');
      for (const value of [r.question.prompt, formatValue(r.response), formatValue(r.question.answer), r.assisted ? 'Hint used' : 'Incorrect']) {
        const td = document.createElement('td'); td.textContent = value; tr.appendChild(td);
      }
      rows.appendChild(tr);
    }
    el('mistake-list').classList.toggle('hidden', !rows.children.length);
    const reviews = session.results.filter((r) => r.review);
    el('summary-review').textContent = !session.reviewOnly && reviews.length
      ? `Extra review: ${reviews.filter((r) => r.correct && !r.assisted).length} / ${reviews.length} correct without hints.` : '';
    el('review-mistakes').classList.toggle('hidden', !session.mistakes.length);
    if (!session.reviewOnly && !session.persisted) {
      session.persisted = true;
      const saved = MathSite.progress.record(mod.id, session.results, mode);
      el('saved-progress').textContent = saved ? 'First-attempt progress saved.' : 'This session could not be saved.';
    } else { el('saved-progress').textContent = 'Review practice does not change saved first-attempt scores.'; }
    MathSite.progress.showStatus();
    el('retry-quiz').focus();
  }
  window.MathSiteLoader.loadModules(init);
})();
