# Math Practice & Quizzes

A static site (no build step, no server required) for math practice grids
and timed quizzes. Open `index.html` directly, or host the folder anywhere
that serves static files (GitHub Pages, Netlify, S3, etc.).

## How it fits together

Two kinds of content:

- **Practice** — an N×N grid where each cell is the result of `row op col`,
  hidden until tapped, then it re-hides itself after a few seconds.
- **Quiz** — a timed run of generated questions, answered with the numeric
  keypad, scored for accuracy and speed.

Instead of one HTML page per topic, there's **one generic page per type**
(`practice.html`, `quiz.html`) that reads a topic out of a shared registry
based on a `?module=` URL parameter. Topics themselves live in small config
files under `js/modules/`, each just describing *what* the topic is, not
*how* to render or score it:

```
index.html            – lists every registered module
practice.html          – generic grid renderer, e.g. practice.html?module=addition
quiz.html              – generic quiz engine, e.g. quiz.html?module=division
css/styles.css         – shared visual style for all pages
js/core/app.js         – the module registry + small shared helpers
js/core/loader.js      – loads module files listed in the manifest
js/core/home.js        – renders the home page from the registry
js/core/practice-renderer.js – generic grid engine (any practice module)
js/core/quiz-renderer.js     – generic quiz engine (any quiz module)
js/modules/manifest.js       – the list of module files to load
js/modules/*.js              – one file per topic, registers its config(s)
```

## Adding a new topic

Say you want a "Subtraction" quiz.

1. Create `js/modules/subtraction.js`:

   ```js
   (function () {
     MathSite.registerQuiz({
       id: 'subtraction',
       title: 'Subtraction quiz',
       description: 'Quick subtraction problems.',
       category: 'Subtraction',
       settingsSchema: [
         { key: 'minA', label: 'Smallest first number', default: 10, min: 0, max: 999 },
         { key: 'maxA', label: 'Largest first number', default: 50, min: 0, max: 999 },
         { key: 'minB', label: 'Smallest second number', default: 1, min: 0, max: 999 },
         { key: 'maxB', label: 'Largest second number', default: 10, min: 0, max: 999 },
         { key: 'numQuestions', label: 'Number of questions', default: 20, min: 5, max: 100 },
       ],
       generateQuestion(settings) {
         const a = MathSite.randInt(settings.minA, settings.maxA);
         const b = MathSite.randInt(settings.minB, settings.maxB);
         return { prompt: `${a} - ${b}`, answer: a - b };
       },
     });
   })();
   ```

2. Add one line to `js/modules/manifest.js`:

   ```js
   window.MATH_SITE_MODULE_FILES = [
     'js/modules/multiplication.js',
     'js/modules/addition.js',
     'js/modules/division.js',
     'js/modules/subtraction.js',   // new
   ];
   ```

That's it — it shows up on the home page and at
`quiz.html?module=subtraction` with no other file touched. A practice grid
works the same way, via `MathSite.registerPractice({ id, title,
description, defaultRange: { from, to }, compute: (row, col) => ... })`.
A module can register a practice grid, a quiz, both, or (like division)
just the one that makes sense for that operation.

## Notes

- No frameworks or bundler — plain `<script>` tags, so it also runs by
  double-clicking `index.html` with no local server.
- Quiz settings (number ranges, question count) come entirely from each
  module's `settingsSchema`; the quiz engine builds the form and reads it
  back generically.
- Nothing is persisted between visits (no accounts, no storage) — this is
  meant as a scaffold to build on, e.g. add `localStorage` high scores
  per module if you want history.
