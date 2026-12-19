const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function setup(storage = new Map()) {
  const sandbox = { URLSearchParams, console, Math: Object.create(Math), location: { search: '' } };
  sandbox.window = sandbox;
  sandbox.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  vm.createContext(sandbox);
  const run = (file) => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file });
  run('js/core/app.js'); run('js/core/quiz-session.js'); run('js/core/progress.js'); run('js/modules/manifest.js');
  sandbox.MATH_SITE_MODULE_FILES.forEach(run);
  return { app: sandbox.MathSite, sandbox, storage };
}
const defaults = (mod) => Object.fromEntries(mod.settingsSchema.map((field) => [field.key, field.default]));
const num = (token) => Number(token.replace(/,/g, ''));
const evaluate = (text) => {
  const parts = text.trim().split(' ');
  if (parts.length === 1) return num(parts[0]);
  const [a, op, b] = parts;
  return ({ '+': () => num(a) + num(b), '−': () => num(a) - num(b), '×': () => num(a) * num(b), '÷': () => num(a) / num(b) })[op]();
};
function checkQuestion(q) {
  assert.ok(Number.isSafeInteger(q.answer), JSON.stringify(q));
  assert.ok(q.hint.length > 0);
  if (q.completePrompt) {
    const equation = q.prompt.replace('□', String(q.answer));
    const [left, right] = equation.split('=');
    assert.equal(evaluate(left), evaluate(right), JSON.stringify(q));
    // Check that the missing operand is uniquely determined.
    const [a, op, b] = q.prompt.split('=')[0].trim().split(' ');
    if (op === '×') assert.notEqual(a === '□' ? num(b) : b === '□' ? num(a) : 1, 0);
  } else assert.equal(evaluate(q.prompt), q.answer);
}

test('all nine quizzes and three grids load from the real manifest', () => {
  const { app } = setup();
  assert.equal(app.quizModules.length, 9);
  assert.equal(app.quizModules.filter((m) => m.section === 'missing-number').length, 4);
  assert.equal(app.quizModules.filter((m) => !m.section).length, 5);
  assert.equal(app.practiceModules.length, 3);
  assert.equal(new Set(app.quizModules.map((m) => m.id)).size, 9);
});

test('reject invalid ranges, blanks, decimals, nonfinite values and question counts', () => {
  const { app } = setup();
  const mod = app.getQuiz('addition'), base = defaults(mod);
  for (const value of ['', ' ', '-1', '10000000', '1.5', 'Infinity', 'NaN']) {
    assert.throws(() => app.validateSettings(mod.settingsSchema, { ...base, minA: value }));
  }
  assert.equal(app.validateSettings(mod.settingsSchema, { ...base, maxA: 9999999 }).maxA, 9999999);
  for (const value of [0, 4, 101, 5.5, '']) assert.throws(() => app.validateSettings(mod.settingsSchema, { ...base, numQuestions: value }));
  assert.throws(() => app.validateSettings(mod.settingsSchema, { ...base, minA: 50, maxA: 1 }));
  assert.equal(app.validateSettings(mod.settingsSchema, { ...base, numQuestions: '5' }).numQuestions, 5);
  const subtraction = app.getQuiz('subtraction');
  assert.throws(() => subtraction.validateSettings({ ...defaults(subtraction), maxA: 0, minB: 1 }));
  assert.throws(() => app.validateSettings(subtraction.settingsSchema, { ...defaults(subtraction), allowNegative: 2 }));
});

test('grid bounds prevent oversized allocation and preserve signed ranges', () => {
  const { app } = setup();
  for (const [a, b] of [['', 2], [2, 1], [1.5, 2], [-1000, 0], [999, 1000], [0, 25], ['1x', 5]]) {
    assert.throws(() => app.validateGrid(a, b));
  }
  assert.equal(app.validateGrid(-12, 12).to, 12);
});

test('answer parsing accepts signed integers with optional commas and rejects malformed text', () => {
  const { app } = setup();
  for (const [text, expected] of [
    ['-17', -17], [' +12 ', 12], ['0', 0], ['001', 1],
    ['1,000', 1000], ['-1,234,567', -1234567], ['+12,345', 12345],
  ]) assert.equal(app.parseAnswer(text), expected);
  for (const text of ['', ' ', '-', '0x10', '1e2', '2.2', '3/4', 'abc', 'Infinity', '9007199254740992', ',100', '1,23', '1,,000', '1,000,']) {
    assert.equal(app.parseAnswer(text), null);
  }
  assert.equal(app.formatNumber(1234567), '1,234,567');
  assert.equal(app.formatNumber(-98765), '-98,765');
  assert.equal(app.formatNumber(999), '999');
});

