const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
let browser, server, base;
before(async () => {
  server = http.createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, 'http://local').pathname;
      const rel = pathname === '/' ? '/index.html' : pathname;
      const target = path.resolve(root, '.' + rel);
      if (!target.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
      const type = {
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.webmanifest': 'application/manifest+json',
        '.json': 'application/json',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
      }[path.extname(target)];
      res.setHeader('Content-Type', type || 'text/plain');
      res.end(await fs.readFile(target));
    } catch (_) { res.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
});
after(async () => { await browser?.close(); if (server) await new Promise((resolve) => server.close(resolve)); });
async function pageFor(t, pathname, options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => { await context.close(); assert.deepEqual(errors, []); });
  await page.goto(`${base}/${pathname}`);
  return page;
}
async function fixedQuiz(page, { a = 7, b = 8, mode = 'learn' } = {}) {
  await page.locator('#field-minA').fill(String(a));
  await page.locator('#field-maxA').fill(String(a));
  await page.locator('#field-minB').fill(String(b));
  await page.locator('#field-maxB').fill(String(b));
  await page.locator('#field-numQuestions').fill('5');
  await page.locator('#session-mode').selectOption(mode);
  await page.locator('#start-quiz').click();
}
async function submit(page, value) {
  await page.locator('#answer-input').fill(String(value));
  await page.locator('#submit-answer').click();
}

test('mobile learning flow retains feedback, reviews mistakes, persists first-attempt scores', async (t) => {
  const page = await pageFor(t, 'quiz.html?module=multiplication');
  await fixedQuiz(page);
  await submit(page, 55);
  await page.waitForTimeout(900); // Regress the former automatic 700ms transition.
  assert.match(await page.locator('#feedback').textContent(), /answer is 56/);
  assert.match(await page.locator('#progress').textContent(), /Question 1 of 5/);
  await page.locator('#next-question').click();
  await page.locator('#hint-button').click();
  assert.match(await page.locator('#hint-text').textContent(), /Split/);
  await submit(page, 56); await page.locator('#next-question').click();
  let safety = 0;
  while (await page.locator('#quiz-panel').isVisible()) {
    assert.ok(++safety <= 6, 'review must be bounded');
    await submit(page, 56); await page.locator('#next-question').click();
  }
  assert.match(await page.locator('#summary-score').textContent(), /3 \/ 5/);
  assert.equal(await page.locator('#mistake-rows tr').count(), 2);
  assert.match(await page.locator('#summary-review').textContent(), /2 \/ 2/);
  assert.equal(await page.locator('#summary-time').textContent(), '');
  let data = await page.evaluate(() => JSON.parse(localStorage.getItem('mathlearn.progress.v1')));
  assert.equal(data.topics.multiplication.attempts, 5);
  assert.equal(data.topics.multiplication.correct, 3);
  await page.locator('#review-mistakes').click();
  await submit(page, 56); await page.locator('#next-question').click();
  assert.match(await page.locator('#summary-title').textContent(), /Review complete/);
  data = await page.evaluate(() => JSON.parse(localStorage.getItem('mathlearn.progress.v1')));
  assert.equal(data.topics.multiplication.attempts, 5);
  await page.reload();
  assert.equal(await page.locator('#field-numQuestions').inputValue(), '5');
  assert.equal(await page.locator('#field-minA').inputValue(), '7');
  await page.goto(`${base}/index.html`);
  assert.equal(await page.locator('#quiz-list a').count(), 5);
  assert.equal(await page.locator('#missing-quiz-list a').count(), 4);
  assert.equal(await page.locator('#missing-number-section').getAttribute('open'), null);
  assert.match(await page.locator('#saved-progress-list').textContent(), /3 \/ 5/);
  assert.match(await page.locator('#saved-progress-list').textContent(), /Needs practice: 7 × 8/);
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#clear-progress').click();
  assert.match(await page.locator('#saved-progress-list').textContent(), /Complete a session/);
});

