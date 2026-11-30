(function () {
  MathSite.registerPractice({
    id: 'addition', title: 'Addition table', symbol: '+', category: 'Addition',
    description: 'Think of the sum, then tap to check. Answers hide after three seconds.',
    defaultRange: { from: 0, to: 9 }, compute: (row, col) => row + col,
  });
  MathSite.arithmetic.register('addition');
})();
