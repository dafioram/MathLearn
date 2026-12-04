(function () {
  MathSite.registerPractice({
    id: 'multiplication', title: 'Multiplication table', symbol: '×', category: 'Multiplication',
    description: 'Pick a row and column, or tap a cell to highlight it, then tap the selected cell to reveal or hide the product.',
    defaultRange: { from: 1, to: 9 }, compute: (row, col) => row * col,
  });
  MathSite.arithmetic.register('multiplication');
})();