test('uniform digit-length sampling balances digit tiers and weights partial boundary buckets', () => {
  const { app, sandbox } = setup();
  let seed = 42;
  sandbox.Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (let i = 0; i < 4000; i++) {
    const n = app.randIntByDigits(1, 9999);
    assert.ok(n >= 1 && n <= 9999);
    counts[String(n).length]++;
  }
  for (const d of [1, 2, 3, 4]) {
    assert.ok(counts[d] > 800 && counts[d] < 1200, `expected ~1000 for ${d}-digit numbers, got ${counts[d]}`);
  }
  // Edge case: narrow partial bucket [9, 9] in 9..99 should be ~10%, not ~50%.
  let nines = 0;
  for (let i = 0; i < 4000; i++) {
    const n = app.randIntByDigits(9, 99);
    assert.ok(n >= 9 && n <= 99);
    if (n === 9) nines++;
  }
  assert.ok(nines > 250 && nines < 600, `expected ~400 nines (10%), got ${nines}`);
});

test('7-digit ranges generate safe-integer answers and comma-formatted prompts', () => {
  const { app } = setup();
  const mult = app.getQuiz('multiplication');
  const q = mult.generateQuestion({ ...defaults(mult), minA: 1000000, maxA: 9999999, minB: 1000000, maxB: 9999999 });
  checkQuestion(q);
  assert.match(q.prompt, /^\d,\d{3},\d{3} × \d,\d{3},\d{3}$/);
});

test('every module and preset generates valid equations at random boundaries and zero', () => {
  const { app, sandbox } = setup();
  let seed = 137;
  const seeded = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  for (const mod of app.quizModules.filter((m) => m.id !== 'order-of-operations')) {
    for (const values of [{}, ...mod.presets.map((p) => p.values)]) {
      const s = app.validateSettings(mod.settingsSchema, { ...defaults(mod), ...values });
      mod.validateSettings?.(s);
      for (const random of [() => 0, () => 0.999999999, seeded]) {
        sandbox.Math.random = random;
        for (let i = 0; i < 40; i++) checkQuestion(mod.generateQuestion(s));
      }
    }
    const zero = { ...defaults(mod), minA: 0, maxA: 0, minB: 0, maxB: 0, minQuotient: 0, maxQuotient: 0 };
    for (let i = 0; i < 30; i++) checkQuestion(mod.generateQuestion(zero));
  }
});

test('subtraction respects operand ranges and negative-answer choice', () => {
  const { app } = setup(), mod = app.getQuiz('subtraction');
  for (const allowNegative of [0, 1]) {
    const s = { ...defaults(mod), minA: 2, maxA: 6, minB: 4, maxB: 9, allowNegative };
    for (let i = 0; i < 200; i++) {
      const q = mod.generateQuestion(s), [a, , b] = q.prompt.split(' ').map(num);
      assert.ok(a >= 2 && a <= 6 && b >= 4 && b <= 9);
      if (!allowNegative) assert.ok(q.answer >= 0);
    }
  }
});

test('learning review is delayed, bounded and cannot inflate first attempts', () => {
  const { app } = setup(); let n = 0;
  const session = new app.QuizSession({ generate: () => ({ prompt: String(++n), answer: n, factKey: String(n) }), count: 4 });
  session.next(); session.submit(-1, 1); assert.equal(session.submit(1, 1), null);
  session.next(); session.submit(2, 1);
  session.next(); session.hint(); session.submit(3, 1);
  assert.equal(session.next().review, true); session.submit(1, 1);
  assert.equal(session.next().review, false); session.submit(4, 1);
  assert.equal(session.next().review, true); session.submit(-1, 1);
  assert.equal(session.next(), null);
  assert.equal(session.firstAttempts.length, 4);
  assert.equal(session.firstAttempts.filter((r) => r.correct && !r.assisted).length, 2);
  assert.equal(session.results.length, 6);
  assert.equal(session.mistakes.length, 2);
});