test('test mode validates inputs, hides skip, accepts negative answers without sign-flip button, and does not add review', async (t) => {
  const page = await pageFor(t, 'quiz.html?module=subtraction');
  await page.locator('#field-minA').fill('');
  await page.locator('#start-quiz').click();
  assert.match(await page.locator('#settings-error').textContent(), /whole number/);
  await page.locator('#field-allowNegative').selectOption('1');
  await fixedQuiz(page, { a: 2, b: 5, mode: 'test' });
  assert.equal(await page.locator('#hint-button').isVisible(), false);
  assert.equal(await page.locator('#skip-question').isVisible(), false);
  assert.equal(await page.locator('#toggle-sign').count(), 0);
  await submit(page, '1e2');
  assert.match(await page.locator('#answer-error').textContent(), /whole number/);
  await page.locator('#answer-input').fill('-3');
  await page.locator('#answer-input').press('Enter');
  assert.equal(await page.locator('#feedback').textContent(), 'Correct!');
  await page.locator('#next-question').click();
  for (let i = 0; i < 4; i++) { await submit(page, 0); await page.locator('#next-question').click(); }
  assert.match(await page.locator('#summary-score').textContent(), /1 \/ 5/);
  assert.match(await page.locator('#summary-time').textContent(), /Answering time/);
  assert.equal(await page.locator('#summary-review').textContent(), '');
});

test('learn mode supports skip and large comma-formatted numbers', async (t) => {
  const page = await pageFor(t, 'quiz.html?module=addition');
  await page.locator('#field-minA').fill('1000000');
  await page.locator('#field-maxA').fill('1000000');
  await page.locator('#field-minB').fill('2500');
  await page.locator('#field-maxB').fill('2500');
  await page.locator('#field-numQuestions').fill('5');
  await page.locator('#start-quiz').click();
  assert.equal(await page.locator('#prompt').textContent(), '1,000,000 + 2,500 =');
  assert.equal(await page.locator('#skip-question').isVisible(), true);
  await page.locator('#skip-question').click();
  assert.match(await page.locator('#progress').textContent(), /Question 1 of 5/);
  await submit(page, '1,002,500');
  assert.equal(await page.locator('#feedback').textContent(), 'Correct!');
});

test('presets apply and a full missing-number quiz accepts solutions', async (t) => {
  const page = await pageFor(t, 'quiz.html?module=multiplication-missing');
  await page.locator('#preset').selectOption({ label: 'The 7 times table' });
  assert.equal(await page.locator('#field-minA').inputValue(), '7');
  assert.equal(await page.locator('#field-maxA').inputValue(), '7');
  await fixedQuiz(page, { mode: 'test' });
  for (let i = 0; i < 5; i++) {
    const prompt = await page.locator('#prompt').textContent();
    assert.match(prompt, /□/);
    await submit(page, prompt.startsWith('□') ? 7 : 8);
    await page.locator('#next-question').click();
  }
  assert.match(await page.locator('#summary-score').textContent(), /5 \/ 5/);
});

