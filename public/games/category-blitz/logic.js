/**
 * The rules of Category Blitz (Henry, phase 5 of the two-player games plan). No screen code (tests/categoryBlitz.test.ts).
 * A round = { cat, left, plays: [{ h, letter }], next, canReject, flipped, voided, done }.
 * The last play is whoever holds the phone. All points are worked out from the rounds.
 */
(function (root) {
  'use strict';
  var LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWY';
  var TARGET = 5;

  /** Hidden time for one round: 20 to 45 seconds. */
  function secs(random) { return 20 + Math.floor((random || Math.random)() * 26); }
  function pickOne(list, random) { return list[Math.floor((random || Math.random)() * list.length)]; }

  /** A letter this round has not had (they all come back if the round somehow uses every one). */
  function letter(cat, used, random) {
    var all = LETTERS.split('').filter(function (l) { return (cat.no || '').indexOf(l) < 0; });
    var free = all.filter(function (l) { return used.indexOf(l) < 0; });
    return pickOne(free.length ? free : all, random);
  }

  /** A category not had yet; when all are used the list starts again. */
  function category(list, had, forget, random) {
    var free = list.filter(function (x) { return !had(x.c); });
    if (!free.length) { forget(list.map(function (x) { return x.c; })); free = list; }
    return pickOne(free, random);
  }

  /** The phone goes round the holders in order. */
  function after(holders, h) { return holders[(holders.indexOf(h) + 1) % holders.length]; }

  /** "Said it": on to the next holder. A rejected letter comes back to the player who was going to get it. */
  function pass(r, holders, cat, random) {
    var last = r.plays[r.plays.length - 1];
    var play = r.next || { h: after(holders, last.h), letter: letter(cat, r.plays.map(function (p) { return p.letter; }), random) };
    r.next = null;
    r.plays.push(play);
    r.canReject = true;
  }

  /** "Not accepted": the phone goes back to the player before, with their old letter. Once per answer. */
  function reject(r) {
    if (!r.canReject || r.plays.length < 2) return false;
    r.next = r.plays.pop();
    r.canReject = false;
    return true;
  }

  /** Who was holding the phone. flipped = their last answer did not count after all, so the one before was caught. */
  function caught(r) { return r.plays[r.plays.length - 1 - (r.flipped ? 1 : 0)].h; }

  /** Every other side gets a point for each round someone was caught in. */
  function total(rounds, holder) {
    return rounds.filter(function (r) { return r.done && !r.voided && caught(r) !== holder; }).length;
  }

  /** The holders who have won (several together when 3 or 4 teams play). */
  function winners(rounds, holders) {
    return holders.filter(function (h) { return total(rounds, h) >= TARGET; });
  }

  root.KruBlitz = { LETTERS: LETTERS, TARGET: TARGET, secs: secs, letter: letter, category: category, after: after, pass: pass, reject: reject, caught: caught, total: total, winners: winners };
})(typeof window !== 'undefined' ? window : this);
