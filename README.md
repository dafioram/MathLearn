# MathLearn — arithmetic practice and review

A static site for learning arithmetic facts and checking recall. Open
`index.html` directly, run `python3 run.py`, or host the folder on GitHub Pages
or another static host. There is no build step, runtime dependency or account.

## Topics

- Addition, subtraction, multiplication and whole-number division (up to 7-digit
  numbers, formatted with thousands commas).
- An order of operations quiz with 2–6 operations, 1- or 2-digit numbers, a
  choice of operations, whole-number division and optional negatives. With
  negatives off, running totals stay at zero or above. With whole-number
  division off, answers may be fractions or decimals.
- A collapsible **Missing-number quizzes** section for each operation, for
  example `7 × □ = 56`.
- Addition, subtraction and multiplication reveal grids. Click a left row header
  or top column header (or any `?` cell) to highlight that row and column and
  show the equation above the table (for example `2 × 7 = ?`). Click the
  highlighted intersection cell to toggle its answer on or off, or click an
  active row/column header again to clear it. Subtraction uses **row minus
  column**, so its grid includes negative answers.

Division questions are generated from a divisor and quotient, so there are
no remainders and the divisor is never zero. Missing-number questions avoid
ambiguous zero-factor equations such as `0 × □ = 0`. If both multiplication
operands are zero, the question asks for the product instead. Multi-digit
ranges sample digit lengths uniformly (weighting partial boundary tiers by
their coverage) so smaller-digit numbers appear alongside larger ones.

## Learning and testing

**Learn** is the default. It offers short strategy hints, a **Skip** button
(which discards the current question and draws a new one without affecting
scores), and has no time display. After an incorrect answer or a hint, that
question is scheduled for one extra review, after two more original questions
when possible. Reviews remaining at the end are shown then. Even a failed
review is not endlessly repeated.

**Test** measures answering time and accuracy without hints, skipping, or
automatic extra questions. It is a fixed question count, with no countdown.
Time spent reading feedback is excluded from the reported answering time.

In both modes, feedback remains visible until you choose **Next**. Invalid
answer text is explained without using up a question. Signed whole numbers
(with or without thousands commas) are supported. Fractions and decimals are
not accepted by these whole-number topics.

The summary separates original accuracy, hint use and review results. The
mistake table includes your answer and the correct answer. **Practice these
again** starts a separate review of the distinct missed or hinted questions.
Neither automatic nor manual reviews increase the original score or saved
first-attempt statistics. Accuracy means correct **without a hint**.

Choose a difficulty preset, a multiplication table, or custom number ranges up
to 7 digits (`9,999,999`). The addition preset “Sums within 20” uses operands
from 0 through 10; custom ranges remain available for other combinations.
Subtraction can require nonnegative answers or allow negative answers.
Nonnegative generation keeps each operand within its configured range instead
of swapping the operands. Settings are validated before starting. Grids support
at most 25 numbers per axis, from -999 through 999, and scroll inside the page
on small screens.

## Saved progress

Progress and per-topic settings are saved in this browser using `localStorage`.
The home page displays original accuracy, hint counts, test response-time
averages, the latest result, and up to five facts with an error or hint in their last five original attempts.
Five subsequent correct answers without hints clear a fact from that list.

- Statistics accumulate over completed original sessions; interrupted sessions
  are not recorded. A hint-assisted answer counts as an attempt and a hint,
  rather than an unassisted correct answer.
- Up to 30 recent session summaries and 500 recently encountered facts are
  retained per quiz. Aggregate attempt totals remain available after old
  history/fact entries are pruned.
- Standard and missing-number quizzes have separate statistics. Timing averages
  include only original questions in Test mode.
- **Clear saved progress** on the home page removes this app's saved progress
  and settings after confirmation. It leaves other sites' storage alone.
- Storage failures do not stop practice. Unreadable saved data is not silently
  overwritten; you can reset it with Clear saved progress.
- Progress stays on the current browser and origin. Use a consistent hosted
  URL or local HTTP server for progress shared between pages. With `file://`,
  storage access and sharing between files depend on the browser; arithmetic
  itself works without storage. There is no cloud synchronization.

