// Session state is separate from the DOM so scoring and review scheduling can
// be tested without a browser. A review never changes first-attempt results.
(function () {
  class QuizSession {
    constructor({ generate, count, mode = 'learn', questions = null }) {
      this.generate = generate;
      this.count = questions ? questions.length : count;
      this.mode = mode;
      this.questions = questions;
      this.reviewOnly = questions !== null;
      this.originalDone = 0;
      this.pending = [];
      this.results = [];
      this.active = null;
      this.assisted = false;
    }
    next() {
      if (this.active) return this.active;
      const due = this.pending.findIndex((item) => item.due <= this.originalDone);
      if (due >= 0 || (this.originalDone >= this.count && this.pending.length)) {
        this.active = this.pending.splice(due >= 0 ? due : 0, 1)[0];
      } else if (this.originalDone < this.count) {
        const question = this.questions ? this.questions[this.originalDone] : this.generate();
        this.active = { question, review: this.reviewOnly };
      } else { return null; }
      this.assisted = false;
      return this.active;
    }
    hint() { if (this.active) this.assisted = true; }
    skip() {
      if (!this.active || this.mode !== 'learn') return null;
      const previous = this.active;
      this.active = null;
      this.assisted = false;
      if (this.reviewOnly) {
        this.originalDone++;
        return this.next();
      }
      if (previous.review) {
        return this.next();
      }
      const prevKey = previous.question.factKey || previous.question.prompt;
      let question = this.generate();
      for (let tries = 0; tries < 8 && (question.factKey || question.prompt) === prevKey; tries++) {
        question = this.generate();
      }
      this.active = { question, review: false };
      return this.active;
    }
    submit(response, seconds) {
      if (!this.active) return null;
      const { question, review } = this.active;
      const result = { question, response, correct: MathSite.isCorrect(response, question),
        assisted: this.assisted, review, seconds };
      this.results.push(result);
      if (!review || this.reviewOnly) this.originalDone++;
      if (!review && this.mode === 'learn' && (!result.correct || result.assisted)) {
        this.pending.push({ question, review: true, due: this.originalDone + 2 });
      }
      this.active = null;
      return result;
    }
    get firstAttempts() { return this.results.filter((result) => !result.review); }
    get mistakes() {
      const unique = new Map();
      for (const result of this.results) {
        if (!result.correct || result.assisted) unique.set(result.question.factKey || result.question.prompt, result.question);
      }
      return [...unique.values()];
    }
  }
  MathSite.QuizSession = QuizSession;
})();
