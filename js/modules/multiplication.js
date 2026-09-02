(function () {
  MathSite.registerPractice({
    id: 'multiplication',
    title: 'Multiplication table',
    description: 'Tap a square to reveal the product. It hides itself again after a few seconds.',
    category: 'Multiplication',
    defaultRange: { from: 1, to: 9 },
    compute: (row, col) => row * col,
  });

  MathSite.registerQuiz({
    id: 'multiplication',
    title: 'Multiplication quiz',
    description: 'Answer as many as you can. Set your own number range first.',
    category: 'Multiplication',
    settingsSchema: [
      { key: 'minA', label: 'Smallest first number', default: 1, min: 0, max: 999 },
      { key: 'maxA', label: 'Largest first number', default: 12, min: 0, max: 999 },
      { key: 'minB', label: 'Smallest second number', default: 1, min: 0, max: 999 },
      { key: 'maxB', label: 'Largest second number', default: 12, min: 0, max: 999 },
      { key: 'numQuestions', label: 'Number of questions', default: 20, min: 5, max: 100 },
    ],
    generateQuestion(settings) {
      const a = MathSite.randInt(settings.minA, settings.maxA);
      const b = MathSite.randInt(settings.minB, settings.maxB);
      return { prompt: `${a} \u00d7 ${b}`, answer: a * b };
    },
  });
})();
