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

  return {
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
  };
})();