test('skip discards and redraws in learn mode without scoring, and is disabled in test mode', () => {
  const { app } = setup(); let n = 0;
  const learn = new app.QuizSession({ generate: () => ({ prompt: String(++n), answer: n, factKey: String(n) }), count: 2, mode: 'learn' });
  const first = learn.next();
  assert.equal(first.question.answer, 1);
  learn.hint();
  const replacement = learn.skip();
  assert.equal(replacement.question.answer, 2);
  assert.equal(learn.assisted, false);
  assert.equal(learn.originalDone, 0);
  assert.equal(learn.results.length, 0);
  learn.submit(2, 1);
  learn.next();
  learn.submit(3, 1);
  assert.equal(learn.next(), null);
  assert.equal(learn.firstAttempts.length, 2);
  assert.equal(learn.firstAttempts.filter((r) => r.correct && !r.assisted).length, 2);

  const testSession = new app.QuizSession({ generate: () => ({ prompt: '1 + 1', answer: 2 }), count: 1, mode: 'test' });
  testSession.next();
  assert.equal(testSession.skip(), null);
  assert.ok(testSession.active);
});

test('test and manual review sessions do not enqueue extra questions', () => {
  const { app } = setup(), q = { prompt: '1 + 1', answer: 2 };
  const session = new app.QuizSession({ generate: () => q, count: 1, mode: 'test' });
  session.next(); session.submit(0, 1); assert.equal(session.next(), null);
  const review = new app.QuizSession({ questions: session.mistakes });
  review.next(); review.submit(0, 1); assert.equal(review.next(), null);
  assert.equal(review.firstAttempts.length, 0);
});

test('progress survives reload and excludes retries and assisted answers from correct totals', () => {
  const { app, storage } = setup();
  const q = { prompt: '6 × 8', answer: 48, factKey: 'multiplication:6:8' };
  const row = { question: q, correct: true, assisted: false, seconds: 2, review: false };
  assert.equal(app.progress.record('multiplication', [row, { ...row, assisted: true }, { ...row, review: true }], 'test'), true);
  app.progress.remember('multiplication', { numQuestions: 5 }, 'learn');
  const topic = setup(storage).app.progress.load().topics.multiplication;
  assert.equal(topic.attempts, 2); assert.equal(topic.correct, 1); assert.equal(topic.hints, 1);
  assert.equal(topic.testSeconds, 4); assert.equal(topic.facts[q.factKey].attempts, 2);
  assert.equal(app.progress.load().preferences.multiplication.mode, 'learn');
  for (let i = 0; i < 5; i++) app.progress.record('multiplication', [row], 'learn');
  const recent = app.progress.load().topics.multiplication.facts[q.factKey].recent;
  assert.equal(recent.length, 5);
  assert.equal(recent.every(Boolean), true, 'successful original attempts clear recent mistakes');
  app.progress.record('multiplication', [{ ...row, review: true }], 'test');
  assert.equal(app.progress.load().topics.multiplication.attempts, 7);
  app.progress.clear(); assert.equal(storage.size, 0);
});

test('progress history and facts stay bounded', () => {
  const { app } = setup();
  for (let i = 0; i < 40; i++) {
    const rows = Array.from({ length: 20 }, (_, j) => ({ question: { prompt: `${i}:${j}`, factKey: `${i}:${j}` }, correct: true, assisted: false, seconds: 1, review: false }));
    assert.equal(app.progress.record('addition', rows, 'learn'), true);
  }
  const topic = app.progress.load().topics.addition;
  assert.equal(topic.attempts, 800); assert.equal(topic.history.length, 30);
  assert.equal(Object.keys(topic.facts).length, 500); assert.equal(topic.testAttempts, 0);
});

test('blocked, full and malformed storage leave the app usable without overwriting unreadable data', () => {
  const { app, sandbox, storage } = setup();
  storage.set('mathlearn.progress.v1', '{broken');
  assert.equal(app.progress.load(), null);
  assert.equal(app.progress.remember('addition', {}, 'learn'), false);
  assert.equal(storage.get('mathlearn.progress.v1'), '{broken');
  for (const raw of ['null', '[]', '{"version":1,"topics":{},"preferences":[]}']) {
    storage.set('mathlearn.progress.v1', raw); assert.equal(app.progress.load(), null);
  }
  sandbox.localStorage.getItem = () => { throw new Error('blocked'); };
  assert.equal(app.progress.load(), null);
  sandbox.localStorage.getItem = () => null;
  sandbox.localStorage.setItem = () => { throw new Error('full'); };
  assert.equal(app.progress.remember('addition', {}, 'learn'), false);
});

