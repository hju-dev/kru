/**
 * The rules of Match Me (Henry, phase 6 of the two-player games plan). No screen code (tests/matchMe.test.ts).
 * A turn = { team, who: [a, b], q, a: [first answer, second answer], match: true | false | null }.
 */
(function (root) {
  'use strict';

  /** 10 questions; with teams, the next number up that gives every team the same count. */
  function length(sides) { return Math.ceil(10 / sides) * sides; }

  /** Matches so far, for one team (or all of them when team is left out). */
  function score(turns, team) {
    return turns.filter(function (t) { return t.match === true && (team === undefined || t.team === team); }).length;
  }

  /** The same answer apart from capitals, spaces, punctuation, "a/an/the" and a final s. Only a hint: Henry decides. */
  function same(a, b) {
    var plain = function (s) {
      return String(s).toLowerCase().replace(/^\s*(a|an|the)\s+/, '').replace(/[^a-z0-9ก-๙]/g, '').replace(/s$/, '');
    };
    return !!plain(a) && plain(a) === plain(b);
  }

  /** A question not had yet; when all are used the list starts again. */
  function question(list, had, forget, random) {
    var free = list.filter(function (q) { return !had(q); });
    if (!free.length) { forget(list); free = list; }
    return free[Math.floor((random || Math.random)() * free.length)];
  }

  root.KruMatch = { length: length, score: score, same: same, question: question };
})(typeof window !== 'undefined' ? window : this);
