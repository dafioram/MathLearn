// Shared namespace. Every module file (js/modules/*.js) registers itself
// here. Pages then read from this registry instead of knowing about any
// specific topic — that's what makes new modules a config-only change.
window.MathSite = (function () {
  const practiceModules = [];
  const quizModules = [];

  function registerPractice(config) {
    practiceModules.push(config);
  }

  function registerQuiz(config) {
    quizModules.push(config);
  }

  function getPractice(id) {
    return practiceModules.find((m) => m.id === id);
  }

  function getQuiz(id) {
    return quizModules.find((m) => m.id === id);
  }

  function randInt(min, max) {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function formatSeconds(totalSeconds) {
    const s = Math.floor(totalSeconds % 60);
    const m = Math.floor(totalSeconds / 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function qs(param) {
    return new URLSearchParams(window.location.search).get(param);
  }

  function validateSettings(schema, raw) {
    const values = {};
    for (const field of schema) {
      const value = Number(raw[field.key]);
      if (raw[field.key] === undefined || String(raw[field.key]).trim() === '' ||
          !Number.isSafeInteger(value) ||
          (field.min !== undefined && value < field.min) ||
          (field.max !== undefined && value > field.max) ||
          (field.options && !field.options.some((option) => option.value === value))) {
        throw new Error(`${field.label}: enter a whole number from ${field.min ?? 'the minimum'} to ${field.max ?? 'the maximum'}.`);
      }
      values[field.key] = value;
    }
    for (const key of Object.keys(values)) {
      if (!key.startsWith('min')) continue;
      const maxKey = `max${key.slice(3)}`;
      if (maxKey in values && values[key] > values[maxKey]) {
        throw new Error('Each smallest number must be no larger than its largest number.');
      }
    }
    return values;
  }

  function validateGrid(from, to) {
    const f = Number(from);
    const t = Number(to);
    if (String(from).trim() === '' || String(to).trim() === '' ||
        !Number.isSafeInteger(f) || !Number.isSafeInteger(t) ||
        f < -999 || t > 999 || f > t || t - f + 1 > 25) {
      throw new Error('Use whole numbers from -999 to 999, with From no larger than To and at most 25 numbers.');
    }
    return { from: f, to: t };
  }

  // Current topics accept signed whole numbers; do not coerce arbitrary text.
  function parseAnswer(text) {
    if (!/^[+-]?\d+$/.test(text.trim())) return null;
    const value = Number(text);
    return Number.isSafeInteger(value) ? value : null;
  }

  // Exact [numerator, denominator] from "7/3", "-2" or "3.5".
  function parseRational(value) {
    const m = /^([+-]?)(?:(\d+)\/(\d+)|(\d*)(?:\.(\d*))?)$/.exec(String(value).trim());
    if (!m || !(m[2] || m[4] || m[5])) return null;
    const places = m[5] || '';
    const n = BigInt(m[2] || `${m[4] || ''}${places}`);
    const d = m[3] ? BigInt(m[3]) : 10n ** BigInt(places.length);
    return d ? [m[1] === '-' ? -n : n, d] : null;
  }

  function parseResponse(text, question) {
    if (question.answerType !== 'fraction') return parseAnswer(text);
    return parseRational(text) ? text.trim() : null;
  }

  function isCorrect(response, question) {
    if (question.answerType !== 'fraction') return response === question.answer;
    const r = parseRational(response), a = parseRational(question.answer);
    if (!r) return false;
    const gap = r[0] * a[1] - a[0] * r[1];
    if (gap === 0n) return true;
    // Repeating decimals may be rounded, to at least two places.
    let rest = a[1];
    for (const p of [2n, 5n]) while (rest % p === 0n) rest /= p;
    return rest !== 1n && /\.\d{2,}$/.test(response) && 2n * (gap < 0n ? -gap : gap) <= a[1];
  }

  return {
    parseResponse,
    isCorrect,
    registerPractice,
    registerQuiz,
    getPractice,
    getQuiz,
    get practiceModules() {
      return practiceModules;
    },
    get quizModules() {
      return quizModules;
    },
    randInt,
    formatSeconds,
    qs,
    validateSettings,
    validateGrid,
    parseAnswer,
  };
})();
