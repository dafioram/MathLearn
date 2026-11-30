// Best-effort local progress: arithmetic remains usable when storage is blocked,
// full, or contains invalid data. Only original attempts contribute to stats.
(function () {
  const KEY = 'mathlearn.progress.v1';
  const empty = () => ({ version: 1, topics: {}, preferences: {} });
  let status = '';
  const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
  const number = (value) => Number.isFinite(value) && value >= 0;
  const counters = ['attempts', 'correct', 'hints', 'testAttempts', 'testSeconds'];
  function valid(data) {
    return object(data) && data.version === 1 && object(data.topics) && object(data.preferences) &&
      Object.keys(data.topics).length <= 32 && Object.keys(data.preferences).length <= 32 &&
      Object.values(data.topics).every((topic) => object(topic) && counters.every((key) => number(topic[key])) &&
        Array.isArray(topic.history) && topic.history.length <= 30 && object(topic.facts) &&
        Object.keys(topic.facts).length <= 500 && Object.values(topic.facts).every((fact) =>
          object(fact) && typeof fact.prompt === 'string' && fact.prompt.length <= 200 &&
          number(fact.attempts) && number(fact.correct) && number(fact.hints) && number(fact.updated) &&
          (fact.recent === undefined || (Array.isArray(fact.recent) && fact.recent.length <= 5 && fact.recent.every((value) => typeof value === 'boolean'))))) &&
      Object.values(data.preferences).every((preference) => object(preference) && object(preference.settings) &&
        ['learn', 'test'].includes(preference.mode));
  }
  function load() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw === null) return empty();
      const data = JSON.parse(raw);
      if (!valid(data)) throw new Error('Invalid progress');
      status = '';
      return data;
    } catch (_) {
      status = 'Saved progress is unavailable. You can still practice; use Clear saved progress on the home page to reset unreadable data.';
      return null;
    }
  }
  function save(data) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(data));
      status = '';
      return true;
    } catch (_) {
      status = 'Progress could not be saved in this browser. You can still practice.';
      return false;
    }
  }
  function remember(id, settings, mode) {
    const data = load();
    if (!data) return false;
    data.preferences[id] = { settings, mode };
    return save(data);
  }
  function record(id, results, mode) {
    const first = results.filter((result) => !result.review);
    if (!first.length) return true;
    const data = load();
    if (!data) return false;
    const topic = data.topics[id] || { attempts: 0, correct: 0, hints: 0, testAttempts: 0, testSeconds: 0, history: [], facts: {} };
    let correct = 0, hints = 0;
    const now = Date.now();
    for (const result of first) {
      const unassisted = result.correct && !result.assisted;
      correct += Number(unassisted); hints += Number(result.assisted);
      const key = result.question.factKey || result.question.prompt;
      const fact = topic.facts[key] || { prompt: result.question.prompt, attempts: 0, correct: 0, hints: 0, updated: now };
      fact.attempts++; fact.correct += Number(unassisted); fact.hints += Number(result.assisted); fact.updated = now;
      fact.recent = [...(fact.recent || []), unassisted].slice(-5);
      topic.facts[key] = fact;
    }
    topic.attempts += first.length; topic.correct += correct; topic.hints += hints;
    const seconds = first.reduce((sum, result) => sum + result.seconds, 0);
    if (mode === 'test') { topic.testAttempts += first.length; topic.testSeconds += seconds; }
    topic.history.push({ date: now, count: first.length, correct, hints, mode, seconds });
    topic.history = topic.history.slice(-30);
    topic.facts = Object.fromEntries(Object.entries(topic.facts).sort((a, b) => b[1].updated - a[1].updated).slice(0, 500));
    data.topics[id] = topic;
    return save(data);
  }
  function clear() {
    try { window.localStorage.removeItem(KEY); status = ''; return true; }
    catch (_) { status = 'Saved progress could not be cleared in this browser.'; return false; }
  }
  function showStatus() {
    const node = document.getElementById('storage-status');
    if (node) node.textContent = status;
  }
  MathSite.progress = { load, remember, record, clear, showStatus };
})();
