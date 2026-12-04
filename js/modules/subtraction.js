(function () {
  MathSite.registerPractice({
    id: 'subtraction', title: 'Subtraction table', symbol: '−', category: 'Subtraction',
    description: 'Subtract the column from the row (answers can be negative). Highlight a row and column, then tap the selected cell to reveal or hide it.',
    defaultRange: { from: 0, to: 9 }, compute: (row, col) => row - col,
  });
  MathSite.arithmetic.register('subtraction');
})();
