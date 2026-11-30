(function () {
  MathSite.registerPractice({
    id: 'subtraction', title: 'Subtraction table', symbol: '−', category: 'Subtraction',
    description: 'Subtract the column from the row. Answers can be negative and hide after three seconds.',
    defaultRange: { from: 0, to: 9 }, compute: (row, col) => row - col,
  });
  MathSite.arithmetic.register('subtraction');
})();
