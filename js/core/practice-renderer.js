(function () {
  function init() {
    const id = MathSite.qs('module');
    const mod = MathSite.getPractice(id);
    const root = document.getElementById('practice-root');
    if (!mod) {
      document.getElementById('practice-title').textContent = 'Not found';
      root.textContent = `No practice module called "${id}". Use the link above to return home.`;
      document.querySelector('.range-controls').classList.add('hidden');
      return;
    }
    document.title = `${mod.title} · Math Practice`;
    document.getElementById('practice-title').textContent = mod.title;
    document.getElementById('practice-desc').textContent = mod.description || '';
    document.getElementById('range-from').value = mod.defaultRange?.from ?? 1;
    document.getElementById('range-to').value = mod.defaultRange?.to ?? 9;
    const timers = new Set();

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
      timers.forEach(clearTimeout);
      timers.clear();
      root.replaceChildren();
      const table = document.createElement('table');
      table.className = 'grid-table';
      table.setAttribute('aria-label', mod.title);
      const head = document.createElement('thead');
      const headRow = document.createElement('tr');
      const corner = document.createElement('th');
      corner.textContent = mod.symbol || '+';
      headRow.appendChild(corner);
      for (let c = range.from; c <= range.to; c++) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = c;
        headRow.appendChild(th);
      }
      head.appendChild(headRow);
      table.appendChild(head);
      const body = document.createElement('tbody');
      for (let r = range.from; r <= range.to; r++) {
        const tr = document.createElement('tr');
        const rowHead = document.createElement('th');
        rowHead.scope = 'row';
        rowHead.textContent = r;
        tr.appendChild(rowHead);
        for (let c = range.from; c <= range.to; c++) {
          const td = document.createElement('td');
          const btn = document.createElement('button');
          btn.type = 'button';
          const answer = mod.compute(r, c);
          let timer = null;
          function hide() {
            btn.textContent = '?';
            btn.className = 'cell unrevealed';
            btn.setAttribute('aria-label', `${r} ${mod.symbol || '+'} ${c}, hidden`);
            btn.setAttribute('aria-pressed', 'false');
          }
          hide();
          btn.addEventListener('click', () => {
            if (timer !== null) { clearTimeout(timer); timers.delete(timer); timer = null; }
            if (btn.classList.contains('revealed')) { hide(); return; }
            btn.textContent = answer;
            btn.className = 'cell revealed';
            btn.setAttribute('aria-label', `${r} ${mod.symbol || '+'} ${c} equals ${answer}`);
            btn.setAttribute('aria-pressed', 'true');
            timer = setTimeout(() => { timers.delete(timer); timer = null; hide(); }, 3000);
            timers.add(timer);
          });
          td.appendChild(btn);
          tr.appendChild(td);
        }
        body.appendChild(tr);
      }
      table.appendChild(body);
      root.appendChild(table);
    }
    document.getElementById('rebuild-grid').addEventListener('click', buildGrid);
    buildGrid();
  }
  window.MathSiteLoader.loadModules(init);
})();