## Offline PWA

When served over HTTPS (such as GitHub Pages) or `localhost`, MathLearn can be
installed to the home screen or desktop as a Progressive Web App. On first load,
`sw.js` precaches every page, stylesheet, core script, icon, and module listed
in `js/modules/manifest.js`, so opening the installed app and navigating to any
practice grid or quiz works completely offline. Progress continues to save in
`localStorage` while offline. Direct `file://` opens skip service worker
registration cleanly.

## Structure

```text
index.html                     topic list and local progress
practice.html                  shared reveal-grid page
quiz.html                      shared learning/testing/review page
manifest.webmanifest           PWA manifest for installability
sw.js                          offline-first service worker
icons/                         SVG and PNG app icons
css/styles.css                 shared styles
js/core/app.js                 registry, input validation and helpers
js/core/loader.js              sequential classic-script loader
js/core/home.js                topic list and progress display
js/core/practice-renderer.js    accessible, bounded reveal grids
js/core/quiz-session.js         scoring and review scheduling, independent of DOM
js/core/quiz-renderer.js        settings, questions, feedback and summary UI
js/core/progress.js             bounded local storage with failure handling
js/core/pwa.js                  service worker registration for HTTP(S) origins
js/modules/manifest.js         ordered module script list (shared with sw.js)
js/modules/arithmetic.js       shared arithmetic generators, presets and hints
js/modules/*.js                registrations for individual topics
```

Classic scripts keep direct-file loading possible. `arithmetic.js` must be
listed before the arithmetic topic registrations in the manifest.

## Add a topic

Create a script under `js/modules/` and add it to the manifest. A quiz can
register independently of the arithmetic helper:

```js
MathSite.registerQuiz({
  id: 'doubling',
  title: 'Doubling quiz',
  category: 'Mental math',
  description: 'Practice doubling whole numbers.',
  settingsSchema: [
    { key: 'numQuestions', label: 'Number of questions', default: 20, min: 5, max: 100 },
  ],
  generateQuestion() {
    const n = MathSite.randInt(1, 20);
    return {
      prompt: `${n} + ${n}`,
      answer: n * 2,
      hint: 'Think of two equal groups.',
      factKey: `double:${n}`,
    };
  },
});
```

Questions require a signed safe-integer `answer`. Set `completePrompt: true`
for a complete equation such as `□ + 3 = 8`; otherwise the renderer appends
`=`. Optional `hint` provides learning guidance, and `factKey` groups attempts
at the same fact. Optional `presets` contains `{ label, values }` entries.
An optional `validateSettings(settings)` may throw a helpful error for a
cross-field constraint. Numeric settings can define an `options` array of
`{ value, label }` for a select control. Fields named `minX` and `maxX` are
checked as pairs. Return new question objects and avoid ambiguous equations.

Practice grids register with
`MathSite.registerPractice({ id, title, symbol, description, defaultRange, compute })`.
Each cell displays `compute(row, column)`.

## Development checks

Node 22+ is needed only for tests. The site itself still needs no Node or npm.

```sh
npm test
```

The dependency-free suite checks all generators and presets, zero cases,
input bounds, negative-answer settings, uniform digit-length sampling,
comma formatting/parsing, learn-mode skip, review scheduling, first-attempt
scoring, and storage persistence, corruption, failure and retention limits.

For browser checks:

```sh
npm ci
npx playwright install --with-deps chromium
npm run test:browser
```

The browser suite runs complete learning/testing/review sessions at a phone
viewport, checks progress after reload, negative-answer entry, presets,
missing-number answers, learn-mode skip, comma-formatted large numbers, grid
row/column highlighting and reveal toggling, overflow, unavailable storage,
direct-file loading, and offline PWA navigation. It serves its own temporary
local HTTP server. If using an existing compatible Chromium installation,
optionally set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path.

GitHub Actions runs both suites on Ubuntu 24.04 for pushes, pull requests and
manual dispatches. This test workflow can coexist with GitHub Pages deployment.
