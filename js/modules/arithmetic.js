// Shared content helpers. Renderers still know nothing about individual topics.
(function () {
  const names = { addition: 'Addition', subtraction: 'Subtraction', multiplication: 'Multiplication', division: 'Division' };
  const symbols = { addition: '+', subtraction: '−', multiplication: '×', division: '÷' };
  const MAX_VALUE = 9999999; // 7 digits; keeps products within Number.MAX_SAFE_INTEGER.
  const field = (key, label, value, min = 0) => ({ key, label, default: value, min, max: MAX_VALUE });
  const count = { key: 'numQuestions', label: 'Number of questions', default: 20, min: 5, max: 100 };
  const fmt = (n) => MathSite.formatNumber(n);

  function question(operation, a, b) {
    let answer, hint;
    if (operation === 'addition') {
      answer = a + b;
      const tens = Math.floor(b / 10) * 10;
      hint = b >= 10 ? `Split ${fmt(b)} into ${fmt(tens)} and ${b % 10}. Add the tens, then the ones.` : `Try counting on ${fmt(b)} from ${fmt(a)}, or make a group of ten first.`;
    } else if (operation === 'subtraction') {
      answer = a - b;
      hint = a >= b ? `Count up from ${fmt(b)} to ${fmt(a)}. How much did you add?` : `${fmt(b)} is larger than ${fmt(a)}, so the answer is negative. Find the distance between them.`;
    } else if (operation === 'multiplication') {
      answer = a * b;
      const part = Math.floor(a / 2);
      hint = a > 1 ? `Split ${fmt(a)} into ${fmt(part)} + ${fmt(a - part)}. Work out ${fmt(part)} × ${fmt(b)} and ${fmt(a - part)} × ${fmt(b)}, then add.` : `Think of ${fmt(a)} groups of ${fmt(b)}. Zero groups give zero; one group gives the group size.`;
    } else {
      answer = a / b;
      hint = `Use multiplication: ${fmt(b)} × which number = ${fmt(a)}?`;
    }
    return { prompt: `${fmt(a)} ${symbols[operation]} ${fmt(b)}`, answer, hint,
      factKey: `${operation}:${a}:${b}` };
  }

  function sampleOperands(operation, s) {
    if (operation === 'division') {
      const divisor = MathSite.randIntByDigits(s.minDivisor, s.maxDivisor);
      const quotient = MathSite.randIntByDigits(s.minQuotient, s.maxQuotient);
      return [divisor * quotient, divisor];
    }
    // Sample directly from valid ranges: no retry loop or swapping operands
    // that would silently violate the user's first/second-number settings.
    const a = MathSite.randIntByDigits(operation === 'subtraction' && !s.allowNegative ? Math.max(s.minA, s.minB) : s.minA, s.maxA);
    const b = MathSite.randIntByDigits(s.minB, operation === 'subtraction' && !s.allowNegative ? Math.min(s.maxB, a) : s.maxB);
    return [a, b];
  }

  function register(operation) {
    const division = operation === 'division';
    const small = operation === 'multiplication' || division;
    const schema = division ? [
      field('minDivisor', 'Smallest divisor', 1, 1), field('maxDivisor', 'Largest divisor', 12, 1),
      field('minQuotient', 'Smallest quotient', 1), field('maxQuotient', 'Largest quotient', 12), count,
    ] : [field('minA', 'Smallest first number', 1), field('maxA', 'Largest first number', small ? 12 : 50),
      field('minB', 'Smallest second number', 1), field('maxB', 'Largest second number', small ? 12 : 50), count];
    if (operation === 'subtraction') schema.splice(4, 0, {
      key: 'allowNegative', label: 'Answers', default: 0, min: 0, max: 1,
      options: [{ value: 0, label: 'Zero or positive' }, { value: 1, label: 'Allow negative answers' }],
    });
    const ranges = division ? (max) => ({ minDivisor: 1, maxDivisor: max, minQuotient: 0, maxQuotient: max })
      : (max) => ({ minA: 0, maxA: max, minB: 0, maxB: max });
    const presets = small ? [
      { label: 'Facts up to 6', values: ranges(6) },
      { label: 'Facts up to 12', values: ranges(12) },
    ] : [
      { label: 'Single-digit numbers', values: ranges(9) },
      { label: operation === 'addition' ? 'Sums within 20' : 'Numbers within 20', values: ranges(operation === 'addition' ? 10 : 20) },
      { label: 'Two-digit numbers', values: { minA: 10, maxA: 99, minB: 10, maxB: 99 } },
    ];
    if (operation === 'multiplication') {
      for (let n = 2; n <= 12; n++) presets.push({ label: `The ${n} times table`, values: { minA: n, maxA: n, minB: 0, maxB: 12 } });
    }
    const config = {
      id: operation, title: `${names[operation]} quiz`, category: names[operation],
      description: division ? 'Whole-number division, no remainders.' : `Practice ${operation} with hints or test your recall.`,
      settingsSchema: schema, presets,
      validateSettings(settings) {
        if (operation === 'subtraction' && !settings.allowNegative && settings.maxA < settings.minB) {
          throw new Error('For nonnegative answers, the largest first number must reach the smallest second number.');
        }
      },
      generateQuestion(s) {
        const [a, b] = sampleOperands(operation, s);
        return question(operation, a, b);
      },
    };
    MathSite.registerQuiz(config);
    MathSite.registerQuiz({
      ...config, id: `${operation}-missing`, title: `${names[operation]}: missing number`,
      section: 'missing-number',
      description: 'Find the missing number in an equation.',
      generateQuestion(s) {
        const [a, b] = sampleOperands(operation, s);
        const q = question(operation, a, b);
        // Avoid 0 × ? = 0 and 0 ÷ ? = 0: they have multiple answers.
        const hideFirst = operation === 'division' || a === 0 || Math.random() < 0.5;
        if (operation === 'multiplication' && b === 0) {
          return { ...q, prompt: `${fmt(a)} × ${fmt(b)} = □`, completePrompt: true };
        }
        return { ...q,
          prompt: hideFirst ? `□ ${symbols[operation]} ${fmt(b)} = ${fmt(q.answer)}` : `${fmt(a)} ${symbols[operation]} □ = ${fmt(q.answer)}`,
          answer: hideFirst ? a : b, completePrompt: true,
          hint: operation === 'addition' ? 'Subtract the known addend from the total.'
            : operation === 'subtraction' ? (hideFirst ? 'Add the result to the number being subtracted.' : 'Subtract the result from the first number.')
            : operation === 'multiplication' ? 'Divide the product by the known nonzero factor.'
            : 'Multiply the divisor by the quotient to find the dividend.',
          factKey: `${q.factKey}:missing-${hideFirst ? 'first' : 'second'}`,
        };
      },
    });
  }
  MathSite.arithmetic = { register, question };
})();