test('grids highlight rows/columns, show equation, toggle reveal manually, and preserve the grid after invalid input', async (t) => {
  const page = await pageFor(t, 'practice.html?module=multiplication');
  const eq = page.locator('#practice-equation');
  assert.equal(await eq.textContent(), '? × ? = ?');

  const row2 = page.locator('.axis-row[data-row="2"]');
  const col7 = page.locator('.axis-col[data-col="7"]');
  const cell2x7 = page.locator('.cell[data-row="2"][data-col="7"]');

  await row2.click();
  assert.equal(await row2.getAttribute('aria-pressed'), 'true');
  assert.equal(await eq.textContent(), '2 × ? = ?');

  await col7.click();
  assert.equal(await col7.getAttribute('aria-pressed'), 'true');
  assert.equal(await eq.textContent(), '2 × 7 = ?');
  assert.equal(await cell2x7.textContent(), '?');
  assert.equal(await cell2x7.getAttribute('aria-pressed'), 'false');

  await cell2x7.click();
  assert.equal(await cell2x7.textContent(), '14');
  assert.equal(await cell2x7.getAttribute('aria-pressed'), 'true');
  assert.match(await cell2x7.getAttribute('aria-label'), /equals 14/);
  assert.equal(await eq.textContent(), '2 × 7 = 14');

  await cell2x7.click();
  assert.equal(await cell2x7.textContent(), '?');
  assert.equal(await cell2x7.getAttribute('aria-pressed'), 'false');
  assert.equal(await eq.textContent(), '2 × 7 = ?');

  await cell2x7.click();
  assert.equal(await cell2x7.textContent(), '14');
  const row3 = page.locator('.axis-row[data-row="3"]');
  await row3.click();
  assert.equal(await row2.getAttribute('aria-pressed'), 'false');
  assert.equal(await row3.getAttribute('aria-pressed'), 'true');
  assert.equal(await cell2x7.textContent(), '?');
  assert.equal(await page.locator('.cell[data-row="3"][data-col="7"]').textContent(), '?');
  assert.equal(await eq.textContent(), '3 × 7 = ?');

  await row3.click();
  assert.equal(await row3.getAttribute('aria-pressed'), 'false');
  assert.equal(await eq.textContent(), '? × 7 = ?');

  const cell4x6 = page.locator('.cell[data-row="4"][data-col="6"]');
  await cell4x6.click();
  assert.equal(await page.locator('.axis-row[data-row="4"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.axis-col[data-col="6"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await cell4x6.textContent(), '?');
  assert.equal(await eq.textContent(), '4 × 6 = ?');
  await cell4x6.click();
  assert.equal(await cell4x6.textContent(), '24');
  assert.equal(await eq.textContent(), '4 × 6 = 24');

  await page.locator('#range-to').fill('999');
  await page.locator('#rebuild-grid').click();
  assert.match(await page.locator('#grid-error').textContent(), /at most 25/);
  assert.equal(await page.locator('.cell').count(), 81);
  await page.locator('#range-from').fill('-12'); await page.locator('#range-to').fill('12');
  await page.locator('#rebuild-grid').click();
  assert.equal(await page.locator('.cell').count(), 625);
  assert.equal(await eq.textContent(), '? × ? = ?');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('blocked storage does not stop a session', async (t) => {
  const context = await browser.newContext();
  t.after(() => context.close());
  await context.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  const page = await context.newPage();
  await page.goto(`${base}/quiz.html?module=addition`);
  await fixedQuiz(page, { a: 1, b: 1, mode: 'test' });
  for (let i = 0; i < 5; i++) { await submit(page, 2); await page.locator('#next-question').click(); }
  assert.match(await page.locator('#summary-score').textContent(), /5 \/ 5/);
  assert.match(await page.locator('#storage-status').textContent(), /unavailable/);
  assert.match(await page.locator('#saved-progress').textContent(), /could not be saved/);
});

test('double-click file URLs still load the manifest, grids and quizzes', async (t) => {
  const page = await pageFor(t, 'index.html');
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await page.locator('#quiz-list a').first().waitFor();
  assert.equal(await page.locator('#quiz-list a').count(), 5);
  assert.equal(await page.locator('#missing-quiz-list a').count(), 4);
  await page.goto(pathToFileURL(path.join(root, 'practice.html')).href + '?module=addition');
  await page.locator('.cell').first().waitFor();
  assert.equal(await page.locator('.cell').count(), 100);
  await page.goto(pathToFileURL(path.join(root, 'quiz.html')).href + '?module=addition');
  await fixedQuiz(page, { a: 1, b: 1, mode: 'test' });
  await submit(page, 2);
  assert.equal(await page.locator('#feedback').textContent(), 'Correct!');
});

test('installed PWA precaches assets and works completely offline across pages', async (t) => {
  const page = await pageFor(t, 'index.html');
  await page.locator('#quiz-list a').first().waitFor();
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const res = await fetch(link.href);
    return { ok: res.ok, json: await res.json() };
  });
  assert.equal(manifest.ok, true);
  assert.equal(manifest.json.id, '/MathLearn/');
  assert.equal(manifest.json.display, 'standalone');

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
      });
    }
  });

  await page.context().setOffline(true);

  await page.goto(`${base}/`);
  await page.locator('#quiz-list a').first().waitFor();
  assert.equal(await page.locator('#quiz-list a').count(), 5);
  assert.equal(await page.locator('#missing-quiz-list a').count(), 4);
  assert.equal(await page.locator('#practice-list a').count(), 3);

  await page.goto(`${base}/practice.html?module=multiplication`);
  const cell = page.locator('.cell').first();
  await cell.click();
  assert.equal(await cell.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('#practice-equation').textContent(), '1 × 1 = ?');
  await cell.click();
  assert.equal(await cell.getAttribute('aria-pressed'), 'true');
  assert.match(await cell.getAttribute('aria-label'), /equals 1/);
  assert.equal(await page.locator('#practice-equation').textContent(), '1 × 1 = 1');

  await page.goto(`${base}/quiz.html?module=addition`);
  await fixedQuiz(page, { a: 3, b: 4, mode: 'test' });
  for (let i = 0; i < 5; i++) {
    await submit(page, 7);
    await page.locator('#next-question').click();
  }
  assert.match(await page.locator('#summary-score').textContent(), /5 \/ 5/);

  await page.goto(`${base}/index.html`);
  assert.match(await page.locator('#saved-progress-list').textContent(), /5 \/ 5/);
});
