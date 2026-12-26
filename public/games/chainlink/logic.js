/**
 * Chainlink rules, no screen code (tests/chainlink.test.ts).
 * A board is 10 words. Words 1 and 10 are given; 2-9 are solved from the top. A word is worth 3, minus 1 for every
 * extra letter shown (never below 1); once every letter shows it is worth 0 and play moves on.
 */
(function (root) {
  'use strict';
  var LAST_OPEN = 8; // row index of word 9

  function newBoard(words) {
    return {
      words: words.slice(),
      row: 1,
      shown: words.map(function (w, i) { return i === 0 || i === words.length - 1 ? w.length : 1; }),
      got: words.map(function () { return null; }), // points won per row
    };
  }
  /** BOAT with 1 letter shown -> "B_ _ _". */
  function mask(word, n) {
    if (n >= word.length) return word;
    var rest = [];
    for (var i = n; i < word.length; i++) rest.push('_');
    return word.slice(0, n) + rest.join(' ');
  }
  function worth(word, n) { return n >= word.length ? 0 : Math.max(1, 3 - (n - 1)); }
  function done(b) { return b.row > LAST_OPEN; }
  /** The word was said: it opens in full. Returns the points. */
  function correct(b) {
    if (done(b)) return 0;
    var w = b.words[b.row], pts = worth(w, b.shown[b.row]);
    b.shown[b.row] = w.length;
    b.got[b.row] = pts;
    b.row++;
    return pts;
  }
  /** A miss: one more letter. Returns 'letter', or 'gone' when that was the last letter. */
  function wrong(b) {
    if (done(b)) return null;
    var w = b.words[b.row];
    b.shown[b.row]++;
    if (b.shown[b.row] < w.length) return 'letter';
    b.got[b.row] = 0;
    b.row++;
    return 'gone';
  }
  /**
   * 1-on-1 after a miss or a letter: the players change places. game = { board, match: { i, other } }, where
   * board belongs to guesser i and other waits. No change (false) once the other board is finished.
   */
  function swap(game) {
    var waiting = game.match.other;
    if (!waiting || done(waiting)) return false;
    game.match.other = game.board;
    game.board = waiting;
    game.match.i = 1 - game.match.i;
    return true;
  }
  /**
   * The next board: one not used yet, preferring the least played overall. null = every one is used.
   * used(id) -> true when this class or pair has had it; total(id) -> plays ever.
   */
  function pick(ids, used, total, random) {
    var fresh = ids.filter(function (id) { return !used(id); });
    if (!fresh.length) return null;
    var min = Math.min.apply(null, fresh.map(total));
    var least = fresh.filter(function (id) { return total(id) === min; });
    return least[Math.floor((random || Math.random)() * least.length)];
  }
  /** Plays of one board in a list of class memories ({ plays: [{ id }] }). */
  function count(memories, id) {
    var n = 0;
    (memories || []).forEach(function (m) {
      ((m && m.plays) || []).forEach(function (p) { if (p.id === id) n++; });
    });
    return n;
  }
  root.KruChain = { newBoard: newBoard, mask: mask, worth: worth, done: done, correct: correct, wrong: wrong, swap: swap, pick: pick, count: count };
})(typeof window !== 'undefined' ? window : this);
