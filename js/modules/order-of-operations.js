(function () {
  const SYMBOLS = ['+', '−', '×', '÷'];
  const high = (op) => op === '×' || op === '÷';
  const gcd = (a, b) => (b ? gcd(b, a % b) : a < 0n ? -a : a);
  const ratio = (n, d) => { const g = gcd(n, d) * (d < 0n ? -1n : 1n); return [n / g, d / g]; };
  const add = (a, b, sign) => ratio(a[0] * b[1] + BigInt(sign) * b[0] * a[1], a[1] * b[1]);
  const less = (a, b) => a[0] * b[1] < b[0] * a[1];
  const pick = (list) => list[MathSite.randInt(0, list.length - 1)];
  const text = (r) => (r[1] === 1n ? `${r[0]}` : `${r[0]}/${r[1]}`);
  const show = (n, i) => (n >= 0 ? `${n}` : i ? `(−${-n})` : `−${-n}`);

  // A term is a run of × and ÷. Prefer samples without dull ÷1 or n÷n steps.
  function pool(ops, values, whole) {
    if (!ops.length) return values.map((v) => ({ nums: [v], value: [BigInt(v), 1n] }));
    let best = [], fewest = Infinity;
    for (let tries = 0; tries < 150; tries++) {
      const nums = [pick(values)];
      let value = [BigInt(nums[0]), 1n], dull = 0;
      for (const op of ops) {
        const choices = op === '÷' && whole ? values.filter((v) => value[0] % BigInt(v) === 0n) : values;
        if (!choices.length) { value = null; break; }
        const n = pick(choices), b = BigInt(n);
        if (op === '÷' && (Math.abs(n) === 1 || gcd(value[0], 0n) === gcd(b, 0n))) dull++;
        value = op === '×' ? ratio(value[0] * b, value[1]) : ratio(value[0], value[1] * b);
        nums.push(n);
      }
      if (!value || dull > fewest) continue;
      if (dull < fewest) { best = []; fewest = dull; }
      best.push({ nums, value });
    }
    return best;
  }

  // With negatives off, the running total must never drop below zero.
  function choose(pools, signs, negatives) {
    const need = Array(pools.length + 1).fill([0n, 1n]);
    for (let i = pools.length - 1; i > 0; i--) {
      const sorted = pools[i].map((t) => t.value).sort((a, b) => (less(a, b) ? -1 : less(b, a) ? 1 : 0));
      need[i] = add(need[i + 1], sorted[signs[i] < 0 ? 0 : sorted.length - 1], -signs[i]);
      if (less(need[i], [0n, 1n])) need[i] = [0n, 1n];
    }
    let total = [0n, 1n];
    const chosen = [];
    for (let i = 0; i < pools.length; i++) {
      const fits = negatives ? pools[i] : pools[i].filter((t) => !less(add(total, t.value, signs[i]), need[i + 1]));
      if (!fits.length) return null;
      const term = pick(fits);
      total = add(total, term.value, signs[i]);
      chosen.push(term);
    }
    return { chosen, total };
  }

  function generateQuestion(s) {
    const allowed = SYMBOLS.filter((_, i) => [s.opAdd, s.opSub, s.opMul, s.opDiv][i]);
    const mixed = allowed.some(high) && allowed.some((op) => !high(op));
    const [lo, hi] = s.digits === 1 ? [1, 9] : [10, 99];
    const positive = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    const values = s.negatives ? [...positive, ...positive.map((v) => -v)] : positive;
    for (let attempt = 0; attempt < 500; attempt++) {
      const ops = Array.from({ length: s.operations }, () => pick(allowed));
      if (mixed && !(ops.some(high) && ops.some((op) => !high(op)))) continue;
      const terms = [[]], signs = [1];
      for (const op of ops) {
        if (high(op)) terms.at(-1).push(op);
        else { terms.push([]); signs.push(op === '+' ? 1 : -1); }
      }
      const pools = terms.map((t) => pool(t, values, s.wholeDivision));
      if (pools.some((p) => !p.length)) continue;
      const result = choose(pools, signs, s.negatives);
      if (!result) continue;
      const nums = result.chosen.flatMap((t) => t.nums);
      const prompt = nums.map((n, i) => (i ? `${ops[i - 1]} ` : '') + show(n, i)).join(' ');
      const first = Math.max(0, ops.findIndex(high));
      const start = `${show(nums[first], first)} ${ops[first]} ${show(nums[first + 1], first + 1)}`;
      const answer = text(result.total);
      return {
        prompt, factKey: `ooo:${prompt}`,
        answer: s.wholeDivision ? Number(answer) : answer,
        ...(s.wholeDivision ? {} : { answerType: 'fraction' }),
        hint: `Do × and ÷ first, left to right, then + and −, left to right. Start with ${start}.`,
      };
    }
    throw new Error('Could not build a question with these settings.');
  }

  const box = (key, label, value, group) => ({ key, label, group, type: 'checkbox', default: value, min: 0, max: 1 });
  MathSite.registerQuiz({
    id: 'order-of-operations', title: 'Order of operations', category: 'Mixed',
    description: 'Evaluate expressions that mix operations.',
    settingsSchema: [
      { key: 'operations', label: 'Operations per question', type: 'range', default: 4, min: 2, max: 6 },
      { key: 'digits', label: 'Digits in each number', type: 'radio', default: 1,
        options: [{ value: 1, label: '1' }, { value: 2, label: '2' }] },
      box('opAdd', 'Addition (+)', 1, 'Operations allowed'),
      box('opSub', 'Subtraction (−)', 1, 'Operations allowed'),
      box('opMul', 'Multiplication (×)', 1, 'Operations allowed'),
      box('opDiv', 'Division (÷)', 1, 'Operations allowed'),
      box('wholeDivision', 'Whole-number division', 1),
      box('negatives', 'Allow negatives', 0),
      { key: 'numQuestions', label: 'Number of questions', default: 20, min: 5, max: 100 },
    ],
    validateSettings(s) {
      if (!(s.opAdd || s.opSub || s.opMul || s.opDiv)) throw new Error('Choose at least one operation.');
      if (s.opDiv && !(s.opAdd || s.opSub || s.opMul) && s.wholeDivision && s.digits === 2) {
        throw new Error('Two-digit numbers cannot be divided repeatedly into whole numbers. Add another operation, use 1 digit, or turn off whole-number division.');
      }
    },
    generateQuestion,
  });
})();
