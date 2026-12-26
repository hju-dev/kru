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
  /** Shuffle: another word from list ([{ w, c }]) that is not in used and not the current one. null = none left. */
  function another(list, used, current, random) {
    var fresh = list.filter(function (x) { return x.w !== current && used.indexOf(x.w) < 0; });
    return fresh.length ? fresh[Math.floor((random || Math.random)() * fresh.length)] : null;
  }
  root.KruTQ = { MAX: MAX, turn: turn, ask: ask, guess: guess, another: another };
})(typeof window !== 'undefined' ? window : this);
