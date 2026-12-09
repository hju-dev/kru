/* Message Relay: the rules as pure functions (KruRelay), so they can be tested without a screen.
   One state object S moves through stages for each card:
     pick -> say -> (result | retry | hpick) ; retry -> (result | model) ; hpick -> help -> (result | model) ; result -> model ; model -> next card
   Points are CLASS points (everyone present gets them, like 20 Questions' whole-class mode):
     Correct +2, Almost then correct +1, Miss then the Helper is correct +1, anything else +0. */
(function (root) {
  'use strict';

  var POINTS = { correct: 2, retry: 1, helper: 1 };
  var MAX_UNDO = 80;

  function fresh(count, goal) {
    return { v: 1, i: 0, stage: 'pick', who: null, helper: null, out: null, pts: 0, goal: goal || 24, count: count, done: 0, celebrated: false, ended: false, mq: [], hq: [], hist: [] };
  }

  /** What Undo has to bring back (everything except the history itself). */
  function snap(S) {
    return JSON.stringify({ i: S.i, stage: S.stage, who: S.who, helper: S.helper, out: S.out, pts: S.pts, done: S.done, celebrated: S.celebrated, ended: S.ended, mq: S.mq, hq: S.hq });
  }
  function remember(S) { S.hist.push(snap(S)); if (S.hist.length > MAX_UNDO) S.hist.shift(); }

  /** Undo the last tap. Returns the points that changed (negative when points are taken back), or null when there is nothing to undo. */
  function undo(S) {
    var raw = S.hist.pop();
    if (!raw) return null;
    var before = S.pts, old = JSON.parse(raw);
    Object.keys(old).forEach(function (k) { S[k] = old[k]; });
    return S.pts - before;
  }

  function add(S, n, who, kind) {
    S.pts += n;
    S.out = { pts: n, by: who, kind: kind };
  }

  /** Someone was chosen by the picker. who = 'messenger' (stage pick) or 'helper' (stage hpick). Returns false when it is not the right time. */
  function chosen(S, role, id) {
    if (role === 'messenger' && S.stage === 'pick') { remember(S); S.who = id; S.stage = 'say'; return true; }
    if (role === 'helper' && S.stage === 'hpick') { remember(S); S.helper = id; S.stage = 'help'; return true; }
    return false;
  }

  /** The teacher's tap. Returns the points added (0 when none), or null when the tap does not fit the stage. */
  function tap(S, what) {
    var st = S.stage;
    if (st === 'say') {
      if (what === 'correct') { remember(S); add(S, POINTS.correct, 'messenger', 'correct'); S.stage = 'result'; return POINTS.correct; }
      if (what === 'almost') { remember(S); S.stage = 'retry'; return 0; }
      if (what === 'miss') { remember(S); S.stage = 'hpick'; return 0; }
    } else if (st === 'retry') {
      if (what === 'right') { remember(S); add(S, POINTS.retry, 'messenger', 'retry'); S.stage = 'result'; return POINTS.retry; }
      if (what === 'wrong') { remember(S); S.out = { pts: 0, by: 'messenger', kind: 'retry' }; S.stage = 'model'; return 0; }
    } else if (st === 'help') {
      if (what === 'right') { remember(S); add(S, POINTS.helper, 'helper', 'helper'); S.stage = 'result'; return POINTS.helper; }
      if (what === 'wrong') { remember(S); S.out = { pts: 0, by: 'helper', kind: 'helper' }; S.stage = 'model'; return 0; }
    } else if (st === 'hpick' && what === 'nohelper') {
      // nobody else is here to help: no points, show the model
      remember(S); S.out = { pts: 0, by: null, kind: 'helper' }; S.stage = 'model'; return 0;
    } else if (st === 'result' && what === 'reveal') {
      remember(S); S.stage = 'model'; return 0;
    } else if (st === 'model' && what === 'next') {
      remember(S);
      S.done += 1;
      if (S.i + 1 >= S.count) { S.stage = 'finished'; return 0; }
      S.i += 1; S.stage = 'pick'; S.who = null; S.helper = null; S.out = null;
      return 0;
    }
    return null;
  }

  /** The goal is reached for the first time (shows the celebration once). Undo brings the flag back with the other state. */
  function reached(S) {
    if (S.pts >= S.goal && !S.celebrated) { S.celebrated = true; return true; }
    return false;
  }

  /** Students who can be the Helper: everyone present except the Messenger. */
  function helpers(ids, messenger) { return ids.filter(function (id) { return id !== messenger; }); }

  /** Class points for every present student (Kru.finish), nothing for an empty class. */
  function scores(ids, pts) { return ids.map(function (id) { return { teamId: id, points: pts }; }); }

  /** The card order is the order given (the brief says keep it). */
  function cardsOf(pack) { return (pack && Array.isArray(pack.cards) ? pack.cards : []).slice(); }

  var api = { POINTS: POINTS, fresh: fresh, tap: tap, chosen: chosen, undo: undo, reached: reached, helpers: helpers, scores: scores, cardsOf: cardsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KruRelay = api;
})(typeof window !== 'undefined' ? window : globalThis);
