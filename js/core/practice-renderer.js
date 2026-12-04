(function () {
  function init() {
    const id = MathSite.qs('module');
    const mod = MathSite.getPractice(id);
    const root = document.getElementById('practice-root');
    const equationEl = document.getElementById('practice-equation');
    if (!mod) {
      document.getElementById('practice-title').textContent = 'Not found';
      root.textContent = `No practice module called "${id}". Use the link above to return home.`;
      document.querySelector('.range-controls').classList.add('hidden');
      if (equationEl) equationEl.classList.add('hidden');
      return;
    }
    const symbol = mod.symbol || '+';
    document.title = `${mod.title} · Math Practice`;
    document.getElementById('practice-title').textContent = mod.title;
    document.getElementById('practice-desc').textContent = mod.description || '';
    document.getElementById('range-from').value = mod.defaultRange?.from ?? 1;
    document.getElementById('range-to').value = mod.defaultRange?.to ?? 9;

    let activeRow = null;
    let activeCol = null;
    let revealed = false;
    let rowButtons = new Map();
    let colButtons = new Map();
    let cellRecords = [];

    function updateView() {
      if (equationEl) {
        const left = activeRow === null ? '?' : String(activeRow);
        const right = activeCol === null ? '?' : String(activeCol);
        const result = activeRow !== null && activeCol !== null && revealed
          ? String(mod.compute(activeRow, activeCol))
          : '?';
        equationEl.textContent = `${left} ${symbol} ${right} = ${result}`;
      }

      for (const [c, btn] of colButtons) {
        const active = c === activeCol;
        btn.classList.toggle('axis-col-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.setAttribute('aria-label', `Column ${c}${active ? ', selected' : ''}`);
      }

      for (const [r, btn] of rowButtons) {
        const active = r === activeRow;
        btn.classList.toggle('axis-row-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.setAttribute('aria-label', `Row ${r}${active ? ', selected' : ''}`);
      }

      for (const { r, c, answer, btn } of cellRecords) {
        const inRow = r === activeRow;
        const inCol = c === activeCol;
        const isTarget = inRow && inCol;
        const isRevealed = isTarget && revealed;
        btn.textContent = isRevealed ? String(answer) : '?';
        btn.className = [
          'cell',
          isRevealed ? 'revealed' : 'unrevealed',
          inRow && !isTarget ? 'highlight-row' : '',
          inCol && !isTarget ? 'highlight-col' : '',
          isTarget ? 'highlight-intersection' : '',
        ].filter(Boolean).join(' ');
        btn.setAttribute('aria-pressed', isRevealed ? 'true' : 'false');
        btn.setAttribute(
          'aria-label',
          isRevealed
            ? `${r} ${symbol} ${c} equals ${answer}`
            : isTarget
              ? `${r} ${symbol} ${c}, selected, hidden`
              : `${r} ${symbol} ${c}, hidden`
        );
      }
    }

    function buildGrid() {
      let range;
      try {
        range = MathSite.validateGrid(document.getElementById('range-from').value,
          document.getElementById('range-to').value);
      } catch (error) {
        document.getElementById('grid-error').textContent = error.message;
        return; // Preserve the usable grid on invalid input.
      }
      document.getElementById('grid-error').textContent = '';
      activeRow = null;
      activeCol = null;
      revealed = false;
      rowButtons = new Map();
      colButtons = new Map();
      cellRecords = [];
      root.replaceChildren();

      const table = document.createElement('table');
      table.className = 'grid-table';
      table.setAttribute('aria-label', mod.title);

      const head = document.createElement('thead');
      const headRow = document.createElement('tr');
      const corner = document.createElement('th');
      corner.textContent = symbol;
      headRow.appendChild(corner);
      for (let c = range.from; c <= range.to; c++) {
        const th = document.createElement('th');
        th.scope = 'col';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'axis-btn axis-col';
        btn.dataset.col = String(c);
        btn.textContent = String(c);
        btn.addEventListener('click', () => {
          activeCol = activeCol === c ? null : c;
          revealed = false;
          updateView();
        });
        th.appendChild(btn);
        headRow.appendChild(th);
        colButtons.set(c, btn);
      }
      head.appendChild(headRow);
      table.appendChild(head);

      const body = document.createElement('tbody');
      for (let r = range.from; r <= range.to; r++) {
        const tr = document.createElement('tr');
        const rowHead = document.createElement('th');
        rowHead.scope = 'row';
        const rowBtn = document.createElement('button');
        rowBtn.type = 'button';
        rowBtn.className = 'axis-btn axis-row';
        rowBtn.dataset.row = String(r);
        rowBtn.textContent = String(r);
        rowBtn.addEventListener('click', () => {
          activeRow = activeRow === r ? null : r;
          revealed = false;
          updateView();
        });
        rowHead.appendChild(rowBtn);
        tr.appendChild(rowHead);
        rowButtons.set(r, rowBtn);

        for (let c = range.from; c <= range.to; c++) {
          const td = document.createElement('td');
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.row = String(r);
          btn.dataset.col = String(c);
          const answer = mod.compute(r, c);
          btn.addEventListener('click', () => {
            if (activeRow === r && activeCol === c) {
              revealed = !revealed;
            } else {
              activeRow = r;
              activeCol = c;
              revealed = false;
            }
            updateView();
          });
          td.appendChild(btn);
          tr.appendChild(td);
          cellRecords.push({ r, c, answer, btn });
        }
        body.appendChild(tr);
      }
      table.appendChild(body);
      root.appendChild(table);
      updateView();
    }
    document.getElementById('rebuild-grid').addEventListener('click', buildGrid);
    buildGrid();
  }
  window.MathSiteLoader.loadModules(init);
})();
