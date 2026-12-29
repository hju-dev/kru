/**
 * The rules of Same Wavelength (Henry, phase 7 of the two-player games plan). No screen code (tests/sameWavelength.test.ts).
 * A turn = { team, who: [clue giver, guesser], scale: [left end, right end], target: 0-100, guess: 0-100, done }.
 */
(function (root) {
  'use strict';
  /** [most the guess may be off, points] */
  var BANDS = [[5, 4], [12, 3], [20, 2]];

  function points(target, guess) {
    var off = Math.abs(target - guess);
    for (var i = 0; i < BANDS.length; i++) if (off <= BANDS[i][0]) return BANDS[i][1];
    return 0;
  }

  /** 10 turns; with teams, the next number up that gives every team the same count. */
  function length(sides) { return Math.ceil(10 / sides) * sides; }

  /** Points from revealed turns, for one team (or all of them when team is left out). */
  function score(turns, team) {
    return turns.reduce(function (sum, t) {
      return sum + (t.done && (team === undefined || t.team === team) ? points(t.target, t.guess) : 0);
    }, 0);
  }

  function target(random) { return Math.floor((random || Math.random)() * 101); }

  function id(scale) { return scale[0] + ' / ' + scale[1]; }

  /** A scale not had yet; when all are used the list starts again. */
  function scale(list, had, forget, random) {
    var free = list.filter(function (s) { return !had(id(s)); });
    if (!free.length) { forget(list.map(id)); free = list; }
    return free[Math.floor((random || Math.random)() * free.length)];
  }

  /** A finger at x on a track starting at left and width wide, as 0-100. */
  function value(x, left, width) { return Math.max(0, Math.min(100, Math.round((x - left) / width * 100))); }

  root.KruWave = { BANDS: BANDS, points: points, length: length, score: score, target: target, id: id, scale: scale, value: value };
})(typeof window !== 'undefined' ? window : this);
