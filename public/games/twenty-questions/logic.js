/**
 * 20 Questions 1-on-1 rules, no screen code (tests/twentyDuel.test.ts). One turn = one secret word.
 * Every Yes or No counts a question, and so does the final guess (Got it). Points = 21 - questions used;
 * no correct guess by question 20 scores 0.
 */
(function (root) {
  'use strict';
  var MAX = 20;
  function turn() { return { used: 0, over: false, got: false, points: 0 }; }
  /** A question answered Yes or No. */
  function ask(t) {
    if (t.over) return t;
    t.used++;
    t.over = t.used >= MAX;
    return t;
  }
  /** The guess was right. */
  function guess(t) {
    if (t.over) return t;
    t.used++;
    t.over = true; t.got = true; t.points = MAX + 1 - t.used;
    return t;
  }
  root.KruTQ = { MAX: MAX, turn: turn, ask: ask, guess: guess };
})(typeof window !== 'undefined' ? window : this);
