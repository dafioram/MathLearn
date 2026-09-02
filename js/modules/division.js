(function () {
  // No registerPractice call here on purpose — a division grid isn't a
  // clean row-times-column table, so this topic only offers a quiz.
  // Nothing else needs to change for that to be fine.
  MathSite.registerQuiz({
    id: 'division',
    title: 'Division quiz',
    description: 'Whole-number division, no remainders.',
    category: 'Division',
    settingsSchema: [
      { key: 'minDivisor', label: 'Smallest divisor', default: 1, min: 1, max: 999 },
      { key: 'maxDivisor', label: 'Largest divisor', default: 12, min: 1, max: 999 },
      { key: 'minQuotient', label: 'Smallest quotient', default: 1, min: 0, max: 999 },
      { key: 'maxQuotient', label: 'Largest quotient', default: 12, min: 0, max: 999 },
      { key: 'numQuestions', label: 'Number of questions', default: 20, min: 5, max: 100 },
    ],
    generateQuestion(settings) {
      const divisor = MathSite.randInt(settings.minDivisor, settings.maxDivisor) || 1;
      const quotient = MathSite.randInt(settings.minQuotient, settings.maxQuotient);
      const dividend = divisor * quotient;
      return { prompt: `${dividend} \u00f7 ${divisor}`, answer: quotient };
    },
  });
})();
