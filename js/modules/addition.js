(function () {
  MathSite.registerPractice({
    id: 'addition', title: 'Addition table', symbol: '+', category: 'Addition',
    description: 'Pick a row and column, or tap a cell to highlight it, then tap the selected cell to reveal or hide the sum.',
    defaultRange: { from: 0, to: 9 }, compute: (row, col) => row + col,
  });
  MathSite.arithmetic.register('addition');
})();