test('PWA manifest and service worker precache every asset and serve offline routes', async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.id, '/MathLearn/');
  assert.equal(new URL(manifest.id, 'https://dafioram.github.io/').href, 'https://dafioram.github.io/MathLearn/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(root, icon.src)), `missing icon ${icon.src}`);
  }

  const scope = 'https://example.com/MathLearn/';
  const store = new Map();
  const listeners = new Map();
  let skipWaitingCalled = false;
  let claimed = false;
  let online = true;
  const pending = [];

  class FakeResponse {
    constructor(body, { status = 200, type = 'basic', redirected = false } = {}) {
      this.body = body;
      this.status = status;
      this.ok = status >= 200 && status < 300;
      this.type = type;
      this.redirected = redirected;
    }
    clone() {
      return new FakeResponse(this.body, { status: this.status, type: this.type, redirected: this.redirected });
    }
  }
  class FakeRequest {
    constructor(url, opts = {}) {
      this.url = String(url);
      this.method = opts.method || 'GET';
      this.mode = opts.mode || 'cors';
      this.cache = opts.cache || 'default';
    }
  }

  const cacheObj = {
    async put(key, res) { store.set(typeof key === 'string' ? key : key.url, res); },
    async match(key) { return store.get(typeof key === 'string' ? key : key.url); },
  };
  const swSandbox = {
    URL,
    Request: FakeRequest,
    Response: FakeResponse,
    console,
    registration: { scope },
    skipWaiting: async () => { skipWaitingCalled = true; },
    clients: { claim: async () => { claimed = true; } },
    caches: {
      open: async () => cacheObj,
      keys: async () => ['mathlearn-v1', 'mathlearn-v2', 'mathlearn-v3', 'other-app-v1'],
      deleted: [],
      delete: async (k) => { swSandbox.caches.deleted.push(k); return true; },
    },
    addEventListener: (type, fn) => listeners.set(type, fn),
    importScripts: (...scripts) => {
      for (const rel of scripts) {
        vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), swSandbox, { filename: rel });
      }
    },
    fetch: async (input) => {
      if (!online) throw new Error('offline');
      const url = new URL(typeof input === 'string' ? input : input.url);
      const rel = url.pathname.replace(/^\/MathLearn\//, '');
      const full = path.join(root, rel);
      assert.ok(fs.existsSync(full), `precached file missing on disk: ${rel}`);
      return new FakeResponse(fs.readFileSync(full, 'utf8'));
    },
  };
  swSandbox.self = swSandbox;
  vm.createContext(swSandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), swSandbox, { filename: 'sw.js' });

  let installPromise;
  listeners.get('install')({ waitUntil: (p) => { installPromise = p; } });
  await installPromise;
  assert.equal(skipWaitingCalled, true);

  for (const required of [
    'index.html', 'practice.html', 'quiz.html', 'css/styles.css', 'js/core/pwa.js',
    'js/modules/manifest.js', 'manifest.webmanifest', ...swSandbox.MATH_SITE_MODULE_FILES,
    ...manifest.icons.map((i) => i.src),
  ]) {
    assert.ok(store.has(new URL(required, scope).href), `not precached: ${required}`);
  }

  let activatePromise;
  listeners.get('activate')({ waitUntil: (p) => { activatePromise = p; } });
  await activatePromise;
  assert.equal(claimed, true);
  assert.deepEqual(swSandbox.caches.deleted, ['mathlearn-v1', 'mathlearn-v2', 'mathlearn-v3']);

  online = false;
  async function swFetch(url, mode = 'navigate') {
    let responsePromise;
    listeners.get('fetch')({
      request: new FakeRequest(url, { mode }),
      respondWith: (p) => { responsePromise = p; },
      waitUntil: (p) => { pending.push(p); },
    });
    return responsePromise;
  }

  const rootRes = await swFetch('https://example.com/MathLearn/');
  assert.equal(rootRes.status, 200);
  assert.match(rootRes.body, /Math practice &amp; quizzes/);

  const quizRes = await swFetch('https://example.com/MathLearn/quiz.html?module=multiplication');
  assert.equal(quizRes.status, 200);
  assert.match(quizRes.body, /quiz-renderer\.js/);

  const practiceRes = await swFetch('https://example.com/MathLearn/practice.html?module=addition');
  assert.equal(practiceRes.status, 200);
  assert.match(practiceRes.body, /practice-renderer\.js/);

  await Promise.all(pending);
});
