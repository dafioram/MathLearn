(function () {
  MathSite.registerPractice({
    id: 'multiplication', title: 'Multiplication table', symbol: '×', category: 'Multiplication',
    description: 'Think of the product, then tap to check. Answers hide after three seconds.',
    defaultRange: { from: 1, to: 9 }, compute: (row, col) => row * col,
  });
  MathSite.arithmetic.register('multiplication');
})();
