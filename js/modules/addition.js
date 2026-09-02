(function () {
  MathSite.registerPractice({
    id: 'addition',
    title: 'Addition table',
    description: 'Same idea as the multiplication table, but for sums.',
    category: 'Addition',
    defaultRange: { from: 0, to: 9 },
    compute: (row, col) => row + col,
  });

  MathSite.registerQuiz({
    id: 'addition',
    title: 'Addition quiz',
    description: 'Quick-fire addition problems, timed.',
    category: 'Addition',
    settingsSchema: [
      { key: 'minA', label: 'Smallest first number', default: 1, min: 0, max: 999 },
      { key: 'maxA', label: 'Largest first number', default: 50, min: 0, max: 999 },
      { key: 'minB', label: 'Smallest second number', default: 1, min: 0, max: 999 },
      { key: 'maxB', label: 'Largest second number', default: 50, min: 0, max: 999 },
      { key: 'numQuestions', label: 'Number of questions', default: 20, min: 5, max: 100 },
    ],
    generateQuestion(settings) {
      const a = MathSite.randInt(settings.minA, settings.maxA);
      const b = MathSite.randInt(settings.minB, settings.maxB);
      return { prompt: `${a} + ${b}`, answer: a + b };
    },
  });
})();
