(function () {

  function init() {
    const id = MathSite.qs('module');
    const mod = MathSite.getPractice(id);
    const root = document.getElementById('practice-root');

    if (!mod) {
      document.getElementById('practice-title').textContent = 'Not found';
      root.innerHTML = `<p>No practice module called "${id}". <a href="index.html">Back home</a>.</p>`;
      document.querySelector('.range-controls').classList.add('hidden');
      return;
    }

    document.title = `${mod.title} \u00b7 Math Practice`;
    document.getElementById('practice-title').textContent = mod.title;
    document.getElementById('practice-desc').textContent = mod.description || '';

    const from = mod.defaultRange ? mod.defaultRange.from : 1;
    const to = mod.defaultRange ? mod.defaultRange.to : 9;
    document.getElementById('range-from').value = from;
    document.getElementById('range-to').value = to;

    function buildGrid() {
      const f = parseInt(document.getElementById('range-from').value, 10);
      const t = parseInt(document.getElementById('range-to').value, 10);
      root.innerHTML = '';

      if (isNaN(f) || isNaN(t) || f > t) {
        root.innerHTML = '<p class="empty">Pick a "from" that is not bigger than "to".</p>';
        return;
      }

      const table = document.createElement('table');
      table.className = 'grid-table';

      const headRow = document.createElement('tr');
      headRow.appendChild(document.createElement('th'));
      for (let c = f; c <= t; c++) {
        const th = document.createElement('th');
        th.textContent = c;
        headRow.appendChild(th);
      }
      table.appendChild(headRow);

      for (let r = f; r <= t; r++) {
        const tr = document.createElement('tr');
        const rowHead = document.createElement('th');
        rowHead.textContent = r;
        tr.appendChild(rowHead);

        for (let c = f; c <= t; c++) {
          const td = document.createElement('td');
          const btn = document.createElement('button');
			btn.type = 'button';
			btn.className = 'cell unrevealed';
			btn.textContent = '?';
			btn.setAttribute('aria-label', `${r} and ${c}, hidden`);
			const answer = mod.compute(r, c);

			btn.addEventListener('click', () => {
			  const isHidden = btn.classList.contains('unrevealed');
			  if (isHidden) {
				btn.textContent = answer;
				btn.classList.remove('unrevealed');
				btn.classList.add('revealed');
			  } else {
				btn.textContent = '?';
				btn.classList.remove('revealed');
				btn.classList.add('unrevealed');
			  }
			});

          td.appendChild(btn);
          tr.appendChild(td);
        }
        table.appendChild(tr);
      }

      root.appendChild(table);
    }

    document.getElementById('rebuild-grid').addEventListener('click', buildGrid);
    buildGrid();
  }

  window.MathSiteLoader.loadModules(init);
})();
