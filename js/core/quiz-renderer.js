(function () {
  let mod = null;
  let settings = null;
  let current = 0;
  let correctCount = 0;
  let questionStart = 0;
  let quizStart = 0;
  let times = [];
  let answerLocked = false;

  function init() {
    const id = MathSite.qs('module');
    mod = MathSite.getQuiz(id);

    if (!mod) {
      document.getElementById('quiz-title').textContent = 'Not found';
      document.getElementById('settings-panel').innerHTML =
        `<p>No quiz called "${id}". <a href="index.html">Back home</a>.</p>`;
      return;
    }

    document.title = `${mod.title} \u00b7 Math Quiz`;
    document.getElementById('quiz-title').textContent = mod.title;
    document.getElementById('quiz-desc').textContent = mod.description || '';

    document.getElementById('start-quiz').addEventListener('click', startQuiz);
    document.getElementById('submit-answer').addEventListener('click', submitAnswer);
    document.getElementById('retry-quiz').addEventListener('click', showSettings);
    document.getElementById('answer-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitAnswer();
    });

    showSettings();
  }

  function showSettings() {
    const form = document.getElementById('settings-form');
    form.innerHTML = '';
    mod.settingsSchema.forEach((field) => {
      const row = document.createElement('label');
      row.className = 'field-row';
      row.innerHTML = `<span>${field.label}</span>`;
      const input = document.createElement('input');
      input.type = 'number';
      input.id = `field-${field.key}`;
      input.value = field.default;
      if (field.min !== undefined) input.min = field.min;
      if (field.max !== undefined) input.max = field.max;
      row.appendChild(input);
      form.appendChild(row);
    });

    document.getElementById('settings-panel').classList.remove('hidden');
    document.getElementById('quiz-panel').classList.add('hidden');
    document.getElementById('summary-panel').classList.add('hidden');
  }

  function readSettings() {
    const s = {};
    mod.settingsSchema.forEach((field) => {
      s[field.key] = Number(document.getElementById(`field-${field.key}`).value);
    });
    return s;
  }

  function startQuiz() {
    settings = readSettings();
    current = 0;
    correctCount = 0;
    times = [];
    quizStart = Date.now();

    document.getElementById('settings-panel').classList.add('hidden');
    document.getElementById('quiz-panel').classList.remove('hidden');

    nextQuestion();
  }

  let activeQuestion = null;

  function nextQuestion() {
    if (current >= settings.numQuestions) {
      finishQuiz();
      return;
    }
    activeQuestion = mod.generateQuestion(settings);
    answerLocked = false;

    document.getElementById('progress').textContent =
      `Question ${current + 1} of ${settings.numQuestions} \u00b7 ${correctCount} correct so far`;
    document.getElementById('prompt').textContent = `${activeQuestion.prompt} =`;

    const input = document.getElementById('answer-input');
    input.value = '';
    input.disabled = false;
    input.focus();

    const feedback = document.getElementById('feedback');
    feedback.textContent = '';
    feedback.className = 'feedback';

    questionStart = Date.now();
  }

  function submitAnswer() {
    if (answerLocked) return;
    const input = document.getElementById('answer-input');
    if (input.value.trim() === '') return;

    answerLocked = true;
    input.disabled = true;

    const val = Number(input.value);
    const elapsed = (Date.now() - questionStart) / 1000;
    times.push(elapsed);

    const feedback = document.getElementById('feedback');
    if (val === activeQuestion.answer) {
      correctCount++;
      feedback.textContent = 'Correct!';
      feedback.className = 'feedback correct';
    } else {
      feedback.textContent = `Not quite \u2014 it was ${activeQuestion.answer}.`;
      feedback.className = 'feedback incorrect';
    }

    current++;
    setTimeout(nextQuestion, 700);
  }

  function finishQuiz() {
    const totalTime = (Date.now() - quizStart) / 1000;
    const avg = times.reduce((a, b) => a + b, 0) / times.length;

    document.getElementById('quiz-panel').classList.add('hidden');
    document.getElementById('summary-panel').classList.remove('hidden');
    document.getElementById('summary-score').textContent =
      `${correctCount} / ${settings.numQuestions} correct`;
    document.getElementById('summary-time').textContent =
      `Total time: ${MathSite.formatSeconds(totalTime)}`;
    document.getElementById('summary-avg').textContent =
      `Average per question: ${avg.toFixed(1)}s`;
  }

  window.MathSiteLoader.loadModules(init);
})();
